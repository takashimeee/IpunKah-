import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './designs/tokens.css';
import './designs/layout.css';
import './designs/status.css';
import './animation/transitions.css';
import { applyThemeToRoot, loadThemeSettings } from './lib/theme.ts';
import App from './App.tsx';

// Apply persisted theme before first paint to prevent color flash
applyThemeToRoot(loadThemeSettings());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
