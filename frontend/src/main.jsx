import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted variable fonts (no requests to Google): Geist for the interface,
// Bricolage Grotesque (with its optical-size axis) for headings and figures,
// Geist Mono for the job dateline.
import '@fontsource-variable/geist';
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/geist-mono';
import './styles/main.scss';
import { App } from './app/App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
