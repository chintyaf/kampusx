<?php

namespace Database\Seeders;

use Database\Seeders\Concerns\SeedsEvents;
use Illuminate\Database\Seeder;

class PublishedEventSeeder extends Seeder
{
    use SeedsEvents;

    public function run(): void
    {
        if (! $this->loadReferences()) {
            return;
        }

        $created = $this->seedEvents($this->events());

        $this->command->info("🎉 PublishedEventSeeder selesai: {$created} event published dibuat.");
    }

    protected function speakers(): array
    {
        return [
            'ari'        => ['name' => 'Dr. Ari Prasetyo',        'role' => 'Keynote Speaker',   'bio' => 'Pakar kepemimpinan.',                       'expertise' => ['Leadership']],
            'sitirahayu' => ['name' => 'Prof. Siti Rahayu',       'role' => 'Moderator',         'bio' => 'Guru besar hukum siber.',                   'expertise' => ['Hukum Digital']],
            'dewi'       => ['name' => 'Psikolog Dewi Lestari',   'role' => 'Narasumber',        'bio' => 'Psikolog klinis berpengalaman 10 tahun.',   'expertise' => ['Psikologi Klinis']],
            'alya'       => ['name' => 'Alya Ramadhani',          'role' => 'Awardee Chevening', 'bio' => 'Mahasiswa S2 di University of Edinburgh.',  'expertise' => ['Beasiswa']],
            'reza'       => ['name' => 'Reza Wirawan',            'role' => 'Trainer',           'bio' => 'Trainer komunikasi berpengalaman.',         'expertise' => ['Public Speaking', 'Communication']],
            'budig'      => ['name' => 'Dr. Budi Gunawan',        'role' => 'Keynote',           'bio' => 'Dokter spesialis penyakit dalam.',          'expertise' => ['Kesehatan Preventif']],
        ];
    }

    /**
     * start/end     = offset hari dari hari ini
     * host          = index institusi (0-based, urut id)
     * organizer     = index organizer (0-based, urut id; berputar jika melebihi jumlah)
     * collaborators = [[index institusi, role], ...]
     * {year}        = diganti tahun berjalan
     */
    private function events(): array
    {
        return [

            // 1
            [
                'organizer'   => 0,
                'title'       => 'National Youth Leadership Summit {year}',
                'description' => 'Summit kepemimpinan pemuda nasional yang mempertemukan 500 pemimpin muda dari 34 provinsi. Peserta akan mengikuti sesi plenary, workshop kepemimpinan, serta mentoring eksklusif bersama tokoh-tokoh nasional dari dunia politik, bisnis, dan sosial. Jadilah bagian dari generasi pemimpin Indonesia masa depan.',
                'type'        => 'Conference',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 20,
                'end'         => 21,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Ilmu Sosial', 'Pendidikan'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Hotel Grand Hyatt Jakarta',
                    'location_detail' => 'Grand Ballroom Lantai 3',
                    'maps_url'        => 'https://maps.google.com/?q=Grand+Hyatt+Jakarta',
                    'latitude'        => -6.1944,
                    'longitude'       => 106.8230,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Pusat',
                    'district'        => 'Menteng',
                    'address_detail'  => 'Jl. MH. Thamrin No. 28-30',
                ],
                'sessions' => [
                    $this->session(20, '08:00-10:00', 'Opening & Keynote', 'Pembukaan resmi oleh Menteri Pemuda.', ['ari']),
                ],
                'tickets' => [
                    $this->ticket('Early Bird', 'offline', 250000, 200, -10, 10),
                    $this->ticket('Regular',    'offline', 350000, 300, 11, 18),
                ],
                'collaborators' => [[0, 'co_host']], // sama dengan host → akan dilewati
            ],

            // 2
            [
                'organizer'   => 1,
                'title'       => 'Bootcamp Full-Stack Web Development (React + Laravel)',
                'description' => 'Bootcamp intensif 4 minggu yang akan membawa Anda dari nol hingga mampu membangun aplikasi web full-stack secara profesional. Kurikulum mencakup HTML/CSS, JavaScript modern, React.js, Node.js, hingga Laravel sebagai back-end. Dilengkapi dengan proyek nyata, code review, dan sertifikat kelulusan yang diakui industri.',
                'type'        => 'Bootcamp',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 35,
                'end'         => 63,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Teknik & Tech', 'Pendidikan'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom + Discord',
                    'meeting_link'       => 'https://zoom.us/j/fullstack-bootcamp-2025',
                    'online_instruction' => 'Join Discord server untuk akses materi dan tugas harian.',
                ],
                'sessions' => [
                    $this->session(35, '19:00-21:30', 'Week 1: HTML, CSS & JS Dasar', 'Fondasi web development.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Bootcamp', 'online', 1500000, 60, -5, 30),
                ],
            ],

            // 3
            [
                'organizer'   => 2,
                'title'       => 'Konser Amal: Musik untuk Negeri',
                'description' => 'Konser musik amal dengan menampilkan 10 band indie terbaik Indonesia. Seluruh hasil penjualan tiket akan disumbangkan untuk beasiswa pendidikan anak-anak kurang mampu di pelosok negeri. Nikmati malam penuh harmoni sambil berkontribusi nyata untuk masa depan pendidikan Indonesia.',
                'type'        => 'Networking Event',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 12,
                'end'         => 12,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 2,
                'categories'  => ['Musik & Hiburan', 'Ilmu Sosial'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Lapangan Parkir Selatan GBK',
                    'location_detail' => 'Open Stage Area',
                    'maps_url'        => 'https://maps.google.com/?q=GBK+Senayan',
                    'latitude'        => -6.2183,
                    'longitude'       => 106.8025,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Selatan',
                    'district'        => 'Senayan',
                    'address_detail'  => 'Jl. Pintu Senayan I, Gelora',
                ],
                'sessions' => [
                    $this->session(12, '17:00-23:00', 'Show Night', 'Penampilan 10 band indie.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Festival', 'offline', 100000, 3000, -7, 11),
                ],
                'collaborators' => [[1, 'sponsor']],
            ],

            // 4
            [
                'organizer'   => 3,
                'title'       => 'Seminar Nasional Hukum Digital & Keamanan Siber',
                'description' => 'Seminar yang membahas lanskap hukum di era digital, termasuk regulasi perlindungan data pribadi (UU PDP), kejahatan siber, hak kekayaan intelektual digital, serta kontrak elektronik. Pembicara dari Kementerian Komunikasi, Badan Siber Nasional (BSSN), dan pakar hukum TI terkemuka akan hadir untuk memberikan perspektif komprehensif.',
                'type'        => 'Panel Discussion',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 25,
                'end'         => 25,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Ilmu Sosial', 'Teknik & Tech'],
                'location'    => [
                    'type'            => 'hybrid',
                    'platform'        => 'YouTube Live',
                    'meeting_link'    => 'https://youtube.com/live/hukum-digital-2025',
                    'location_name'   => 'Auditorium Fakultas Hukum UI',
                    'location_detail' => 'Gedung D, Lantai 4',
                    'maps_url'        => 'https://maps.google.com/?q=Fakultas+Hukum+UI+Depok',
                    'latitude'        => -6.3625,
                    'longitude'       => 106.8275,
                    'country'         => 'Indonesia',
                    'province'        => 'Jawa Barat',
                    'city'            => 'Kota Depok',
                    'district'        => 'Beji',
                    'address_detail'  => 'Kampus UI, Depok',
                ],
                'sessions' => [
                    $this->session(25, '09:00-13:00', 'Panel: UU PDP & Implikasinya', 'Diskusi mendalam mengenai UU Perlindungan Data Pribadi.', ['sitirahayu']),
                ],
                'tickets' => [
                    $this->ticket('Online (Gratis)',    'online',  0,     5000, -3, 24),
                    $this->ticket('Offline (Terbatas)', 'offline', 75000, 150,  -3, 22),
                ],
            ],

            // 5
            [
                'organizer'   => 4,
                'title'       => 'Workshop Fotografi: Streetphotography & Lightroom',
                'description' => 'Asah kemampuan fotografi jalanan Anda bersama fotografer profesional yang karyanya telah terpajang di galeri internasional. Anda akan belajar teknik komposisi, membaca cahaya alami, hingga alur kerja pasca-produksi menggunakan Lightroom untuk menghasilkan foto yang bercerita dan memukau.',
                'type'        => 'Workshop',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 8,
                'end'         => 8,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 3,
                'categories'  => ['Seni & Desain'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Kemang Art Space',
                    'location_detail' => 'Studio B',
                    'maps_url'        => 'https://maps.google.com/?q=Kemang+Jakarta+Selatan',
                    'latitude'        => -6.2607,
                    'longitude'       => 106.8135,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Selatan',
                    'district'        => 'Kemang',
                    'address_detail'  => 'Jl. Kemang Raya No. 5',
                ],
                'sessions' => [
                    $this->session(8, '07:00-17:00', 'Hunting Foto & Editing', 'Sesi langsung ke lapangan dilanjutkan editing.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Workshop', 'offline', 450000, 25, -1, 6),
                ],
            ],

            // 6
            [
                'organizer'   => 0,
                'title'       => 'Talkshow: Mental Health di Era Gen Z',
                'description' => 'Sesi bincang-bincang terbuka mengenai isu kesehatan mental yang kerap dihadapi generasi Z: kecemasan akademik, social media pressure, dan burnout. Hadirkan Psikolog klinis, konten kreator kesehatan mental, dan mahasiswa yang telah berhasil melewati masa krisis. Gratis dan terbuka untuk umum.',
                'type'        => 'Talkshow',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 6,
                'end'         => 6,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 4,
                'categories'  => ['Kesehatan', 'Pendidikan'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom',
                    'meeting_link'       => 'https://zoom.us/j/mental-health-genz',
                    'online_instruction' => 'Peserta bebas mematikan kamera untuk menjaga privasi.',
                ],
                'sessions' => [
                    $this->session(6, '19:00-21:00', 'Cerita & Solusi', 'Bincang bersama narasumber.', ['dewi']),
                ],
                'tickets' => [
                    $this->ticket('Tiket Gratis', 'online', 0, 1000, -2, 5),
                ],
            ],

            // 7
            [
                'organizer'   => 1,
                'title'       => 'Lomba Karya Tulis Ilmiah Nasional {year}',
                'description' => 'Ajang bergengsi bagi mahasiswa S1 & S2 dari seluruh Indonesia untuk menuangkan gagasan inovatif dalam bentuk karya tulis ilmiah. Tema tahun ini: "Inovasi Berkelanjutan untuk Indonesia Emas 2045." Total hadiah Rp 50 juta dan kesempatan mempresentasikan karya di seminar nasional.',
                'type'        => 'Competition',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 50,
                'end'         => 52,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Pendidikan', 'Ilmu Sosial'],
                'location'    => [
                    'type'            => 'hybrid',
                    'platform'        => 'Zoom',
                    'meeting_link'    => 'https://zoom.us/j/lktin-2025',
                    'location_name'   => 'Gedung Rektorat UGM',
                    'location_detail' => 'Ruang Sidang Utama',
                    'maps_url'        => 'https://maps.google.com/?q=UGM+Yogyakarta',
                    'latitude'        => -7.7714,
                    'longitude'       => 110.3772,
                    'country'         => 'Indonesia',
                    'province'        => 'DI Yogyakarta',
                    'city'            => 'Kota Yogyakarta',
                    'district'        => 'Caturtunggal',
                    'address_detail'  => 'Bulaksumur, Caturtunggal',
                ],
                'sessions' => [
                    $this->session(50, '08:00-16:00', 'Presentasi Finalis', 'Presentasi 10 karya tulis terbaik.'),
                ],
                'tickets' => [
                    // hybrid tapi hanya tiket offline → online_quota akan null
                    $this->ticket('Pendaftaran Tim', 'offline', 100000, 200, -15, 40),
                ],
                'collaborators' => [[2, 'co_host']],
            ],

            // 8
            [
                'organizer'   => 2,
                'title'       => 'Webinar: Cara Dapat Beasiswa S2 Luar Negeri',
                'description' => 'Pelajari strategi dan rahasia sukses mendapatkan beasiswa penuh untuk studi S2 di luar negeri dari para awardee Chevening, DAAD, Fulbright, dan LPDP. Mereka akan berbagi pengalaman nyata mulai dari persiapan berkas, tips wawancara, hingga kehidupan sebagai penerima beasiswa di negeri orang.',
                'type'        => 'Webinar',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 3,
                'end'         => 3,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Pendidikan'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Google Meet',
                    'meeting_link'       => 'https://meet.google.com/beasiswa-luar-negeri',
                    'online_instruction' => 'Link aktif 15 menit sebelum acara. Siapkan pertanyaan Anda!',
                ],
                'sessions' => [
                    $this->session(3, '15:00-17:30', 'Sharing Session', 'Berbagi pengalaman dari para penerima beasiswa.', ['alya']),
                ],
                'tickets' => [
                    $this->ticket('Tiket Gratis', 'online', 0, 2000, -4, 2),
                ],
            ],

            // 9
            [
                'organizer'   => 3,
                'title'       => 'Pelatihan Public Speaking & Presentasi Profesional',
                'description' => 'Kuasai seni berbicara di depan umum dan presentasi yang meyakinkan dalam pelatihan intensif dua hari ini. Melalui latihan praktik yang intensif dengan umpan balik langsung dari pelatih bersertifikat, Anda akan belajar mengontrol rasa gugup, membangun koneksi dengan audiens, serta merancang struktur presentasi yang memukau.',
                'type'        => 'Training',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 17,
                'end'         => 18,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 2,
                'categories'  => ['Pendidikan', 'Bisnis & Ekonomi'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Surabaya Business Center',
                    'location_detail' => 'Ruang Pelatihan A',
                    'maps_url'        => 'https://maps.google.com/?q=Surabaya+Business+Center',
                    'latitude'        => -7.2571,
                    'longitude'       => 112.7510,
                    'country'         => 'Indonesia',
                    'province'        => 'Jawa Timur',
                    'city'            => 'Kota Surabaya',
                    'district'        => 'Tegalsari',
                    'address_detail'  => 'Jl. Pemuda No. 17, Embong Kaliasin',
                ],
                'sessions' => [
                    $this->session(17, '08:30-17:00', 'Fondasi Public Speaking', 'Teori dan praktik dasar.', ['reza']),
                    $this->session(18, '08:30-16:00', 'Simulasi & Feedback', 'Praktik dan review intensif.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Pelatihan', 'offline', 750000, 30, -8, 15),
                ],
            ],

            // 10
            [
                'organizer'   => 4,
                'title'       => 'Expo Startup & Pameran Produk Digital {year}',
                'description' => 'Pameran terbesar untuk startup Indonesia yang menghadirkan lebih dari 80 booth pameran dari berbagai tahapan bisnis. Temukan produk-produk digital inovatif, jalin kolaborasi dengan founder lain, serta bertemu langsung dengan 20+ investor aktif yang siap mendanai ide terbaik Anda.',
                'type'        => 'Networking Event',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 40,
                'end'         => 41,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 1,
                'categories'  => ['Bisnis & Ekonomi', 'Teknik & Tech'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Jakarta International Expo (JIExpo)',
                    'location_detail' => 'Hall B2 & B3',
                    'maps_url'        => 'https://maps.google.com/?q=JIExpo+Kemayoran',
                    'latitude'        => -6.1564,
                    'longitude'       => 106.8451,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Pusat',
                    'district'        => 'Kemayoran',
                    'address_detail'  => 'Jl. Benyamin Sueb, Kemayoran',
                ],
                'sessions' => [
                    $this->session(40, '10:00-20:00', 'Opening Day 1', 'Pembukaan dan tour pameran.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Pengunjung',            'offline', 50000,  10000, -20, 38),
                    $this->ticket('Tiket VIP (Investor Lounge)', 'offline', 500000, 100,   -20, 35),
                ],
                'collaborators' => [[3, 'sponsor']],
            ],

            // 11
            [
                'organizer'   => 0,
                'title'       => 'Kelas Online: Menulis Konten & Copywriting',
                'description' => 'Pelajari seni menulis konten yang menarik, persuasif, dan mampu menggerakkan pembaca untuk mengambil tindakan. Dari penulisan caption media sosial, artikel blog SEO, hingga email marketing yang efektif, semua akan dibahas tuntas dengan contoh kasus nyata dari brand-brand besar Indonesia.',
                'type'        => 'Course',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 15,
                'end'         => 22,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Seni & Desain', 'Bisnis & Ekonomi'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom',
                    'meeting_link'       => 'https://zoom.us/j/copywriting-course-2025',
                    'online_instruction' => 'Rekaman sesi tersedia di Google Drive untuk peserta yang tidak bisa hadir langsung.',
                ],
                'sessions' => [
                    $this->session(15, '19:00-21:00', 'Sesi 1: Dasar Copywriting', 'Framework AIDA dan penerapannya.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Kelas', 'online', 175000, 200, -6, 13),
                ],
            ],

            // 12
            [
                'organizer'   => 1,
                'title'       => 'Summit Kesehatan & Wellness Indonesia {year}',
                'description' => 'Konferensi kesehatan tahunan yang membahas tren terkini di bidang preventif health, nutrisi berbasis riset, teknologi kesehatan (healthtech), serta gaya hidup aktif. Lebih dari 30 dokter spesialis, ahli gizi, dan inovator healthtech hadir untuk berbagi wawasan terdepan bagi masyarakat Indonesia.',
                'type'        => 'Conference',
                'status'      => 'published',
                'featured'    => true,
                'start'       => 55,
                'end'         => 56,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 4,
                'categories'  => ['Kesehatan', 'Teknik & Tech'],
                'location'    => [
                    'type'            => 'hybrid',
                    'platform'        => 'YouTube Live',
                    'meeting_link'    => 'https://youtube.com/live/health-summit-2025',
                    'location_name'   => 'Bali International Convention Centre (BICC)',
                    'location_detail' => 'Plenary Hall',
                    'maps_url'        => 'https://maps.google.com/?q=BICC+Bali',
                    'latitude'        => -8.7268,
                    'longitude'       => 115.1700,
                    'country'         => 'Indonesia',
                    'province'        => 'Bali',
                    'city'            => 'Badung',
                    'district'        => 'Kuta',
                    'address_detail'  => 'Kawasan ITDC, Nusa Dua',
                ],
                'sessions' => [
                    $this->session(55, '08:00-10:30', 'Opening & Plenary', 'Sambutan dan sesi plenary.', ['budig']),
                ],
                'tickets' => [
                    $this->ticket('Online',          'online',  0,       10000, -10, 54),
                    $this->ticket('Offline Regular', 'offline', 500000,  500,   -10, 50),
                    $this->ticket('Offline VIP',     'offline', 1500000, 50,    -10, 45),
                ],
                'collaborators' => [[0, 'co_host']],
            ],

            // 13
            [
                'organizer'   => 2,
                'title'       => 'Workshop Animasi 2D: Dari Sketch ke Animasi Digital',
                'description' => 'Wujudkan karakter animasi impian Anda dalam workshop intensif sehari ini! Dipandu oleh animator profesional yang telah berkontribusi pada produksi animasi internasional, Anda akan berlatih teknik sketsa karakter, prinsip animasi 12 dasar, hingga menganimasikan karakter menggunakan software Procreate dan Animate CC.',
                'type'        => 'Workshop',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 28,
                'end'         => 28,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 3,
                'categories'  => ['Seni & Desain', 'Teknik & Tech'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Gedung Kreatif Bandung',
                    'location_detail' => 'Studio Animasi Lt. 2',
                    'maps_url'        => 'https://maps.google.com/?q=Braga+Bandung',
                    'latitude'        => -6.9175,
                    'longitude'       => 107.6098,
                    'country'         => 'Indonesia',
                    'province'        => 'Jawa Barat',
                    'city'            => 'Kota Bandung',
                    'district'        => 'Sumur Bandung',
                    'address_detail'  => 'Jl. Braga No. 55, Bandung',
                ],
                'sessions' => [
                    $this->session(28, '09:00-18:00', 'Sketch & Animate', 'Dari kertas ke layar digital.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Workshop', 'offline', 550000, 20, -2, 26),
                ],
            ],

            // 14
            [
                'organizer'   => 3,
                'title'       => 'Webinar Karir: Tips Lolos Seleksi BUMN & CPNS {year}',
                'description' => 'Pelajari strategi jitu untuk lolos seleksi masuk BUMN bergengsi dan ujian CPNS dari para alumni yang telah berhasil. Materi mencakup persiapan psikotes, TKD, wawancara HRD, hingga assessment center. Bonus: simulasi soal TKD eksklusif dan sesi tanya jawab langsung dengan narasumber.',
                'type'        => 'Webinar',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 9,
                'end'         => 9,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 0,
                'categories'  => ['Pendidikan', 'Bisnis & Ekonomi'],
                'location'    => [
                    'type'               => 'online',
                    'platform'           => 'Zoom',
                    'meeting_link'       => 'https://zoom.us/j/karir-bumn-cpns-2025',
                    'online_instruction' => 'Peserta mendapatkan modul PDF setelah mendaftar.',
                ],
                'sessions' => [
                    $this->session(9, '13:00-16:00', 'Tips & Trik BUMN/CPNS', 'Sharing dari alumni sukses.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Webinar', 'online', 30000, 3000, -5, 8),
                ],
            ],

            // 15
            [
                'organizer'   => 4,
                'title'       => 'Workshop Memasak: Authentic Italian Cuisine',
                'description' => 'Ikuti perjalanan kuliner ke Italia tanpa harus keluar negeri! Chef berpengalaman yang pernah magang di restoran Michelin Star Italia akan mengajarkan resep dan teknik autentik membuat pasta dari nol, saus ragù bolognese, risotto, dan tiramisu klasik. Semua bahan telah disediakan, dan Anda pulang dengan membawa makanan hasil kreasi sendiri.',
                'type'        => 'Workshop',
                'status'      => 'published',
                'featured'    => false,
                'start'       => 16,
                'end'         => 16,
                'timezone'    => 'Asia/Jakarta',
                'host'        => 2,
                'categories'  => ['Bisnis & Ekonomi'],
                'location'    => [
                    'type'            => 'offline',
                    'location_name'   => 'Studio Dapur Kulinara',
                    'location_detail' => 'Area Cooking Class',
                    'maps_url'        => 'https://maps.google.com/?q=Pondok+Indah+Jakarta',
                    'latitude'        => -6.2755,
                    'longitude'       => 106.7880,
                    'country'         => 'Indonesia',
                    'province'        => 'DKI Jakarta',
                    'city'            => 'Jakarta Selatan',
                    'district'        => 'Pondok Indah',
                    'address_detail'  => 'Jl. Metro Pondok Indah No. 10',
                ],
                'sessions' => [
                    $this->session(16, '10:00-14:00', 'Italian Cooking Class', 'Memasak pasta, risotto, dan tiramisu.'),
                ],
                'tickets' => [
                    $this->ticket('Tiket Cooking Class', 'offline', 650000, 16, -3, 14),
                ],
            ],
        ];
    }
}
