import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './designs/tokens.css';
import './designs/layout.css';
import './designs/status.css';
import './animation/transitions.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
