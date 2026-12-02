<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Seeder data penyelesaian (completion) LMS KampusX.
 *
 * Mengisi tabel:
 *  - enrollments
 *  - learning_histories      (progres per lesson)
 *  - learning_completions    (baris lesson / module / path, dipisah karena unique key)
 *  - quiz_attempts + quiz_answers
 *  - lms_user_badges
 *  - lms_user_certificates
 *  - learning_activities
 *
 * Prasyarat: UserSeeder + LMS content seeder (learning_paths, modules,
 * lessons, quizzes, quiz_questions, question_options) sudah dijalankan.
 *
 * Aturan completion & badge:
 *  - Module selesai  = semua lesson di module itu selesai  -> badge module (lms_module_{id}).
 *  - Path selesai    = semua module selesai               -> completion path + sertifikat.
 *  - Kuis tetap disimulasikan setelah lesson terakhir, tetapi bukan syarat completion.
 *
 * Seeder ini sudah mengisi lms_user_badges & lms_user_certificates, jadi
 * LMSAchievementSeeder terpisah tidak diperlukan (jangan dijalankan bersamaan).
 *
 * Aman dijalankan ulang: enrollment (user, path) yang sudah ada dilewati.
 * Hasilnya deterministik (mt_srand) supaya data demo selalu sama.
 */
class LMSCompletionSeeder extends Seeder
{
    /** Ubah ke false bila tidak ingin mengisi learning_activities. */
    private const SEED_ACTIVITIES = true;

    private const SHOWCASE_EMAIL = 'part@kampusx.com';

    private const RANDOM_SEED = 2026;

    private Carbon $now;

    /** @var array<int, array> struktur path => modules => lessons/quiz/questions */
    private array $structure = [];

    /** @var array<string, array> kandidat badge per user (kode => data) */
    private array $badgeCandidates = [];

    /** @var array<int, array> buffer learning_activities per enrollment */
    private array $activityRows = [];

    public function run(): void
    {
        mt_srand(self::RANDOM_SEED);
        $this->now = Carbon::now();

        $this->loadStructure();

        if (empty($this->structure)) {
            $this->command?->warn('Konten LMS belum ada (learning_paths/modules/lessons). Seeder dilewati.');
            return;
        }

        $userIds = DB::table('users')
            ->where('role', 'participant')
            ->where('status', 'active')
            ->orderBy('id')
            ->pluck('id')
            ->all();

        if (empty($userIds)) {
            $this->command?->warn('Tidak ada user participant. Seeder dilewati.');
            return;
        }

        $showcaseId = DB::table('users')->where('email', self::SHOWCASE_EMAIL)->value('id');
        $pathIds = array_keys($this->structure);

        $stats = ['enrollments' => 0, 'completed' => 0, 'certificates' => 0];

        DB::transaction(function () use ($userIds, $showcaseId, $pathIds, &$stats) {
            foreach ($userIds as $userId) {
                $this->badgeCandidates = [];
                $ability = mt_rand(55, 95) / 100; // kemampuan menjawab kuis user ini

                foreach ($this->planFor((int) $userId, (int) $showcaseId, $pathIds) as $pathId => $scenario) {
                    $result = $this->seedEnrollment((int) $userId, $this->structure[$pathId], $scenario, $ability);

                    if ($result !== null) {
                        $stats['enrollments']++;
                        $stats['completed'] += $result['completed'] ? 1 : 0;
                        $stats['certificates'] += $result['certificate'] ? 1 : 0;
                    }
                }

                $this->flushBadges((int) $userId);
            }
        });

        $this->command?->info(sprintf(
            'LMSCompletionSeeder selesai: %d enrollment (%d path selesai, %d sertifikat).',
            $stats['enrollments'],
            $stats['completed'],
            $stats['certificates']
        ));
    }

    // ---------------------------------------------------------------------
    // Memuat struktur konten
    // ---------------------------------------------------------------------

    private function loadStructure(): void
    {
        $paths = DB::table('learning_paths')->where('status', 'published')->orderBy('id')->get();
        $modules = DB::table('modules')->where('status', 'published')
            ->orderBy('learning_path_id')->orderBy('order_index')->get()->groupBy('learning_path_id');
        $lessons = DB::table('lessons')->where('status', 'published')
            ->orderBy('module_id')->orderBy('order_index')->get()->groupBy('module_id');
        $quizzes = DB::table('quizzes')->where('is_published', 1)->get()->keyBy('module_id');
        $questions = DB::table('quiz_questions')->orderBy('quiz_id')->orderBy('order_index')->get()->groupBy('quiz_id');
        $options = DB::table('question_options')->orderBy('question_id')->orderBy('order_index')->get()->groupBy('question_id');

        foreach ($paths as $path) {
            $moduleList = [];

            foreach ($modules->get($path->id, collect()) as $module) {
                $moduleLessons = $lessons->get($module->id, collect())->values()->all();
                if (empty($moduleLessons)) {
                    continue;
                }

                $quiz = $quizzes->get($module->id);
                $quizQuestions = [];

                if ($quiz) {
                    foreach ($questions->get($quiz->id, collect()) as $q) {
                        $quizQuestions[] = [
                            'id' => $q->id,
                            'options' => $options->get($q->id, collect())->values()->all(),
                        ];
                    }
                }

                $moduleList[] = [
                    'id' => $module->id,
                    'title' => $module->title,
                    'lessons' => $moduleLessons,
                    'quiz' => $quiz,
                    'questions' => $quizQuestions,
                ];
            }

            if (empty($moduleList)) {
                continue;
            }

            $this->structure[$path->id] = [
                'id' => $path->id,
                'title' => $path->title,
                'published_at' => $path->published_at ?? $path->created_at,
                'modules' => $moduleList,
            ];
        }
    }

    // ---------------------------------------------------------------------
    // Rencana skenario per user
    // ---------------------------------------------------------------------

    /**
     * @return array<int, string> [pathId => scenario]
     */
    private function planFor(int $userId, int $showcaseId, array $pathIds): array
    {
        // User showcase (Participant KampusX): 2 path selesai + 1 sedang berjalan,
        // supaya halaman sertifikat, badge, dan progres semuanya terisi.
        if ($showcaseId && $userId === $showcaseId) {
            $plan = [];
            foreach ([1 => 'completed', 2 => 'completed', 3 => 'in_progress'] as $id => $scenario) {
                if (in_array($id, $pathIds, true)) {
                    $plan[$id] = $scenario;
                }
            }
            if (! empty($plan)) {
                return $plan;
            }
        }

        $r = mt_rand(1, 100);
        $count = $r <= 45 ? 1 : ($r <= 85 ? 2 : 3);
        $count = min($count, count($pathIds));

        $ids = $pathIds;
        for ($i = count($ids) - 1; $i > 0; $i--) {
            $j = mt_rand(0, $i);
            [$ids[$i], $ids[$j]] = [$ids[$j], $ids[$i]];
        }

        $plan = [];
        foreach (array_slice($ids, 0, $count) as $id) {
            $plan[$id] = $this->pickScenario();
        }

        return $plan;
    }

    private function pickScenario(): string
    {
        $r = mt_rand(1, 100);

        return match (true) {
            $r <= 25 => 'completed',
            $r <= 70 => 'in_progress',
            $r <= 85 => 'started',
            default => 'dropped',
        };
    }

    // ---------------------------------------------------------------------
    // Simulasi satu enrollment
    // ---------------------------------------------------------------------

    private function seedEnrollment(int $userId, array $path, string $scenario, float $ability): ?array
    {
        $pathId = $path['id'];

        $exists = DB::table('enrollments')
            ->where('user_id', $userId)
            ->where('learning_path_id', $pathId)
            ->exists();

        if ($exists) {
            return null;
        }

        $flat = [];
        foreach ($path['modules'] as $mi => $module) {
            foreach ($module['lessons'] as $li => $lesson) {
                $flat[] = [$mi, $li, $lesson];
            }
        }

        $total = count($flat);
        if ($total === 0) {
            return null;
        }

        $doneTarget = match ($scenario) {
            'completed' => $total,
            'in_progress' => mt_rand(min(2, max(0, $total - 1)), max(0, $total - 1)),
            'started' => mt_rand(0, 1),
            default => mt_rand(1, min(4, $total)), // dropped
        };
        $doneTarget = min($doneTarget, $total);

        // Waktu mulai enroll
        $earliest = Carbon::parse($path['published_at'])->addHour();
        $floor = $this->now->copy()->subDays(10);
        if ($earliest->lessThan($floor)) {
            $earliest = $floor;
        }

        $latest = $this->now->copy()->subHours($scenario === 'completed' ? 26 : 2);
        if ($latest->lessThanOrEqualTo($earliest)) {
            $latest = $earliest->copy()->addHour();
        }

        $span = max(0, $latest->timestamp - $earliest->timestamp);
        $enrolledAt = $earliest->copy()->addSeconds(mt_rand(0, $span));
        $cursor = $enrolledAt->copy();

        $this->activityRows = [];
        $moduleScores = [];
        $totalXp = 0;
        $lastModuleCompletedAt = null;

        // ---- Lesson yang sudah selesai ----
        for ($i = 0; $i < $doneTarget; $i++) {
            [$mi, $li, $lesson] = $flat[$i];
            $module = $path['modules'][$mi];

            $startedAt = $this->cap($cursor->copy()->addMinutes($i === 0 ? mt_rand(5, 60) : mt_rand(20, 120)));
            $durationSec = max(60, (int) round(((int) $lesson->duration_minutes) * 60 * mt_rand(80, 130) / 100));
            $completedAt = $this->cap($startedAt->copy()->addSeconds($durationSec));

            DB::table('learning_histories')->insert([
                'user_id' => $userId,
                'lesson_id' => $lesson->id,
                'status' => 'completed',
                'progress' => 100.00,
                'duration_seconds' => $durationSec,
                'started_at' => $startedAt,
                'last_accessed_at' => $completedAt,
                'completed_at' => $completedAt,
                'created_at' => $startedAt,
                'updated_at' => $completedAt,
            ]);

            // Baris completion level lesson: hanya lesson_id yang terisi
            // (module_id / learning_path_id dibiarkan NULL karena unique key).
            DB::table('learning_completions')->insert([
                'user_id' => $userId,
                'lesson_id' => $lesson->id,
                'module_id' => null,
                'learning_path_id' => null,
                'score' => $lesson->type === 'practice' ? mt_rand(7500, 10000) / 100 : null,
                'metadata' => $this->json([
                    'xp' => (int) $lesson->xp,
                    'lesson_type' => $lesson->type,
                    'duration_seconds' => $durationSec,
                ]),
                'completed_at' => $completedAt,
                'created_at' => $completedAt,
                'updated_at' => $completedAt,
            ]);

            $totalXp += (int) $lesson->xp;
            $cursor = $completedAt;

            $this->activity($userId, 'lesson_completed', 'lesson', $lesson->id, $completedAt, $durationSec, [
                'learning_path_id' => $pathId,
                'module_id' => $module['id'],
                'xp' => (int) $lesson->xp,
            ]);

            // Semua lesson di module selesai -> module completion + badge module.
            // Kuis disimulasikan setelahnya (bukan syarat completion).
            if ($li === count($module['lessons']) - 1) {
                $moduleDoneAt = $completedAt->copy();

                $quiz = $this->runQuiz($userId, $module, $ability, $cursor);
                $cursor = $quiz['completed_at'];

                $moduleCompletionId = DB::table('learning_completions')->insertGetId([
                    'user_id' => $userId,
                    'lesson_id' => null,
                    'module_id' => $module['id'],
                    'learning_path_id' => null,
                    'score' => $quiz['score'],
                    'metadata' => $this->json([
                        'quiz_id' => $quiz['quiz_id'],
                        'quiz_attempts' => $quiz['attempts'],
                        'lessons_completed' => count($module['lessons']),
                    ]),
                    'completed_at' => $moduleDoneAt,
                    'created_at' => $moduleDoneAt,
                    'updated_at' => $moduleDoneAt,
                ]);

                if ($quiz['score'] !== null) {
                    $moduleScores[] = $quiz['score'];
                }

                $this->activity($userId, 'module_completed', 'module', $module['id'], $moduleDoneAt, 0, [
                    'learning_path_id' => $pathId,
                    'score' => $quiz['score'],
                ]);

                $this->awardBadge(
                    'lms_module_' . $module['id'],
                    'Modul Tuntas: ' . $module['title'],
                    'Menyelesaikan seluruh lesson pada modul "' . $module['title'] . '".',
                    $moduleDoneAt,
                    $moduleCompletionId
                );

                $lastModuleCompletedAt = $cursor->copy();
            }
        }

        // ---- Lesson yang sedang dikerjakan (belum selesai) ----
        if ($doneTarget < $total) {
            [, , $lesson] = $flat[$doneTarget];

            $startedAt = $this->cap($cursor->copy()->addMinutes(mt_rand(10, 180)));
            $progress = mt_rand(10, 80);
            $spent = (int) round(((int) $lesson->duration_minutes) * 60 * $progress / 100);
            $accessedAt = $this->cap($startedAt->copy()->addSeconds($spent));

            DB::table('learning_histories')->insert([
                'user_id' => $userId,
                'lesson_id' => $lesson->id,
                'status' => 'in_progress',
                'progress' => $progress,
                'duration_seconds' => $spent,
                'started_at' => $startedAt,
                'last_accessed_at' => $accessedAt,
                'completed_at' => null,
                'created_at' => $startedAt,
                'updated_at' => $accessedAt,
            ]);

            $cursor = $accessedAt;
        }

        // ---- Semua module selesai -> path selesai: completion level path + sertifikat ----
        $isCompleted = $doneTarget === $total;
        $hasCertificate = false;
        $pathCompletedAt = null;

        if ($isCompleted) {
            $pathCompletedAt = $this->cap(($lastModuleCompletedAt ?? $cursor)->copy()->addMinutes(mt_rand(1, 3)));
            $cursor = $pathCompletedAt;

            $avgScore = ! empty($moduleScores)
                ? round(array_sum($moduleScores) / count($moduleScores), 2)
                : null;

            $pathCompletionId = DB::table('learning_completions')->insertGetId([
                'user_id' => $userId,
                'lesson_id' => null,
                'module_id' => null,
                'learning_path_id' => $pathId,
                'score' => $avgScore,
                'metadata' => $this->json([
                    'modules_completed' => count($path['modules']),
                    'lessons_completed' => $total,
                    'total_xp' => $totalXp,
                ]),
                'completed_at' => $pathCompletedAt,
                'created_at' => $pathCompletedAt,
                'updated_at' => $pathCompletedAt,
            ]);

            $this->activity($userId, 'path_completed', 'learning_path', $pathId, $pathCompletedAt, 0, [
                'score' => $avgScore,
                'total_xp' => $totalXp,
            ]);

            $issuedAt = $pathCompletedAt->copy()->addMinute();
            $issuedAt = $this->cap($issuedAt);

            DB::table('lms_user_certificates')->insert([
                'user_id' => $userId,
                'learning_path_id' => $pathId,
                'completion_id' => $pathCompletionId,
                'certificate_number' => sprintf('KXLMS-%s-%03d-%04d', $issuedAt->format('Ymd'), $pathId, $userId),
                'title' => 'Sertifikat Penyelesaian: ' . $path['title'],
                'description' => 'Diberikan atas penyelesaian seluruh modul dan kuis pada learning path "' . $path['title'] . '".',
                'file_path' => null,
                'issued_at' => $issuedAt,
                'status' => 'issued',
                'external_credential_id' => null,
                'external_response' => null,
                'created_at' => $issuedAt,
                'updated_at' => $issuedAt,
            ]);

            $hasCertificate = true;
        }

        // ---- Enrollment ----
        $status = match ($scenario) {
            'completed' => 'completed',
            'dropped' => 'dropped',
            default => 'active',
        };

        DB::table('enrollments')->insert([
            'user_id' => $userId,
            'learning_path_id' => $pathId,
            'status' => $status,
            'enrolled_at' => $enrolledAt,
            'completed_at' => $pathCompletedAt,
            'last_accessed_at' => $cursor,
            'created_at' => $enrolledAt,
            'updated_at' => $cursor,
        ]);

        if (self::SEED_ACTIVITIES && ! empty($this->activityRows)) {
            foreach (array_chunk($this->activityRows, 200) as $chunk) {
                DB::table('learning_activities')->insert($chunk);
            }
        }

        return ['completed' => $isCompleted, 'certificate' => $hasCertificate];
    }

    // ---------------------------------------------------------------------
    // Kuis
    // ---------------------------------------------------------------------

    /**
     * Simulasikan percobaan kuis sampai lulus (maks. 3 kali; percobaan ke-3 dijamin lulus).
     *
     * @return array{score: ?float, completed_at: Carbon, attempts: int, quiz_id: ?int}
     */
    private function runQuiz(int $userId, array $module, float $ability, Carbon $after): array
    {
        $quiz = $module['quiz'];
        $questions = $module['questions'];

        if (! $quiz || empty($questions)) {
            return ['score' => null, 'completed_at' => $after->copy(), 'attempts' => 0, 'quiz_id' => null];
        }

        $passing = (float) $quiz->passing_score;
        $cursor = $after->copy();
        $finalScore = 0.0;
        $attemptsDone = 0;

        for ($n = 1; $n <= 3; $n++) {
            $p = $n === 3 ? 1.0 : min(0.97, $ability + 0.12 * ($n - 1));

            $startedAt = $this->cap($cursor->copy()->addMinutes(mt_rand(2, 15)));
            $durationSec = mt_rand(150, 540);
            $completedAt = $this->cap($startedAt->copy()->addSeconds($durationSec));

            $answers = [];
            $correct = 0;
            $count = count($questions);

            foreach ($questions as $idx => $question) {
                $options = $question['options'];
                if (empty($options)) {
                    continue;
                }

                $right = null;
                $wrong = [];
                foreach ($options as $opt) {
                    if ((int) $opt->is_correct === 1) {
                        $right = $opt;
                    } else {
                        $wrong[] = $opt;
                    }
                }

                $isCorrect = (mt_rand(1, 1000) / 1000) <= $p && $right !== null;
                $picked = $isCorrect
                    ? $right
                    : (! empty($wrong) ? $wrong[mt_rand(0, count($wrong) - 1)] : $options[0]);

                if ($isCorrect) {
                    $correct++;
                }

                $answeredAt = $startedAt->copy()->addSeconds((int) round($durationSec * ($idx + 1) / $count));

                $answers[] = [
                    'question_id' => $question['id'],
                    'selected_option_id' => $picked->id,
                    'answer_text' => null,
                    'is_correct' => $isCorrect ? 1 : 0,
                    'answered_at' => $this->cap($answeredAt),
                    'created_at' => $completedAt,
                    'updated_at' => $completedAt,
                ];
            }

            $score = $count > 0 ? round($correct / $count * 100, 2) : 0.0;
            $passed = $score >= $passing;

            $attemptId = DB::table('quiz_attempts')->insertGetId([
                'user_id' => $userId,
                'quiz_id' => $quiz->id,
                'attempt_number' => $n,
                'score' => $score,
                'is_passed' => $passed ? 1 : 0,
                'started_at' => $startedAt,
                'completed_at' => $completedAt,
                'status' => 'graded',
                'created_at' => $startedAt,
                'updated_at' => $completedAt,
            ]);

            foreach ($answers as &$row) {
                $row['attempt_id'] = $attemptId;
            }
            unset($row);

            if (! empty($answers)) {
                DB::table('quiz_answers')->insert($answers);
            }

            $this->activity($userId, 'quiz_completed', 'quiz', $quiz->id, $completedAt, $durationSec, [
                'attempt_id' => $attemptId,
                'attempt_number' => $n,
                'score' => $score,
                'is_passed' => $passed,
            ]);

            $cursor = $completedAt;
            $finalScore = $score;
            $attemptsDone = $n;

            if ($passed) {
                break;
            }
        }

        return [
            'score' => $finalScore,
            'completed_at' => $cursor,
            'attempts' => $attemptsDone,
            'quiz_id' => (int) $quiz->id,
        ];
    }

    // ---------------------------------------------------------------------
    // Badge & helper
    // ---------------------------------------------------------------------

    /**
     * Simpan kandidat badge; bila kode sama muncul lagi, ambil yang paling awal
     * (badge "pertama" harus menunjuk ke completion paling awal milik user).
     */
    private function awardBadge(string $code, string $name, string $description, Carbon $at, ?int $completionId): void
    {
        if (isset($this->badgeCandidates[$code]) && $this->badgeCandidates[$code]['awarded_at']->lessThanOrEqualTo($at)) {
            return;
        }

        $this->badgeCandidates[$code] = [
            'completion_id' => $completionId,
            'name' => $name,
            'description' => $description,
            'awarded_at' => $at->copy(),
        ];
    }

    private function flushBadges(int $userId): void
    {
        foreach ($this->badgeCandidates as $code => $badge) {
            DB::table('lms_user_badges')->insertOrIgnore([
                'user_id' => $userId,
                'completion_id' => $badge['completion_id'],
                'badge_code' => $code,
                'name' => $badge['name'],
                'description' => $badge['description'],
                'icon' => null,
                'awarded_at' => $badge['awarded_at'],
                'created_at' => $badge['awarded_at'],
                'updated_at' => $badge['awarded_at'],
            ]);
        }

        $this->badgeCandidates = [];
    }

    private function activity(int $userId, string $type, string $targetType, int $targetId, Carbon $at, int $duration, array $meta): void
    {
        if (! self::SEED_ACTIVITIES) {
            return;
        }

        $this->activityRows[] = [
            'user_id' => $userId,
            'activity_type' => $type,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'metadata' => $this->json($meta),
            'occurred_at' => $at,
            'duration_seconds' => max(0, $duration),
            'created_at' => $at,
            'updated_at' => $at,
        ];
    }

    /** Pastikan waktu tidak melewati "sekarang". */
    private function cap(Carbon $time): Carbon
    {
        return $time->greaterThan($this->now) ? $this->now->copy() : $time;
    }

    private function json(array $data): string
    {
        return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
