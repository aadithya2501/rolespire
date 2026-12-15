<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // Page URLs are served from the built React app, which is not committed.
        // Tests use a small fixture page so they pass without a front-end build.
        config(['spa.index_path' => base_path('tests/fixtures/spa-index.html')]);
    }
}
