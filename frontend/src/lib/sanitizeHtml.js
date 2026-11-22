/**
 * Client-side mirror of the backend HtmlSanitizer allowlist, used to clean
 * content pasted into the rich-text editor (e.g. from Word or a web page).
 *
 * The server sanitises again on save — this only keeps the editor tidy and
 * is NOT a security boundary. DOMParser never executes scripts.
 */
const ALLOWED = new Set(['P', 'BR', 'STRONG', 'EM', 'H3', 'UL', 'OL', 'LI', 'A']);

const RENAME = { B: 'strong', I: 'em', H1: 'h3', H2: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', DIV: 'p' };

const DROP_WITH_CONTENT = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'FORM',
  'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'HEAD', 'TITLE', 'META', 'LINK', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS',
]);

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/** True for absolute http(s)/mailto URLs only. */
export function isSafeUrl(href) {
  if (typeof href !== 'string' || href.trim() === '') return false;
  try {
    return SAFE_PROTOCOLS.has(new URL(href.trim()).protocol);
  } catch {
    return false;
  }
}

/** Adds https:// to bare domains like "example.com/jobs". */
export function normaliseUrl(input) {
  const value = input.trim();
  if (value === '' || /^[a-z][a-z0-9+.-]*:/i.test(value)) return value;
  return `https://${value}`;
}

export function sanitizeHtml(html) {
  const doc = new DOMParser().parseFromString(`<body>${html ?? ''}</body>`, 'text/html');
  cleanChildren(doc.body, doc);
  return doc.body.innerHTML.trim();
}

/** Converts plain text to paragraphs (blank-line separated) with line breaks. */
export function textToHtml(text) {
  const escape = (value) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  return (text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escape(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * Length of the body text (headings excluded), mirroring the server's
 * JobListing::descriptionBodyLength() so template headings don't count.
 */
export function bodyTextLength(html) {
  const doc = new DOMParser().parseFromString(`<body>${html ?? ''}</body>`, 'text/html');
  doc.body.querySelectorAll('h3').forEach((heading) => heading.replaceWith(' '));
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim().length;
}

/** Visible text of an HTML fragment, whitespace collapsed. */
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(`<body>${html ?? ''}</body>`, 'text/html');
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function cleanChildren(parent, doc) {
  for (const node of [...parent.childNodes]) {
    cleanNode(node, doc);
  }
}

function unwrap(element, doc) {
  cleanChildren(element, doc);
  element.replaceWith(...element.childNodes);
}

function cleanNode(node, doc) {
  if (node.nodeType === Node.TEXT_NODE) return;

  if (node.nodeType !== Node.ELEMENT_NODE) {
    node.remove();
    return;
  }

  let element = node;
  let tag = element.tagName;

  if (DROP_WITH_CONTENT.has(tag)) {
    element.remove();
    return;
  }

  if (RENAME[tag]) {
    const replacement = doc.createElement(RENAME[tag]);
    replacement.append(...element.childNodes);
    element.replaceWith(replacement);
    element = replacement;
    tag = replacement.tagName;
  }

  if (!ALLOWED.has(tag)) {
    unwrap(element, doc);
    return;
  }

  const href = tag === 'A' ? element.getAttribute('href') : null;
  for (const attribute of [...element.attributes]) {
    element.removeAttribute(attribute.name);
  }

  if (tag === 'A') {
    if (!isSafeUrl(href)) {
      unwrap(element, doc);
      return;
    }
    element.setAttribute('href', href.trim());
    element.setAttribute('rel', 'noopener noreferrer nofollow');
    element.setAttribute('target', '_blank');
  }

  cleanChildren(element, doc);
}
