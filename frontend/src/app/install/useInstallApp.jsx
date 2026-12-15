import { useState, useSyncExternalStore } from 'react';
import { Icon, Sheet } from '@/components';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { hasInstallOffer, promptInstall, subscribeToInstall } from './installPrompt';
import styles from './InstallHelp.module.scss';

const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Browsers inside other apps (WhatsApp, LinkedIn, Instagram, Facebook…) have no Add to Home Screen.
// Safari, Chrome, Firefox and Edge on iPhone do, and say "Safari/" in their user agent.
const IN_APP = /FBAN|FBAV|Instagram|LinkedInApp|WhatsApp|Line\/|Twitter|GSA\//i;
const canAddToHomeScreen = () => isAppleMobile() && /Safari\//.test(navigator.userAgent) && !IN_APP.test(navigator.userAgent);

/**
 * "Install app" (phase 9 design §4): `available` when the browser offers installation, or on
 * iPhone and iPad, which have no prompt (`install` then shows how to Add to Home Screen; render
 * `help` for that). Never when already running as the installed app.
 *
 * @returns {{ available: boolean, install: () => void, help: React.ReactNode }}
 */
export function useInstallApp() {
  const offered = useSyncExternalStore(subscribeToInstall, hasInstallOffer, () => false);
  const standalone = useMediaQuery('(display-mode: standalone)') || navigator.standalone === true;
  const apple = canAddToHomeScreen();
  const [helpOpen, setHelpOpen] = useState(false);

  const help = apple ? (
    <Sheet open={helpOpen} title="Install Rolespire" onClose={() => setHelpOpen(false)}>
      <ol className={styles.steps}>
        <li>
          Tap the Share button <Icon name="share" size={18} label="Share" /> in the browser.
        </li>
        <li>Choose “Add to Home Screen”.</li>
        <li>Tap “Add”. Rolespire opens from your home screen, full screen.</li>
      </ol>
    </Sheet>
  ) : null;

  return {
    available: !standalone && (offered || apple),
    install: () => (offered ? promptInstall() : setHelpOpen(true)),
    help,
  };
}
