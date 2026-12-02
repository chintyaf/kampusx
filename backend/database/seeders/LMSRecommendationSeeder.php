<?php

namespace Database\Seeders;

use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Rekomendasi learning path per user (tabel recommendations) - versi sederhana.
 *
 * - cbf_score (content-based) : cosine similarity antara skor skill user (user_skill_scores)
 *                               dan bobot skill path (lesson_skills).
 * - cf_score  (collaborative) : porsi "peer" (user yang punya enrollment sama dengan user ini)
 *                               yang juga mengambil path tersebut. Tanpa enrollment -> semua user lain.
 * - score = CBF_WEIGHT * cbf + CF_WEIGHT * cf, lalu diurutkan -> rank_position 1..TOP_N.
 *
 * Path yang sedang diikuti / sudah selesai tidak direkomendasikan.
 *
 * Jalankan SETELAH LMSCompletionSeeder dan UserSkillScoreSeeder.
 * Aman diulang: rekomendasi content_type 'learning_path' milik user dihapus lalu dibuat ulang.
 */
class LMSRecommendationSeeder extends Seeder
{
    private const CONTENT_TYPE = 'learning_path';

    private const TOP_N = 3;

    private const CBF_WEIGHT = 0.6;

    private const CF_WEIGHT = 0.4;

    public function run(): void
    {
        $now = Carbon::now();

        $pathIds = DB::table('learning_paths')->where('status', 'published')->pluck('id')->all();
        if (empty($pathIds)) {
            $this->command?->warn('Belum ada learning_paths. Seeder dilewati.');
            return;
        }

        // Vektor skill tiap path: [path_id][skill_id] => bobot
        $pathVec = [];
        $rows = DB::table('lesson_skills as ls')
            ->join('lessons as l', 'l.id', '=', 'ls.lesson_id')
            ->join('modules as m', 'm.id', '=', 'l.module_id')
            ->selectRaw('m.learning_path_id as path_id, ls.skill_id, SUM(ls.relevance_weight) as w')
            ->groupBy('m.learning_path_id', 'ls.skill_id')
            ->get();
        foreach ($rows as $r) {
            $pathVec[$r->path_id][$r->skill_id] = (float) $r->w;
        }

        // Vektor skill user: [user_id][skill_id] => score
        $userVec = [];
        foreach (DB::table('user_skill_scores')->get(['user_id', 'skill_id', 'score']) as $r) {
            $userVec[$r->user_id][$r->skill_id] = (float) $r->score;
        }

        // Enrollment: [user_id][path_id] => status
        $enrolled = [];
        foreach (DB::table('enrollments')->get(['user_id', 'learning_path_id', 'status']) as $e) {
            $enrolled[$e->user_id][$e->learning_path_id] = $e->status;
        }

        $userIds = DB::table('users')->where('role', 'participant')->where('status', 'active')->pluck('id')->all();
        $insert = [];

        foreach ($userIds as $uid) {
            $mine = $enrolled[$uid] ?? [];

            // Peer untuk collaborative filtering
            $peers = [];
            foreach ($enrolled as $other => $paths) {
                if ($other === $uid) {
                    continue;
                }
                if (empty($mine) || array_intersect_key($mine, $paths)) {
                    $peers[] = $other;
                }
            }

            $candidates = [];
            foreach ($pathIds as $pid) {
                // Lewati path yang sedang diikuti atau sudah selesai
                if (in_array($mine[$pid] ?? null, ['active', 'completed'], true)) {
                    continue;
                }

                $cbf = $this->cosine($userVec[$uid] ?? [], $pathVec[$pid] ?? []);

                $cf = 0.0;
                if (! empty($peers)) {
                    $hit = 0;
                    foreach ($peers as $peer) {
                        if (isset($enrolled[$peer][$pid])) {
                            $hit++;
                        }
                    }
                    $cf = $hit / count($peers);
                }

                $candidates[] = [
                    'pid' => $pid,
                    'cbf' => $cbf,
                    'cf' => $cf,
                    'score' => self::CBF_WEIGHT * $cbf + self::CF_WEIGHT * $cf,
                ];
            }

            usort($candidates, fn ($a, $b) => $b['score'] <=> $a['score']);

            foreach (array_slice($candidates, 0, self::TOP_N) as $i => $c) {
                $insert[] = [
                    'user_id' => $uid,
                    'content_type' => self::CONTENT_TYPE,
                    'content_id' => $c['pid'],
                    'cbf_score' => round($c['cbf'], 6),
                    'cf_score' => round($c['cf'], 6),
                    'score' => round($c['score'], 6),
                    'rank_position' => $i + 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        DB::transaction(function () use ($userIds, $insert) {
            DB::table('recommendations')
                ->where('content_type', self::CONTENT_TYPE)
                ->whereIn('user_id', $userIds)
                ->delete();

            foreach (array_chunk($insert, 500) as $chunk) {
                DB::table('recommendations')->insert($chunk);
            }
        });

        $this->command?->info(sprintf('LMSRecommendationSeeder selesai: %d rekomendasi untuk %d user.', count($insert), count($userIds)));
    }

    private function cosine(array $a, array $b): float
    {
        $dot = 0.0;
        foreach ($a as $k => $v) {
            if (isset($b[$k])) {
                $dot += $v * $b[$k];
            }
        }

        $na = sqrt(array_sum(array_map(fn ($v) => $v * $v, $a)));
        $nb = sqrt(array_sum(array_map(fn ($v) => $v * $v, $b)));

        return ($na > 0 && $nb > 0) ? $dot / ($na * $nb) : 0.0;
    }
}
