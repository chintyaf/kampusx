<?php

namespace App\Http\Controllers\Api\Lms;

use App\Http\Controllers\Controller;
use App\Models\LearningPath;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\Quiz;
use App\Models\QuizOption;
use App\Models\QuizQuestion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AiModuleGeneratorController extends Controller
{
    /**
     * POST /api/lms/organizer/learning-paths/{id}/ai-publish
     * Menyimpan hasil generate modul AI (modul, lesson, dan kuis) ke Learning Path.
     */
    public function publish(Request $request, string $id): JsonResponse
    {
        $path = LearningPath::findOrFail($id);
        $user = $request->user();

        if ($user->role !== 'admin' && (int) $path->created_by !== (int) $user->id) {
            return response()->json([
                'success' => false,
                'message' => 'Anda tidak memiliki akses ke learning path ini.',
            ], 403);
        }

        $validated = $request->validate([
            'status'                         => ['required', Rule::in(['draft', 'published'])],
            'modules'                        => ['required', 'array', 'min:1'],
            'modules.*.title'                => ['required', 'string', 'max:255'],
            'modules.*.description'          => ['nullable', 'string'],
            'modules.*.difficulty_level'     => ['nullable', Rule::in(['beginner', 'intermediate', 'advanced'])],
            'modules.*.lessons'              => ['nullable', 'array'],
            'modules.*.lessons.*.title'      => ['required', 'string', 'max:255'],
            'modules.*.lessons.*.content'    => ['nullable', 'string'],
            'modules.*.lessons.*.summary'    => ['nullable', 'string'],
            'modules.*.lessons.*.learningObjectives' => ['nullable', 'string'],
            'modules.*.quiz'                 => ['nullable', 'array'],
            'modules.*.quiz.passingScore'    => ['nullable', 'integer', 'min:0', 'max:100'],
            'modules.*.quiz.questions'       => ['nullable', 'array'],
            'modules.*.quiz.questions.*.question'      => ['required_with:modules.*.quiz.questions', 'string'],
            'modules.*.quiz.questions.*.options'       => ['required_with:modules.*.quiz.questions', 'array', 'min:2'],
            'modules.*.quiz.questions.*.correctAnswer' => ['required_with:modules.*.quiz.questions', 'integer', 'min:0'],
            'modules.*.quiz.questions.*.explanation'   => ['nullable', 'string'],
        ]);

        $targetStatus = $validated['status'];
        $startOrder = (int) ($path->modules()->max('order_index') ?? 0) + 1;
        $createdModules = [];

        DB::transaction(function () use ($path, $validated, $targetStatus, $startOrder, &$createdModules) {
            foreach ($validated['modules'] as $mIdx => $modData) {
                $module = Module::create([
                    'learning_path_id' => $path->id,
                    'title'            => $modData['title'],
                    'description'      => $modData['description'] ?? null,
                    'difficulty_level' => $modData['difficulty_level'] ?? 'intermediate',
                    'order_index'      => $startOrder + $mIdx,
                    'status'           => $targetStatus,
                ]);

                foreach ($modData['lessons'] ?? [] as $lIdx => $lessonData) {
                    Lesson::create([
                        'module_id'        => $module->id,
                        'title'            => $lessonData['title'],
                        'type'             => 'article',
                        'content'          => $lessonData['content'] ?? '',
                        'summary'          => $lessonData['summary'] ?? ($lessonData['learningObjectives'] ?? null),
                        'duration_minutes' => 10,
                        'order_index'      => $lIdx + 1,
                        'status'           => $targetStatus,
                    ]);
                }

                $quizData = $modData['quiz'] ?? null;
                $questions = $quizData['questions'] ?? [];
                if (!empty($questions)) {
                    $quiz = Quiz::create([
                        'module_id'     => $module->id,
                        'title'         => 'Kuis: ' . $module->title,
                        'passing_score' => (int) ($quizData['passingScore'] ?? 70),
                    ]);

                    foreach ($questions as $qIdx => $qData) {
                        $question = QuizQuestion::create([
                            'quiz_id'       => $quiz->id,
                            'question_text' => $qData['question'],
                            'explanation'   => $qData['explanation'] ?? null,
                            'order_index'   => $qIdx + 1,
                        ]);

                        $correctIdx = (int) ($qData['correctAnswer'] ?? 0);
                        foreach ($qData['options'] as $oIdx => $optText) {
                            QuizOption::create([
                                'question_id'  => $question->id,
                                'option_label' => chr(65 + $oIdx),
                                'option_text'  => (string) $optText,
                                'is_correct'   => $oIdx === $correctIdx,
                                'order_index'  => $oIdx + 1,
                            ]);
                        }
                    }
                }

                $createdModules[] = $module->load(['lessons', 'quizzes']);
            }
        });

        return response()->json([
            'success' => true,
            'message' => $targetStatus === 'published'
                ? 'Modul AI berhasil dipublikasikan ke Learning Path.'
                : 'Modul AI berhasil disimpan sebagai draft.',
            'data' => $createdModules,
        ], 201);
    }
}
