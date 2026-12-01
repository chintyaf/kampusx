<?php

namespace Database\Seeders;

// use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\Event;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $this->call([
            // Level 0: tabel master tanpa FK
            InstitutionSeeder::class,
            CategorySeeder::class,
            EventTypeSeeder::class,
            SkillSeeder::class,          // jangan di-comment
            ActivitySeeder::class,
            RewardCatalogSeeder::class,  // NEW

            // Level 1-2: user & event
            UserSeeder::class,
            DemoAccountSeeder::class,
            EventSeeder::class,
            PublishedEventSeeder::class,

            LMSSeeder::class,

            // // Level 3-4: isi event (sesi, speaker, tiket, materi, survey)
            // EventMaterialSeeder::class,
            // EventDetailSeeder::class,    // NEW: sessions, speakers, tickets, locations, stations, staff
            // SurveySeeder::class,         // NEW: surveys + questions

            // // Level 3-5: transaksi & registrasi
            EventRegistrationSeeder::class,  // cek: sudah isi orders, order_items, tickets?
            PointSeeder::class,          // NEW: rewards, point_transactions, redemption_history

            // // Level 6: kehadiran & jawaban survey
            // AttendanceSeeder::class,     // NEW
            // SurveyResponseSeeder::class, // NEW

            // // LMS (level 3-8)
            // UserSkillScoreSeeder::class,

            // ── Level 6: data user LMS (urutan = rantai dependensi) ──
            // LMSProgressSeeder::class,        // NEW: enrollments, learning_histories, learning_activities
            // LMSQuizAttemptSeeder::class,     // NEW: quiz_attempts, quiz_answers
            // LMSCompletionSeeder::class,      // NEW: learning_completions
            // LMSAchievementSeeder::class,     // NEW: lms_user_badges, lms_user_certificates
            // LMSReadinessSeeder::class,       // NEW: readiness_predictions
            // LMSSrlSessionSeeder::class,      // NEW: srl_learning_sessions, srl_session_materials

            // ── Level 7: turunan (dihitung dari data di atas) ──
            // UserSkillScoreSeeder::class,     // butuh completion + quiz attempt + attendance
            // LMSRecommendationSeeder::class,  // NEW: butuh user_skill_scores
        ]);
    }
}
