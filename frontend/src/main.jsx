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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
