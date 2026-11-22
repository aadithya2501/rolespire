<?php

declare(strict_types=1);

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMNode;
use DOMText;

/**
 * Allowlist HTML sanitizer for rich-text job descriptions, built on PHP's
 * DOM extension (no third-party library).
 *
 * Output contains only: p, br, strong, em, h3, ul, ol, li, a[href].
 * - Common equivalents are renamed (b→strong, i→em, h1/h2/h4–h6→h3, div→p).
 * - Dangerous elements (script, style, iframe, …) are removed with their content.
 * - Any other element is unwrapped (its text is kept).
 * - Every attribute is dropped except a safe http(s)/mailto `href`; links get
 *   rel="noopener noreferrer nofollow" and target="_blank".
 */
final class HtmlSanitizer
{
    private const ALLOWED = ['p', 'br', 'strong', 'em', 'h3', 'ul', 'ol', 'li', 'a'];

    private const RENAME = [
        'b' => 'strong',
        'i' => 'em',
        'h1' => 'h3',
        'h2' => 'h3',
        'h4' => 'h3',
        'h5' => 'h3',
        'h6' => 'h3',
        'div' => 'p',
    ];

    private const DROP_WITH_CONTENT = [
        'script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template', 'noscript',
        'form', 'input', 'button', 'select', 'textarea', 'head', 'title', 'meta', 'link', 'base',
        'img', 'video', 'audio', 'canvas',
    ];

    private const ALLOWED_SCHEMES = ['http', 'https', 'mailto'];

    public function clean(?string $html): string
    {
        if ($html === null || trim($html) === '') {
            return '';
        }

        $document = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $document->loadHTML(
            '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="__root">'.$html.'</div></body></html>',
            LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING,
        );
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $root = $document->getElementById('__root');
        if ($root === null) {
            return '';
        }

        $this->cleanChildren($root);
        $this->removeEmptyBlocks($root);

        $output = '';
        foreach ($root->childNodes as $child) {
            $output .= $document->saveHTML($child);
        }

        return trim($output);
    }

    /** Plain-text version used for search indexing, snippets and length checks. */
    public function toPlainText(?string $cleanHtml): string
    {
        if ($cleanHtml === null || $cleanHtml === '') {
            return '';
        }

        // Turn block boundaries into line breaks before stripping tags.
        $text = preg_replace('#<br\s*/?>|</(p|li|h3|ul|ol)>#i', "\n", $cleanHtml) ?? '';
        $text = html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t\x{00A0}]+/u", ' ', $text) ?? '';
        $text = preg_replace("/ *\n */", "\n", $text) ?? '';
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? '';

        return trim($text);
    }

    private function cleanChildren(DOMNode $parent): void
    {
        // Copy first: the live NodeList changes as nodes are replaced.
        foreach (iterator_to_array($parent->childNodes) as $node) {
            $this->cleanNode($node);
        }
    }

    private function cleanNode(DOMNode $node): void
    {
        if ($node instanceof DOMText) {
            return;
        }

        if (! $node instanceof DOMElement) {
            // Comments, processing instructions, CDATA…
            $node->parentNode?->removeChild($node);

            return;
        }

        $tag = strtolower($node->tagName);

        if (in_array($tag, self::DROP_WITH_CONTENT, true)) {
            $node->parentNode?->removeChild($node);

            return;
        }

        if (isset(self::RENAME[$tag])) {
            $node = $this->rename($node, self::RENAME[$tag]);
            $tag = self::RENAME[$tag];
        }

        if (! in_array($tag, self::ALLOWED, true)) {
            $this->cleanChildren($node);
            $this->unwrap($node);

            return;
        }

        if ($tag === 'a' && ! $this->prepareLink($node)) {
            $this->cleanChildren($node);
            $this->unwrap($node);

            return;
        }

        if ($tag !== 'a') {
            $this->removeAllAttributes($node);
        }

        $this->cleanChildren($node);
    }

    /** Keeps only a safe href; returns false when the link must be unwrapped. */
    private function prepareLink(DOMElement $link): bool
    {
        $href = trim($link->getAttribute('href'));
        $this->removeAllAttributes($link);

        $scheme = strtolower((string) parse_url($href, PHP_URL_SCHEME));
        if ($href === '' || ! in_array($scheme, self::ALLOWED_SCHEMES, true)) {
            return false;
        }

        $link->setAttribute('href', $href);
        $link->setAttribute('rel', 'noopener noreferrer nofollow');
        $link->setAttribute('target', '_blank');

        return true;
    }

    private function removeAllAttributes(DOMElement $element): void
    {
        foreach (iterator_to_array($element->attributes) as $attribute) {
            $element->removeAttributeNode($attribute);
        }
    }

    private function rename(DOMElement $element, string $tag): DOMElement
    {
        $replacement = $element->ownerDocument->createElement($tag);

        while ($element->firstChild) {
            $replacement->appendChild($element->firstChild);
        }

        $element->parentNode?->replaceChild($replacement, $element);

        return $replacement;
    }

    private function unwrap(DOMNode $node): void
    {
        $parent = $node->parentNode;
        if ($parent === null) {
            return;
        }

        while ($node->firstChild) {
            $parent->insertBefore($node->firstChild, $node);
        }

        $parent->removeChild($node);
    }

    /** Drops paragraphs/headings/list items/lists that contain no text. */
    private function removeEmptyBlocks(DOMNode $parent): void
    {
        foreach (iterator_to_array($parent->childNodes) as $node) {
            if (! $node instanceof DOMElement) {
                continue;
            }

            $this->removeEmptyBlocks($node);

            $isBlock = in_array(strtolower($node->tagName), ['p', 'h3', 'li', 'ul', 'ol', 'strong', 'em'], true);
            $text = str_replace("\u{00A0}", ' ', $node->textContent);

            if ($isBlock && trim($text) === '') {
                $parent->removeChild($node);
            }
        }
    }
}
