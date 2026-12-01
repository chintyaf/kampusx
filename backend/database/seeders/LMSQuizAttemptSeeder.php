<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Percobaan kuis peserta LMS.
 *
 * Mengisi tabel:
 *  - quiz_attempts        (percobaan kuis per modul, bisa lebih dari satu kali)
 *  - quiz_answers         (jawaban per soal, skor dihitung dari jawaban)
 *  - learning_activities  (activity 'quiz_attempted' untuk tiap percobaan)
 *
 * Juga menyesuaikan `enrollments`: enrollment `completed` dianggap selesai setelah
 * SEMUA kuis modulnya lulus, jadi completed_at / status / last_accessed_at ikut diperbarui.
 *
 * Butuh: LMSSeeder (kuis, soal, opsi) dan LMSProgressSeeder (enrollment & history).
 * Untuk reset penuh, jalankan ulang LMSProgressSeeder lalu seeder ini.
 *
 * Jalankan:  php artisan db:seed --class=LMSQuizAttemptSeeder
 */
class LMSQuizAttemptSeeder extends Seeder
{
    // ── SESUAIKAN dengan kode aplikasi ──
    private const TARGET_QUIZ = 'App\\Models\\Quiz';
    private const ACT_QUIZ    = 'quiz_attempted';

    /** Batas percobaan: biasa vs. peserta yang wajib lulus (enrollment `completed`). */
    private const MAX_ATTEMPTS          = 3;
    private const MAX_ATTEMPTS_REQUIRED = 6;

    /** Penyesuaian peluang benar per level Bloom (makin tinggi makin sulit). */
    private const BLOOM_OFFSET = [
        'remember'   => 0.0,
        'understand' => -0.03,
        'apply'      => -0.07,
        'analyze'    => -0.10,
        'evaluate'   => -0.12,
        'create'     => -0.15,
    ];

    /** Kemampuan dasar tiap peserta (0..1), dibuat sekali per user. */
    private array $ability = [];

    public function run(): void
    {
        mt_srand(2026); // hasil seed konsisten setiap dijalankan
        $now = time();

        DB::transaction(function () use ($now) {
            $enrollments = DB::table('enrollments')
                ->orderBy('id')
                ->get(['id', 'user_id', 'learning_path_id', 'status', 'enrolled_at', 'completed_at', 'last_accessed_at']);

            $quizzes   = $this->loadQuizzes();
            $structure = $this->loadStructure($quizzes);
            $done      = $this->loadCompletedLessons();

            if ($enrollments->isEmpty() || empty($quizzes) || empty($done)) {
                $this->command?->warn('Belum ada enrollment/progres belajar atau kuis. Jalankan LMSSeeder & LMSProgressSeeder dulu.');
                return;
            }

            // Bersihkan data lama supaya seeder bisa dijalankan ulang
            DB::table('learning_activities')->where('activity_type', self::ACT_QUIZ)->delete();
            DB::table('quiz_answers')->delete();
            DB::table('quiz_attempts')->delete();

            $attempts = [];
            $updates  = []; // [enrollment_id => kolom yang diubah]

            foreach ($enrollments as $e) {
                $userId   = (int) $e->user_id;
                $pathId   = (int) $e->learning_path_id;
                $required = $e->status === 'completed'; // wajib lulus semua kuis

                $this->ability[$userId] ??= mt_rand(60, 95) / 100;

                $hasQuiz      = false;
                $allPassed    = true;
                $lastPassAt   = null;
                $lastActivity = null;

                foreach ($structure[$pathId] ?? [] as $moduleId => $module) {
                    $quizId = $module['quiz_id'];
                    if ($quizId === null || ! isset($quizzes[$quizId])) {
                        continue; // modul tanpa kuis
                    }
                    $hasQuiz = true;

                    // Kuis baru bisa dikerjakan setelah semua lesson modul tuntas
                    $readyAt = $this->moduleDoneAt($module['lessons'], $done[$userId] ?? [], strtotime($e->enrolled_at));

                    if ($readyAt === null || (! $required && mt_rand(1, 100) > 85)) {
                        $allPassed = $required ? false : $allPassed; // ~15% peserta melewatkan kuis
                        continue;
                    }

                    $result = $this->simulateQuiz(
                        $userId, $pathId, $moduleId, $quizzes[$quizId],
                        $readyAt, $required, $this->ability[$userId], $now
                    );

                    foreach ($result['attempts'] as $attempt) {
                        $attempts[]   = $attempt;
                        $lastActivity = max($lastActivity ?? 0, $attempt['last_ts']);
                    }

                    if ($required) {
                        if ($result['passed_at'] === null) {
                            $allPassed = false;
                        } else {
                            $lastPassAt = max($lastPassAt ?? 0, $result['passed_at']);
                        }
                    }
                }

                // ── Sinkronkan enrollment ──
                $update = [];

                if ($required && $hasQuiz) {
                    if (! $allPassed) {
                        // Lesson tuntas tapi kuis belum semua lulus → belum dianggap selesai
                        $update['status']       = 'active';
                        $update['completed_at'] = null;
                    } elseif ($lastPassAt !== null) {
                        $before      = $e->completed_at ? strtotime($e->completed_at) : 0;
                        $completedAt = max($before, $lastPassAt);

                        $update['completed_at'] = $this->ts($completedAt);
                        $lastActivity           = max($lastActivity ?? 0, $completedAt);
                    }
                }

                $lastSeen = strtotime($e->last_accessed_at ?? $e->enrolled_at);
                if ($lastActivity !== null && $lastActivity > $lastSeen) {
                    $update['last_accessed_at'] = $this->ts($lastActivity);
                    $update['updated_at']       = $this->ts($lastActivity);
                }

                if ($update) {
                    $updates[$e->id] = $update;
                }
            }

            // Urutkan kronologis supaya id naik searah waktu
            usort($attempts, fn ($a, $b) => [$a['start_ts'], $a['user_id'], $a['quiz_id']] <=> [$b['start_ts'], $b['user_id'], $b['quiz_id']]);

            $answerRows   = [];
            $activityRows = [];

            foreach ($attempts as $a) {
                $attemptId = DB::table('quiz_attempts')->insertGetId([
                    'user_id'        => $a['user_id'],
                    'quiz_id'        => $a['quiz_id'],
                    'attempt_number' => $a['attempt_number'],
                    'score'          => $a['score'],
                    'is_passed'      => $a['is_passed'],
                    'started_at'     => $this->ts($a['start_ts']),
                    'completed_at'   => $a['completed_ts'] !== null ? $this->ts($a['completed_ts']) : null,
                    'status'         => $a['status'],
                    'created_at'     => $this->ts($a['start_ts']),
                    'updated_at'     => $this->ts($a['last_ts']),
                ]);

                foreach ($a['answers'] as $answer) {
                    $answerRows[] = ['attempt_id' => $attemptId] + $answer;
                }

                $activityRows[] = [
                    'user_id'          => $a['user_id'],
                    'activity_type'    => self::ACT_QUIZ,
                    'target_type'      => self::TARGET_QUIZ,
                    'target_id'        => $a['quiz_id'],
                    'metadata'         => json_encode([
                        'attempt_id'       => $attemptId,
                        'attempt_number'   => $a['attempt_number'],
                        'score'            => $a['score'],
                        'is_passed'        => $a['is_passed'],
                        'module_id'        => $a['module_id'],
                        'learning_path_id' => $a['path_id'],
                    ]),
                    'occurred_at'      => $this->ts($a['start_ts']),
                    'duration_seconds' => $a['duration'],
                    'created_at'       => $this->ts($a['start_ts']),
                    'updated_at'       => $this->ts($a['start_ts']),
                ];
            }

            foreach (array_chunk($answerRows, 500) as $chunk) {
                DB::table('quiz_answers')->insert($chunk);
            }
            foreach (array_chunk($activityRows, 500) as $chunk) {
                DB::table('learning_activities')->insert($chunk);
            }
            foreach ($updates as $enrollmentId => $columns) {
                DB::table('enrollments')->where('id', $enrollmentId)->update($columns);
            }

            $graded    = collect($attempts)->where('status', 'graded');
            $abandoned = count($attempts) - $graded->count();
            $reverted  = collect($updates)->where('status', 'active')->count();

            $this->command?->info(sprintf(
                'LMSQuizAttemptSeeder selesai: %d attempt (%d lulus, %d gagal, %d ditinggalkan), %d jawaban, %d enrollment diturunkan ke active (kuis belum lulus).',
                count($attempts),
                $graded->where('is_passed', 1)->count(),
                $graded->where('is_passed', 0)->count(),
                $abandoned,
                count($answerRows),
                $reverted
            ));
        });
    }

    /* ------------------------------------------------------------------ */

    /**
     * Simulasikan percobaan kuis satu peserta untuk satu modul.
     * Retry sampai lulus atau menyerah; kemampuan naik sedikit tiap percobaan.
     */
    private function simulateQuiz(
        int $userId,
        int $pathId,
        int $moduleId,
        array $quiz,
        int $readyAt,
        bool $required,
        float $ability,
        int $now
    ): array {
        $questions = $quiz['questions'];
        $total     = count($questions);
        $limit     = $quiz['time_limit'] > 0 ? $quiz['time_limit'] * 60 : 600;
        $max       = $required ? self::MAX_ATTEMPTS_REQUIRED : self::MAX_ATTEMPTS;

        $attempts = [];
        $passedAt = null;

        // Mengerjakan kuis beberapa saat setelah lesson terakhir modul tuntas
        $cursor = $readyAt + (mt_rand(1, 100) <= 70 ? mt_rand(3, 90) * 60 : mt_rand(3, 36) * 3600);

        for ($n = 1; $total > 0 && $n <= $max; $n++) {
            $duration = mt_rand(90, max(90, min($limit, 540)));
            $start    = $cursor;
            $end      = $start + $duration;

            if ($end > $now) {
                break; // belum sempat dikerjakan sampai "sekarang"
            }

            $abandoned = $n < $max && mt_rand(1, 100) <= 4;   // mulai tapi tidak disubmit
            $forceAll  = $required && $n === $max;            // percobaan terakhir peserta wajib lulus
            $boost     = 0.08 * ($n - 1);
            $answered  = $abandoned ? mt_rand(0, $total - 1) : $total;

            $answers = [];
            $correct = 0;

            foreach ($questions as $j => $q) {
                if ($j >= $answered) {
                    break;
                }

                $p = min(0.98, max(0.2, $ability + $boost + (self::BLOOM_OFFSET[$q['bloom']] ?? 0.0) + mt_rand(-5, 5) / 100));

                $isCorrect = $q['correct_id'] !== null
                    && ($forceAll || mt_rand(1, 10000) <= (int) round($p * 10000));

                $selected = $isCorrect
                    ? $q['correct_id']
                    : ($q['wrong_ids'] ? $q['wrong_ids'][array_rand($q['wrong_ids'])] : null);

                $answeredAt = $start + intdiv($duration * ($j + 1), $total + 1);

                $answers[] = [
                    'question_id'        => $q['id'],
                    'selected_option_id' => $selected,
                    'is_correct'         => $isCorrect ? 1 : 0,
                    'answered_at'        => $this->ts($answeredAt),
                    'created_at'         => $this->ts($answeredAt),
                    'updated_at'         => $this->ts($answeredAt),
                ];

                $correct += $isCorrect ? 1 : 0;
            }

            if ($abandoned) {
                $score = $passed = $completedTs = null;
                $status = 'in_progress';
            } else {
                $score       = round($correct / $total * 100, 2);
                $passed      = $score >= $quiz['passing_score'] ? 1 : 0;
                $completedTs = $end;
                $status      = 'graded';
            }

            $attempts[] = [
                'user_id'        => $userId,
                'quiz_id'        => $quiz['id'],
                'module_id'      => $moduleId,
                'path_id'        => $pathId,
                'attempt_number' => $n,
                'score'          => $score,
                'is_passed'      => $passed,
                'status'         => $status,
                'start_ts'       => $start,
                'completed_ts'   => $completedTs,
                'last_ts'        => $abandoned ? $start : $end,
                'duration'       => $abandoned ? 0 : $duration,
                'answers'        => $answers,
            ];

            if ($passed === 1) {
                $passedAt = $end;
                break;
            }

            // Belum lulus: peserta biasa bisa menyerah, peserta wajib terus mencoba
            if (! $required && mt_rand(1, 100) <= 30) {
                break;
            }

            $cursor = $end + (mt_rand(1, 100) <= 60 ? mt_rand(2, 30) * 60 : mt_rand(1, 24) * 3600);
        }

        return ['attempts' => $attempts, 'passed_at' => $passedAt];
    }

    /** Waktu seluruh lesson modul tuntas; null kalau belum semua tuntas. */
    private function moduleDoneAt(array $lessonIds, array $doneByLesson, int $enrolledAt): ?int
    {
        if (empty($lessonIds)) {
            return $enrolledAt; // modul tanpa lesson: kuis langsung terbuka
        }

        $latest = 0;
        foreach ($lessonIds as $lessonId) {
            if (! isset($doneByLesson[$lessonId])) {
                return null;
            }
            $latest = max($latest, $doneByLesson[$lessonId]);
        }

        return $latest;
    }

    /** [user_id][lesson_id] => timestamp lesson tuntas. */
    private function loadCompletedLessons(): array
    {
        $done = [];

        $rows = DB::table('learning_histories')
            ->where('status', 'completed')
            ->whereNotNull('completed_at')
            ->get(['user_id', 'lesson_id', 'completed_at']);

        foreach ($rows as $row) {
            $done[(int) $row->user_id][(int) $row->lesson_id] = strtotime($row->completed_at);
        }

        return $done;
    }

    /** [path_id => [module_id => ['quiz_id' => ?int, 'lessons' => [lesson_id, ...]]]] (urut modul). */
    private function loadStructure(array $quizzes): array
    {
        $quizByModule = [];
        foreach ($quizzes as $quiz) {
            $quizByModule[$quiz['module_id']] = $quiz['id'];
        }

        $rows = DB::table('modules as m')
            ->leftJoin('lessons as l', function ($join) {
                $join->on('l.module_id', '=', 'm.id')->where('l.status', '=', 'published');
            })
            ->where('m.status', 'published')
            ->orderBy('m.learning_path_id')
            ->orderBy('m.order_index')
            ->orderBy('m.id')
            ->orderBy('l.order_index')
            ->orderBy('l.id')
            ->get(['m.learning_path_id as path_id', 'm.id as module_id', 'l.id as lesson_id']);

        $structure = [];
        foreach ($rows as $row) {
            $pathId   = (int) $row->path_id;
            $moduleId = (int) $row->module_id;

            $structure[$pathId][$moduleId] ??= [
                'quiz_id' => $quizByModule[$moduleId] ?? null,
                'lessons' => [],
            ];

            if ($row->lesson_id !== null) {
                $structure[$pathId][$moduleId]['lessons'][] = (int) $row->lesson_id;
            }
        }

        return $structure;
    }

    /** Kuis published beserta soal & opsi: [quiz_id => [...]]. Kuis tanpa soal diabaikan. */
    private function loadQuizzes(): array
    {
        $quizzes = DB::table('quizzes')->where('is_published', 1)->orderBy('id')->get()->keyBy('id');

        if ($quizzes->isEmpty()) {
            return [];
        }

        $questions = DB::table('quiz_questions')
            ->whereIn('quiz_id', $quizzes->keys()->all())
            ->orderBy('quiz_id')
            ->orderBy('order_index')
            ->get();

        $options = DB::table('question_options')
            ->whereIn('question_id', $questions->pluck('id')->all())
            ->orderBy('question_id')
            ->orderBy('order_index')
            ->get()
            ->groupBy('question_id');

        $result = [];
        foreach ($questions as $q) {
            $quizId  = (int) $q->quiz_id;
            $choices = $options[$q->id] ?? collect();

            if ($choices->isEmpty()) {
                continue; // soal tanpa opsi tidak bisa dijawab
            }

            $correct = $choices->first(fn ($o) => (int) $o->is_correct === 1);

            $result[$quizId] ??= [
                'id'            => $quizId,
                'module_id'     => (int) $quizzes[$quizId]->module_id,
                'passing_score' => (float) $quizzes[$quizId]->passing_score,
                'time_limit'    => (int) $quizzes[$quizId]->time_limit_minutes,
                'questions'     => [],
            ];

            $result[$quizId]['questions'][] = [
                'id'         => (int) $q->id,
                'bloom'      => $q->bloom_level,
                'correct_id' => $correct ? (int) $correct->id : null,
                'wrong_ids'  => $choices
                    ->reject(fn ($o) => $correct && $o->id === $correct->id)
                    ->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
            ];
        }

        return $result;
    }

    private function ts(int $timestamp): string
    {
        return date('Y-m-d H:i:s', $timestamp);
    }
}
