<?php

namespace Tests\Feature;

use App\Party;
use App\PartyInvitation;
use App\Show;
use App\ShowVideo;
use App\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Laravel\Passport\Passport;
use Tests\TestCase;

class AdminApiTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'config.admin_emails' => ['admin@example.test'],
        ]);
        DB::purge('sqlite');
        $this->assertSame(':memory:', DB::connection()->getDatabaseName());
        $this->artisan('migrate', ['--force' => true]);
    }

    private function user($name, $email = null)
    {
        return User::create(['name' => $name, 'email' => $email ?: $name . '@example.test',
            'password' => 'fixture-password', 'is_admin' => false, 'is_online' => false])->fresh();
    }

    private function party($host, $title = 'Admin movie')
    {
        $show = Show::forceCreate(['title' => $title, 'title_type' => 'movie']);
        $video = ShowVideo::forceCreate(['show_id' => $show->id, 'duration' => 7200, 'video_url' => 'https://example.test/video.mp4']);
        $party = Party::create(['creator_id' => $host->id, 'show_video_id' => $video->id,
            'is_playing' => false, 'is_expired' => false, 'current_time' => 0, 'last_activity_at' => now()]);
        $party->members()->attach($host->id, ['is_active' => false]);
        return $party;
    }

    public function test_others_get_a_not_found()
    {
        Passport::actingAs($this->user('Someone'));
        $this->getJson('/api/admin')->assertStatus(404);
    }

    public function test_me_says_whether_the_user_can_view_the_admin_page()
    {
        Passport::actingAs($this->user('Someone'));
        $this->getJson('/api/me')->assertOk()->assertJson(['can_view_admin' => false]);

        Passport::actingAs($this->user('Admin', 'admin@example.test'));
        $this->getJson('/api/me')->assertOk()->assertJson(['can_view_admin' => true]);
    }

    public function test_other_users_never_carry_the_flag()
    {
        $host = $this->user('Host');
        $party = $this->party($host);
        Passport::actingAs($this->user('Admin', 'admin@example.test'));

        $this->assertArrayNotHasKey('can_view_admin', $party->fresh()->toArray()['members'][0]);
    }

    public function test_guests_are_unauthenticated()
    {
        $this->getJson('/api/admin')->assertStatus(401);
    }

    public function test_the_admin_email_sees_the_newest_users_parties_and_invitations()
    {
        $admin = $this->user('Admin', 'ADMIN@example.test');
        $host = $this->user('Host');
        $guest = $this->user('Guest');
        $older = $this->party($host, 'Older movie');
        $newer = $this->party($host, 'Newer movie');
        PartyInvitation::create(['party_id' => $older->id, 'sender_id' => $host->id, 'recipient_id' => $guest->id,
            'invitation_code' => 'old', 'action' => null, 'duration' => 1800, 'expires_at' => Carbon::now()->subMinute()]);
        PartyInvitation::create(['party_id' => $newer->id, 'sender_id' => $host->id, 'recipient_id' => $guest->id,
            'invitation_code' => 'new', 'action' => 'accepted', 'duration' => 1800, 'expires_at' => Carbon::now()->addMinutes(30)]);
        Passport::actingAs($admin);

        $response = $this->getJson('/api/admin')->assertOk();

        // A migration also seeds a user, older than these.
        $this->assertSame(['Guest', 'Host', 'Admin'], array_slice(array_column($response->json('users'), 'name'), 0, 3));
        $this->assertSame(2, $response->json('users.1.parties_count'));
        $this->assertArrayNotHasKey('password', $response->json('users.0'));
        $this->assertSame(['Newer movie', 'Older movie'], array_column($response->json('parties'), 'title'));
        $this->assertSame('Host', $response->json('parties.0.creator.name'));
        $this->assertSame(['accepted', 'expired'], array_column($response->json('invitations'), 'status'));
        $this->assertSame('Guest', $response->json('invitations.0.recipient.name'));
    }
}
