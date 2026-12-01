<?php

namespace Database\Seeders\Concerns;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Logika insert event beserta relasinya (lokasi, sesi, speaker, tiket, kolaborator).
 * Seeder yang memakai trait ini cukup menyediakan data lewat speakers() dan events().
 */
trait SeedsEvents
{
    /** Status event yang sesinya sudah tampil ke publik. */
    protected array $publishedStatuses = ['published', 'ongoing', 'post_event', 'completed'];

    protected array $organizerIds = [];
    protected array $institutions = [];
    protected array $eventTypes = [];
    protected array $categories = [];
    protected int $bannerNumber = 1;

    /** Pool speaker: ['key' => ['name', 'role', 'bio', 'expertise']] */
    abstract protected function speakers(): array;

    // ─────────────────────────────────────────────────────────────
    // Entry point
    // ─────────────────────────────────────────────────────────────

    protected function loadReferences(): bool
    {
        $ids = fn ($query) => $query->orderBy('id')->pluck('id')->map(fn ($id) => (int) $id)->all();

        $this->organizerIds = $ids(DB::table('users')->where('role', 'organizer'));
        $this->institutions = $ids(DB::table('institutions'));
        $this->eventTypes   = DB::table('event_types')->pluck('id', 'name')->all();
        $this->categories   = DB::table('categories')->pluck('id', 'name')->all();

        if (! $this->organizerIds || ! $this->institutions || ! $this->eventTypes) {
            $this->command->warn('Jalankan UserSeeder, InstitutionSeeder, dan EventTypeSeeder terlebih dahulu!');
            return false;
        }

        return true;
    }

    protected function seedEvents(array $events): int
    {
        $speakers = $this->speakers();
        $created  = 0;

        // Nomor banner melanjutkan jumlah event yang sudah ada
        $this->bannerNumber = DB::table('events')->count() + 1;

        foreach ($events as $event) {
            $created += $this->seedEvent($event, $speakers) ? 1 : 0;
        }

        return $created;
    }

    // ─────────────────────────────────────────────────────────────
    // Insert satu event (dalam satu transaksi)
    // ─────────────────────────────────────────────────────────────

    private function seedEvent(array $e, array $speakerPool): bool
    {
        $title = $this->year($e['title']);
        $slug  = Str::slug($title);

        if (DB::table('events')->where('slug', $slug)->exists()) {
            $this->command->warn("⏭️  Dilewati (sudah ada): {$title}");
            return false;
        }

        DB::transaction(function () use ($e, $speakerPool, $title, $slug) {
            $now    = now();
            $hostId = $this->institutions[$e['host']] ?? $this->institutions[0];
            $end    = $this->day($e['end'])->endOfDay();
            $organizerId = $this->organizerIds[($e['organizer'] ?? 0) % count($this->organizerIds)];

            $eventId = DB::table('events')->insertGetId([
                'organizer_id'   => $organizerId,
                'institution_id' => $hostId,
                'title'          => $title,
                'slug'           => $slug,
                'description'    => $this->year($e['description']),
                'image_path'     => "event-banners/{$this->bannerNumber}.jpg",
                'start_date'     => $this->day($e['start'])->startOfDay(),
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

        $this->bannerNumber++;
        $this->command->info("✅ Event seeded: {$title}");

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
        $published  = in_array($e['status'], $this->publishedStatuses, true);
        $speakerIds = []; // cache speaker per event

        foreach ($e['sessions'] as $s) {
            $sessionId = DB::table('event_sessions')->insertGetId([
                'event_id'     => $eventId,
                'title'        => $this->year($s['title']),
                'description'  => $this->year($s['description']),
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
    // Helper untuk mendefinisikan data
    // ─────────────────────────────────────────────────────────────

    /** Offset hari dari hari ini (0 = hari ini, -1 = kemarin, 2 = lusa). */
    private function day(int $offset): Carbon
    {
        return Carbon::today()->addDays($offset);
    }

    /** Ganti placeholder {year} dengan tahun berjalan. */
    private function year(string $text): string
    {
        return str_replace('{year}', (string) now()->year, $text);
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
}
