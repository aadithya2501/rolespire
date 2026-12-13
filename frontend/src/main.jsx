import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts (no requests to Google), both by Ek Type, Mumbai:
// Anek Latin (variable) for headings, the logo and pay figures; Mukta for all
// other text. Mukta includes Devanagari, downloaded only when a page uses it.
import '@fontsource-variable/anek-latin';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import './styles/main.scss';
import { App } from './app/App';
import { listenForInstall } from './app/install/installPrompt';
import { registerServiceWorker } from './app/install/serviceWorker';

// Install as an app (phase 9): catch the browser's install offer before React starts, and
// register the offline page's service worker.
listenForInstall();
registerServiceWorker({ production: import.meta.env.PROD });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
