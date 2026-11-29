<?php

namespace App\Http\Middleware;

use Closure;

class EnsureAdmin
{
    // A 404, not a 403: to everyone else the admin page doesn't exist.
    public function handle($request, Closure $next)
    {
        if (!$request->user()->canViewAdmin()) {
            return response()->json(['error' => true, 'status' => 404, 'message' => 'Not found.'], 404);
        }

        return $next($request);
    }
}
