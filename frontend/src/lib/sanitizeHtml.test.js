import { describe, expect, it } from 'vitest';
import { bodyTextLength, htmlToText, isSafeUrl, normaliseUrl, sanitizeHtml, textToHtml } from './sanitizeHtml';

describe('sanitizeHtml (paste cleaner)', () => {
  it('keeps the allowed formatting', () => {
    const html = '<h3>Role</h3><p><strong>Bold</strong> and <em>italic</em></p><ul><li>One</li></ul>';
    expect(sanitizeHtml(html)).toBe(html);
  });

  it('strips Word/Docs styling and unknown wrappers but keeps the text', () => {
    const pasted = '<div class="MsoNormal" style="color:red"><span style="font-size:14pt"><b>Hello</b> world</span><o:p></o:p></div>';
    expect(sanitizeHtml(pasted)).toBe('<p><strong>Hello</strong> world</p>');
  });

  it('removes scripts, event handlers and dangerous links', () => {
    const pasted = '<p onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:alert(1)">bad</a><img src=x onerror=alert(1)>';
    expect(sanitizeHtml(pasted)).toBe('<p>Hi</p>bad');
  });

  it('hardens safe links', () => {
    expect(sanitizeHtml('<a href="https://example.com" class="x">site</a>')).toBe(
      '<a href="https://example.com" rel="noopener noreferrer nofollow" target="_blank">site</a>',
    );
  });
});

describe('helpers', () => {
  it('converts plain text paragraphs and escapes markup', () => {
    expect(textToHtml('Line one\nLine two\n\n<b>Second</b> para')).toBe(
      '<p>Line one<br>Line two</p><p>&lt;b&gt;Second&lt;/b&gt; para</p>',
    );
  });

  it('validates and normalises URLs', () => {
    expect(isSafeUrl('https://example.com')).toBe(true);
    expect(isSafeUrl('mailto:jobs@example.com')).toBe(true);
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('example.com')).toBe(false);
    expect(normaliseUrl(' example.com/jobs ')).toBe('https://example.com/jobs');
    expect(normaliseUrl('http://example.com')).toBe('http://example.com');
  });

  it('counts body text without headings', () => {
    expect(bodyTextLength('<h3>About the role</h3><p>Hello</p><h3>Benefits</h3><ul><li>Lunch</li></ul>')).toBe(
      'Hello Lunch'.length,
    );
  });

  it('extracts visible text', () => {
    expect(htmlToText('<h3>Role</h3><p>Build  &amp; ship</p>')).toBe('RoleBuild & ship');
  });
});
