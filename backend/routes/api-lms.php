
<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Api\Lms\{
    AiModuleGeneratorController,
    LearningPathController,
    ModuleController,
    LessonController,
    QuizController,
    LessonSkillController,
    EnrollmentController,
    LearningActivityController,
    ReadinessPredictionController,
    RecommendationController,
    ExploreLmsController,
    PublicLearningPathController,
    LearnerLearningPathController,
    LearningDashboardController,
    CredentialApiController,
    LearnerLessonViewController,
    LearnerQuizController,
    LearnerQuizResultController,
    LearnerBadgeController,
    LmsBookmarkController,
    LmsCheckoutController,
    SrlLearningSessionController,
    JobMatchingController
};
use App\Http\Controllers\Api\GenAI\DocumentChunkController;

// ==================================================
// GenAI
// ==================================================

Route::prefix('genai')->group(function () {
    Route::post('documents/chunks', [DocumentChunkController::class, 'store']);
});

// ==================================================
// LMS Microlearning
// ==================================================

Route::prefix('lms')->group(function () {

    // Public: Guest & Member
    Route::get('explore', [ExploreLmsController::class, 'index']);

    Route::prefix('public')->group(function () {
        Route::get('learning-paths/{id}', [PublicLearningPathController::class, 'show']);
        Route::get('learning-paths/{id}/content', [PublicLearningPathController::class, 'content']);
        Route::get('learning-paths/{id}/lessons/{lessonId}', [PublicLearningPathController::class, 'lesson']);
    });

    // Organizer
    Route::middleware(['auth:sanctum', 'role:organizer,admin'])
        ->prefix('organizer')
        ->group(function () {

            Route::apiResource('learning-paths', LearningPathController::class)
                ->except(['index', 'update']);

            Route::get('learning-paths', [LearningPathController::class, 'organizerIndex']);
            Route::post('learning-paths/{id}/update', [LearningPathController::class, 'update']);
            Route::post('learning-paths/{id}/ai-publish', [AiModuleGeneratorController::class, 'publish']);

            Route::apiResource('modules', ModuleController::class);
            Route::apiResource('lessons', LessonController::class);
            Route::apiResource('quiz', QuizController::class);
            Route::apiResource('lesson-skills', LessonSkillController::class);
        });

    // Bookmarks: Authentication Required
    Route::middleware('auth:sanctum')
        ->prefix('bookmarks')
        ->group(function () {
            Route::get('/', [LmsBookmarkController::class, 'index']);
            Route::post('/', [LmsBookmarkController::class, 'store']);
            Route::delete('{type}/{id}', [LmsBookmarkController::class, 'destroy']);
        });

    // Member: Authentication Required
    Route::middleware('auth:sanctum')
        ->prefix('member')
        ->group(function () {

            // Dashboard
            Route::get('dashboard', [LearningDashboardController::class, 'index']);
            Route::get('achievements', [LearnerLearningPathController::class, 'myAchievements']);

            // Learning Paths
            Route::get('learning-paths/{id}', [LearnerLearningPathController::class, 'show']);
            Route::get('learning-paths/{id}/progress', [LearnerLearningPathController::class, 'progress']);
            Route::get('learning-paths/{id}/achievements', [LearnerLearningPathController::class, 'achievements']);
            Route::post('learning-paths/{id}/checkout', [LmsCheckoutController::class, 'checkout']);
            Route::get('orders/{orderId}/status', [LmsCheckoutController::class, 'status']);
            Route::post('learning-paths/{id}/send-credential', [CredentialApiController::class, 'sendCredential']);

            // Lesson Completion
            Route::post('lessons/{lessonId}/complete', [LearnerLearningPathController::class, 'completeLesson']);

            // Learning Activities & Recommendations
            Route::apiResource('enrollments', EnrollmentController::class);
            Route::apiResource('learning-activities', LearningActivityController::class);
            Route::apiResource('readiness-predictions', ReadinessPredictionController::class);
            Route::apiResource('recommendations', RecommendationController::class);

            // Self-Regulated Learning (SRL)
            Route::prefix('srl-sessions')->group(function () {
                Route::get('active', [SrlLearningSessionController::class, 'active']);
                Route::post('/', [SrlLearningSessionController::class, 'store']);
                Route::patch('{srlLearningSession}/start', [SrlLearningSessionController::class, 'start']);
                Route::patch('{srlLearningSession}/progress', [SrlLearningSessionController::class, 'syncProgress']);
                Route::post('{srlLearningSession}/materials', [SrlLearningSessionController::class, 'trackMaterial']);
                Route::patch('{srlLearningSession}/reflect', [SrlLearningSessionController::class, 'reflect']);
                Route::patch('{srlLearningSession}/abandon', [SrlLearningSessionController::class, 'abandon']);
            });

            // Module Learning
            Route::prefix('modules/{moduleId}')->group(function () {

                // Lessons
                Route::get('lessons', [LearnerLessonViewController::class, 'index']);
                Route::get('lessons/{lessonId}', [LearnerLessonViewController::class, 'show']);
                Route::post('lessons/{lessonId}/complete', [LearnerLessonViewController::class, 'complete']);

                // Quiz
                Route::prefix('quiz')->group(function () {
                    Route::get('/', [LearnerQuizController::class, 'show']);
                    Route::post('start', [LearnerQuizController::class, 'start']);
                    Route::get('attempts/{attemptId}', [LearnerQuizController::class, 'result']);
                    Route::put('attempts/{attemptId}/answers', [LearnerQuizController::class, 'saveAnswer']);
                    Route::post('attempts/{attemptId}/submit', [LearnerQuizController::class, 'submit']);
                });

                // Reflection & Quiz Results
                Route::get('reflection', [LearnerQuizResultController::class, 'show']);
                Route::get('quiz/result', [LearnerQuizResultController::class, 'show']);

                // Badges
                // Route::post('badges/award', [LearnerBadgeController::class, 'award']);
                // Route::get('badges/status', [LearnerBadgeController::class, 'status']);
            });
        });
});
