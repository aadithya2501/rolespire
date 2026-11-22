<?php

use Illuminate\Support\Facades\Route;

/*
| This application is API-only; the UI is the React SPA in /frontend.
| Sanctum registers GET /sanctum/csrf-cookie on the web stack automatically.
*/

Route::get('/', fn () => response()->json([
    'name' => config('app.name'),
    'api' => url('/api/v1'),
]));
