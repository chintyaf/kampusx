<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (!Schema::hasTable('users') || !Schema::hasColumn('users', 'role')) {
            return;
        }

        $driver = DB::getDriverName();
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            $column = DB::selectOne("SHOW COLUMNS FROM users LIKE 'role'");
            $type = $column->Type ?? '';

            if (!str_contains($type, "'recruiter'")) {
                DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('participant','organizer','admin','committee','recruiter') NOT NULL DEFAULT 'participant'");
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (!Schema::hasTable('users') || !Schema::hasColumn('users', 'role')) {
            return;
        }

        $driver = DB::getDriverName();
        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            $hasRecruiters = DB::table('users')->where('role', 'recruiter')->exists();
            if (!$hasRecruiters) {
                DB::statement("ALTER TABLE users MODIFY COLUMN role ENUM('participant','organizer','admin','committee') NOT NULL DEFAULT 'participant'");
            }
        }
    }
};
