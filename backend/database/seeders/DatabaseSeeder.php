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
            // EventRegistrationSeeder::class,  // cek: sudah isi orders, order_items, tickets?
            // PointSeeder::class,          // NEW: rewards, point_transactions, redemption_history

            // // Level 6: kehadiran & jawaban survey
            // AttendanceSeeder::class,     // NEW
            // SurveyResponseSeeder::class, // NEW

            // // LMS (level 3-8)
            // UserSkillScoreSeeder::class,
        ]);
    }
}
