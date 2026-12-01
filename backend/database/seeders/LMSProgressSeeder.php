<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Data progres belajar user LMS.
 *
 * Mengisi tabel (berurutan, saling diturunkan):
 *  - enrollments          (peserta mendaftar ke learning path)
 *  - learning_histories   (progres per lesson, sesuai urutan modul → lesson)
 *  - learning_activities  (log kejadian: enrolled, viewed, completed)
 *
 * Butuh: users (participant), learning_paths + modules + lessons (LMSSeeder).
 * Catatan: data lama di tiga tabel di atas dihapus supaya seeder bisa dijalankan ulang.
 *
 * Jalankan:  php artisan db:seed --class=LMSProgressSeeder
 */
class LMSProgressSeeder extends Seeder
{
    // ── SESUAIKAN dengan kode aplikasi (kalau pakai morphMap, ganti jadi 'lesson' / 'learning_path') ──
    private const TARGET_LESSON = 'App\\Models\\Lesson';
    private const TARGET_PATH   = 'App\\Models\\LearningPath';

    private const ACT_ENROLLED  = 'enrolled';
    private const ACT_VIEWED    = 'viewed';
    private const ACT_COMPLETED = 'completed';

    /** Komposisi tipe pembelajar; di-shuffle per putaran supaya selalu bervariasi. */
    private const PERSONA_BAG = [
        'completed', 'completed',
        'in_progress', 'in_progress', 'in_progress', 'in_progress', 'in_progress', 'in_progress',
        'dropped',
        'not_started',
    ];

    public function run(): void
    {
        mt_srand(2026); // hasil seed konsisten setiap dijalankan
        $now = time();

        DB::transaction(function () use ($now) {
            $participants = DB::table('users')
                ->where('role', 'participant')
                ->where('status', 'active')
                ->whereNull('deleted_at')
                ->orderBy('id')
                ->pluck('id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $paths = $this->loadPaths($now);

            if (empty($participants) || empty($paths)) {
                $this->command?->warn('Tidak ada participant atau learning path published. Jalankan UserSeeder & LMSSeeder dulu.');
                return;
            }

            // Bersihkan data lama supaya seeder bisa dijalankan ulang
            DB::table('learning_activities')->delete();
            DB::table('learning_histories')->delete();
            DB::table('enrollments')->delete();

            $enrollments = [];
            $histories   = [];
            $activities  = [];
            $bag         = [];
            $pathIds     = array_keys($paths);

            foreach ($participants as $userId) {
                if (mt_rand(1, 100) <= 12) {
                    continue; // ~12% peserta belum pernah enroll
                }

                // Tiap peserta ikut 1-3 learning path
                $roll = mt_rand(1, 100);
                $want = $roll <= 50 ? 1 : ($roll <= 85 ? 2 : 3);
                $keys = (array) array_rand($pathIds, min($want, count($pathIds)));

                foreach ($keys as $key) {
                    $pathId = $pathIds[$key];
                    $result = $this->simulate($userId, $pathId, $paths[$pathId], $this->nextPersona($bag), $now);

                    $enrollments[] = $result['enrollment'];
                    array_push($histories, ...$result['histories']);
                    array_push($activities, ...$result['activities']);
                }
            }

            // Log aktivitas diurutkan kronologis supaya id naik searah waktu
            usort($activities, fn ($a, $b) => [$a['occurred_at'], $a['user_id']] <=> [$b['occurred_at'], $b['user_id']]);

            foreach (array_chunk($enrollments, 500) as $chunk) {
                DB::table('enrollments')->insert($chunk);
            }
            foreach (array_chunk($histories, 500) as $chunk) {
                DB::table('learning_histories')->insert($chunk);
            }
            foreach (array_chunk($activities, 500) as $chunk) {
                DB::table('learning_activities')->insert($chunk);
            }

            $byStatus = collect($enrollments)->countBy('status')
                ->map(fn ($n, $s) => "{$s}: {$n}")->implode(', ');

            $this->command?->info(sprintf(
                'LMSProgressSeeder selesai: %d enrollment (%s), %d learning history, %d learning activity.',
                count($enrollments), $byStatus, count($histories), count($activities)
            ));
        });
    }

    /* ------------------------------------------------------------------ */

    /**
     * Learning path published beserta lesson-nya (urut modul → lesson) dan
     * batas awal waktu belajar (published_at, minimal 1 hari lalu).
     */
    private function loadPaths(int $now): array
    {
        $rows = DB::table('lessons as l')
            ->join('modules as m', 'm.id', '=', 'l.module_id')
            ->join('learning_paths as p', 'p.id', '=', 'm.learning_path_id')
            ->where('p.status', 'published')
            ->where('m.status', 'published')
            ->where('l.status', 'published')
            ->orderBy('p.id')
            ->orderBy('m.order_index')
            ->orderBy('m.id')
            ->orderBy('l.order_index')
            ->orderBy('l.id')
            ->get(['p.id as path_id', 'p.published_at', 'p.created_at', 'l.id as lesson_id', 'l.module_id', 'l.duration_minutes']);

        $paths = [];
        foreach ($rows as $row) {
            $pathId = (int) $row->path_id;

            if (! isset($paths[$pathId])) {
                $published = $row->published_at ?? $row->created_at;
                $start     = $published ? strtotime($published) : $now - 30 * 86400;

                $paths[$pathId] = [
                    'start'   => min($start, $now - 86400), // jendela belajar minimal 1 hari
                    'lessons' => [],
                ];
            }

            $paths[$pathId]['lessons'][] = [
                'lesson_id'        => (int) $row->lesson_id,
                'module_id'        => (int) $row->module_id,
                'duration_minutes' => (int) $row->duration_minutes,
            ];
        }

        return $paths;
    }

    private function nextPersona(array &$bag): string
    {
        if (empty($bag)) {
            $bag = self::PERSONA_BAG;
            shuffle($bag);
        }

        return array_pop($bag);
    }

    /**
     * Simulasikan satu peserta belajar satu learning path: lesson dikerjakan
     * berurutan, seluruh timestamp berada di antara published_at dan sekarang.
     */
    private function simulate(int $userId, int $pathId, array $path, string $persona, int $now): array
    {
        $lessons = $path['lessons'];
        $total   = count($lessons);

        // Rencana: berapa lesson tuntas, dan apakah ada satu lesson yang baru separuh jalan
        $planned = min($total, match ($persona) {
            'completed'   => $total,
            'in_progress' => mt_rand(1, max(1, $total - 1)),
            'dropped'     => mt_rand(0, max(1, (int) floor($total * 0.3))),
            default       => 0, // not_started
        });

        $hasPartial = $planned < $total && match ($persona) {
            'in_progress' => true,
            'dropped'     => mt_rand(0, 1) === 1,
            default       => false,
        };

        $touch = $planned + ($hasPartial ? 1 : 0);

        // Durasi belajar tiap lesson (±30-50% dari durasi di konten)
        $secs = [];
        for ($i = 0; $i < $touch; $i++) {
            $minutes = $lessons[$i]['duration_minutes'] > 0 ? $lessons[$i]['duration_minutes'] : 5;
            $secs[$i] = (int) round($minutes * 60 * mt_rand(70, 150) / 100);
        }

        // Tentukan kapan peserta mendaftar, supaya seluruh perjalanan belajar muat sebelum "sekarang"
        $span    = max(3600, $now - $path['start']);
        $sumSecs = array_sum($secs);
        $budget  = max(0, $span - $sumSecs) / max(1, $touch);
        $maxGap  = (int) max(1800, min(36 * 3600, $budget * 1.5));
        $expGap  = (int) (0.7 * 660 + 0.3 * (3600 + $maxGap) / 2);
        $free    = max(0, $span - ($sumSecs + $touch * $expGap));

        if ($persona === 'dropped') {
            $free = (int) ($free * 0.5); // yang berhenti, berhenti lebih awal
        }

        $enrolledAt = min($now, $path['start'] + ($free > 0 ? mt_rand(0, $free) : 0));
        $cursor     = $enrolledAt + mt_rand(60, 1800);

        $histories  = [];
        $activities = [
            $this->activity($userId, self::ACT_ENROLLED, self::TARGET_PATH, $pathId, $enrolledAt, 0, [
                'learning_path_id' => $pathId,
            ]),
        ];

        $done            = 0;
        $lastAccess      = null;
        $lastCompletedAt = null;

        for ($i = 0; $i < $touch; $i++) {
            $lesson   = $lessons[$i];
            $partial  = $hasPartial && $i === $planned;
            $progress = $partial ? mt_rand(10, 90) : 100;
            $spent    = $partial ? max(30, (int) round($secs[$i] * $progress / 100)) : $secs[$i];

            $startedAt = $cursor;
            $endedAt   = $startedAt + $spent;

            if ($endedAt > $now) {
                break; // waktu habis: sisa lesson belum sempat dikerjakan
            }

            $completed = $progress === 100;

            $histories[] = [
                'user_id'          => $userId,
                'lesson_id'        => $lesson['lesson_id'],
                'status'           => $completed ? 'completed' : 'in_progress',
                'progress'         => (float) $progress,
                'duration_seconds' => $spent,
                'started_at'       => $this->ts($startedAt),
                'last_accessed_at' => $this->ts($endedAt),
                'completed_at'     => $completed ? $this->ts($endedAt) : null,
                'created_at'       => $this->ts($startedAt),
                'updated_at'       => $this->ts($endedAt),
            ];

            $meta = ['learning_path_id' => $pathId, 'module_id' => $lesson['module_id']];

            $activities[] = $this->activity(
                $userId, self::ACT_VIEWED, self::TARGET_LESSON, $lesson['lesson_id'],
                $startedAt, $spent, $meta + ['progress' => $progress]
            );

            if ($completed) {
                $activities[] = $this->activity(
                    $userId, self::ACT_COMPLETED, self::TARGET_LESSON, $lesson['lesson_id'],
                    $endedAt, 0, $meta
                );
                $done++;
                $lastCompletedAt = $endedAt;
            }

            $lastAccess = $endedAt;
            $cursor     = $endedAt + $this->gapSeconds($maxGap);
        }

        // Status enrollment mengikuti hasil simulasi, bukan rencana awal
        $allDone = $total > 0 && $done === $total;
        $status  = $allDone ? 'completed' : ($persona === 'dropped' ? 'dropped' : 'active');
        $touched = $lastAccess ?? $enrolledAt;

        return [
            'enrollment' => [
                'user_id'          => $userId,
                'learning_path_id' => $pathId,
                'status'           => $status,
                'enrolled_at'      => $this->ts($enrolledAt),
                'completed_at'     => $allDone ? $this->ts($lastCompletedAt) : null,
                'last_accessed_at' => $this->ts($touched),
                'created_at'       => $this->ts($enrolledAt),
                'updated_at'       => $this->ts($touched),
            ],
            'histories'  => $histories,
            'activities' => $activities,
        ];
    }

    /** Jeda antar lesson: kebanyakan lanjut di sesi yang sama, sisanya di lain waktu. */
    private function gapSeconds(int $maxGap): int
    {
        return mt_rand(1, 100) <= 70
            ? mt_rand(2, 20) * 60
            : mt_rand(3600, max(3600, $maxGap));
    }

    private function activity(
        int $userId,
        string $type,
        string $targetType,
        int $targetId,
        int $at,
        int $durationSeconds,
        array $metadata
    ): array {
        return [
            'user_id'          => $userId,
            'activity_type'    => $type,
            'target_type'      => $targetType,
            'target_id'        => $targetId,
            'metadata'         => json_encode($metadata),
            'occurred_at'      => $this->ts($at),
            'duration_seconds' => $durationSeconds,
            'created_at'       => $this->ts($at),
            'updated_at'       => $this->ts($at),
        ];
    }

    private function ts(int $timestamp): string
    {
        return date('Y-m-d H:i:s', $timestamp);
    }
}
