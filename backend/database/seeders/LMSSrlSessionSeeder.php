<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Sesi Self-Regulated Learning (srl_learning_sessions + srl_session_materials).
 *
 * Sesi dibentuk dari riwayat belajar nyata (learning_histories): lesson milik user
 * dikelompokkan menjadi satu sesi selama masih satu module dan jeda antar-lesson
 * tidak lebih dari GAP_MINUTES. Setiap lesson menjadi satu baris material sesi.
 *
 * Status sesi:
 *  - semua lesson selesai                          -> completed (fase reflection, refleksi terisi)
 *  - ada lesson belum selesai, sesi terbaru user   -> in_progress (fase performance)
 *    (kecuali enrollment path-nya dropped)
 *  - ada lesson belum selesai, selain itu          -> abandoned
 *
 * Fase forethought (goal, motivation, strategies, estimated_minutes, confidence_level) selalu
 * terisi; fase reflection (focus_level, goal_achievement, factors, evaluation, future_adjustment)
 * hanya untuk sesi completed. confidence_level & focus_level memakai skala 1-5 (asumsi).
 *
 * Jalankan SETELAH LMSCompletionSeeder. Aman diulang: user yang sudah punya sesi dilewati.
 */
class LMSSrlSessionSeeder extends Seeder
{
    /** Jeda maksimal antar-lesson dalam satu sesi. */
    private const GAP_MINUTES = 180;

    private const MOTIVATIONS = [
        'Ingin menguasai dasar materi ini',
        'Persiapan tugas dan ujian kuliah',
        'Meningkatkan skill untuk karier',
        'Mengejar target belajar mingguan',
        'Penasaran dan ingin langsung praktik',
    ];

    private const STRATEGIES = [
        'Membuat catatan ringkas',
        'Mengerjakan latihan soal',
        'Menonton ulang bagian yang sulit',
        'Teknik Pomodoro',
        'Mencoba contoh kode sendiri',
        'Menjelaskan ulang dengan kata sendiri',
    ];

    private const FACTORS = [
        'Waktu belajar cukup',
        'Suasana belajar tenang',
        'Materi mudah dipahami',
        'Banyak gangguan notifikasi',
        'Kurang istirahat',
        'Materi cukup sulit',
    ];

    private const ADJUSTMENTS = [
        'Matikan notifikasi saat belajar.',
        'Ulangi materi yang masih kurang dipahami sebelum lanjut.',
        'Sisihkan waktu belajar yang lebih teratur setiap hari.',
        'Perbanyak latihan praktik setelah membaca materi.',
        'Pertahankan strategi belajar yang sama.',
    ];

    public function run(): void
    {
        mt_srand(2026);

        $histories = DB::table('learning_histories as h')
            ->join('lessons as l', 'l.id', '=', 'h.lesson_id')
            ->join('modules as m', 'm.id', '=', 'l.module_id')
            ->whereIn('h.status', ['completed', 'in_progress'])
            ->whereNotNull('h.started_at')
            ->orderBy('h.user_id')
            ->orderBy('h.started_at')
            ->get([
                'h.user_id', 'h.lesson_id', 'h.status', 'h.progress', 'h.duration_seconds',
                'h.started_at', 'h.last_accessed_at', 'h.completed_at',
                'l.title as lesson_title', 'l.type as lesson_type', 'l.duration_minutes',
                'm.id as module_id', 'm.title as module_title', 'm.learning_path_id as path_id',
            ])
            ->groupBy('user_id');

        if ($histories->isEmpty()) {
            $this->command?->warn('learning_histories kosong. Jalankan LMSCompletionSeeder dulu.');
            return;
        }

        $enrollStatus = [];
        foreach (DB::table('enrollments')->get(['user_id', 'learning_path_id', 'status']) as $e) {
            $enrollStatus[$e->user_id][$e->learning_path_id] = $e->status;
        }

        $hasSessions = DB::table('srl_learning_sessions')->distinct()->pluck('user_id')->flip();

        $sessionCount = 0;

        DB::transaction(function () use ($histories, $enrollStatus, $hasSessions, &$sessionCount) {
            foreach ($histories as $userId => $list) {
                if ($hasSessions->has($userId)) {
                    continue;
                }

                $groups = $this->groupIntoSessions($list);
                $lastIndex = count($groups) - 1;

                foreach ($groups as $i => $g) {
                    $this->insertSession((int) $userId, $g, $i === $lastIndex, $enrollStatus);
                    $sessionCount++;
                }
            }
        });

        $this->command?->info(sprintf('LMSSrlSessionSeeder selesai: %d sesi SRL.', $sessionCount));
    }

    /** Kelompokkan lesson (sudah urut waktu) menjadi sesi. */
    private function groupIntoSessions($list): array
    {
        $groups = [];
        $cur = null;

        foreach ($list as $h) {
            $start = Carbon::parse($h->started_at);
            $end = Carbon::parse($h->completed_at ?? $h->last_accessed_at ?? $h->started_at);

            $newGroup = $cur === null
                || $h->module_id !== $cur['module_id']
                || ($start->timestamp - $cur['end']->timestamp) > self::GAP_MINUTES * 60;

            if ($newGroup) {
                if ($cur !== null) {
                    $groups[] = $cur;
                }
                $cur = [
                    'module_id' => $h->module_id,
                    'module_title' => $h->module_title,
                    'path_id' => $h->path_id,
                    'items' => [],
                    'start' => $start,
                    'end' => $end,
                ];
            }

            $cur['items'][] = ['h' => $h, 'start' => $start, 'end' => $end];
            if ($end->greaterThan($cur['end'])) {
                $cur['end'] = $end;
            }
        }

        if ($cur !== null) {
            $groups[] = $cur;
        }

        return $groups;
    }

    private function insertSession(int $userId, array $g, bool $isLatest, array $enrollStatus): void
    {
        $items = $g['items'];
        $allDone = collect($items)->every(fn ($it) => $it['h']->status === 'completed');

        if ($allDone) {
            $status = 'completed';
            $phase = 'reflection';
        } elseif ($isLatest && ($enrollStatus[$userId][$g['path_id']] ?? 'active') !== 'dropped') {
            $status = 'in_progress';
            $phase = 'performance';
        } else {
            $status = 'abandoned';
            $phase = 'performance';
        }

        $estimated = max(15, (int) (ceil(array_sum(array_map(fn ($it) => (int) $it['h']->duration_minutes, $items)) / 5) * 5));
        $accumulated = (int) array_sum(array_map(fn ($it) => (int) $it['h']->duration_seconds, $items));

        $achievement = $focus = $factors = $evaluation = $adjustment = null;

        if ($status === 'completed') {
            $achievement = mt_rand(1, 100) <= 75 ? 'tercapai' : 'sebagian';
            $focus = $achievement === 'tercapai' ? mt_rand(3, 5) : mt_rand(2, 4);
            $factors = $this->pick(self::FACTORS, mt_rand(2, 3));
            $evaluation = $achievement === 'tercapai'
                ? 'Target belajar tercapai dan materi dapat dipahami dengan baik.'
                : 'Sebagian target tercapai, masih ada bagian yang perlu diulang.';
            $adjustment = self::ADJUSTMENTS[mt_rand(0, count(self::ADJUSTMENTS) - 1)];
        }

        $endedAt = $status === 'in_progress' ? null : $g['end'];
        $updatedAt = $g['end'];

        $sessionId = DB::table('srl_learning_sessions')->insertGetId([
            'user_id' => $userId,
            'status' => $status,
            'current_phase' => $phase,
            'goal' => 'Mempelajari modul "' . $g['module_title'] . '"',
            'motivation' => self::MOTIVATIONS[mt_rand(0, count(self::MOTIVATIONS) - 1)],
            'strategies' => json_encode($this->pick(self::STRATEGIES, mt_rand(2, 3)), JSON_UNESCAPED_UNICODE),
            'estimated_minutes' => $estimated,
            'confidence_level' => mt_rand(2, 5),
            'started_at' => $g['start'],
            'ended_at' => $endedAt,
            'accumulated_seconds' => $accumulated,
            'notes' => null,
            'focus_level' => $focus,
            'goal_achievement' => $achievement,
            'factors' => $factors ? json_encode($factors, JSON_UNESCAPED_UNICODE) : null,
            'evaluation' => $evaluation,
            'future_adjustment' => $adjustment,
            'created_at' => $g['start'],
            'updated_at' => $updatedAt,
        ]);

        $materials = [];
        foreach ($items as $it) {
            $h = $it['h'];
            $materials[] = [
                'srl_learning_session_id' => $sessionId,
                'target_type' => 'lesson',
                'target_id' => $h->lesson_id,
                'activity_type' => 'viewed',
                'duration_seconds' => (int) $h->duration_seconds,
                'is_completed' => $h->status === 'completed' ? 1 : 0,
                'started_at' => $it['start'],
                'ended_at' => $it['end'],
                'metadata' => json_encode([
                    'lesson_title' => $h->lesson_title,
                    'lesson_type' => $h->lesson_type,
                    'progress' => (float) $h->progress,
                ], JSON_UNESCAPED_UNICODE),
                'created_at' => $it['start'],
                'updated_at' => $it['end'],
            ];
        }

        DB::table('srl_session_materials')->insert($materials);
    }

    /** Ambil $n elemen unik acak (deterministik lewat mt_rand). */
    private function pick(array $pool, int $n): array
    {
        for ($i = count($pool) - 1; $i > 0; $i--) {
            $j = mt_rand(0, $i);
            [$pool[$i], $pool[$j]] = [$pool[$j], $pool[$i]];
        }

        return array_slice($pool, 0, $n);
    }
}
