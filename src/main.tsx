import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { captureInstallPrompt } from './lib/installPrompt';
import './styles/global.css';

// Before anything renders: the browser may announce the app is installable
// as soon as the page loads.
captureInstallPrompt();

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

const app = (
  <StrictMode>
    <ErrorBoundary>
      <App />
      <OfflineIndicator />
    </ErrorBoundary>
  </StrictMode>
);

// /home is served as build-time HTML (dist/home.html); every other route gets
// the empty SPA shell.
if (root.firstElementChild) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[sw] registration failed', err);
    });
  });
}
