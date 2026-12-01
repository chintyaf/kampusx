<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Seeder untuk modul poin / gamifikasi KampusX.
 *
 * Sumber data: kehadiran nyata (attendance_logs → tickets), sehingga poin hanya
 * diberikan ke peserta yang benar-benar hadir di event yang sudah berlangsung.
 * Jalankan SETELAH seeder registrasi & kehadiran.
 *
 * Mengisi tabel:
 *  - activities           (check_in, ask_question, booth_visit)
 *  - rewards              (reward global & lokal per event)
 *  - point_transactions   (global, local, credit, pengeluaran & refund saat redeem)
 *  - local_member_points  (saldo poin lokal per user per event)
 *  - redemption_history   (riwayat penukaran reward)
 *  - users                (kolom points, tier, reward_credits ikut disinkronkan)
 *
 * Jalankan:  php artisan db:seed --class=PointSeeder
 */
class PointSeeder extends Seeder
{
    /** Batas minimal Global Points untuk tiap tier. */
    private const TIER_THRESHOLDS = [
        'Diamond'  => 3000,
        'Platinum' => 1500,
        'Gold'     => 500,
        'Silver'   => 100,
        'Bronze'   => 0,
    ];

    /** Berapa hari masa berlaku Reward Credits. */
    private const CREDIT_VALID_DAYS = 90;

    public function run(): void
    {
        mt_srand(2026); // hasil seed konsisten setiap dijalankan
        $now = Carbon::now();

        DB::transaction(function () use ($now) {
            $activities = $this->seedActivities($now);

            $participants = DB::table('users')
                ->where('role', 'participant')
                ->where('status', 'active')
                ->whereNull('deleted_at')
                ->pluck('id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $attendances = $this->loadAttendances();

            if (empty($participants) || $attendances->isEmpty()) {
                $this->command?->warn('Belum ada data kehadiran. Jalankan seeder registrasi & kehadiran dulu.');
                return;
            }

            $rewards = $this->seedRewards($now, $attendances->pluck('event_id')->unique()->all());

            // Bersihkan data poin lama supaya seeder bisa dijalankan ulang
            DB::table('redemption_history')->delete();
            DB::table('point_transactions')->delete();
            DB::table('local_member_points')->delete();

            $transactions  = [];
            $localBalance  = []; // [user_id][event_id] => int
            $globalPoints  = []; // [user_id] => int
            $creditBalance = []; // [user_id] => int (credit aktif)
            $lastEarned    = []; // [user_id] => Carbon (waktu poin terakhir didapat)

            foreach ($participants as $userId) {
                $globalPoints[$userId]  = 0;
                $creditBalance[$userId] = 0;
            }

            // Satu baris = satu peserta yang hadir di satu event
            foreach ($attendances as $att) {
                $userId  = (int) $att->user_id;
                $eventId = (int) $att->event_id;
                $at      = Carbon::parse($att->first_scan);

                // --- Poin LOKAL dari aktivitas di event ---
                $this->addLocal($transactions, $localBalance, $userId, $eventId, $activities['check_in'], $at);

                for ($i = 0, $n = mt_rand(0, 3); $i < $n; $i++) {
                    $this->addLocal($transactions, $localBalance, $userId, $eventId, $activities['ask_question'], $at->copy()->addMinutes(10 * ($i + 1)));
                }
                for ($i = 0, $n = mt_rand(0, 4); $i < $n; $i++) {
                    $this->addLocal($transactions, $localBalance, $userId, $eventId, $activities['booth_visit'], $at->copy()->addMinutes(20 * ($i + 1)));
                }

                // --- Poin GLOBAL (menentukan tier) ---
                $global = [100, 150, 200, 250][mt_rand(0, 3)];
                $globalPoints[$userId] += $global;
                $transactions[] = $this->row($userId, $eventId, null, $global, 'global', 'Poin global kehadiran event', $at);

                // --- Reward CREDITS (bisa expired) ---
                if (mt_rand(1, 100) <= 60) {
                    $credit  = [20, 30, 50][mt_rand(0, 2)];
                    $expires = $at->copy()->addDays(self::CREDIT_VALID_DAYS);
                    $expired = $expires->lt($now);

                    $transactions[] = $this->row(
                        $userId, $eventId, null, $credit, 'credit',
                        'Reward credits dari event', $at,
                        null, $expires, $expired
                    );

                    if (! $expired) {
                        $creditBalance[$userId] += $credit;
                    }
                }

                // Penukaran reward baru boleh terjadi setelah poin ini didapat
                $earnedUntil = $at->copy()->addMinutes(90);
                if (! isset($lastEarned[$userId]) || $earnedUntil->gt($lastEarned[$userId])) {
                    $lastEarned[$userId] = $earnedUntil;
                }
            }

            // --- Penukaran reward (redeem) ---
            $redemptions = [];
            $this->seedRedemptions(
                $now, $participants, $rewards, $localBalance, $creditBalance,
                $lastEarned, $transactions, $redemptions
            );

            // --- Simpan ke DB ---
            foreach (array_chunk($transactions, 500) as $chunk) {
                DB::table('point_transactions')->insert($chunk);
            }

            $localRows = [];
            foreach ($localBalance as $userId => $perEvent) {
                foreach ($perEvent as $eventId => $balance) {
                    $localRows[] = [
                        'user_id'        => $userId,
                        'event_id'       => $eventId,
                        'points_balance' => $balance,
                        'created_at'     => $now,
                        'updated_at'     => $now,
                    ];
                }
            }
            foreach (array_chunk($localRows, 500) as $chunk) {
                DB::table('local_member_points')->insert($chunk);
            }

            foreach (array_chunk($redemptions, 500) as $chunk) {
                DB::table('redemption_history')->insert($chunk);
            }

            // --- Sinkronkan kolom di tabel users ---
            foreach ($participants as $userId) {
                DB::table('users')->where('id', $userId)->update([
                    'points'         => $globalPoints[$userId],
                    'tier'           => $this->resolveTier($globalPoints[$userId]),
                    'reward_credits' => max(0, $creditBalance[$userId]),
                    'updated_at'     => $now,
                ]);
            }

            $this->command?->info(sprintf(
                'PointSeeder selesai: %d kehadiran → %d transaksi, %d saldo lokal, %d redemption.',
                $attendances->count(), count($transactions), count($localRows), count($redemptions)
            ));
        });
    }

    /* ------------------------------------------------------------------ */

    /**
     * Peserta yang benar-benar hadir: satu baris per (user, event) beserta
     * waktu check-in pertamanya. Lewat tickets.participant_id karena
     * attendance_logs.user_id bisa kosong.
     */
    private function loadAttendances()
    {
        return DB::table('attendance_logs as a')
            ->join('tickets as t', 't.id', '=', 'a.ticket_id')
            ->join('users as u', 'u.id', '=', 't.participant_id')
            ->join('events as e', 'e.id', '=', 'a.event_id')
            ->where('u.role', 'participant')
            ->where('u.status', 'active')
            ->whereNull('u.deleted_at')
            ->whereNull('e.deleted_at')
            ->groupBy('t.participant_id', 'a.event_id')
            ->selectRaw('t.participant_id as user_id, a.event_id, MIN(a.scan_time) as first_scan')
            ->orderBy('first_scan')
            ->orderBy('user_id')
            ->orderBy('a.event_id')
            ->get();
    }

    /** Pastikan 3 activity ada, kembalikan array [slug => ['id','points']]. */
    private function seedActivities(Carbon $now): array
    {
        $defs = [
            ['check_in',     'Check-in Kehadiran',            50, 'Poin lokal untuk check-in kehadiran di event.'],
            ['ask_question', 'Tanya Jawab (Ask Question)',    10, 'Poin lokal untuk mengajukan pertanyaan di event.'],
            ['booth_visit',  'Kunjungan Booth (Booth Visit)', 15, 'Poin lokal untuk mengunjungi stan/booth.'],
        ];

        $result = [];
        foreach ($defs as [$slug, $name, $points, $desc]) {
            $existing = DB::table('activities')->where('slug', $slug)->first();

            if ($existing) {
                $id     = $existing->id;
                $points = $existing->points_rewarded; // hormati nilai yang sudah ada
            } else {
                $id = DB::table('activities')->insertGetId([
                    'name'            => $name,
                    'slug'            => $slug,
                    'points_rewarded' => $points,
                    'type'            => 'local',
                    'description'     => $desc,
                    'is_active'       => 1,
                    'created_at'      => $now,
                    'updated_at'      => $now,
                ]);
            }

            $result[$slug] = ['id' => $id, 'points' => $points];
        }

        return $result;
    }

    /** Buat reward global + lokal, kembalikan daftar reward (array of object). */
    private function seedRewards(Carbon $now, array $attendedEventIds): array
    {
        $globalRewards = [
            ['Voucher Diskon Tiket 10%', 'Diskon 10% untuk pembelian tiket event berikutnya.', 40, 100, 2, 'digital'],
            ['Stiker Pack KampusX',      'Paket stiker eksklusif KampusX.',                      30, 200, 3, 'physical'],
            ['Tumbler KampusX',          'Tumbler stainless edisi terbatas.',                    80,  50, 1, 'physical'],
        ];

        foreach ($globalRewards as [$title, $desc, $cost, $stock, $limit, $rType]) {
            DB::table('rewards')->updateOrInsert(
                ['title' => $title, 'event_id' => null],
                [
                    'description'    => $desc,
                    'points_cost'    => $cost,
                    'stock'          => $stock,
                    'limit_per_user' => $limit,
                    'reward_type'    => $rType,
                    'type'           => 'global',
                    'is_active'      => 1,
                    'created_at'     => $now,
                    'updated_at'     => $now,
                ]
            );
        }

        // Reward lokal hanya untuk event yang memang ada pesertanya
        $events = DB::table('events')
            ->whereIn('id', $attendedEventIds)
            ->orderBy('id')
            ->limit(3)
            ->pluck('title', 'id');

        foreach ($events as $eventId => $eventTitle) {
            DB::table('rewards')->updateOrInsert(
                ['title' => 'Merchandise Eksklusif Event', 'event_id' => $eventId],
                [
                    'description'    => 'Merchandise khusus peserta ' . $eventTitle . '.',
                    'points_cost'    => 100,
                    'stock'          => 30,
                    'limit_per_user' => 1,
                    'reward_type'    => 'physical',
                    'type'           => 'local',
                    'is_active'      => 1,
                    'created_at'     => $now,
                    'updated_at'     => $now,
                ]
            );
        }

        return DB::table('rewards')->where('is_active', 1)->get()->all();
    }

    /** Simulasikan sebagian peserta menukar reward. */
    private function seedRedemptions(
        Carbon $now,
        array $participants,
        array $rewards,
        array &$localBalance,
        array &$creditBalance,
        array $lastEarned,
        array &$transactions,
        array &$redemptions
    ): void {
        $stock    = [];
        $perUser  = []; // [user][reward] => jumlah yang berhasil
        $statuses = ['pending', 'claimed', 'delivered', 'cancelled'];

        foreach ($rewards as $r) {
            $stock[$r->id] = $r->stock; // null = tak terbatas
        }

        foreach ($participants as $userId) {
            if (! isset($lastEarned[$userId])) {
                continue; // belum pernah dapat poin
            }
            if (mt_rand(1, 100) > 35) {
                continue; // ~35% peserta pernah redeem
            }

            $reward = $rewards[array_rand($rewards)];

            if ($stock[$reward->id] !== null && $stock[$reward->id] <= 0) {
                continue;
            }
            if ($reward->limit_per_user !== null
                && ($perUser[$userId][$reward->id] ?? 0) >= $reward->limit_per_user) {
                continue;
            }

            // Penukaran terjadi SETELAH poin didapat
            $at = $lastEarned[$userId]->copy()->addMinutes(mt_rand(30, 2880));
            if ($at->gt($now)) {
                $at = $now->copy();
            }

            if ($reward->type === 'local') {
                // Pakai saldo lokal di event yang sama
                $eventBalances = $localBalance[$userId] ?? [];
                if (! isset($eventBalances[$reward->event_id])
                    || $eventBalances[$reward->event_id] < $reward->points_cost) {
                    continue;
                }
                $localBalance[$userId][$reward->event_id] -= $reward->points_cost;
                $txType  = 'local';
                $eventId = $reward->event_id;
            } else {
                // Reward global dibayar pakai Reward Credits
                if (($creditBalance[$userId] ?? 0) < $reward->points_cost) {
                    continue;
                }
                $creditBalance[$userId] -= $reward->points_cost;
                $txType  = 'credit';
                $eventId = null;
            }

            $status    = $statuses[mt_rand(0, 3)];
            $updatedAt = $at;

            $transactions[] = $this->row(
                $userId, $eventId, null, -$reward->points_cost, $txType,
                'Penukaran reward: ' . $reward->title, $at, $reward->id
            );

            if ($status === 'cancelled') {
                // Dibatalkan: poin dikembalikan, stok & kuota per user tidak terpakai
                $updatedAt = $at->copy()->addMinutes(mt_rand(10, 600));
                if ($updatedAt->gt($now)) {
                    $updatedAt = $now->copy();
                }

                $transactions[] = $this->row(
                    $userId, $eventId, null, $reward->points_cost, $txType,
                    'Refund penukaran reward (dibatalkan): ' . $reward->title, $updatedAt, $reward->id
                );

                if ($txType === 'local') {
                    $localBalance[$userId][$eventId] += $reward->points_cost;
                } else {
                    $creditBalance[$userId] += $reward->points_cost;
                }
            } else {
                if ($stock[$reward->id] !== null) {
                    $stock[$reward->id]--;
                }
                $perUser[$userId][$reward->id] = ($perUser[$userId][$reward->id] ?? 0) + 1;
            }

            $redemptions[] = [
                'user_id'             => $userId,
                'reward_id'           => $reward->id,
                'points_spent'        => $reward->points_cost,
                'status'              => $status,
                'notes'               => null,
                'cancellation_reason' => $status === 'cancelled' ? 'Dibatalkan oleh peserta.' : null,
                'redeemed_at'         => $at,
                'created_at'          => $at,
                'updated_at'          => $updatedAt,
            ];
        }

        // Update sisa stok reward
        foreach ($rewards as $r) {
            if ($r->stock !== null) {
                DB::table('rewards')->where('id', $r->id)->update(['stock' => $stock[$r->id]]);
            }
        }
    }

    /** Tambah transaksi poin lokal + update saldo lokal in-memory. */
    private function addLocal(
        array &$transactions,
        array &$localBalance,
        int $userId,
        int $eventId,
        array $activity,
        Carbon $at
    ): void {
        $localBalance[$userId][$eventId] = ($localBalance[$userId][$eventId] ?? 0) + $activity['points'];

        $transactions[] = $this->row(
            $userId, $eventId, $activity['id'], $activity['points'], 'local',
            'Poin lokal dari aktivitas event', $at
        );
    }

    /** Bentuk satu baris point_transactions. */
    private function row(
        int $userId,
        ?int $eventId,
        ?int $activityId,
        int $amount,
        string $type,
        string $description,
        Carbon $at,
        ?int $rewardId = null,
        ?Carbon $expiresAt = null,
        bool $isExpired = false
    ): array {
        return [
            'user_id'     => $userId,
            'event_id'    => $eventId,
            'activity_id' => $activityId,
            'amount'      => $amount,
            'type'        => $type,
            'description' => $description,
            'expires_at'  => $expiresAt,
            'is_expired'  => $isExpired ? 1 : 0,
            'created_at'  => $at,
            'updated_at'  => $at,
            'reward_id'   => $rewardId,
        ];
    }

    private function resolveTier(int $points): string
    {
        foreach (self::TIER_THRESHOLDS as $tier => $min) {
            if ($points >= $min) {
                return $tier;
            }
        }

        return 'Bronze';
    }
}
