<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Menghitung skor skill per user (user_skill_scores) dari bukti belajar di LMS.
 *
 * Sumber data:
 *  - lesson_skills        : skill apa saja yang dilatih tiap lesson (+ relevance_weight)
 *  - learning_completions : lesson yang sudah diselesaikan user (baris lesson_id)
 *  - quiz_attempts        : skor kuis terbaik per module
 *
 * Rumus per (user, skill), hanya dibuat bila ada bukti (minimal 1 lesson selesai):
 *  - coverage  = Σ relevance_weight lesson selesai / Σ relevance_weight semua lesson skill itu  (maks 1)
 *  - quiz_avg  = rata-rata skor kuis terbaik pada module yang memuat lesson selesai tsb
 *                (dibobot relevance_weight; NULL bila belum ada kuis)
 *  - score     = COVERAGE_WEIGHT * coverage + QUIZ_WEIGHT * (quiz_avg / 100)   -> skala 0..1
 *  - lesson_count    = jumlah lesson selesai yang ber-skill tsb
 *  - last_evidence_at = waktu penyelesaian lesson terbaru untuk skill tsb
 *  - event_count      = 0 untuk baris baru (belum ada relasi event <-> skill di skema);
 *                       pada baris yang sudah ada nilainya dibiarkan.
 *
 * Prasyarat: jalankan SETELAH LMSCompletionSeeder (dan seeder skills/lesson_skills).
 * Aman dijalankan ulang (upsert pada unique key user_id + skill_id).
 */
class UserSkillScoreSeeder extends Seeder
{
    /**
     * true  = hapus SEMUA baris user_skill_scores dulu, lalu hitung ulang dari LMS.
     * false = upsert: baris yang sudah ada untuk skill ber-bukti ditimpa, sisanya dibiarkan.
     */
    private const REPLACE_EXISTING = false;

    private const COVERAGE_WEIGHT = 0.4;

    private const QUIZ_WEIGHT = 0.6;

    public function run(): void
    {
        $now = Carbon::now()->toDateTimeString();

        $lessonSkills = DB::table('lesson_skills')->get()->groupBy('lesson_id');

        if ($lessonSkills->isEmpty()) {
            $this->command?->warn('lesson_skills kosong. Seeder dilewati.');
            return;
        }

        // Total bobot relevansi tiap skill di seluruh lesson (penyebut coverage)
        $skillTotalWeight = DB::table('lesson_skills')
            ->selectRaw('skill_id, SUM(relevance_weight) as total')
            ->groupBy('skill_id')
            ->pluck('total', 'skill_id');

        $lessonModule = DB::table('lessons')->pluck('module_id', 'id');

        // Skor kuis terbaik: [user_id][module_id] => best score
        $bestQuiz = [];
        $attempts = DB::table('quiz_attempts as a')
            ->join('quizzes as q', 'q.id', '=', 'a.quiz_id')
            ->where('a.status', 'graded')
            ->whereNotNull('a.score')
            ->selectRaw('a.user_id, q.module_id, MAX(a.score) as best')
            ->groupBy('a.user_id', 'q.module_id')
            ->get();

        foreach ($attempts as $row) {
            $bestQuiz[$row->user_id][$row->module_id] = (float) $row->best;
        }

        // Kumpulkan bukti: [user_id][skill_id] => weight, count, last, modules
        $evidence = [];
        $completions = DB::table('learning_completions')
            ->whereNotNull('lesson_id')
            ->orderBy('id')
            ->cursor();

        foreach ($completions as $c) {
            $skills = $lessonSkills->get($c->lesson_id);
            if (! $skills) {
                continue;
            }

            $moduleId = $lessonModule[$c->lesson_id] ?? null;

            foreach ($skills as $ls) {
                $e = $evidence[$c->user_id][$ls->skill_id] ?? [
                    'weight' => 0.0,
                    'count' => 0,
                    'last' => null,
                    'modules' => [],
                ];

                $w = (float) $ls->relevance_weight;
                $e['weight'] += $w;
                $e['count']++;

                if ($e['last'] === null || strcmp((string) $c->completed_at, $e['last']) > 0) {
                    $e['last'] = (string) $c->completed_at;
                }

                if ($moduleId !== null) {
                    $e['modules'][$moduleId] = ($e['modules'][$moduleId] ?? 0.0) + $w;
                }

                $evidence[$c->user_id][$ls->skill_id] = $e;
            }
        }

        if (empty($evidence)) {
            $this->command?->warn('Belum ada learning_completions level lesson. Jalankan LMSCompletionSeeder dulu.');
            return;
        }

        // Susun baris
        $rows = [];
        foreach ($evidence as $userId => $bySkill) {
            foreach ($bySkill as $skillId => $e) {
                $total = (float) ($skillTotalWeight[$skillId] ?? 0);
                $coverage = $total > 0 ? min(1.0, $e['weight'] / $total) : 0.0;

                // quiz_avg: rata-rata terbobot skor kuis terbaik pada module terkait
                $quizSum = 0.0;
                $quizWeight = 0.0;
                foreach ($e['modules'] as $moduleId => $w) {
                    if (isset($bestQuiz[$userId][$moduleId])) {
                        $quizSum += $bestQuiz[$userId][$moduleId] * $w;
                        $quizWeight += $w;
                    }
                }
                $quizAvg = $quizWeight > 0 ? round($quizSum / $quizWeight, 2) : null;

                $score = self::COVERAGE_WEIGHT * $coverage
                    + self::QUIZ_WEIGHT * (($quizAvg ?? 0) / 100);

                $rows[] = [
                    'user_id' => $userId,
                    'skill_id' => $skillId,
                    'score' => round(min(1.0, $score), 5),
                    'lesson_count' => min($e['count'], 65535),
                    'quiz_avg' => $quizAvg,
                    'event_count' => 0,
                    'last_evidence_at' => $e['last'],
                    'computed_at' => $now,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        DB::transaction(function () use ($rows) {
            if (self::REPLACE_EXISTING) {
                DB::table('user_skill_scores')->delete();
            }

            foreach (array_chunk($rows, 500) as $chunk) {
                // event_count & created_at sengaja tidak ikut di-update pada baris yang sudah ada
                DB::table('user_skill_scores')->upsert(
                    $chunk,
                    ['user_id', 'skill_id'],
                    ['score', 'lesson_count', 'quiz_avg', 'last_evidence_at', 'computed_at', 'updated_at']
                );
            }
        });

        $this->command?->info(sprintf(
            'UserSkillScoreSeeder selesai: %d skor skill untuk %d user.',
            count($rows),
            count($evidence)
        ));
    }
}
