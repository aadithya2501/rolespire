import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { bodyTextLength, isSafeUrl, normaliseUrl, sanitizeHtml, textToHtml } from '@/lib/sanitizeHtml';
import { Icon } from '../Icon/Icon';
import styles from './RichTextEditor.module.scss';

/**
 * Hand-built rich-text editor: a contenteditable region plus a small toolbar
 * (bold, italic, heading, bulleted/numbered lists, links).
 *
 * Formatting uses document.execCommand. It is deprecated but implemented in
 * every major browser and has no standard replacement yet; it is isolated in
 * `run()` so the editing engine can be swapped later without touching callers.
 *
 * Output is an HTML string limited to the same tags the server keeps. Pasted
 * content is cleaned with the shared allowlist. The server sanitises again.
 */
const TOOLS = [
  { id: 'bold', label: 'Bold', icon: 'bold', shortcut: 'Ctrl+B', command: 'bold' },
  { id: 'italic', label: 'Italic', icon: 'italic', shortcut: 'Ctrl+I', command: 'italic' },
  { id: 'heading', label: 'Heading', icon: 'heading' },
  { id: 'ul', label: 'Bulleted list', icon: 'listBullet', command: 'insertUnorderedList' },
  { id: 'ol', label: 'Numbered list', icon: 'listNumber', command: 'insertOrderedList' },
  { id: 'link', label: 'Add link', icon: 'link' },
];

function run(command, argument = null) {
  return typeof document.execCommand === 'function' && document.execCommand(command, false, argument);
}

function query(command) {
  try {
    return typeof document.queryCommandState === 'function' && document.queryCommandState(command);
  } catch {
    return false;
  }
}

function isEmptyContent(element) {
  return element.textContent.trim() === '' && !element.querySelector('li');
}

export function RichTextEditor({ label, value = '', onChange, hint, error, placeholder = '', required, minTextLength }) {
  const id = useId();
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const editorRef = useRef(null);
  const savedRange = useRef(null);
  const lastEmitted = useRef(null);

  const [active, setActive] = useState({});
  const [isEmpty, setIsEmpty] = useState(!value);
  const [textLength, setTextLength] = useState(0);
  const [linkUrl, setLinkUrl] = useState('');
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [linkError, setLinkError] = useState(null);

  // Load external values (initial value, or a job loaded from the API) without
  // clobbering what the user is typing.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || value === lastEmitted.current) return;

    editor.innerHTML = value ?? '';
    setIsEmpty(isEmptyContent(editor));
    setTextLength(bodyTextLength(editor.innerHTML));
  }, [value]);

  const emit = useCallback(() => {
    const editor = editorRef.current;
    const empty = isEmptyContent(editor);
    const html = empty ? '' : editor.innerHTML;

    lastEmitted.current = html;
    setIsEmpty(empty);
    setTextLength(bodyTextLength(html));
    onChange?.(html);
  }, [onChange]);

  const refreshActive = useCallback(() => {
    const selection = document.getSelection();
    if (!selection?.anchorNode || !editorRef.current?.contains(selection.anchorNode)) return;

    let block;
    try {
      block = String(document.queryCommandValue?.('formatBlock') ?? '').toLowerCase();
    } catch {
      block = '';
    }

    setActive({
      bold: query('bold'),
      italic: query('italic'),
      ul: query('insertUnorderedList'),
      ol: query('insertOrderedList'),
      heading: block === 'h3',
      link: Boolean(selection.anchorNode.parentElement?.closest('a')),
    });
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', refreshActive);
    return () => document.removeEventListener('selectionchange', refreshActive);
  }, [refreshActive]);

  function focusEditor() {
    editorRef.current?.focus();
  }

  function applyTool(tool) {
    if (tool.id === 'link') {
      openLinkForm();
      return;
    }

    focusEditor();
    if (tool.id === 'heading') {
      run('formatBlock', active.heading ? '<p>' : '<h3>');
    } else {
      run(tool.command);
    }
    emit();
    refreshActive();
  }

  function openLinkForm() {
    const selection = document.getSelection();
    if (active.link) {
      focusEditor();
      run('unlink');
      emit();
      refreshActive();
      return;
    }
    savedRange.current =
      selection?.rangeCount && editorRef.current?.contains(selection.anchorNode) ? selection.getRangeAt(0) : null;
    setLinkUrl('');
    setLinkError(null);
    setIsLinkOpen(true);
  }

  function insertLink(event) {
    event.preventDefault();
    const url = normaliseUrl(linkUrl);

    if (!isSafeUrl(url)) {
      setLinkError('Enter a full web address, e.g. https://example.com');
      return;
    }

    focusEditor();
    const selection = document.getSelection();
    if (savedRange.current) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }

    if (selection.isCollapsed) {
      run('insertHTML', `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
    } else {
      run('createLink', url);
    }

    setIsLinkOpen(false);
    emit();
  }

  function handlePaste(event) {
    event.preventDefault();
    const html = event.clipboardData.getData('text/html');
    const text = event.clipboardData.getData('text/plain');
    const clean = html ? sanitizeHtml(html) : textToHtml(text);

    if (clean) run('insertHTML', clean);
    emit();
  }

  function handleKeyDown(event) {
    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openLinkForm();
    }
  }

  function handleFocus() {
    // New lines become <p> instead of <div> (the server would convert them anyway).
    run('defaultParagraphSeparator', 'p');
  }

  const describedBy = [error ? errorId : hint ? hintId : null, minTextLength ? `${id}-count` : null]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className={[styles.field, error && styles.hasError].filter(Boolean).join(' ')}>
      <span id={labelId} className={styles.label} data-required={required ? '' : undefined}>
        {label}
      </span>

      <div className={styles.frame}>
        <div className={styles.toolbar} role="toolbar" aria-label={`${label} formatting`} aria-controls={id}>
          {TOOLS.map((tool) => {
            const pressed = tool.id === 'link' ? Boolean(active.link) : Boolean(active[tool.id]);
            const name = tool.id === 'link' && active.link ? 'Remove link' : tool.label;
            return (
              <button
                key={tool.id}
                type="button"
                className={styles.tool}
                aria-label={name}
                aria-pressed={tool.id === 'link' ? undefined : pressed}
                title={tool.shortcut ? `${name} (${tool.shortcut})` : name}
                data-active={pressed || undefined}
                // Keep the text selection when clicking toolbar buttons.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => applyTool(tool)}
              >
                <Icon name={tool.id === 'link' && active.link ? 'unlink' : tool.icon} size={18} />
              </button>
            );
          })}
        </div>

        {isLinkOpen && (
          <form className={styles.linkForm} onSubmit={insertLink}>
            <label htmlFor={`${id}-link`} className="visually-hidden">
              Link address
            </label>
            <input
              id={`${id}-link`}
              className={styles.linkInput}
              type="text"
              inputMode="url"
              placeholder="https://"
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => event.key === 'Escape' && setIsLinkOpen(false)}
              aria-invalid={linkError ? true : undefined}
              autoFocus
            />
            <button type="submit" className={styles.linkButton}>
              Add link
            </button>
            <button type="button" className={styles.linkCancel} onClick={() => setIsLinkOpen(false)}>
              Cancel
            </button>
            {linkError && (
              <p className={styles.linkError} role="alert">
                {linkError}
              </p>
            )}
          </form>
        )}

        <div
          id={id}
          ref={editorRef}
          className={styles.editor}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          data-empty={isEmpty || undefined}
          data-placeholder={placeholder}
          onInput={emit}
          onBlur={emit}
          onFocus={handleFocus}
          onPaste={handlePaste}
          onDrop={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
        />
      </div>

      <div className={styles.meta}>
        {error ? (
          <p id={errorId} className={styles.error} role="alert">
            <Icon name="alert" size={14} />
            {error}
          </p>
        ) : (
          hint && (
            <p id={hintId} className={styles.hint}>
              {hint}
            </p>
          )
        )}
        {minTextLength && (
          <p
            id={`${id}-count`}
            className={styles.count}
            data-met={textLength >= minTextLength || undefined}
          >
            {textLength} / {minTextLength}+ characters
            <span className="visually-hidden"> (headings not counted)</span>
          </p>
        )}
      </div>
    </div>
  );
}
