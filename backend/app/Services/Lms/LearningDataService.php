<?php

namespace App\Services\Lms;

use App\Models\LearningActivity;
use App\Models\LearningHistory;
use App\Models\Lesson;
use App\Models\QuizAttempt;
use App\Models\SrlLearningSession;
use App\Models\SrlSessionMaterial;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class LearningDataService
{
    // ------------------------------------------------------------------
    // Low-level
    // ------------------------------------------------------------------

    /** Catat satu baris ke learning_activities. */
    public function recordActivity(
        int $userId,
        string $activityType,
        ?Model $target = null,
        int $durationSeconds = 0,
        array $metadata = [],
        ?CarbonInterface $occurredAt = null
    ): LearningActivity {
        return LearningActivity::create([
            'user_id'          => $userId,
            'activity_type'    => $activityType,
            'target_type'      => $target?->getMorphClass(),
            'target_id'        => $target?->getKey(),
            'metadata'         => $metadata ?: null,
            'occurred_at'      => $occurredAt ?? now(),
            'duration_seconds' => max(0, $durationSeconds),
        ]);
    }

    /**
     * Buat/perbarui learning_histories.
     * Aturan: status tidak turun dari completed, progress tidak mundur,
     * started_at & completed_at hanya diisi sekali, durasi diakumulasi.
     */
    public function trackLessonProgress(
        int $userId,
        int $lessonId,
        string $status = LearningHistory::STATUS_IN_PROGRESS,
        ?float $progress = null,
        int $additionalDurationSeconds = 0
    ): LearningHistory {
        return DB::transaction(function () use ($userId, $lessonId, $status, $progress, $additionalDurationSeconds) {
            $now = now();

            $history = LearningHistory::where('user_id', $userId)
                ->where('lesson_id', $lessonId)
                ->lockForUpdate()
                ->first()
                ?? new LearningHistory(['user_id' => $userId, 'lesson_id' => $lessonId]);

            $history->started_at ??= $now;

            if ($history->status !== LearningHistory::STATUS_COMPLETED) {
                $history->status = $status;
            }

            if ($status === LearningHistory::STATUS_COMPLETED) {
                $history->progress     = 100;
                $history->completed_at ??= $now;
            } elseif ($progress !== null) {
                $history->progress = max((float) $history->progress, min(100, max(0, $progress)));
            }

            $history->duration_seconds = (int) $history->duration_seconds + max(0, $additionalDurationSeconds);
            $history->last_accessed_at = $now;
            $history->save();

            return $history;
        });
    }

    /** Catat materi ke sesi SRL yang sedang berjalan (kalau ada). */
    public function trackActiveSrlMaterial(
        int $userId,
        Model $target,
        string $activityType = 'viewed',
        int $durationSeconds = 0,
        bool $isCompleted = false,
        array $metadata = []
    ): ?SrlSessionMaterial {
        return SrlLearningSession::where('user_id', $userId)
            ->inProgress()
            ->latest('id')
            ->first()
            ?->trackMaterial(
                target: $target,
                activityType: $activityType,
                additionalSeconds: $durationSeconds,
                isCompleted: $isCompleted,
                metadata: $metadata
            );
    }

    // ------------------------------------------------------------------
    // Lesson
    // ------------------------------------------------------------------

    /** Learner membuka lesson. */
    public function recordLessonViewed(int $userId, Lesson $lesson, array $metadata = []): LearningHistory
    {
        $history = $this->trackLessonProgress($userId, $lesson->id);

        // Log activity hanya saat pertama kali dibuka, supaya refresh tidak membanjiri tabel.
        if ($history->wasRecentlyCreated) {
            $this->recordActivity($userId, 'lesson_viewed', $lesson, metadata: $metadata);
        }

        $this->trackActiveSrlMaterial($userId, $lesson, 'viewed', metadata: $metadata);

        return $history;
    }

    /** Learner menyelesaikan lesson. */
    public function recordLessonCompleted(
        int $userId,
        Lesson $lesson,
        int $durationSeconds = 0,
        array $metadata = []
    ): LearningHistory {
        $history = $this->trackLessonProgress(
            $userId,
            $lesson->id,
            LearningHistory::STATUS_COMPLETED,
            100,
            $durationSeconds
        );

        $this->recordActivity($userId, 'lesson_completed', $lesson, $durationSeconds, $metadata);
        $this->trackActiveSrlMaterial($userId, $lesson, 'completed', $durationSeconds, true, $metadata);

        return $history;
    }

    // ------------------------------------------------------------------
    // Quiz
    // ------------------------------------------------------------------

    public function recordQuizStarted(int $userId, QuizAttempt $attempt, array $metadata = []): LearningActivity
    {
        $target = $this->quizTarget($attempt);
        $meta   = $this->quizMetadata($attempt, $metadata);

        $activity = $this->recordActivity(
            $userId, 'quiz_started', $target,
            metadata: $meta,
            occurredAt: $attempt->started_at
        );

        $this->trackActiveSrlMaterial($userId, $target, 'quiz_started', metadata: $meta);

        return $activity;
    }

    public function recordQuizSubmitted(int $userId, QuizAttempt $attempt, array $metadata = []): LearningActivity
    {
        $target   = $this->quizTarget($attempt);
        $duration = ($attempt->started_at && $attempt->completed_at)
            ? (int) max(0, $attempt->started_at->diffInSeconds($attempt->completed_at))
            : 0;

        $meta = $this->quizMetadata($attempt, $metadata) + [
            'score'     => $attempt->score !== null ? (float) $attempt->score : null,
            'is_passed' => (bool) $attempt->is_passed,
        ];

        $activity = $this->recordActivity(
            $userId, 'quiz_submitted', $target, $duration, $meta,
            occurredAt: $attempt->completed_at
        );

        $this->trackActiveSrlMaterial(
            $userId, $target, 'quiz_attempted', $duration, (bool) $attempt->is_passed, $meta
        );

        return $activity;
    }

    // ------------------------------------------------------------------
    // SRL
    // ------------------------------------------------------------------

    /** Catat aktivitas sesi SRL. Kalau target Lesson, learning_histories ikut diperbarui. */
    public function recordSrlSessionActivity(
        int $userId,
        SrlLearningSession $session,
        string $activityType,
        ?Model $target = null,
        int $durationSeconds = 0,
        array $metadata = []
    ): LearningActivity {
        if ($target instanceof Lesson) {
            $done = (bool) ($metadata['is_completed'] ?? false);

            $this->trackLessonProgress(
                $userId,
                $target->id,
                $done ? LearningHistory::STATUS_COMPLETED : LearningHistory::STATUS_IN_PROGRESS,
                $done ? 100 : null,
                $durationSeconds
            );
        }

        return $this->recordActivity(
            $userId,
            $activityType,
            $target ?? $session,
            $durationSeconds,
            ['srl_session_id' => $session->id] + $metadata
        );
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    private function quizTarget(QuizAttempt $attempt): Model
    {
        return $attempt->relationLoaded('quiz') && $attempt->quiz ? $attempt->quiz : $attempt;
    }

    private function quizMetadata(QuizAttempt $attempt, array $extra): array
    {
        return $extra + [
            'quiz_id'        => $attempt->quiz_id,
            'attempt_id'     => $attempt->id,
            'attempt_number' => $attempt->attempt_number,
        ];
    }
}
