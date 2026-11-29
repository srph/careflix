<?php

namespace App\Http\Controllers;

use App\Party;
use App\PartyInvitation;
use App\User;
use Carbon\Carbon;

class AdminController extends Controller
{
    const LIMIT = 30;

    /**
     * The newest users, parties and invitations, for the admin page.
     * Each row is spelled out here so nothing private (tokens, access codes) slips through.
     */
    public function index()
    {
        $users = User::withCount('parties')
            ->orderBy('id', 'desc')
            ->limit(self::LIMIT)
            ->get()
            ->map(function (User $user) {
                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->avatar,
                    'discord_username' => $user->discord_username,
                    'parties_count' => (int) $user->parties_count,
                    'created_at' => $this->iso($user->created_at),
                ];
            });

        $parties = Party::with('creator')
            ->orderBy('id', 'desc')
            ->limit(self::LIMIT)
            ->get()
            ->map(function (Party $party) {
                return [
                    'id' => $party->id,
                    'title' => $this->title($party),
                    'creator' => $party->creator ? $this->person($party->creator) : null,
                    'members' => $party->members->map(function (User $member) {
                        return $this->person($member);
                    })->values(),
                    'last_activity_at' => $this->iso($party->last_activity_at),
                    'created_at' => $this->iso($party->created_at),
                ];
            });

        $invitations = PartyInvitation::with('party')
            ->orderBy('id', 'desc')
            ->limit(self::LIMIT)
            ->get()
            ->map(function (PartyInvitation $invitation) {
                $expired = $invitation->action === 'pending' && Carbon::parse($invitation->expires_at)->isPast();
                return [
                    'id' => $invitation->id,
                    'party_id' => $invitation->party_id,
                    'title' => $invitation->party ? $this->title($invitation->party) : null,
                    'sender' => $invitation->sender ? $this->person($invitation->sender) : null,
                    'recipient' => $invitation->recipient ? $this->person($invitation->recipient) : null,
                    'status' => $expired ? 'expired' : $invitation->action,
                    'created_at' => $this->iso($invitation->created_at),
                ];
            });

        return [
            'users' => $users,
            'parties' => $parties,
            'invitations' => $invitations,
        ];
    }

    private function person(User $user)
    {
        return ['id' => $user->id, 'name' => $user->name, 'avatar' => $user->avatar];
    }

    // "Show", or "Show · Season 1 · Episode" for a series.
    private function title(Party $party)
    {
        $video = $party->video;
        if (!$video || !$video->show) return null;
        if ($video->show->title_type !== 'series') return $video->show->title;
        return implode(' · ', array_filter([$video->show->title, optional($video->group)->title, $video->title]));
    }

    // SQL timestamps are stored in the app timezone, not the viewer's.
    private function iso($value)
    {
        return $value ? Carbon::parse($value, config('app.timezone'))->toIso8601String() : null;
    }
}
