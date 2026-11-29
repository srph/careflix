<?php

use Illuminate\Http\Request;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| is assigned the "api" middleware group. Enjoy building your API!
|
*/

Route::post('auth/discord/exchange', 'Auth\DiscordController@exchange')->middleware('throttle.auth:10,1');
Route::post('auth/request', 'Auth\DiscordController@requestAccess')->middleware('throttle.auth:5,1');
Route::post('logout', 'Auth\DiscordController@logout')->middleware('auth:api');

Route::middleware(['auth:api', 'request.access'])->group(function() {
    Route::get('shows', 'ShowsController@index');
    Route::get('shows/{show}/groups', 'ShowsController@groups');
    Route::get('videos/{video}/subtitle', 'ShowsController@subtitle');
    Route::post('parties', 'PartiesController@store');

    Route::get('party-codes/{code}', 'PartyCodesController@show')->where('code', '[0-9]{6}');
    Route::post('party-codes/{code}/join', 'PartyCodesController@join')->where('code', '[0-9]{6}');

    Route::group(['middleware' => 'party.member'], function() {
        Route::get('parties/{party}', 'PartiesController@show');
        Route::put('parties/{party}/state', 'PartiesController@state');
        Route::put('parties/{party}/change-video', 'PartiesController@changeVideo');
        Route::put('parties/{party}/time', 'PartiesController@time');
        Route::get('parties/{party}/invitations', 'PartyInvitationsController@index');
        Route::get('parties/{party}/invitations/search', 'PartyInvitationsController@search');

        Route::post('parties/{party}/invitations/send', 'PartyInvitationsController@send');

        Route::get('parties/{party}/logs', 'PartyLogsController@index');
        Route::post('parties/{party}/logs/activity', 'PartyLogsController@activity');
        Route::post('parties/{party}/logs/message', 'PartyLogsController@message');
    });

    Route::group(['middleware' => 'party.invitation.recipient'], function() {
        Route::post('invitations/{invitation}/accept', 'PartyInvitationsController@accept');
        Route::post('invitations/{invitation}/decline', 'PartyInvitationsController@decline');
    });

    Route::post('invitations/{invitation}/cancel', 'PartyInvitationsController@cancel');

    Route::get('me', 'MeController@data');
    Route::get('me/parties', 'MeController@parties');
    Route::get('me/recent-party', 'MeController@getRecentParty');
    Route::put('me/dismiss-recent-party', 'MeController@dismissRecentParty');

    Route::get('admin', 'AdminController@index')->middleware('admin');
});

Route::post('hooks/pusher/presence', 'Hooks\PusherController@dispatcher');
