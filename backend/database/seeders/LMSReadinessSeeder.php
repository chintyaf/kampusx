<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Prediksi learning readiness per user (tabel readiness_predictions) - versi sederhana.
 *
 * Satu prediksi per user yang pernah mengerjakan kuis, ditautkan ke percobaan kuis terakhirnya.
 * Skor dihitung dengan heuristik (BUKAN dari model ML asli), sehingga model_version diberi
 * penanda 'seeder-heuristic-v1'.
 *
 *   readiness_score = 0.5 * avg_quiz_score/100 + 0.2 * quiz_pass_rate + 0.3 * completion_rate
 *   level: < 0.50 belum_siap | < 0.75 cukup_siap | >= 0.75 siap
 *
 * features (JSON): avg_quiz_score, quiz_pass_rate, quiz_attempts, lessons_completed,
 *                  completion_rate, study_minutes.
 *
 * Jalankan SETELAH LMSCompletionSeeder. Aman diulang: prediksi ber-model_version yang sama
 * milik user terkait dihapus lalu dibuat ulang.
 */
class LMSReadinessSeeder extends Seeder
{
    private const MODEL_VERSION = 'seeder-heuristic-v1';

    public function run(): void
    {
        $now = Carbon::now();

        $attempts = DB::table('quiz_attempts')
            ->where('status', 'graded')
            ->whereNotNull('score')
            ->orderBy('user_id')
            ->orderBy('completed_at')
            ->orderBy('id')
            ->get()
            ->groupBy('user_id');

        if ($attempts->isEmpty()) {
            $this->command?->warn('Belum ada quiz_attempts. Jalankan LMSCompletionSeeder dulu.');
            return;
        }

        $lessonsDone = DB::table('learning_completions')
            ->whereNotNull('lesson_id')
            ->selectRaw('user_id, COUNT(*) as c')
            ->groupBy('user_id')
            ->pluck('c', 'user_id');

        $lessonsPerPath = DB::table('lessons as l')
            ->join('modules as m', 'm.id', '=', 'l.module_id')
            ->selectRaw('m.learning_path_id as path_id, COUNT(*) as c')
            ->groupBy('m.learning_path_id')
            ->pluck('c', 'path_id');

        $enrolledLessons = [];
        foreach (DB::table('enrollments')->get(['user_id', 'learning_path_id']) as $e) {
            $enrolledLessons[$e->user_id] = ($enrolledLessons[$e->user_id] ?? 0) + (int) ($lessonsPerPath[$e->learning_path_id] ?? 0);
        }

        $studySeconds = DB::table('learning_histories')
            ->selectRaw('user_id, SUM(duration_seconds) as s')
            ->groupBy('user_id')
            ->pluck('s', 'user_id');

        $rows = [];
        foreach ($attempts as $userId => $list) {
            $last = $list->last();

            $avgQuiz = round($list->avg('score'), 2);
            $passRate = round($list->where('is_passed', 1)->count() / $list->count(), 4);

            $done = (int) ($lessonsDone[$userId] ?? 0);
            $totalLessons = (int) ($enrolledLessons[$userId] ?? 0);
            $completionRate = $totalLessons > 0 ? round(min(1, $done / $totalLessons), 4) : 0.0;

            $score = 0.5 * ($avgQuiz / 100) + 0.2 * $passRate + 0.3 * $completionRate;
            $score = round(min(1, max(0, $score)), 5);

            $level = $score < 0.50 ? 'belum_siap' : ($score < 0.75 ? 'cukup_siap' : 'siap');

            $predictedAt = Carbon::parse($last->completed_at ?? $last->started_at)->addMinute();
            if ($predictedAt->greaterThan($now)) {
                $predictedAt = $now->copy();
            }

            $rows[] = [
                'user_id' => $userId,
                'quiz_attempt_id' => $last->id,
                'model_version' => self::MODEL_VERSION,
                'readiness_score' => $score,
                'readiness_level' => $level,
                'features' => json_encode([
                    'avg_quiz_score' => $avgQuiz,
                    'quiz_pass_rate' => $passRate,
                    'quiz_attempts' => $list->count(),
                    'lessons_completed' => $done,
                    'completion_rate' => $completionRate,
                    'study_minutes' => (int) round(((int) ($studySeconds[$userId] ?? 0)) / 60),
                ]),
                'predicted_at' => $predictedAt,
                'created_at' => $predictedAt,
                'updated_at' => $predictedAt,
            ];
        }

        DB::transaction(function () use ($rows) {
            DB::table('readiness_predictions')
                ->where('model_version', self::MODEL_VERSION)
                ->whereIn('user_id', array_column($rows, 'user_id'))
                ->delete();

            foreach (array_chunk($rows, 500) as $chunk) {
                DB::table('readiness_predictions')->insert($chunk);
            }
        });

        $this->command?->info(sprintf('LMSReadinessSeeder selesai: %d prediksi readiness.', count($rows)));
    }
}
