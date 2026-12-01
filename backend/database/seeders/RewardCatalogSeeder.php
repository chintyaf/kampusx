<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RewardCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $now = now();

        $rewards = [
            // ticket_discount: reward_value = persentase diskon
            [
                'code'            => 'DISC-10',
                'name'            => 'Diskon Tiket 10%',
                'description'     => 'Potongan 10% untuk pembelian tiket event berikutnya.',
                'reward_type'     => 'ticket_discount',
                'reward_value'    => 10,
                'quota'           => 100,
                'remaining_quota' => 100,
                'cost_budget'     => 500000,
                'is_active'       => true,
            ],
            [
                'code'            => 'DISC-25',
                'name'            => 'Diskon Tiket 25%',
                'description'     => 'Potongan 25% untuk pembelian tiket event berikutnya.',
                'reward_type'     => 'ticket_discount',
                'reward_value'    => 25,
                'quota'           => 50,
                'remaining_quota' => 38,
                'cost_budget'     => 750000,
                'is_active'       => true,
            ],
            [
                'code'            => 'DISC-50',
                'name'            => 'Diskon Tiket 50%',
                'description'     => 'Potongan 50% untuk satu tiket event pilihan.',
                'reward_type'     => 'ticket_discount',
                'reward_value'    => 50,
                'quota'           => 20,
                'remaining_quota' => 5,
                'cost_budget'     => 1000000,
                'is_active'       => true,
            ],

            // bonus_points: reward_value = jumlah poin
            [
                'code'            => 'BONUS-100',
                'name'            => 'Bonus 100 Poin',
                'description'     => 'Tambahan 100 poin ke akun kamu.',
                'reward_type'     => 'bonus_points',
                'reward_value'    => 100,
                'quota'           => 200,
                'remaining_quota' => 164,
                'cost_budget'     => 200000,
                'is_active'       => true,
            ],
            [
                'code'            => 'BONUS-500',
                'name'            => 'Bonus 500 Poin',
                'description'     => 'Tambahan 500 poin ke akun kamu.',
                'reward_type'     => 'bonus_points',
                'reward_value'    => 500,
                'quota'           => 50,
                'remaining_quota' => 50,
                'cost_budget'     => 500000,
                'is_active'       => true,
            ],

            // exclusive_access: reward_value = 0 (tidak bernilai angka)
            [
                'code'            => 'ACCESS-VIP',
                'name'            => 'Akses VIP Event',
                'description'     => 'Akses area VIP dan sesi tertutup pada event pilihan.',
                'reward_type'     => 'exclusive_access',
                'reward_value'    => 0,
                'quota'           => 30,
                'remaining_quota' => 12,
                'cost_budget'     => 1500000,
                'is_active'       => true,
            ],
            [
                'code'            => 'ACCESS-EARLY',
                'name'            => 'Early Access Pendaftaran',
                'description'     => 'Daftar lebih awal sebelum pendaftaran dibuka untuk umum.',
                'reward_type'     => 'exclusive_access',
                'reward_value'    => 0,
                'quota'           => 100,
                'remaining_quota' => 71,
                'cost_budget'     => 300000,
                'is_active'       => true,
            ],

            // contoh reward nonaktif & habis, supaya filter UI ikut teruji
            [
                'code'            => 'DISC-70-OLD',
                'name'            => 'Diskon Tiket 70% (Periode Lama)',
                'description'     => 'Promo periode lalu, sudah tidak berlaku.',
                'reward_type'     => 'ticket_discount',
                'reward_value'    => 70,
                'quota'           => 10,
                'remaining_quota' => 0,
                'cost_budget'     => 700000,
                'is_active'       => false,
            ],
        ];

        $rows = array_map(fn ($r) => $r + [
            'created_at' => $now,
            'updated_at' => $now,
        ], $rewards);

        DB::table('rewards_catalog')->upsert(
            $rows,
            ['code'], // kunci unik
            [
                'name', 'description', 'reward_type', 'reward_value',
                'quota', 'remaining_quota', 'cost_budget', 'is_active', 'updated_at',
            ]
        );
    }
}
