<?php

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing (CORS)
|--------------------------------------------------------------------------
|
| The React SPA runs on its own origin (FRONTEND_URL). Sanctum's cookie-based
| SPA authentication requires credentials to be allowed, which in turn means
| origins must be listed explicitly — a wildcard is not permitted.
|
*/

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_filter(array_map(
        'trim',
        explode(',', (string) env('FRONTEND_URL', 'http://localhost:5173')),
    )),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    // Lets the app read download file names when it runs on another origin (dev).
    'exposed_headers' => ['Content-Disposition'],

    // Seconds a browser may reuse a preflight (OPTIONS) answer. Chrome caps
    // this at 2 hours; 0 would add an extra round trip to every API call.
    'max_age' => 7200,

    'supports_credentials' => true,

];
