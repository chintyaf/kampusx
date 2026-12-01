<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EventSeeder extends Seeder
{
    /** Status event yang sesinya sudah tampil ke publik. */
    private const PUBLISHED_STATUSES = ['published', 'ongoing', 'post_event', 'completed'];

    private ?int $organizerId = null;
    private array $institutions = [];
    private array $eventTypes = [];
    private array $categories = [];

    public function run(): void
    {
        $this->organizerId  = DB::table('users')->where('role', 'organizer')->value('id');
        $this->institutions = DB::table('institutions')->orderBy('id')->pluck('id')->map(fn ($id) => (int) $id)->all();
        $this->eventTypes   = DB::table('event_types')->pluck('id', 'name')->all();
        $this->categories   = DB::table('categories')->pluck('id', 'name')->all();

        if (! $this->organizerId || ! $this->institutions || ! $this->eventTypes) {
            $this->command->warn('Jalankan UserSeeder, InstitutionSeeder, dan EventTypeSeeder terlebih dahulu!');
            return;
        }

        $speakers = $this->speakers();
        $created  = 0;

        foreach ($this->events() as $index => $event) {
            $created += $this->seedEvent($event, $speakers, $index + 1) ? 1 : 0;
        }

        $this->command->info("🎉 EventSeeder2 selesai: {$created} event dibuat.");
    }

    // ─────────────────────────────────────────────────────────────
    // Insert satu event beserta semua relasinya (dalam satu transaksi)
    // ─────────────────────────────────────────────────────────────
    private function seedEvent(array $e, array $speakerPool, int $number): bool
    {
        $slug = Str::slug($e['title']);

        if (DB::table('events')->where('slug', $slug)->exists()) {
            $this->command->warn("⏭️  Dilewati (sudah ada): {$e['title']}");
            return false;
        }

        DB::transaction(function () use ($e, $speakerPool, $number, $slug) {
            $now    = now();
            $start  = $this->day($e['start'])->startOfDay();
            $end    = $this->day($e['end'])->endOfDay();
            $hostId = $this->institutions[$e['host']] ?? $this->institutions[0];

            $eventId = DB::table('events')->insertGetId([
                'organizer_id'   => $this->organizerId,
                'institution_id' => $hostId,
                'title'          => $e['title'],
                'slug'           => $slug,
                'description'    => $e['description'],
                'image_path'     => "event-banners/{$number}.jpg",
                'start_date'     => $start,
                'end_date'       => $end,
                'timezone'       => $e['timezone'],
                'status'         => $e['status'],
                'is_featured'    => $e['featured'],
                'created_at'     => $now,
                'updated_at'     => $now,
            ]);

            $this->attachType($eventId, $e['type']);
            $this->attachCategories($eventId, $e['categories']);
            $this->insertLocation($eventId, $e['location'], $e['tickets'], $now);
            $this->insertSessions($eventId, $e, $speakerPool, $now);
            $this->insertTickets($eventId, $e['tickets'], $end, $now);
            $this->insertCollaborators($eventId, $e['collaborators'] ?? [], $hostId);
        });

        $this->command->info("✅ Event seeded: {$e['title']}");

        return true;
    }

    private function attachType(int $eventId, string $typeName): void
    {
        $typeId = $this->eventTypes[$typeName] ?? null;

        if (! $typeId) {
            $this->command->warn("   Event type '{$typeName}' tidak ditemukan.");
            return;
        }

        DB::table('event_types_event')->insertOrIgnore([
            'event_id'       => $eventId,
            'event_types_id' => $typeId,
        ]);
    }

    private function attachCategories(int $eventId, array $names): void
    {
        foreach ($names as $name) {
            $categoryId = $this->categories[$name] ?? null;

            if (! $categoryId) {
                $this->command->warn("   Kategori '{$name}' tidak ditemukan.");
                continue;
            }

            DB::table('event_categories')->insertOrIgnore([
                'event_id'    => $eventId,
                'category_id' => $categoryId,
            ]);
        }
    }

    private function insertLocation(int $eventId, array $location, array $tickets, Carbon $now): void
    {
        // Kuota online/offline dihitung dari kapasitas tiket per tipe
        $quota = fn (string $type) => collect($tickets)->where('type', $type)->sum('capacity') ?: null;

        DB::table('event_locations')->insert($location + [
            'event_id'      => $eventId,
            'online_quota'  => $quota('online'),
            'offline_quota' => $quota('offline'),
            'created_at'    => $now,
            'updated_at'    => $now,
        ]);
    }

    private function insertSessions(int $eventId, array $e, array $pool, Carbon $now): void
    {
        // day_number = urutan tanggal sesi (hari ke-1, ke-2, ...)
        $days       = collect($e['sessions'])->pluck('at')->unique()->sort()->values();
        $published  = in_array($e['status'], self::PUBLISHED_STATUSES, true);
        $speakerIds = []; // cache speaker per event

        foreach ($e['sessions'] as $s) {
            $sessionId = DB::table('event_sessions')->insertGetId([
                'event_id'     => $eventId,
                'title'        => $s['title'],
                'description'  => $s['description'],
                'is_published' => $published,
                'day_number'   => $days->search($s['at'], true) + 1,
                'date'         => $this->day($s['at'])->toDateString(),
                'start_time'   => $s['start'],
                'end_time'     => $s['end'],
                'no_speaker'   => empty($s['speakers']),
                'created_at'   => $now,
                'updated_at'   => $now,
            ]);

            foreach ($s['speakers'] as $key) {
                $speakerIds[$key] ??= $this->insertSpeaker($eventId, $pool[$key]);

                DB::table('event_session_speakers')->insertOrIgnore([
                    'session_id' => $sessionId,
                    'speaker_id' => $speakerIds[$key],
                ]);
            }
        }
    }

    private function insertSpeaker(int $eventId, array $speaker): int
    {
        return DB::table('speakers')->insertGetId([
            'event_id'  => $eventId,
            'name'      => $speaker['name'],
            'role'      => $speaker['role'],
            'bio'       => $speaker['bio'],
            'expertise' => json_encode($speaker['expertise']),
        ]);
    }

    private function insertTickets(int $eventId, array $tickets, Carbon $eventEnd, Carbon $now): void
    {
        DB::table('event_tickets')->insert(array_map(function (array $t) use ($eventId, $eventEnd, $now) {
            $saleEnd = $this->day($t['to'])->endOfDay();

            return [
                'event_id'   => $eventId,
                'name'       => $t['name'],
                'type'       => $t['type'],
                'is_free'    => $t['price'] === 0,
                'price'      => $t['price'],
                'capacity'   => $t['capacity'],
                'sale_start' => $this->day($t['from'])->startOfDay(),
                // penjualan tidak boleh berakhir setelah event selesai
                'sale_end'   => $saleEnd->greaterThan($eventEnd) ? $eventEnd : $saleEnd,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }, $tickets));
    }

    private function insertCollaborators(int $eventId, array $collaborators, int $hostId): void
    {
        foreach ($collaborators as [$index, $role]) {
            $institutionId = $this->institutions[$index] ?? null;

            if (! $institutionId) {
                $this->command->warn("   Institusi index {$index} tidak ada, kolaborator dilewati.");
                continue;
            }

            if ($institutionId === $hostId) {
                $this->command->warn("   Institusi index {$index} sama dengan host, kolaborator dilewati.");
                continue;
            }

            DB::table('event_collaborators')->insertOrIgnore([
                'event_id'       => $eventId,
                'institution_id' => $institutionId,
                'role'           => $role,
            ]);
        }
    }

    // ─────────────────────────────────────────────────────────────
    // Helper
    // ─────────────────────────────────────────────────────────────

    /** Offset hari dari hari ini (0 = hari ini, -1 = kemarin, 2 = lusa). */
    private function day(int $offset): Carbon
    {
        return Carbon::today()->addDays($offset);
    }

    /** $at = offset hari, $time = 'HH:MM-HH:MM'. Tanpa speaker = sesi tanpa pembicara. */
    private function session(int $at, string $time, string $title, string $description, array $speakers = []): array
    {
        [$start, $end] = explode('-', $time);

        return [
            'at'          => $at,
            'title'       => $title,
            'description' => $description,
            'start'       => "{$start}:00",
            'end'         => "{$end}:00",
            'speakers'    => $speakers,
        ];
    }

    /** $from / $to = offset hari mulai & akhir penjualan. */
    private function ticket(string $name, string $type, int $price, int $capacity, int $from, int $to): array
    {
        return compact('name', 'type', 'price', 'capacity', 'from', 'to');
    }

    // ─────────────────────────────────────────────────────────────
    // Data
    // ─────────────────────────────────────────────────────────────

    private function speakers(): array
    {
        return [
            'budi'     => ['name' => 'Dr. Budi Santoso',  'role' => 'Keynote Speaker',                       'bio' => 'Pakar AI dan Guru Besar.',        'expertise' => ['Machine Learning', 'NLP']],
            'hermawan' => ['name' => 'Prof. Hermawan',    'role' => 'Tech Ethics Advocate',                  'bio' => 'Peneliti senior regulasi digital.', 'expertise' => ['AI Ethics', 'Cyber Law']],
            'andi'     => ['name' => 'Andi Wijaya',       'role' => 'Venture Capital Partner',               'bio' => 'Investor and startup advisor.',   'expertise' => ['Startup Funding', 'Pitching']],
            'rian'     => ['name' => 'Rian Pratama',      'role' => 'Lead UI/UX Designer',                   'bio' => 'Designer at TechCorp.',           'expertise' => ['Figma', 'UI Design']],
            'siti'     => ['name' => 'Siti Aminah',       'role' => 'Clinical Psychologist & Nutritionist',  'bio' => 'Pakar kesehatan holistik.',       'expertise' => ['Mental Health', 'Nutrition']],
            'arnold'   => ['name' => 'Chef Arnold',       'role' => 'Professional Chef',                     'bio' => 'Spesialis makanan sehat.',        'expertise' => ['Healthy Cooking']],
            'hendra'   => ['name' => 'Hendra Setiawan',   'role' => 'Certified Master Roaster',              'bio' => 'Roaster at Kopi Kini.',           'expertise' => ['Coffee Roasting', 'Cupping']],
            'sarah'    => ['name' => 'Sarah Connor',      'role' => 'English Instructor',                    'bio' => 'Professional ESL tutor.',         'expertise' => ['English', 'Technical Writing']],
            'joko'     => ['name' => 'Ir. Joko Susilo',   'role' => 'Energy Consultant',                     'bio' => 'Pakar energi terbarukan.',        'expertise' => ['Green Energy', 'Solar Power']],
            'rina'     => ['name' => 'dr. Rina Octora',   'role' => 'Emergency Physician',                   'bio' => 'PMI Instructor.',                 'expertise' => ['First Aid', 'Basic Life Support']],
            'gerry'    => ['name' => 'Gerry Girianza',    'role' => 'Financial Planner',                     'bio' => 'Founder of Cerdas Uang.',         'expertise' => ['Stock Market', 'Personal Finance']],
        ];
    }

    /**
     * start/end  = offset hari dari hari ini
     * host       = index institusi (0-based, urut id)
     * collaborators = [[index institusi, role], ...]
     */
    private function events(): array
    {
        return [

            // ── 1. Konferensi AI multi-hari (HYBRID) ─────────────────────────
            [
                'title'       => 'Indonesia AI Summit 2025',
                'description' => 'Konferensi kecerdasan buatan terbesar di Indonesia yang menghadirkan para ahli dan praktisi AI dari berbagai sektor. Dalam acara ini, kita akan membahas perkembangan terbaru dalam machine learning, NLP, dan implementasi AI dalam industri kreatif, kesehatan, serta manufaktur. Jangan lewatkan kesempatan untuk berjejaring dengan ribuan profesional teknologi, mendengarkan studi kasus nyata dari perusahaan terkemuka, dan melihat demo produk AI inovatif yang dapat mengubah cara kita bekerja di masa depan.',
                'type'        => 'Conference',
                'status'      => 'ongoing',
                'featured'    => true,
                'start'       => -1,
                'end'         => 2,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Teknik & Tech', 'Bisnis & Ekonomi', 'Ilmu Sosial'],
                'location'    => [
                    'type'            => 'hybrid',
                    'platform'        => 'Zoom Webinar',
                    'meeting_link'    => 'https://zoom.us/j/ai-summit-2025',
                    'location_name'   => 'Jakarta Convention Center',
                    'location_detail' => 'Hall A & B, Lantai 2',
                    'maps_url'        => 'https://maps.google.com/?q=Jakarta+Convention+Center',
                    'latitude'        => -6.2097,
                    'longitude'       => 106.8228,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Pusat',
                    'district'        => 'Tanah Abang',
                    'address_detail'  => 'Jl. Gatot Subroto, Karet Tengsin',
                ],
                'sessions' => [
                    $this->session(-1, '08:30-10:00', 'Opening Ceremony & Keynote: Masa Depan AI di Indonesia', 'Pembukaan resmi summit dan keynote speech.', ['budi']),
                    $this->session(-1, '10:30-12:00', 'Panel Diskusi: Generative AI di Sektor Publik', 'Diskusi mendalam mengenai pemanfaatan LLM untuk pelayanan publik.', ['budi']),
                    $this->session(-1, '13:30-16:00', 'Workshop: Fine-Tuning LLM Bahasa Indonesia', 'Sesi hands-on melatih model lokal dengan dataset spesifik.'),
                    $this->session(0,  '09:00-10:30', 'Keynote Day 2: Etika & Regulasi AI di Asia Tenggara', 'Memahami kebijakan privasi, kepemilikan data, dan tata kelola AI.', ['hermawan']),
                    $this->session(0,  '11:00-12:30', 'Sesi Paralel: AI di Bidang Kesehatan & MedTech', 'Penerapan visi komputer untuk analisis citra medis.'),
                    $this->session(0,  '13:30-16:30', 'Networking Session & Exhibition', 'Waktu luang untuk berjejaring dan mengunjungi booth teknologi.'),
                    $this->session(1,  '09:00-10:30', 'Keynote Day 3: Computer Vision & Robotika', 'Perkembangan robot otonom dan pengenalan visual tingkat lanjut.'),
                    $this->session(1,  '11:00-13:00', 'Closing & Awarding Ceremony', 'Penutupan rangkaian summit dan pengumuman pemenang pameran AI.'),
                ],
                'tickets' => [
                    $this->ticket('Early Bird Pass (Online)', 'online',  100000,  200,  -10, 5),
                    $this->ticket('Regular Pass (Online)',    'online',  150000,  1000, -10, 28),
                    $this->ticket('VIP Pass (Online)',        'online',  300000,  100,  -10, 28),
                    $this->ticket('Regular Pass (Offline)',   'offline', 750000,  300,  -10, 25),
                    $this->ticket('VIP Pass (Offline)',       'offline', 1500000, 50,   -10, 25),
                ],
                'collaborators' => [[1, 'co_host'], [2, 'sponsor']],
            ],

            // ── 2. Webinar satu hari (ONLINE) ────────────────────────────────
            [
                'title'       => 'Webinar Nasional: Startup Funding & Pitching 101',
                'description' => 'Webinar intensif sehari penuh yang dirancang khusus untuk para founder startup tahap awal yang ingin memahami seluk-beluk ekosistem pendanaan. Anda akan mempelajari langkah demi langkah cara mempersiapkan pitch deck yang menarik, memahami valuasi startup, serta strategi negosiasi dengan angel investor maupun venture capital. Sesi ini juga akan menghadirkan investor berpengalaman yang akan membedah contoh-contoh pitching yang berhasil maupun yang gagal.',
                'type'        => 'Webinar',
                'status'      => 'draft',
                'featured'    => false,
                'start'       => 14,
                'end'         => 14,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Bisnis & Ekonomi', 'Pendidikan'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Google Meet',
                    'meeting_link'       => 'https://meet.google.com/startup-funding-101',
                    'online_instruction' => 'Link akan dikirim ke email 1 jam sebelum acara.',
                ],
                'sessions' => [
                    $this->session(14, '09:00-11:00', 'Sesi Utama: Pitching & Funding', 'Sesi pemaparan materi pendanaan startup.', ['andi']),
                    $this->session(14, '11:00-12:30', 'Sesi Q&A & Mentoring Ringkas', 'Tanya jawab interaktif dan bedah pitch deck terpilih.'),
                ],
                'tickets' => [
                    $this->ticket('Early Bird',                'online', 35000,  100,  -5, 2),
                    $this->ticket('Regular Pass',              'online', 50000,  1000, -5, 13),
                    $this->ticket('VIP Pass + Pitch Deck Kit', 'online', 100000, 150,  -5, 13),
                ],
                'collaborators' => [[3, 'sponsor']],
            ],

            // ── 3. Hackathon (OFFLINE) ───────────────────────────────────────
            [
                'title'       => 'HackBandung 2025 — 36 Hours of Innovation',
                'description' => 'HackBandung 2025 adalah hackathon 36 jam non-stop di mana inovasi bertemu dengan eksekusi nyata! Tim mahasiswa dan profesional muda dari seluruh Indonesia akan bersaing memecahkan tantangan di bidang smart city, green tech, dan inklusi finansial. Dapatkan bimbingan langsung dari mentor industri, nikmati makanan dan minuman gratis selama acara, serta menangkan total hadiah puluhan juta rupiah beserta kesempatan inkubasi ide bisnis Anda.',
                'type'        => 'Competition',
                'status'      => 'draft',
                'featured'    => true,
                'start'       => 45,
                'end'         => 46,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Teknik & Tech', 'Pendidikan', 'Seni & Desain'],
                'location'    => [
                    'type'                => 'offline',
                    'location_name'       => 'Gedung CRCS ITB',
                    'location_detail'     => 'Jl. Ganesa No.10, Lb. Siliwangi',
                    'maps_url'            => 'https://maps.google.com/?q=ITB+Bandung',
                    'latitude'            => -6.8915,
                    'longitude'           => 107.6107,
                    'country'             => 'Indonesia',
                    'province'            => 'Jawa Barat',
                    'city'                => 'Kota Bandung',
                    'district'            => 'Coblong',
                    'address_detail'      => 'Jl. Ganesa No.10, Lebak Siliwangi',
                    'offline_instruction' => 'Peserta wajib membawa laptop, charger, dan sleeping bag.',
                ],
                'sessions' => [
                    $this->session(45, '08:00-10:00', 'Opening Ceremony & Team Matching', 'Pembukaan HackBandung 2025 dan pencocokan tim akhir.'),
                    $this->session(45, '10:30-17:00', 'Hacking Kickoff & Mentoring Sesi 1', 'Mulainya pengerjaan proyek dan konsultasi dengan mentor.'),
                    $this->session(46, '09:00-13:00', 'Final Pitching & Demoday', 'Presentasi karya di hadapan dewan juri.'),
                    $this->session(46, '14:30-17:00', 'Awarding & Closing Ceremony', 'Pengumuman pemenang HackBandung 2025 dan penutupan.'),
                ],
                'tickets' => [
                    $this->ticket('Student Pass',   'offline', 120000, 50,  -20, 40),
                    $this->ticket('General Pass',   'offline', 200000, 150, -20, 40),
                    $this->ticket('VIP Team Pass',  'offline', 500000, 30,  -20, 40),
                ],
                'collaborators' => [[1, 'co_host']], // sama dengan host → akan dilewati
            ],

            // ── 4. Bootcamp UI/UX (ONLINE, sudah selesai) ────────────────────
            [
                'title'       => 'UI/UX Bootcamp: Dari Wireframe ke Prototype',
                'description' => 'Bootcamp intensif selama 3 sesi yang akan memandu Anda memahami keseluruhan proses desain produk digital, mulai dari riset pengguna, pembuatan wireframe, hingga desain high-fidelity dan prototype interaktif menggunakan Figma. Pelatihan ini sangat cocok bagi pemula yang ingin beralih karir menjadi UI/UX Designer maupun developer yang ingin meningkatkan kepekaan visual mereka. Anda juga akan mendapatkan review portofolio di akhir sesi.',
                'type'        => 'Bootcamp',
                'status'      => 'completed',
                'featured'    => false,
                'start'       => -10,
                'end'         => -9,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Seni & Desain', 'Teknik & Tech', 'Pendidikan'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom',
                    'meeting_link'       => 'https://zoom.us/j/uiux-bootcamp-2025',
                    'online_instruction' => 'Install Figma (gratis) sebelum sesi dimulai.',
                ],
                'sessions' => [
                    $this->session(-10, '10:00-12:00', 'Materi Pengenalan UI/UX & Wireframing', 'Sesi pembuka bootcamp mengenai dasar-dasar UX dan pembuatan wireframe.', ['rian']),
                    $this->session(-10, '13:00-15:00', 'Figma Intermediate: Component & Auto Layout', 'Materi praktek Figma untuk membuat desain sistem dan auto layout.'),
                    $this->session(-9,  '10:00-12:00', 'Interactive Prototyping & Testing', 'Praktek membuat alur prototipe interaktif dan melakukan testing awal.', ['rian']),
                    $this->session(-9,  '13:00-16:00', 'Portfolio Review & Closing', 'Review hasil kerja bootcamp oleh mentor senior.'),
                ],
                'tickets' => [
                    $this->ticket('Regular Entry',                'online', 195000, 100, -15, -8),
                    $this->ticket('VIP Entry + Portofolio Review', 'online', 395000, 20,  -15, -8),
                ],
                'collaborators' => [[4, 'sponsor']],
            ],

            // ── 5. Festival kesehatan (OFFLINE, post event) ──────────────────
            [
                'title'       => 'FestiFit 2025: Gerak Sehat, Jiwa Sehat',
                'description' => 'FestiFit 2025 adalah festival kesehatan holistik yang mengajak masyarakat untuk bergerak dan menjaga keseimbangan pikiran. Acara ini akan diisi dengan sesi zumba massal, yoga di ruang terbuka, serta berbagai talkshow inspiratif mengenai pentingnya kesehatan mental di tengah hiruk pikuk kehidupan modern. Terdapat juga bazaar makanan sehat, cek kesehatan gratis, dan area bermain anak yang membuat acara ini cocok dikunjungi bersama keluarga.',
                'type'        => 'Networking Event',
                'status'      => 'post_event',
                'featured'    => false,
                'start'       => -5,
                'end'         => -4,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Kesehatan', 'Musik & Hiburan', 'Ilmu Sosial'],
                'location'    => [
                    'type'                => 'offline',
                    'location_name'       => 'Lapangan Gasibu',
                    'location_detail'     => 'Depan Gedung Sate, Bandung',
                    'maps_url'            => 'https://maps.google.com/?q=Lapangan+Gasibu+Bandung',
                    'latitude'            => -6.9022,
                    'longitude'           => 107.6186,
                    'country'             => 'Indonesia',
                    'province'            => 'Jawa Barat',
                    'city'                => 'Kota Bandung',
                    'district'            => 'Sumur Bandung',
                    'address_detail'      => 'Jl. Diponegoro, Citarum',
                    'offline_instruction' => 'Kenakan pakaian olahraga yang nyaman. Bawa air minum sendiri.',
                ],
                'sessions' => [
                    $this->session(-5, '06:00-11:00', 'Senam Pagi & Yoga Massal', 'Sesi senam pagi bersama instruktur profesional dan kelas yoga.'),
                    $this->session(-5, '13:00-15:00', 'Talkshow Kesehatan Mental & Nutrisi', 'Diskusi panel pentingnya nutrisi seimbang untuk kesejahteraan mental.', ['siti']),
                    $this->session(-4, '07:00-11:00', 'Cardio Dance & Zumba Party', 'Sesi kebugaran aerobik intensitas tinggi yang menyenangkan.'),
                    $this->session(-4, '13:00-15:00', 'Healthy Cooking Demo & Closing', 'Demo memasak makanan sehat praktis dan murah.', ['arnold']),
                ],
                'tickets' => [
                    $this->ticket('General Admission (Free)',      'offline', 0,      5000, -15, -4),
                    $this->ticket('VIP Pass (Includes T-Shirt)',   'offline', 100000, 200,  -15, -4),
                ],
                'collaborators' => [[5, 'co_host']],
            ],

            // ── 6. Masterclass kopi (OFFLINE, ongoing) ───────────────────────
            [
                'title'       => 'Masterclass: Seni Roasting Kopi Nusantara',
                'description' => 'Pelajari teknik rahasia di balik secangkir kopi yang sempurna melalui masterclass seni roasting kopi nusantara. Dipandu oleh master roaster bersertifikat internasional, Anda akan diajak mengenal berbagai profil biji kopi dari Sumatera hingga Papua, cara mengoperasikan mesin roasting, hingga memahami kurva pemanggangan. Acara ini akan ditutup dengan sesi cupping eksklusif untuk melatih kepekaan indra perasa Anda terhadap aneka notes kopi.',
                'type'        => 'Workshop',
                'status'      => 'ongoing',
                'featured'    => true,
                'start'       => -2,
                'end'         => 2,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Bisnis & Ekonomi', 'Seni & Desain'],
                'location'    => [
                    'type'                => 'offline',
                    'location_name'       => 'Kopi Kini Roastery',
                    'location_detail'     => 'Lantai 1, Ruang Workshop',
                    'maps_url'            => 'https://maps.google.com/?q=Senopati+Jakarta',
                    'latitude'            => -6.2345,
                    'longitude'           => 106.8123,
                    'country'             => 'Indonesia',
                    'province'            => 'DKI Jakarta',
                    'city'                => 'Jakarta Selatan',
                    'district'            => 'Kebayoran Baru',
                    'address_detail'      => 'Jl. Senopati No. 88',
                    'offline_instruction' => 'Peserta diharap hadir tepat waktu dan tidak menggunakan parfum berlebih agar tidak mengganggu sesi cupping.',
                ],
                'sessions' => [
                    $this->session(-2, '10:00-12:00', 'Pengenalan Biji Kopi & Teori Roasting', 'Mengenal origin biji kopi nusantara dan teori dasar pemanggangan.', ['hendra']),
                    $this->session(-2, '13:00-16:00', 'Praktek Roasting Kopi', 'Peserta akan langsung mempraktekkan teknik roasting menggunakan mesin.'),
                    $this->session(-1, '10:00-13:00', 'Cupping & Sensory Evaluation', 'Evaluasi hasil roasting dengan cupping standar industri.', ['hendra']),
                ],
                'tickets' => [
                    $this->ticket('Regular Roaster Pass',           'offline', 350000, 20, -2, 8),
                    $this->ticket('VIP Roaster + Coffee Bean Pack', 'offline', 500000, 10, -2, 8),
                ],
                'collaborators' => [],
            ],

            // ── 7. Kursus bahasa Inggris (ONLINE, cancelled) ─────────────────
            [
                'title'       => 'Intensive Course: English for Software Engineers',
                'description' => 'Tingkatkan kemampuan komunikasi bahasa Inggris Anda secara spesifik untuk lingkungan kerja bidang teknologi dan rekayasa perangkat lunak. Melalui kursus intensif ini, Anda akan berlatih melakukan presentasi teknis, memimpin sesi daily stand-up, menulis dokumentasi kode yang profesional, serta berargumen secara efektif saat code review. Penguasaan bahasa Inggris ini akan sangat membantu Anda untuk bekerja secara remote di perusahaan internasional.',
                'type'        => 'Course',
                'status'      => 'cancelled',
                'featured'    => false,
                'start'       => 5,
                'end'         => 12,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Pendidikan', 'Teknik & Tech'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Microsoft Teams',
                    'meeting_link'       => 'https://teams.microsoft.com/l/meetup-join/course',
                    'online_instruction' => 'Siapkan microphone yang jelas dan nyalakan kamera selama sesi diskusi berlangsung.',
                ],
                'sessions' => [
                    $this->session(5,  '19:00-21:00', 'Basic Tech English', 'Materi dasar bahasa Inggris untuk kebutuhan teknis.', ['sarah']),
                    $this->session(7,  '19:00-21:00', 'Writing Code Comments & Documentation', 'Teknik menulis deskripsi dan dokumentasi teknis yang jelas.'),
                    $this->session(9,  '19:00-21:00', 'Daily Standup Mocking & Effective Communication', 'Latihan simulasi rapat harian (scrum) menggunakan Bahasa Inggris.'),
                    $this->session(12, '19:00-21:00', 'Code Review Argumentation & Final Assessment', 'Latihan memberikan argumen dan feedback saat code review.'),
                ],
                'tickets' => [
                    $this->ticket('Student Tech Pass',   'online', 300000, 30, -10, 4),
                    $this->ticket('Regular Tech Pass',   'online', 450000, 50, -10, 4),
                    $this->ticket('Corporate Tech Pass', 'online', 800000, 20, -10, 4),
                ],
                'collaborators' => [],
            ],

            // ── 8. Panel diskusi energi hijau (HYBRID) ───────────────────────
            [
                'title'       => 'Panel Diskusi: Transisi Energi Hijau di Indonesia',
                'description' => 'Mari bahas secara komprehensif mengenai peluang dan tantangan nyata yang dihadapi Indonesia dalam mewujudkan target net-zero emissions. Diskusi panel ini akan menghadirkan para pembuat kebijakan, inovator teknologi hijau, serta pemimpin industri energi yang akan berdebat secara konstruktif tentang transisi dari energi fosil ke energi terbarukan. Sesi ini juga akan membahas aspek pembiayaan hijau (green financing) dan dampaknya terhadap perekonomian lokal.',
                'type'        => 'Panel Discussion',
                'status'      => 'draft',
                'featured'    => true,
                'start'       => 60,
                'end'         => 60,
                'timezone'    => 'Asia/Makassar',
                'host'        => 1,
                'categories'  => ['Ilmu Sosial', 'Teknik & Tech'],
                'location'    => [
                    'type'            => 'hybrid',
                    'platform'        => 'YouTube Live',
                    'meeting_link'    => 'https://youtube.com/live/green-energy-2025',
                    'location_name'   => 'Bali Nusa Dua Convention Center',
                    'location_detail' => 'Nusa Dua Hall',
                    'maps_url'        => 'https://maps.google.com/?q=BNDCC+Bali',
                    'latitude'        => -8.7997,
                    'longitude'       => 115.2285,
                    'country'         => 'Indonesia',
                    'province'        => 'Bali',
                    'city'            => 'Badung',
                    'district'        => 'Kuta Selatan',
                    'address_detail'  => 'Kawasan Pariwisata Nusa Dua Lot NW/1',
                ],
                'sessions' => [
                    $this->session(60, '09:00-12:00', 'Panel Utama: Transisi Energi', 'Diskusi panel utama dengan para ahli.', ['joko']),
                    $this->session(60, '13:30-15:30', 'Sesi Q&A & Diskusi Interaktif', 'Tanya jawab interaktif pemirsa daring dan luring.'),
                ],
                'tickets' => [
                    $this->ticket('Free Online Pass',                       'online',  0,      2000, 10, 59),
                    $this->ticket('Regular Offline Pass',                   'offline', 150000, 200,  10, 50),
                    $this->ticket('VIP Offline Pass + Networking Dinner',   'offline', 400000, 50,   10, 50),
                ],
                'collaborators' => [[2, 'sponsor']],
            ],

            // ── 9. Pelatihan BLS & First Aid (OFFLINE) ───────────────────────
            [
                'title'       => 'Pelatihan Basic Life Support & First Aid',
                'description' => 'Kecelakaan bisa terjadi kapan saja dan di mana saja. Bekali diri Anda dengan pengetahuan krusial melalui pelatihan Basic Life Support (BLS) dan First Aid ini. Program bersertifikat ini dirancang untuk masyarakat umum maupun pekerja kantoran yang ingin belajar cara melakukan Resusitasi Jantung Paru (RJP/CPR), menangani luka pendarahan, tersedak, serta patah tulang sebelum bantuan medis profesional tiba. Keselamatan dimulai dari kesiapsiagaan Anda.',
                'type'        => 'Training',
                'status'      => 'draft',
                'featured'    => false,
                'start'       => 18,
                'end'         => 19,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Kesehatan', 'Pendidikan'],
                'location'    => [
                    'type'                => 'offline',
                    'location_name'       => 'PMI Kota Surabaya',
                    'location_detail'     => 'Aula Utama',
                    'maps_url'            => 'https://maps.google.com/?q=PMI+Surabaya',
                    'latitude'            => -7.2654,
                    'longitude'           => 112.7512,
                    'country'             => 'Indonesia',
                    'province'            => 'Jawa Timur',
                    'city'                => 'Kota Surabaya',
                    'district'            => 'Gubeng',
                    'address_detail'      => 'Jl. Sumatera No. 71',
                    'offline_instruction' => 'Gunakan pakaian bebas rapi dan celana panjang untuk kemudahan sesi praktik RJP (CPR).',
                ],
                'sessions' => [
                    $this->session(18, '08:00-12:00', 'Teori & Praktek P3K Dasar', 'Sesi teori pertolongan pertama pada kecelakaan.', ['rina']),
                    $this->session(18, '13:00-16:00', 'Praktek Resusitasi Jantung Paru (CPR)', 'Latihan fisik melakukan CPR dengan boneka phantom.'),
                    $this->session(19, '08:00-12:00', 'Penanganan Luka Bakar & Patah Tulang', 'Materi teknik pembalutan dan pembidaian darurat.', ['rina']),
                    $this->session(19, '13:00-16:00', 'Evaluasi Akhir & Sertifikasi', 'Ujian kecakapan praktis penanganan darurat.'),
                ],
                'tickets' => [
                    $this->ticket('Student BLS Pass', 'offline', 180000, 20, -5, 15),
                    $this->ticket('General BLS Pass', 'offline', 250000, 40, -5, 15),
                ],
                'collaborators' => [],
            ],

            // ── 10. Talkshow investasi (ONLINE) ──────────────────────────────
            [
                'title'       => 'Talkshow Santai: Cerdas Investasi Saham untuk Pemula',
                'description' => 'Bingung mulai investasi dari mana dan takut terjebak investasi bodong? Yuk ngobrol santai bareng para perencana keuangan bersertifikat yang akan mengupas tuntas cara membaca laporan keuangan dasar, memahami profil risiko, serta merancang money management yang sehat untuk anak muda. Talkshow interaktif ini menggunakan bahasa yang mudah dipahami oleh pemula, tanpa istilah finansial yang rumit, sehingga Anda bisa langsung mempraktekkannya.',
                'type'        => 'Talkshow',
                'status'      => 'draft',
                'featured'    => false,
                'start'       => 2,
                'end'         => 2,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Bisnis & Ekonomi'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom',
                    'meeting_link'       => 'https://zoom.us/j/talkshow-investasi-2025',
                    'online_instruction' => 'Sesi tanya jawab akan menggunakan fitur Q&A di Zoom.',
                ],
                'sessions' => [
                    $this->session(2, '19:00-20:30', 'Materi Investasi Saham', 'Pemaparan materi investasi untuk pemula.', ['gerry']),
                    $this->session(2, '20:30-21:30', 'Sesi Q&A & Tanya Jawab Interaktif', 'Konsultasi portofolio investasi pemula.'),
                ],
                'tickets' => [
                    $this->ticket('Regular Entry',                          'online', 25000, 500, -15, 1),
                    $this->ticket('VIP Entry + E-Certificate & Materials',  'online', 75000, 100, -15, 1),
                ],
                'collaborators' => [],
            ],
        ];
    }
}
