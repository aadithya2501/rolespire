<?php

/*
|--------------------------------------------------------------------------
| Job portal reference data
|--------------------------------------------------------------------------
| Codes only — display names are produced on the frontend with the
| browser's Intl.DisplayNames API, so no translations live here.
*/

return [

    'default_country' => 'IN',
    'default_currency' => 'INR',

    // Listing lifetime when publishing (days).
    'listing_expiry' => [
        'default' => 30,
        'min' => 7,
        'max' => 90,
    ],

    'max_skills_per_job' => 15,

    // Bookmarks a job seeker can keep.
    'max_saved_jobs' => 200,

    // Moderation: where employers and suspended accounts are told to write.
    'support_email' => env('ROLESPIRE_SUPPORT_EMAIL', 'support@rolespire.in'),

    // Privacy policy and terms: the version people agree to at sign-up, and the operator's
    // details shown on those pages (blank → shown as "[to be added]"). See docs/deployment.md.
    'policy_version' => '2026-12-15',
    'legal' => [
        'name' => env('ROLESPIRE_LEGAL_NAME'),
        'address' => env('ROLESPIRE_LEGAL_ADDRESS'),
        'grievance_name' => env('ROLESPIRE_GRIEVANCE_NAME'),
        'grievance_email' => env('ROLESPIRE_GRIEVANCE_EMAIL'),
        'hosting' => env('ROLESPIRE_HOSTING'),
        'email_provider' => env('ROLESPIRE_EMAIL_PROVIDER'),
    ],

    // Open reports from different people that hide a listing until an admin decides.
    'reports_to_hold' => 3,

    // Reports one account can send in any 24 hours.
    'max_reports_per_day' => 10,

    // Applications a job seeker can send in any 24 hours (stops scripted spam).
    'max_applications_per_day' => 50,

    // ISO 4217. INR first (India-first); the rest are common hiring currencies.
    'currencies' => [
        'INR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'QAR', 'SGD', 'AUD', 'CAD', 'NZD', 'CHF', 'JPY',
    ],

    // ISO 3166-1 alpha-2, all officially assigned codes.
    'countries' => explode(' ',
        'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ '
        .'BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM '
        .'DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS '
        .'GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN '
        .'KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ '
        .'MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM '
        .'PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV '
        .'SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI '
        .'VN VU WF WS YE YT ZA ZM ZW'
    ),

    // 28 states + 8 union territories.
    'india_states' => [
        'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
        'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
        'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
        'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
        'West Bengal',
        'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
        'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
    ],

];
