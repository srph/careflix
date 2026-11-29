<?php

namespace App;

use Illuminate\Notifications\Notifiable;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Passport\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'name', 'email', 'password', 'is_admin', 'is_online'
    ];

    /**
     * The attributes that should be hidden for arrays.
     *
     * @var array
     */
    protected $hidden = [
        'password', 'remember_token', 'request_access',
    ];

    /**
     * The attributes that should be cast to native types.
     *
     * @var array
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'request_access_verified_at' => 'datetime',
        'is_online' => 'boolean'
    ];

    public function setPasswordAttribute($value) {
        $this->attributes['password'] = $value === null ? null : bcrypt($value);
    }

    public function needsRequestAccess() {
        return trim((string) config('config.request_access_code')) !== '' && $this->request_access_verified_at === null;
    }

    public function parties() {
        return $this->belongsToMany(Party::class)->withPivot('is_active', 'is_dismissed');
    }

    public function invitations() {
        return $this->hasMany(PartyInvitation::class, 'recipient_id')
            ->pending()
            ->with('party')
            ->orderBy('created_at');
    }

    /**
     * Search for a user by name or email
     * 
     * @param  \Illuminate\Database\Eloquent\Builder $query
     * @param  string $search
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeSearch(\Illuminate\Database\Eloquent\Builder $query, $search) {
        return $query->where(function($query) use ($search) {
            $parameter = "%{$search}%";
            
            // https://stackoverflow.com/a/21216559/2698227
            $query->whereRaw('lower(name) like (?)', $parameter)
                ->orWhereRaw('lower(email) like (?)', $parameter);
        })->limit(10);
    }

    /**
     * Get all users except for the authenticated user
     * 
     * @param  \Illuminate\Database\Eloquent\Builder $query
     * @param  string $search
     * @return \Illuminate\Database\Eloquent\Builder
     */
    public function scopeExceptSelf(\Illuminate\Database\Eloquent\Builder $query) {
        return $query->where('id', '!=', request()->user()->id);
    }

    // Not the old `is_admin` column: there's no admin role yet, just a list of emails.
    public function canViewAdmin() {
        $emails = array_map('strtolower', config('config.admin_emails', []));
        return $this->email !== null && in_array(strtolower($this->email), $emails, true);
    }

    // Only the signed-in user's own responses append this, so the UI can link to the admin page.
    public function getCanViewAdminAttribute() {
        return $this->canViewAdmin();
    }

    /**
     * Check user is the recipient of an invitation
     */
    public function isRecipientOf(PartyInvitation $invitation) {
        return $this->id === $invitation->recipient_id;
    }

    /**
     * $user->isMemberOfParty($party);
     */
    public function isMemberOfParty(Party $party) {
        return $party->members()->where('user_id', $this->id)->exists();
    }
}
