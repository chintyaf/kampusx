<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Api Controllers
use App\Http\Controllers\Api\EventAnnouncementController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CheckoutController;
use App\Http\Controllers\Api\TicketController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\EngagementController;
use App\Http\Controllers\Api\EventMaterialController;
use App\Http\Controllers\Api\Organizer\OrganizerLearningPathController;
use App\Http\Controllers\Api\Organizer\OrganizerRequestController;
use App\Http\Controllers\Api\EventTypeController;
use App\Http\Controllers\Api\InstitutionController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\AiContentController;
use App\Http\Controllers\Api\CommitteeController;

// Event Dashboard Controllers (dipakai route publik / peserta)
use App\Http\Controllers\Api\EventDashboard\EventCertificateController;
use App\Http\Controllers\Api\EventDashboard\EventAttendanceController;
use App\Http\Controllers\Api\EventDashboard\DetailEvent\EventSessionMaterialController;

// ====================================================
// LMS Microlearning Management
// ====================================================
require __DIR__ . '/api-lms.php';
require __DIR__ . '/api-jobmatching.php';

// ==========================================
// 1. PUBLIC ROUTES (Bisa diakses tanpa login)
// ==========================================
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/forgot-password', [PasswordResetController::class, 'sendOtp']);
Route::post('/reset-password', [PasswordResetController::class, 'resetPassword']);
Route::post('/verify-otp', [PasswordResetController::class, 'verifyOtp']);

Route::get('/profile/ledger', [\App\Http\Controllers\Api\Member\RedemptionController::class, 'pointsLedger'])->middleware('auth:sanctum');

// User Public Profile
Route::get('/profile/{id}', [\App\Http\Controllers\Api\UserProfileController::class, 'show']);

// Landing Page & Explore Event
Route::get('/events/nearest', [EventController::class, 'getNearest']);
Route::get('/events/personalized', [EventController::class, 'getPersonalized']);
Route::get('/events', [EventController::class, 'index']); // Akan mengeksekusi index() di EventController
Route::get('/events/explore', [EventController::class, 'index']); // Diubah ke index karena explore() tidak ada
Route::get('/events/{id}', [EventController::class, 'show']); // Akan mengeksekusi show() di EventController

// Certificate Public Verification & Rendering
Route::get('/certificates/{verification_id}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'getCertificateVerification']);
Route::get('/v1/certificates/{verification_id}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'getCertificateVerification']);
Route::get('/certificate/verify/{ticket_code}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'getCertificateVerification']);
Route::get('/certificate/render/{ticket_code}', [EventCertificateController::class, 'getCertificateRenderData']);
Route::get('/certificate/background/{eventId}', [EventCertificateController::class, 'getBackgroundPublic']);

// ==========================================
// THESIS E2E FLOW ROUTES (Gamifikasi, Seat-Locking, Bandit, Webhooks)
// ==========================================
// 1. GAMIFICATION SYSTEM
Route::prefix('gamification')->group(function () {
    Route::get('/dashboard', [\App\Http\Controllers\Api\GamificationController::class, 'dashboard']);
    Route::get('/points-history', [\App\Http\Controllers\Api\GamificationController::class, 'pointsHistory']);
    Route::get('/leaderboard', [\App\Http\Controllers\Api\GamificationController::class, 'leaderboard']);
    Route::get('/badges', [\App\Http\Controllers\Api\GamificationController::class, 'badges']);
    Route::get('/tier-progress', [\App\Http\Controllers\Api\GamificationController::class, 'tierProgress']);
});

// 2. REWARD DECISION ENGINE (Thompson Sampling + DISCO)
Route::prefix('rewards')->group(function () {
    Route::get('/', [\App\Http\Controllers\Api\RewardDecisionController::class, 'index']);
    Route::post('/recommend', [\App\Http\Controllers\Api\RewardDecisionController::class, 'recommend']);
    Route::post('/claim', [\App\Http\Controllers\Api\RewardDecisionController::class, 'claim']);
    Route::get('/decision-logs', [\App\Http\Controllers\Api\RewardDecisionController::class, 'decisionLogs']);
    Route::get('/history', [\App\Http\Controllers\Api\RewardDecisionController::class, 'history']);
});

// 3. CREDENTIALS & SOULBOUND TOKEN (ERC-5192)
Route::prefix('credentials')->group(function () {
    Route::get('/', [\App\Http\Controllers\Api\CredentialController::class, 'index']);
    Route::post('/', [\App\Http\Controllers\Api\CredentialController::class, 'store']);
    Route::get('/{id}', [\App\Http\Controllers\Api\CredentialController::class, 'show']);
    Route::get('/{id}/preview', [\App\Http\Controllers\Api\CredentialController::class, 'preview']);
    Route::post('/{id}/mint', [\App\Http\Controllers\Api\CredentialController::class, 'mint']);
    Route::post('/{id}/retry', [\App\Http\Controllers\Api\CredentialController::class, 'retry']);
    Route::post('/{id}/revoke', [\App\Http\Controllers\Api\CredentialController::class, 'revoke']);
});
Route::get('/my-portfolio', [\App\Http\Controllers\Api\CredentialController::class, 'myPortfolio']);
Route::get('/public/credentials/{credential_code}/verify', [\App\Http\Controllers\Api\CredentialController::class, 'publicVerify']);

// 4. REST API TRIGGER (AI SRL INTEGRATION)
Route::prefix('integrations')->group(function () {
    Route::post('/achievements', [\App\Http\Controllers\Api\IntegrationController::class, 'receiveAchievement']);
    Route::get('/logs', [\App\Http\Controllers\Api\IntegrationController::class, 'logs']);
    Route::post('/demo-trigger', [\App\Http\Controllers\Api\IntegrationController::class, 'demoTrigger']);
    Route::post('/reset-demo', [\App\Http\Controllers\Api\IntegrationController::class, 'resetDemo']);
});

// 5. REDIS SEAT-LOCKING (Interactive Seat Map)
Route::get('/events/{id}/seats', [\App\Http\Controllers\Api\SeatLockController::class, 'getSeats']);
Route::post('/events/{id}/lock-seat', [\App\Http\Controllers\Api\SeatLockController::class, 'lockSeat']);
Route::post('/events/{id}/release-seat', [\App\Http\Controllers\Api\SeatLockController::class, 'releaseSeat']);
Route::post('/events/{id}/confirm-booking', [\App\Http\Controllers\Api\SeatLockController::class, 'confirmBooking']);

// 5.1 WAITING LIST & FIFO QUEUE (Revisi Sidang)
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/events/{id}/waitlist/join', [\App\Http\Controllers\Api\WaitingListController::class, 'join']);
    Route::get('/events/{id}/waitlist/my-status', [\App\Http\Controllers\Api\WaitingListController::class, 'myStatus']);
    Route::post('/events/{id}/waitlist/cancel', [\App\Http\Controllers\Api\WaitingListController::class, 'cancel']);
    Route::post('/waitlist/offer/{token}/accept', [\App\Http\Controllers\Api\WaitingListController::class, 'acceptOffer']);
    Route::post('/waitlist/offer/{token}/decline', [\App\Http\Controllers\Api\WaitingListController::class, 'declineOffer']);
    Route::get('/my-waitlists', [\App\Http\Controllers\Api\WaitingListController::class, 'myWaitlists']);
    Route::get('/admin/events/{id}/waitlist', [\App\Http\Controllers\Api\WaitingListController::class, 'eventWaitlistAdmin']);
    Route::put('/admin/events/{id}/waitlist/config', [\App\Http\Controllers\Api\WaitingListController::class, 'updateConfig']);
});

// 6. RECRUITER VIEW (Vector Skill-Matrix & Zero-Trust Verification)
Route::prefix('recruiter')->group(function () {
    Route::get('/dashboard', [\App\Http\Controllers\Api\RecruiterController::class, 'dashboard']);
    Route::get('/candidates', [\App\Http\Controllers\Api\RecruiterController::class, 'candidates']);
    Route::get('/candidates/{id}', [\App\Http\Controllers\Api\RecruiterController::class, 'show']);
    Route::post('/skill-match', [\App\Http\Controllers\Api\RecruiterController::class, 'skillMatch']);
});

Route::post('/webhook/srl-graduated', [\App\Http\Controllers\Api\Webhook\GamificationWebhookController::class, 'srlGraduated']);
Route::post('/webhook/add-instant-points', [\App\Http\Controllers\Api\Webhook\GamificationWebhookController::class, 'addInstantPoints']);
Route::post('/webhook/reset-demo', [\App\Http\Controllers\Api\Webhook\GamificationWebhookController::class, 'resetDemo']);
Route::post('/webhook/payment-success', [\App\Http\Controllers\Api\Webhook\PaymentWebhookController::class, 'paymentSuccess']);
Route::get('/leaderboard', [\App\Http\Controllers\Api\LeaderboardController::class, 'index']);
Route::get('/checkout/bandit-reward/{eventId}', [\App\Http\Controllers\Api\BanditRewardController::class, 'getPersonalizedReward']);
Route::post('/checkout/create-pending', [\App\Http\Controllers\Api\Webhook\PaymentWebhookController::class, 'createPendingOrder']);

// BLOCKCHAIN & SOULBOUND TOKEN (SBT) - RUMUSAN MASALAH 2
// ==========================================
Route::post('/v1/credentials/trigger-mint', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'triggerMint']);
Route::get('/v1/blockchain/verify/{identifier}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'verify']);
Route::get('/blockchain/verify/{identifier}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'verify']);
Route::get('/v1/blockchain/polygonscan/{txHash}', [\App\Http\Controllers\Api\Blockchain\SoulboundTokenController::class, 'getPolygonscanData']);

// ==========================================
// JOB MATCHING & RECRUITER VIEW - RUMUSAN MASALAH 4
// ==========================================
Route::post('/v1/talents/matching', [\App\Http\Controllers\Api\JobMatching\JobMatchingController::class, 'matchCandidates']);
Route::post('/talents/matching', [\App\Http\Controllers\Api\JobMatching\JobMatchingController::class, 'matchCandidates']);
Route::post('/v1/talents/send-offer', [\App\Http\Controllers\Api\JobMatching\JobMatchingController::class, 'sendRecruiterOffer']);

// Learning Paths (Public / Learner Explore)
Route::get('/learning-paths', [OrganizerLearningPathController::class, 'publicIndex']);
Route::get('/learning-paths/{id}', [OrganizerLearningPathController::class, 'publicShow']);

Route::get('/test', function () {
    return response()->json('hallo', 200);
});

// Official Duitku Payment Gateway Webhook (Public, Server-to-Server, Verified by Signature)
Route::post('/payment/callback/duitku', [\App\Http\Controllers\Api\PaymentController::class, 'duitkuCallback']);

Route::post('/v1/payment/callback', [\App\Http\Controllers\Api\PaymentSimulatorApiController::class, 'callback']);
Route::get('/attendance/resolve/{code}', [EventAttendanceController::class, 'resolveLink']);

// --- STAFF QR SCANNER & CHECK-IN ---
Route::post('/v1/staff/verify-pin', [\App\Http\Controllers\Api\StaffController::class, 'verifyPin']);
Route::post('/v1/staff/scan', [\App\Http\Controllers\Api\StaffController::class, 'scan']);
Route::post('/v1/staff/manual-checkin', [\App\Http\Controllers\Api\StaffController::class, 'manualCheckin']);
Route::get('/v1/staff/search-tickets', [\App\Http\Controllers\Api\StaffController::class, 'searchTickets']);
Route::post('/v1/staff/kiosk-scan', [\App\Http\Controllers\Api\StaffController::class, 'kioskScan']);


// ==========================================
// 2. PROTECTED ROUTES (Harus Login Sanctum)
// ==========================================
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);

    // ==========================================
    // Generative AI LMS Endpoints
    // ==========================================
    Route::post('/ai/generate-module', [AiContentController::class, 'storeModule']);
    Route::post('/modules/{module}/ai/generate-lesson', [AiContentController::class, 'storeLesson']);

    // Ambil data user yang sedang login
    Route::get('/user/profile', function (Request $request) {
        $user = $request->user();
        if ($user) {
            $user->checkAndDemoteIfExpired();
        }
        return $user;
    });
    Route::get('/user', function (Request $request) {
        $user = $request->user();
        if ($user) {
            $user->checkAndDemoteIfExpired();
        }
        return $user;
    });

    // Pengaturan Akun Profil (Edit Profil)
    Route::get('/user/settings', [\App\Http\Controllers\Api\UserSettingsController::class, 'getProfile']);
    Route::post('/user/settings', [\App\Http\Controllers\Api\UserSettingsController::class, 'updateProfile']);
    Route::put('/user/settings/password', [\App\Http\Controllers\Api\UserSettingsController::class, 'updatePassword']);

    // Simpan personalisasi user (minat)
    Route::post('/user/personalization', [\App\Http\Controllers\Api\PersonalizationController::class, 'saveInterests']);

    // Generate CV / Portofolio PDF
    Route::get('/profile/{id}/generate-cv', [\App\Http\Controllers\Api\UserProfileController::class, 'generateCv']);

    // --- NOTIFICATIONS ---
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead']);

    // ==========================================
    // --- ROLE: PARTICIPANT / UMUM ---
    // ==========================================
    Route::get('/member/points/balance', [\App\Http\Controllers\Api\Member\MemberDashboardController::class, 'getBalance']);
    Route::get('/member/points/history', [\App\Http\Controllers\Api\Member\PointTransactionController::class, 'history']);
    Route::post('/global-rewards/redeem', [\App\Http\Controllers\Api\Member\RedemptionController::class, 'redeemGlobalReward']);
    Route::get('/global-rewards', [\App\Http\Controllers\Api\Member\RedemptionController::class, 'globalRewardsList']);

    // Member Local Rewards Catalog & Redemption
    Route::get('/events/{event_id}/local-rewards', [\App\Http\Controllers\Api\Member\LocalRewardController::class, 'getLocalRewards']);
    Route::post('/events/{event_id}/local-rewards/redeem', [\App\Http\Controllers\Api\Member\LocalRewardController::class, 'redeemLocalReward']);

    Route::post('/checkout', [CheckoutController::class, 'store']);
    Route::get('/checkout/check/{eventId}', [CheckoutController::class, 'checkRegistration']);
    Route::get('/payment/status/{orderId}', [\App\Http\Controllers\Api\PaymentController::class, 'getStatus']);
    Route::post('/v1/payment/charge', [\App\Http\Controllers\Api\PaymentSimulatorApiController::class, 'charge']);
    Route::get('/tickets/{ticket_code}', [TicketController::class, 'show']);
    Route::get('/tickets/{ticket_code}/qr-string', [TicketController::class, 'generateQrHash']);
    Route::get('/my-tickets', [TicketController::class, 'index']);
    Route::post('/v1/events/{id}/bookmark', [\App\Http\Controllers\Api\BookmarkController::class, 'toggle']);
    Route::get('/v1/bookmarks', [\App\Http\Controllers\Api\BookmarkController::class, 'index']);
    Route::get('/my-certificates', [\App\Http\Controllers\Api\SurveyController::class, 'getMyCertificates']);
    Route::get('/events/{id}/materials', [EventMaterialController::class, 'index'])->middleware('event.participant');
    Route::get('/events/{id}/post-event/sessions', [EventSessionMaterialController::class, 'getSessionsWithMaterialsForParticipant'])->middleware('event.participant');
    Route::get('/events/{id}/announcements', [EventAnnouncementController::class, 'index']);
    Route::get('/events/{id}/survey', [\App\Http\Controllers\Api\SurveyController::class, 'getSurveyDetails']);
    Route::post('/events/{id}/survey', [\App\Http\Controllers\Api\SurveyController::class, 'submitSurvey']);

    // Member Local Reward routes
    Route::get('/events/{id}/rewards', [\App\Http\Controllers\Api\PointSystem\MemberRewardController::class, 'listAvailableRewards']);
    Route::get('/events/{id}/my-points', [\App\Http\Controllers\Api\PointSystem\MemberRewardController::class, 'getMemberPointDetails']);
    Route::post('/events/{id}/rewards/{rewardId}/redeem', [\App\Http\Controllers\Api\PointSystem\MemberRewardController::class, 'redeemReward']);

    // Peserta scan QR venue
    Route::post('/attendance/process', [EventAttendanceController::class, 'processAttendance']);

    Route::post('/attendance/venue-scan', [AttendanceController::class, 'venueScan']);
    Route::post('/attend-venue', [AttendanceController::class, 'attendVenue']);

    // Mendaftar jadi Organizer
    Route::get('/organizer-requests/status', [OrganizerRequestController::class, 'checkStatus']);
    Route::post('/organizer-requests/apply', [OrganizerRequestController::class, 'apply']);
});

// ==========================================
// --- ROLE: ORGANIZER & ADMIN ---
// Dipisah ke routes/api-organizer.php
// ==========================================
require __DIR__ . '/api-organizer.php';

// ==========================================
// --- ROLE: PANITIA (COMMITTEE) ---
// ==========================================
Route::middleware(['auth:sanctum', 'role:committee,organizer'])->group(function () {
    // Cek apakah user yang login berhak melihat halaman Scanner
    Route::get('/scanner/check-access', function (Request $request) {
        return response()->json([
            'success' => true,
            'message' => 'Berhak mengakses scanner',
            'user_role' => $request->user()->role ?? null,
        ], 200);
    });

    // 1. Validasi Scanner & 3. Manual Insert & 2. Search Manual
    Route::post('/attendance/scan', [AttendanceController::class, 'scanQr']);
    Route::post('/attendance/manual', [AttendanceController::class, 'manualOverride']);
    Route::get('/ticket/search', [AttendanceController::class, 'searchTicket']);
});

// ==========================================
// --- ROLE: ADMIN PUSAT ---
// Dipisah ke routes/api-admin.php
// ==========================================
require __DIR__ . '/api-admin.php';

// ==========================================
// 3. MISC / GLOBAL ENDPOINTS
// ==========================================

// Klaim Poin Engagement (Peserta)
Route::post('/engagement/claim', [EngagementController::class, 'claimPoints']);

// Institution
Route::get('/institutions', [InstitutionController::class, 'index']);

// Committee
Route::post('/committee/verify-pin', [CommitteeController::class, 'verifyPin']);
Route::post('/committee/scan', [CommitteeController::class, 'scan']);
Route::get('/committee/stats', [CommitteeController::class, 'stats']);
Route::get('categories', [CategoryController::class, 'index']);
Route::get('event-types', [EventTypeController::class, 'index']);
// Route::get('institutions', [InstitutionController::class, 'index']);
