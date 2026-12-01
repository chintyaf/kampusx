<?php

use Illuminate\Support\Facades\Route;

// Api Controllers
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\EventTypeController;
use App\Http\Controllers\Api\InstitutionController;
use App\Http\Controllers\Api\Admin\AdminController;
use App\Http\Controllers\Api\Admin\AdminOrganizerVerificationController;
use App\Http\Controllers\Api\Admin\AdminInstitutionController;
use App\Http\Controllers\Api\Admin\AdminUserController;

// ==========================================
// --- ROLE: ADMIN PUSAT ---
// (di-require dari routes/api.php, jadi prefix /api otomatis berlaku)
// ==========================================
Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    // 0. Dashboard Overview
    Route::get('/admin/dashboard-overview', [AdminController::class, 'getDashboardOverview']);
    Route::get('/admin/payment', [\App\Http\Controllers\PaymentController::class, 'apiDashboard']);

    // 1. Organizer Management
    Route::get('/admin/organizer-requests', [AdminOrganizerVerificationController::class, 'getOrganizerRequests']);
    Route::post('/admin/organizer-requests/{id}/approve', [AdminOrganizerVerificationController::class, 'approveOrganizer']);

    // 2. User Status Management
    Route::post('/admin/users/{id}/status', [AdminController::class, 'changeUserStatus']);

    // 3. Event Monitoring
    Route::get('/admin/events', [AdminController::class, 'getEvents']);

    // 4. Featured/Boost Event
    Route::post('/admin/events/{id}/feature', [AdminController::class, 'toggleFeatureEvent']);

    // 5. Create Institutions
    Route::get('/admin/institutions', [AdminInstitutionController::class, 'index']);
    Route::post('/admin/institutions', [AdminInstitutionController::class, 'store']);
    Route::put('/admin/institutions/{id}', [AdminInstitutionController::class, 'update']);
    Route::delete('/admin/institutions/{id}', [AdminInstitutionController::class, 'destroy']);

    // 6. Master Data Kategori
    Route::post('/admin/categories', [CategoryController::class, 'store']);
    Route::put('/admin/categories/{id}', [CategoryController::class, 'update']);
    Route::delete('/admin/categories/{id}', [CategoryController::class, 'destroy']);

    // 7. Master Data Tipe Event
    Route::post('/admin/event-types', [EventTypeController::class, 'store']);
    Route::put('/admin/event-types/{id}', [EventTypeController::class, 'update']);
    Route::delete('/admin/event-types/{id}', [EventTypeController::class, 'destroy']);

    // 8. User Management CRUD
    Route::get('/admin/users', [AdminUserController::class, 'index']);
    Route::post('/admin/users', [AdminUserController::class, 'store']);
    Route::put('/admin/users/{id}', [AdminUserController::class, 'update']);
    Route::delete('/admin/users/{id}', [AdminUserController::class, 'destroy']);

    Route::resource('categories', CategoryController::class);
    Route::resource('event-types', EventTypeController::class);
    Route::resource('institutions', InstitutionController::class);

    // 9. Gamifikasi Event (Admin Sisi)
    Route::apiResource('admin/activities', \App\Http\Controllers\Api\Admin\ActivityController::class);
    Route::apiResource('admin/global-rewards', \App\Http\Controllers\Api\Admin\GlobalRewardController::class);
    Route::get('admin/conversion-rules', [\App\Http\Controllers\Api\Admin\ConversionRuleController::class, 'index']);
    Route::post('admin/conversion-rules', [\App\Http\Controllers\Api\Admin\ConversionRuleController::class, 'update']);
});
