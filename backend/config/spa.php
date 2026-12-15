<?php

/*
|--------------------------------------------------------------------------
| Single-page app served by Laravel
|--------------------------------------------------------------------------
| `npm run build` in /frontend writes the site into public/spa. Laravel
| serves its index.html for every page URL, adding page-specific <title>,
| description, Open Graph tags and JobPosting data for job pages, so link
| previews and search engines see real content without running JavaScript.
*/

return [

    'index_path' => env('SPA_INDEX_PATH', public_path('spa/index.html')),

    // The build's manifest (Vite `build.manifest`) and the URL its files are served under.
    // Used to preload the fonts the first paint needs, so text doesn't reflow when they arrive.
    'manifest_path' => env('SPA_MANIFEST_PATH', public_path('spa/.vite/manifest.json')),
    'base_url' => '/spa/',

    // Font files to preload, by the start of their built name: the Latin subset of
    // Anek (headings, pay) and Mukta 400 (body text). Other weights load when used.
    'preload_fonts' => ['anek-latin-latin-wght', 'mukta-latin-400'],

    // The built service worker, served at /sw.js so it may look after the whole site (phase 9 §4).
    'service_worker_path' => env('SPA_SERVICE_WORKER_PATH', public_path('spa/sw.js')),

    // Where the pictures for shared job links are kept (drawn on first request; see ShareImage).
    'share_image_path' => env('SPA_SHARE_IMAGE_PATH', storage_path('app/share-images')),

    // Top-level paths the React app knows. Anything else gets a real 404
    // status (the app still renders its own "Page not found" screen).
    'known_paths' => [
        '', 'jobs', 'companies', 'employers', 'employer', 'seeker', 'account', 'verify-email', 'email',
        'login', 'register', 'forgot-password', 'reset-password', 'privacy', 'terms', 'admin',
    ],

    // Areas that must never appear in search results.
    'noindex_paths' => [
        'employer', 'seeker', 'account', 'verify-email', 'email', 'login', 'register', 'forgot-password', 'reset-password', 'admin',
    ],

    // Public pages with their own title and description (shown before the app loads,
    // and to search engines and link previews). The app name is appended.
    'pages' => [
        'privacy' => [
            'title' => 'Privacy policy',
            'description' => 'What Rolespire keeps about you, why, who sees it, and how to download or delete it.',
        ],
        'terms' => [
            'title' => 'Terms of use',
            'description' => 'The rules for using Rolespire to find work or to hire.',
        ],
        'employers' => [
            'title' => 'Hire in India and beyond',
            'description' => 'Post jobs with salaries in rupees or any currency, and follow every applicant from applied to hired. Free to start.',
        ],
    ],

];
