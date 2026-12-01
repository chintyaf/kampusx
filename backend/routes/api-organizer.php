<?php

use Illuminate\Support\Facades\Route;

// Middleware
use App\Http\Middleware\CheckEventOrganizer;

// Api Controllers
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\EventAnnouncementController;
use App\Http\Controllers\Api\EventMaterialController;
use App\Http\Controllers\Api\Organizer\OrganizerEventController;
use App\Http\Controllers\Api\Organizer\InstitutionMemberController;

// Event Dashboard Controllers
use App\Http\Controllers\Api\EventDashboard\EventOverviewController;
use App\Http\Controllers\Api\EventDashboard\EventParticipantController;
use App\Http\Controllers\Api\EventDashboard\EventStationController;
use App\Http\Controllers\Api\EventDashboard\EventStatusController;
use App\Http\Controllers\Api\EventDashboard\EventCertificateController;
use App\Http\Controllers\Api\EventDashboard\EventAttendanceController;

// Event Dashboard Detail Controllers
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventSessionController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventSpeakerController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventGeneralInfoController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventLocationController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventTicketController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventSessionMaterialController;

// LMS -- MICROLEARNING
use App\Http\Controllers\Api\LMS\LearningPathController;
use App\Http\Controllers\Api\LMS\ModuleController;
use App\Http\Controllers\Api\LMS\LessonController;
use App\Http\Controllers\Api\LMS\LessonSkillController;
use App\Http\Controllers\Api\LMS\EnrollmentController;
use App\Http\Controllers\Api\LMS\QuizController;
use App\Http\Controllers\Api\LMS\SrlForethoughtController;
use App\Http\Controllers\Api\LMS\SrlReflectionController;
use App\Http\Controllers\Api\LMS\LearningActivityController;
use App\Http\Controllers\Api\LMS\ReadinessPredictionController;
use App\Http\Controllers\Api\LMS\RecommendationController;
use App\Http\Controllers\Api\AiContentController;

// ==========================================
// --- ROLE: ORGANIZER & ADMIN ---
// (di-require dari routes/api.php, jadi prefix /api otomatis berlaku)
// ==========================================
Route::middleware(['auth:sanctum', 'role:organizer,admin'])->group(function () {

    // General Events (Create, Update, Delete)
    Route::post('/events', [EventController::class, 'store']);
    Route::put('/events/{id}', [EventController::class, 'update'])->middleware(CheckEventOrganizer::class);
    Route::delete('/events/{id}', [EventController::class, 'destroy'])->middleware(CheckEventOrganizer::class);
    Route::get('/events/{id}/check-organizer', [EventController::class, 'checkOrganizer']);

    // Group: Organizer Dashboard List
    Route::prefix('organizer')->group(function () {
        Route::get('/events-list', [OrganizerEventController::class, 'getOrgEvents']);
        Route::get('/participants', [OrganizerEventController::class, 'getOrgParticipants']);
        // Untuk melihat detail spesifik milik organizer
        Route::get('/events/{id}', [OrganizerEventController::class, 'show']);

        // Post-event Material Management
        Route::get('/events/{id}/materials', [EventMaterialController::class, 'organizerIndex'])->middleware(CheckEventOrganizer::class);
        Route::post('/events/{id}/materials', [EventMaterialController::class, 'store'])->middleware(CheckEventOrganizer::class);
        Route::post('/events/{id}/materials/{materialId}', [EventMaterialController::class, 'update'])->middleware(CheckEventOrganizer::class);
        Route::put('/events/{id}/materials/{materialId}', [EventMaterialController::class, 'update'])->middleware(CheckEventOrganizer::class);
        Route::delete('/events/{id}/materials/{materialId}', [EventMaterialController::class, 'destroy'])->middleware(CheckEventOrganizer::class);

        // Event Announcements Management
        Route::get('/events/{id}/announcements', [EventAnnouncementController::class, 'organizerIndex'])->middleware(CheckEventOrganizer::class);
        Route::post('/events/{id}/announcements', [EventAnnouncementController::class, 'store'])->middleware(CheckEventOrganizer::class);
        Route::delete('/events/{id}/announcements/{announcementId}', [EventAnnouncementController::class, 'destroy'])->middleware(CheckEventOrganizer::class);

        // ====================================================
        // LMS Microlearning Management (Learning Path, Module, Lesson)
        // ====================================================
        Route::prefix('lms')->group(function () {
            Route::apiResource('learning-paths', LearningPathController::class);
            Route::apiResource('modules', ModuleController::class);
            Route::apiResource('lessons', LessonController::class);
            Route::apiResource('quiz', QuizController::class);
            // Route::apiResource('skills', SkillController::class);
            Route::apiResource('lesson-skills', LessonSkillController::class);

            Route::apiResource('enrollments', EnrollmentController::class);

            // API utk menerima Generative AI
            // Generate and store Module with Lessons
            Route::post('/ai/generate-module', [AiContentController::class, 'storeModule']);

            // Generate and store Lesson inside existing Module
            Route::post('/modules/{module}/ai/generate-lesson', [AiContentController::class, 'storeLesson']);

            // API utk menerima Aktivitas Data
            Route::apiResource('srl-forethoughts', SrlForethoughtController::class);
            Route::apiResource('srl-reflections', SrlReflectionController::class);
            Route::apiResource('learning-activities', LearningActivityController::class);
            Route::apiResource('readiness-predictions', ReadinessPredictionController::class);
            Route::apiResource('recommendations', RecommendationController::class);
        });
    });

    // Endpoint: Organizer Kelola Tim Institusinya (Manage Institution Member)
    Route::get('/institutions/{id}/members', [InstitutionMemberController::class, 'index']);
    Route::post('/institutions/{id}/members', [InstitutionMemberController::class, 'store']);
    Route::delete('/institutions/{id}/members/{userId}', [InstitutionMemberController::class, 'destroy']);

    // Group: Event Dashboard (Manage Detail Event)
    Route::delete('/events/{id}/materials/{materialId}', [EventMaterialController::class, 'destroy'])->middleware(CheckEventOrganizer::class);

    // Status Event (Mengecek kekurangan, Publish, Draft, Archive)
    Route::get('/events/{event}/status', [EventStatusController::class, 'index'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/status', [EventStatusController::class, 'update'])->middleware(CheckEventOrganizer::class);
    Route::get('/events/{event}/check-status', [EventStatusController::class, 'getMissingData'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/publish', [EventStatusController::class, 'updatePublish'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/draft', [EventStatusController::class, 'updateDraft'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/artchived', [EventStatusController::class, 'updateArchive'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/cancel', [EventStatusController::class, 'updateCancel'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/ongoing', [EventStatusController::class, 'updateOngoing'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/post_event', [EventStatusController::class, 'updatePostEvent'])->middleware(CheckEventOrganizer::class);
    Route::post('/events/{event}/completed', [EventStatusController::class, 'updateCompleted'])->middleware(CheckEventOrganizer::class);

    // Group: Event Dashboard
    Route::prefix('event-dashboard/{eventId}')
        ->middleware([CheckEventOrganizer::class]) // Melindungi semua route di dalamnya
        ->group(function () {

            // 1. Detail Event (Info Utama)
            Route::prefix('info-utama')->group(function () {
                // General Info
                Route::get('/', [EventGeneralInfoController::class, 'index']);
                Route::post('/update', [EventGeneralInfoController::class, 'update']);

                // Location
                Route::get('/location', [EventLocationController::class, 'index']);
                Route::post('/location', [EventLocationController::class, 'update']);

                // Session
                Route::get('/session', [EventSessionController::class, 'getSession']);
                Route::post('/session', [EventSessionController::class, 'setSession']);

                // Speaker
                Route::get('/speaker', [EventSpeakerController::class, 'index']);
                Route::post('/speaker', [EventSpeakerController::class, 'update']);
                Route::delete('/speaker/{speakerId}', [EventSpeakerController::class, 'destroy']);

                // Tickets
                Route::get('/tickets', [EventTicketController::class, 'index']);
                Route::post('/tickets', [EventTicketController::class, 'update']);
            });

            // 2. Dashboard Overview
            Route::get('/overview', [EventOverviewController::class, 'getOverview']);
            Route::patch('/toggle-attendance', [EventOverviewController::class, 'toggleAttendance']);
            Route::get('/revenue-analytics', [EventOverviewController::class, 'getRevenueAnalytics']);
            Route::get('/venue-qr', [EventOverviewController::class, 'getVenueQr']);
            Route::get('/export-report', [EventOverviewController::class, 'exportReport']);

            // 3. Participant / Ticket holders route
            Route::get('/daftar-peserta', [EventParticipantController::class, 'index']);

            // 4. Event Stations
            Route::get('/stations', [EventStationController::class, 'index']);
            Route::post('/stations', [EventStationController::class, 'store']);
            // Saran: Ubah {id} menjadi {stationId} agar tidak bingung dengan {eventId} milik parent route
            Route::put('/stations/{id}', [EventStationController::class, 'update']);
            Route::delete('/stations/{id}', [EventStationController::class, 'destroy']);

            Route::get('/attendance/links', [EventAttendanceController::class, 'getLinks']);
            Route::get('/attendance/create-link', [EventAttendanceController::class, 'generateLink']);

            // 5. Certificate Design Template
            Route::get('/certificate', [EventCertificateController::class, 'show']);
            Route::get('/certificate/background-file', [EventCertificateController::class, 'getBackground']);
            Route::post('/certificate', [EventCertificateController::class, 'storeTemplate']);
            Route::post('/certificate/upload-background', [EventCertificateController::class, 'uploadBackground']);
            Route::delete('/certificate', [EventCertificateController::class, 'destroy']);

            // 6. Post-Event Session Materials
            Route::prefix('post-event')->group(function () {
                Route::get('/sessions', [EventSessionMaterialController::class, 'getSessionsWithMaterials']);
                Route::put('/sessions/{sessionId}/status', [EventSessionMaterialController::class, 'updateSessionStatus']);
                Route::post('/sessions/{sessionId}/materials', [EventSessionMaterialController::class, 'storeMaterial']);
                Route::delete('/sessions/{sessionId}/materials/{materialId}', [EventSessionMaterialController::class, 'destroyMaterial']);
                Route::post('/sessions/{sessionId}/materials/reorder', [EventSessionMaterialController::class, 'reorderMaterials']);
            });

            // 7. Survey Analytics (Organizer view of participant responses)
            Route::get('/survey-analytics', [\App\Http\Controllers\Api\SurveyController::class, 'getOrganizerAnalytics']);

            // 8. Survey Form Builder (Organizer CRUD — create/manage custom survey)
            Route::prefix('survey-form')->group(function () {
                Route::get('/', [\App\Http\Controllers\Api\EventDashboard\SurveyFormController::class, 'show']);
                Route::post('/', [\App\Http\Controllers\Api\EventDashboard\SurveyFormController::class, 'store']);
                Route::put('/{surveyId}', [\App\Http\Controllers\Api\EventDashboard\SurveyFormController::class, 'update']);
                Route::put('/{surveyId}/questions', [\App\Http\Controllers\Api\EventDashboard\SurveyFormController::class, 'syncQuestions']);
                Route::delete('/{surveyId}', [\App\Http\Controllers\Api\EventDashboard\SurveyFormController::class, 'destroy']);
            });

            // 9. Kiosk Mode Point Scanner & Activities
            Route::prefix('kiosk')->group(function () {
                Route::post('/scan', [\App\Http\Controllers\Api\PointSystem\ActivityScannerController::class, 'scanTicket']);
            });

            // 10. Local Rewards Catalog CRUD & Redemption Management (Organizer)
            Route::apiResource('/rewards', \App\Http\Controllers\Api\EventDashboard\OrganizerRewardController::class);
            Route::get('/redemptions', [\App\Http\Controllers\Api\EventDashboard\OrganizerRewardController::class, 'listRedemptions']);
            Route::patch('/redemptions/{redemptionId}/status', [\App\Http\Controllers\Api\EventDashboard\OrganizerRewardController::class, 'updateRedemptionStatus']);
            Route::post('/points/reset', [\App\Http\Controllers\Api\EventDashboard\OrganizerRewardController::class, 'resetLocalPoints']);
        });
});
