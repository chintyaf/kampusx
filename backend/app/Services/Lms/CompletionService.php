<?php

namespace App\Services\Lms;

use App\Models\Enrollment;
use App\Models\LearningCompletion;
use App\Models\LearningPath;
use App\Models\Module;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Completion berantai: Lesson → Module → Learning Path.
 * Setiap baris `learning_completions` hanya mengisi SATU kolom target
 * (lesson_id / module_id / learning_path_id), supaya unique index tidak bentrok.
 */
class CompletionService
{
    public const LESSON_XP = 10;

    public function __construct(
        private readonly LearningDataService $learningData,
    ) {}

    /** Idempotent: completion hanya dibuat sekali, setelahnya hanya cek cascade. */
    public function onLessonCompleted(User $user, Module $module, int $lessonId, int $durationSeconds = 0): array
    {
        $completion = LearningCompletion::firstOrCreate(
            ['user_id' => $user->id, 'lesson_id' => $lessonId],
            [
                'completed_at' => now(),
                'metadata'     => ['module_id' => $module->id, 'duration_seconds' => $durationSeconds],
            ]
        );

        $isFirst = $completion->wasRecentlyCreated;

        if ($isFirst && $lesson = $module->lessons()->find($lessonId)) {
            $this->learningData->recordLessonCompleted(
                userId: $user->id,
                lesson: $lesson,
                durationSeconds: $durationSeconds,
                metadata: [
                    'module_id'           => $module->id,
                    'is_first_completion' => true,
                    'xp'                  => self::LESSON_XP,
                ]
            );
        }

        return array_merge($this->checkAndCompleteModule($user, $module), [
            'is_first'  => $isFirst,
            'xp_earned' => $isFirst ? self::LESSON_XP : 0,
        ]);
    }

    /** Modul butuh semua lesson selesai DAN kuis lulus, jadi kuis lulus ikut memicu cek modul. */
    public function onQuizPassed(User $user, Module $module, QuizAttempt $attempt): array
    {
        return $this->checkAndCompleteModule($user, $module);
    }

    /** Syarat: semua lesson published selesai + kuis modul (jika ada) lulus. */
    public function checkAndCompleteModule(User $user, Module $module): array
    {
        $result = ['module_completed' => false, 'path_completed' => false, 'badges_awarded' => []];

        if ($this->isCompleted($user, 'module_id', $module->id)) {
            return array_merge($result, ['module_completed' => true]);
        }

        $lessonIds = $module->lessons()->where('status', 'published')->pluck('id');

        if ($lessonIds->isEmpty() || $this->countCompleted($user, 'lesson_id', $lessonIds) < $lessonIds->count()) {
            return $result;
        }

        $bestScore = null;

        if ($module->quiz) {
            $bestScore = QuizAttempt::where('quiz_id', $module->quiz->id)
                ->where('user_id', $user->id)
                ->where('is_passed', true)
                ->max('score');

            if ($bestScore === null) {
                return $result;
            }
        }

        return DB::transaction(function () use ($user, $module, $lessonIds, $bestScore, $result) {
            $completion = LearningCompletion::firstOrCreate(
                ['user_id' => $user->id, 'module_id' => $module->id],
                [
                    'score'        => $bestScore,
                    'completed_at' => now(),
                    'metadata'     => [
                        'title'            => $module->title,
                        'learning_path_id' => $module->learning_path_id,
                        'lesson_count'     => $lessonIds->count(),
                    ],
                ]
            );

            $result['module_completed'] = true;

            // Sudah dibuat request lain: jangan diproses ulang.
            if (! $completion->wasRecentlyCreated) {
                return $result;
            }

            $this->learningData->recordActivity(
                userId: $user->id,
                activityType: 'module_completed',
                target: $module,
                metadata: ['completion_id' => $completion->id]
            );

            if ($module->learningPath) {
                $result['path_completed'] = $this
                    ->checkAndCompleteLearningPath($user, $module->learningPath, $completion->id)['path_completed'];
            }

            return $result;
        });
    }

    /** Syarat: semua modul published selesai. Enrollment ikut menjadi 'completed'. */
    public function checkAndCompleteLearningPath(User $user, LearningPath $path, ?int $triggerCompletionId = null): array
    {
        if ($this->isCompleted($user, 'learning_path_id', $path->id)) {
            return ['path_completed' => true];
        }

        $moduleIds = $path->modules()->where('status', 'published')->pluck('id');

        if ($moduleIds->isEmpty() || $this->countCompleted($user, 'module_id', $moduleIds) < $moduleIds->count()) {
            return ['path_completed' => false];
        }

        $completion = LearningCompletion::firstOrCreate(
            ['user_id' => $user->id, 'learning_path_id' => $path->id],
            [
                'completed_at' => now(),
                'metadata'     => [
                    'title'                 => $path->title,
                    'module_count'          => $moduleIds->count(),
                    'trigger_completion_id' => $triggerCompletionId,
                ],
            ]
        );

        if ($completion->wasRecentlyCreated) {
            Enrollment::where('user_id', $user->id)
                ->where('learning_path_id', $path->id)
                ->whereNull('completed_at')
                ->update(['status' => 'completed', 'completed_at' => now()]);

            $this->learningData->recordActivity(
                userId: $user->id,
                activityType: 'learning_path_completed',
                target: $path,
                metadata: ['completion_id' => $completion->id]
            );
        }

        return ['path_completed' => true];
    }

    private function isCompleted(User $user, string $column, int $id): bool
    {
        return LearningCompletion::where('user_id', $user->id)->where($column, $id)->exists();
    }

    private function countCompleted(User $user, string $column, $ids): int
    {
        return LearningCompletion::where('user_id', $user->id)->whereIn($column, $ids)->count();
    }
}
