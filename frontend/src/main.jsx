import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted variable fonts (no requests to Google): Host Grotesk for
// headings and the interface, JetBrains Mono for the job dateline.
import '@fontsource-variable/host-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './styles/main.scss';
import { App } from './app/App';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
