<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Support\HtmlSanitizer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class HtmlSanitizerTest extends TestCase
{
    private HtmlSanitizer $sanitizer;

    protected function setUp(): void
    {
        $this->sanitizer = new HtmlSanitizer;
    }

    public function test_allowed_markup_is_kept(): void
    {
        $html = '<h3>Role</h3><p>Build <strong>fast</strong> and <em>accessible</em> UIs.</p><ul><li>One</li></ul><ol><li>Two</li></ol><p>Line<br>break</p>';

        $this->assertSame($html, $this->sanitizer->clean($html));
    }

    /** @return array<string, array{0: string, 1: string}> */
    public static function dangerousInput(): array
    {
        return [
            'script tag' => ['<p>Hi</p><script>alert(1)</script>', '<p>Hi</p>'],
            'style tag' => ['<style>p{color:red}</style><p>Hi</p>', '<p>Hi</p>'],
            'iframe' => ['<p>Hi<iframe src="https://evil.example"></iframe></p>', '<p>Hi</p>'],
            'event handler' => ['<p onclick="alert(1)">Hi</p>', '<p>Hi</p>'],
            'inline style' => ['<p style="position:fixed">Hi</p>', '<p>Hi</p>'],
            'javascript link' => ['<p><a href="javascript:alert(1)">Click</a></p>', '<p>Click</p>'],
            'data link' => ['<p><a href="data:text/html;base64,xx">Click</a></p>', '<p>Click</p>'],
            'relative link' => ['<p><a href="/admin">Click</a></p>', '<p>Click</p>'],
            'image with onerror' => ['<p>Hi<img src=x onerror="alert(1)"></p>', '<p>Hi</p>'],
            'svg payload' => ['<svg><script>alert(1)</script></svg><p>Hi</p>', '<p>Hi</p>'],
            'html comment' => ['<p>Hi<!-- secret --></p>', '<p>Hi</p>'],
            'form controls' => ['<form><input value="x"><button>Go</button></form><p>Hi</p>', '<p>Hi</p>'],
        ];
    }

    #[DataProvider('dangerousInput')]
    public function test_dangerous_markup_is_removed(string $input, string $expected): void
    {
        $this->assertSame($expected, $this->sanitizer->clean($input));
    }

    public function test_equivalent_tags_are_renamed(): void
    {
        $this->assertSame(
            '<h3>Title</h3><p><strong>Bold</strong> <em>italic</em></p>',
            $this->sanitizer->clean('<h1>Title</h1><div><b>Bold</b> <i>italic</i></div>'),
        );
    }

    public function test_unknown_wrappers_are_unwrapped_but_text_is_kept(): void
    {
        $this->assertSame(
            '<p>Keep this text</p>',
            $this->sanitizer->clean('<p><span class="x" data-y="1">Keep <font color="red">this</font> text</span></p>'),
        );
    }

    public function test_safe_links_get_protective_attributes(): void
    {
        $this->assertSame(
            '<p><a href="https://example.com/careers" rel="noopener noreferrer nofollow" target="_blank">Careers</a></p>',
            $this->sanitizer->clean('<p><a href="https://example.com/careers" class="btn" onclick="x()">Careers</a></p>'),
        );
    }

    public function test_unicode_is_preserved(): void
    {
        $html = '<p>Salary ₹12,00,000 · नौकरी · café</p>';

        $this->assertSame($html, $this->sanitizer->clean($html));
    }

    public function test_empty_blocks_are_removed(): void
    {
        $this->assertSame(
            '<p>Real content</p>',
            $this->sanitizer->clean('<p></p><p>&nbsp;</p><p><br></p><p>Real content</p><ul><li> </li></ul>'),
        );
    }

    public function test_blank_input_returns_empty_string(): void
    {
        $this->assertSame('', $this->sanitizer->clean(null));
        $this->assertSame('', $this->sanitizer->clean('   '));
        $this->assertSame('', $this->sanitizer->clean('<script>alert(1)</script>'));
    }

    public function test_plain_text_keeps_block_boundaries(): void
    {
        $text = $this->sanitizer->toPlainText('<h3>Role</h3><p>Build &amp; ship.</p><ul><li>One</li><li>Two</li></ul>');

        $this->assertSame("Role\nBuild & ship.\nOne\nTwo", $text);
    }
}
