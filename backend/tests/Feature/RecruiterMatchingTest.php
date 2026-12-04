<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\User;
use App\Models\Skill;
use App\Models\UserSkillScore;
use App\Models\SoulboundToken;
use App\Services\Blockchain\SoulboundTokenService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Hash;

class RecruiterMatchingTest extends TestCase
{
    use DatabaseTransactions;

    protected User $recruiter;
    protected User $member;
    protected User $organizer;
    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->recruiter = User::firstOrCreate(
            ['email' => 'test.recruiter@example.com'],
            [
                'name' => 'HR Testing',
                'password' => Hash::make('password123'),
                'role' => 'recruiter',
                'status' => 'active',
                'is_verified' => true,
            ]
        );

        $this->member = User::firstOrCreate(
            ['email' => 'test.member.rbac@example.com'],
            [
                'name' => 'Member Testing',
                'email' => 'test.member.rbac@example.com',
                'password' => Hash::make('password123'),
                'role' => 'participant',
                'status' => 'active',
                'is_verified' => true,
                'phone' => '081299998888',
            ]
        );

        $this->organizer = User::firstOrCreate(
            ['email' => 'test.organizer.rbac@example.com'],
            [
                'name' => 'Organizer Testing',
                'password' => Hash::make('password123'),
                'role' => 'organizer',
                'status' => 'active',
                'is_verified' => true,
            ]
        );

        $this->admin = User::firstOrCreate(
            ['email' => 'test.admin.rbac@example.com'],
            [
                'name' => 'Admin Testing',
                'password' => Hash::make('password123'),
                'role' => 'admin',
                'status' => 'active',
                'is_verified' => true,
            ]
        );
    }

    public function test_tc01_and_tc02_all_existing_roles_and_recruiter_can_login()
    {
        foreach ([$this->recruiter, $this->member, $this->organizer, $this->admin] as $account) {
            $response = $this->postJson('/api/login', [
                'email' => $account->email,
                'password' => 'password123',
            ]);

            $response->assertStatus(200)
                ->assertJsonPath('data.role', $account->role)
                ->assertJsonStructure(['access_token', 'data' => ['id', 'role']]);
        }
    }

    public function test_tc04_guest_cannot_access_recruiter_only_endpoints()
    {
        $this->getJson('/api/recruiter/dashboard')->assertStatus(401);
        $this->getJson('/api/recruiter/candidates')->assertStatus(401);
        $this->getJson('/api/recruiter/candidates/' . $this->member->id)->assertStatus(401);
        $this->postJson('/api/recruiter/skill-match', [
            'required_skills' => ['Laravel', 'React'],
        ])->assertStatus(401);
        $this->postJson('/api/v1/talents/matching', [
            'required_skills' => ['Python'],
        ])->assertStatus(401);
        $this->postJson('/api/talents/matching', [
            'required_skills' => ['Python'],
        ])->assertStatus(401);
        $this->postJson('/api/v1/talents/send-offer', [])->assertStatus(401);
    }

    public function test_tc05_member_and_organizer_are_forbidden_from_recruiter_endpoints()
    {
        foreach ([$this->member, $this->organizer] as $nonRecruiter) {
            $this->actingAs($nonRecruiter)
                ->getJson('/api/recruiter/dashboard')
                ->assertStatus(403);

            $this->actingAs($nonRecruiter)
                ->getJson('/api/recruiter/candidates')
                ->assertStatus(403);

            $this->actingAs($nonRecruiter)
                ->getJson('/api/recruiter/candidates/' . $this->member->id)
                ->assertStatus(403);

            $this->actingAs($nonRecruiter)
                ->postJson('/api/recruiter/skill-match', [
                    'required_skills' => ['Laravel', 'React'],
                ])
                ->assertStatus(403);

            $this->actingAs($nonRecruiter)
                ->postJson('/api/v1/talents/matching', [
                    'required_skills' => ['Python'],
                ])
                ->assertStatus(403);
        }
    }

    public function test_recruiter_dashboard_endpoint_and_no_fake_stats()
    {
        $response = $this->actingAs($this->recruiter)->getJson('/api/recruiter/dashboard');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'success',
            'data' => [
                'stats' => ['total_candidates', 'total_verified_credentials'],
                'recent_candidates',
            ]
        ]);
        $response->assertJsonMissingPath('data.stats.active_industry_partners');
        $response->assertJsonMissingPath('data.stats.match_rate_average');
    }

    public function test_recruiter_candidates_list_and_privacy_restrictions()
    {
        $listRes = $this->actingAs($this->recruiter)->getJson('/api/recruiter/candidates?tier=Platinum');
        $listRes->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data',
                'meta' => ['total', 'current_page'],
            ]);

        // Recruiter cannot see private candidate email/phone without owner consent
        $detailRes = $this->actingAs($this->recruiter)->getJson('/api/recruiter/candidates/' . $this->member->id);
        $detailRes->assertStatus(200)
            ->assertJsonPath('data.id', $this->member->id)
            ->assertJsonPath('data.email', null)
            ->assertJsonPath('data.phone', null)
            ->assertJsonPath('data.contact_visible', false);

        // Admin can inspect private contact if needed
        $adminDetailRes = $this->actingAs($this->admin)->getJson('/api/recruiter/candidates/' . $this->member->id);
        $adminDetailRes->assertStatus(200)
            ->assertJsonPath('data.email', $this->member->email)
            ->assertJsonPath('data.contact_visible', true);
    }

    public function test_tc06_recruiter_can_run_skill_match_and_talent_matching()
    {
        $payload = [
            'job_title'       => 'Fullstack Web Engineer',
            'required_skills' => ['Laravel', 'React', 'MySQL', 'Software Testing'],
        ];

        $response = $this->actingAs($this->recruiter)->postJson('/api/recruiter/skill-match', $payload);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'mode',
                'data' => [
                    'job_title',
                    'required_skills',
                    'total_evaluated',
                    'candidates',
                ]
            ]);

        $matchingRes = $this->actingAs($this->recruiter)->postJson('/api/v1/talents/matching', [
            'required_skills' => ['Python', 'SQL'],
            'top_k' => 5,
        ]);

        $matchingRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure(['data' => ['topCandidates', 'metrics']]);
    }

    public function test_tc07_public_profile_accessible_by_guest_and_recruiter()
    {
        $this->getJson('/api/profile/' . $this->member->id)
            ->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->actingAs($this->recruiter)
            ->getJson('/api/profile/' . $this->member->id)
            ->assertStatus(200)
            ->assertJsonPath('success', true);
    }

    public function test_tc08_credential_verification_returns_authentic_status_no_fake_verified()
    {
        $validCode = 'CERT-AUTH-' . rand(1000, 9999);
        SoulboundToken::create([
            'user_id'          => $this->member->id,
            'credential_code'  => $validCode,
            'ticket_code'      => $validCode,
            'token_id'         => '#SBT-AUTH-' . rand(1000, 9999),
            'title'            => 'Authentic SBT Credential',
            'issuer'           => 'KampusX Verified Authority',
            'contract_address' => SoulboundTokenService::CONTRACT_ADDRESS,
            'minting_status'   => 'MINTED',
            'is_revoked'       => false,
            'tx_hash'          => '0x' . hash('sha256', $validCode),
        ]);

        $revokedCode = 'CERT-REV-' . rand(1000, 9999);
        SoulboundToken::create([
            'user_id'           => $this->member->id,
            'credential_code'   => $revokedCode,
            'ticket_code'       => $revokedCode,
            'token_id'          => '#SBT-REV-' . rand(1000, 9999),
            'title'             => 'Revoked SBT Credential',
            'issuer'            => 'KampusX Verified Authority',
            'contract_address'  => SoulboundTokenService::CONTRACT_ADDRESS,
            'minting_status'    => 'MINTED',
            'is_revoked'        => true,
            'revocation_reason' => 'Dibatalkan untuk pengujian',
            'tx_hash'           => '0x' . hash('sha256', $revokedCode),
        ]);

        // Valid credential
        $this->getJson("/api/blockchain/verify/{$validCode}")
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('verification_status', 'VERIFIED');

        $this->getJson("/api/certificates/{$validCode}")
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('verification_status', 'VERIFIED');

        // Revoked credential MUST NOT return success=true or verified_onchain
        $this->getJson("/api/blockchain/verify/{$revokedCode}")
            ->assertStatus(200)
            ->assertJsonPath('success', false)
            ->assertJsonPath('verification_status', 'REVOKED');

        $this->getJson("/api/certificates/{$revokedCode}")
            ->assertStatus(200)
            ->assertJsonPath('success', false)
            ->assertJsonPath('verification_status', 'REVOKED');

        // Non-existent credential MUST return 404 NOT_FOUND (not fake Ahmad Fauzi verified data)
        $this->getJson('/api/blockchain/verify/NON-EXISTENT-CODE-999')
            ->assertStatus(404)
            ->assertJsonPath('success', false)
            ->assertJsonPath('verification_status', 'NOT_FOUND');

        $this->getJson('/api/certificates/NON-EXISTENT-CODE-999')
            ->assertStatus(404)
            ->assertJsonPath('success', false)
            ->assertJsonPath('verification_status', 'NOT_FOUND');
    }

    public function test_tc10_logout_revokes_token_and_blocks_subsequent_recruiter_access()
    {
        $loginRes = $this->postJson('/api/login', [
            'email' => $this->recruiter->email,
            'password' => 'password123',
        ])->assertStatus(200);

        $token = $loginRes->json('access_token');

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/recruiter/dashboard')
            ->assertStatus(200);

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->postJson('/api/logout')
            ->assertStatus(200);

        // Clear cached Sanctum guard user in test kernel before verifying token revocation
        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->getJson('/api/recruiter/dashboard')
            ->assertStatus(401);
    }

    public function test_u2_chintya_job_matching_api_integration_and_profile_resolution()
    {
        $skillPython = Skill::create(['name' => 'Python U2 Test', 'category' => 'Data']);
        $skillSql = Skill::create(['name' => 'SQL U2 Test', 'category' => 'Data']);
        $skillRust = Skill::create(['name' => 'Rust U2 Unused', 'category' => 'Systems']);

        $memberTwo = User::create([
            'name' => 'Kandidat Kedua',
            'email' => 'kandidat2.u2@example.com',
            'password' => Hash::make('password123'),
            'role' => 'participant',
            'status' => 'active',
            'is_verified' => true,
        ]);

        $skillOther = Skill::create(['name' => 'Docker U2 Other', 'category' => 'DevOps']);

        // member memiliki Python (0.9) & SQL (0.8); memberTwo memiliki SQL (0.5) + Docker (0.9, other_skills)
        UserSkillScore::create(['user_id' => $this->member->id, 'skill_id' => $skillPython->id, 'score' => 0.90000]);
        UserSkillScore::create(['user_id' => $this->member->id, 'skill_id' => $skillSql->id, 'score' => 0.80000]);
        UserSkillScore::create(['user_id' => $memberTwo->id, 'skill_id' => $skillSql->id, 'score' => 0.50000]);
        UserSkillScore::create(['user_id' => $memberTwo->id, 'skill_id' => $skillOther->id, 'score' => 0.90000]);

        // 1. /api/public/skills mengembalikan daftar skill beserta jumlah kandidat cocok
        $skillsRes = $this->getJson('/api/public/skills');
        $skillsRes->assertStatus(200)
            ->assertJsonFragment(['id' => $skillPython->id, 'name' => 'Python U2 Test', 'matched_candidates_count' => 1])
            ->assertJsonFragment(['id' => $skillSql->id, 'name' => 'SQL U2 Test', 'matched_candidates_count' => 2]);

        // 2. /api/job-matching/search menghitung cosine similarity & mengurutkan ranking descending
        $matchRes = $this->actingAs($this->recruiter)->postJson('/api/job-matching/search', [
            'required_skills' => [$skillPython->id, $skillSql->id],
        ]);

        $matchRes->assertStatus(200)
            ->assertJsonPath('total_members', 2)
            ->assertJsonPath('results.0.id', $this->member->id)
            ->assertJsonPath('results.1.id', $memberTwo->id);

        $firstScore = $matchRes->json('results.0.match_score');
        $secondScore = $matchRes->json('results.1.match_score');
        $this->assertGreaterThan($secondScore, $firstScore);
        $this->assertLessThanOrEqual(1.0, $firstScore);

        // 3. Ketika skill tidak dimiliki kandidat manapun, hasil harus kosong (tanpa fallback dummy)
        $emptyRes = $this->actingAs($this->recruiter)->postJson('/api/job-matching/search', [
            'required_skills' => [$skillRust->id],
        ]);
        $emptyRes->assertStatus(200)
            ->assertJsonPath('total_members', 0)
            ->assertJsonCount(0, 'results');

        // 4. ID kandidat hasil matching mengarah ke detail recruiter & public profile yang benar
        $this->actingAs($this->recruiter)
            ->getJson('/api/recruiter/candidates/' . $this->member->id)
            ->assertStatus(200)
            ->assertJsonPath('data.id', $this->member->id)
            ->assertJsonPath('data.skills.' . $skillPython->name, 0.9);

        $this->actingAs($this->recruiter)
            ->getJson('/api/profile/' . $this->member->id)
            ->assertStatus(200)
            ->assertJsonPath('data.profile.id', $this->member->id);
    }
}
