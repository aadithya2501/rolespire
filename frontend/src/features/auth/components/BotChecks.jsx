import { useEffect, useRef, useState } from 'react';
import styles from './BotChecks.module.scss';

/**
 * A field people never see or reach (a honeypot): form-filling bots fill it in, and the API
 * turns those sign-ups away (phase 9 design §5).
 */
export function HoneypotField({ value, onChange }) {
  return (
    <div className={styles.trap} aria-hidden="true">
      <label>
        Leave this empty
        {/* The data- attributes ask password managers (1Password, LastPass, Bitwarden, Dashlane) to leave it alone. */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
          value={value}
          onChange={onChange}
        />
      </label>
    </div>
  );
}

const PROVIDERS = {
  turnstile: { global: 'turnstile', script: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit' },
  recaptcha: { global: 'grecaptcha', script: 'https://www.google.com/recaptcha/api.js?render=explicit' },
};

/** The captcha Laravel switched on for this site (meta tags), or null when it is off. */
function captchaConfig() {
  const provider = document.querySelector('meta[name="captcha-provider"]')?.content;
  const siteKey = document.querySelector('meta[name="captcha-site-key"]')?.content;
  return PROVIDERS[provider] && siteKey ? { ...PROVIDERS[provider], provider, siteKey } : null;
}

const loading = {};
function loadScript(config) {
  if (window[config.global]) return Promise.resolve(window[config.global]);
  loading[config.provider] ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = config.script;
    script.async = true;
    script.onload = () => resolve(window[config.global]);
    script.onerror = () => {
      delete loading[config.provider];
      reject(new Error('The captcha could not load.'));
    };
    document.head.append(script);
  });
  return loading[config.provider];
}

/**
 * The optional captcha on sign-up and password reset. Off (nothing loads, no token) unless
 * the page names a provider. Tokens are single-use: call `reset()` after a refused attempt.
 *
 * @returns {{ enabled: boolean, token: string|null, widget: React.ReactNode, reset: () => void }}
 */
export function useCaptcha() {
  const [config] = useState(captchaConfig);
  const [token, setToken] = useState(null);
  const [failed, setFailed] = useState(false);
  const container = useRef(null);
  const widgetId = useRef(null);
  const api = useRef(null);

  useEffect(() => {
    if (!config) return undefined;
    let active = true;
    loadScript(config).then(
      (provider) => {
        const render = () => {
          if (!active || !container.current || widgetId.current !== null) return;
          api.current = provider;
          try {
            widgetId.current = provider.render(container.current, {
              sitekey: config.siteKey,
              theme: 'auto',
              callback: (value) => setToken(value),
              'expired-callback': () => setToken(null),
              'error-callback': () => setToken(null),
            });
          } catch {
            setFailed(true);
          }
        };
        // reCAPTCHA signals when it is ready. Turnstile is ready once its script has run, and its
        // ready() refuses scripts loaded the way this one is (async), so it is never called.
        if (config.provider === 'recaptcha') provider.ready(render);
        else render();
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
      if (widgetId.current !== null) api.current?.remove?.(widgetId.current);
      widgetId.current = null;
    };
  }, [config]);

  return {
    enabled: config !== null,
    token,
    reset: () => {
      setToken(null);
      if (widgetId.current !== null) api.current?.reset(widgetId.current);
    },
    widget: config ? (
      <div className={styles.captcha}>
        <div ref={container} />
        {failed && (
          <p className={styles.failed}>The robot check couldn’t load. Check your connection and reload the page.</p>
        )}
      </div>
    ) : null,
  };
}
