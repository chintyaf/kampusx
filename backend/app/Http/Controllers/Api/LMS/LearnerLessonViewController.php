<?php

namespace App\Http\Controllers\Api\Lms;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\LearningCompletion;
use App\Models\Module;
use App\Services\Lms\CompletionService;
use App\Services\Lms\LearningDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class LearnerLessonViewController extends Controller
{
    public function __construct(
        private readonly LearningDataService $learningData,
        private readonly CompletionService $completion,
    ) {}

    /** GET /lms/member/modules/{moduleId}/lessons */
    public function index(Request $request, int $moduleId): JsonResponse
    {
        $module       = $this->publishedModule($moduleId);
        $lessons      = $this->publishedLessons($module);
        $completedIds = $this->completedLessonIds($request->user()->id, $lessons);
        $quiz         = $module->quiz;

        return response()->json([
            'success' => true,
            'data'    => [
                'module' => $module->only(['id', 'learning_path_id', 'title', 'description']),
                'lessons' => $lessons->map(fn (Lesson $lesson) => [
                    'id'               => $lesson->id,
                    'module_id'        => $lesson->module_id,
                    'title'            => $lesson->title,
                    'type'             => $lesson->type,
                    'duration_minutes' => $lesson->duration_minutes,
                    'order_index'      => $lesson->order_index,
                    'xp'               => CompletionService::LESSON_XP,
                    'is_completed'     => in_array($lesson->id, $completedIds, true),
                ])->values(),
                'completed_lesson_ids' => $completedIds,
                'progress'             => $this->progress($lessons->count(), count($completedIds)),
                'quiz'                 => $quiz ? ['id' => $quiz->id, 'title' => $quiz->title ?? 'Kuis Modul'] : null,
            ],
        ]);
    }

    /** GET /lms/member/modules/{moduleId}/lessons/{lessonId} */
    public function show(Request $request, int $moduleId, int $lessonId): JsonResponse
    {
        $userId  = $request->user()->id;
        $module  = $this->publishedModule($moduleId);
        $lessons = $this->publishedLessons($module);
        $lesson  = $this->findLesson($lessons, $lessonId);

        $this->learningData->recordLessonViewed($userId, $lesson, ['module_id' => $module->id]);

        return response()->json([
            'success' => true,
            'data'    => [
                'id'               => $lesson->id,
                'module_id'        => $lesson->module_id,
                'module_title'     => $module->title,
                'title'            => $lesson->title,
                'type'             => $lesson->type,
                'summary'          => $lesson->summary,
                'content'          => $lesson->content,
                'video_url'        => $lesson->video_url,
                'attachments'      => $lesson->attachments ?? [],
                'duration_minutes' => $lesson->duration_minutes,
                'xp'               => CompletionService::LESSON_XP,
                'order_index'      => $lesson->order_index,
                'is_completed'     => in_array($lesson->id, $this->completedLessonIds($userId, $lessons), true),
            ] + $this->navigation($lessons, $lesson),
        ]);
    }

    /**
     * POST /lms/member/modules/{moduleId}/lessons/{lessonId}/complete
     * Body (opsional): { "duration_seconds": 195 }
     */
    public function complete(Request $request, int $moduleId, int $lessonId): JsonResponse
    {
        $validated = $request->validate([
            'duration_seconds' => ['nullable', 'integer', 'min:0', 'max:86400'],
        ]);

        $user     = $request->user();
        $module   = $this->publishedModule($moduleId);
        $lessons  = $this->publishedLessons($module);
        $lesson   = $this->findLesson($lessons, $lessonId);
        $duration = (int) ($validated['duration_seconds'] ?? 0);

        $result       = $this->completion->onLessonCompleted($user, $module, $lesson->id, $duration);
        $completedIds = $this->completedLessonIds($user->id, $lessons);
        $nav          = $this->navigation($lessons, $lesson);

        $this->learningData->recordLessonCompleted($user->id, $lesson, $duration, ['module_id' => $module->id]);

        return response()->json([
            'success' => true,
            'message' => $result['is_first'] ? 'Lesson selesai.' : 'Lesson sudah pernah diselesaikan.',
            'data'    => [
                'lesson_id'            => $lesson->id,
                'is_first_completion'  => $result['is_first'],
                'xp_earned'            => $result['xp_earned'],
                'duration_seconds'     => $duration,
                'is_last'              => $nav['is_last'],
                'next_lesson_id'       => $nav['next_lesson_id'],
                'completed_lesson_ids' => $completedIds,
                'progress'             => $this->progress($lessons->count(), count($completedIds)),
                'module_completed'     => $result['module_completed'],
                'path_completed'       => $result['path_completed'],
                'badges_awarded'       => $result['badges_awarded'],
            ],
        ]);
    }

    // ---------------- Helpers ----------------

    private function publishedModule(int $moduleId): Module
    {
        return Module::with('quiz')->where('status', 'published')->findOrFail($moduleId);
    }

    private function publishedLessons(Module $module): Collection
    {
        return $module->lessons()->where('status', 'published')->get();
    }

    private function findLesson(Collection $lessons, int $lessonId): Lesson
    {
        $lesson = $lessons->firstWhere('id', $lessonId);

        abort_if(! $lesson, 404, 'Lesson tidak ditemukan.');

        return $lesson;
    }

    private function navigation(Collection $lessons, Lesson $lesson): array
    {
        $index = $lessons->search(fn (Lesson $l) => $l->id === $lesson->id);

        return [
            'is_first'       => $index === 0,
            'is_last'        => $index === $lessons->count() - 1,
            'prev_lesson_id' => $index > 0 ? $lessons[$index - 1]->id : null,
            'next_lesson_id' => $lessons->get($index + 1)?->id,
        ];
    }

    private function completedLessonIds(int $userId, Collection $lessons): array
    {
        return LearningCompletion::where('user_id', $userId)
            ->whereIn('lesson_id', $lessons->pluck('id'))
            ->pluck('lesson_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    private function progress(int $total, int $completed): array
    {
        return [
            'completed' => $completed,
            'total'     => $total,
            'percent'   => $total > 0 ? (int) round($completed / $total * 100) : 0,
        ];
    }
}
