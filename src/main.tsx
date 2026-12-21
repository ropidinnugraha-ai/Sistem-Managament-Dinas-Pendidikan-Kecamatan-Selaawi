import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { applySurfaceAppearance } from './utils/storage.ts';
import './index.css';

applySurfaceAppearance();

export interface DeferredBeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __deferredPWAInstallPrompt?: DeferredBeforeInstallPromptEvent | null;
  }
}

// Capture beforeinstallprompt immediately so it is never missed before React mounts
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  window.__deferredPWAInstallPrompt = event as DeferredBeforeInstallPromptEvent;
});

window.addEventListener('appinstalled', () => {
  window.__deferredPWAInstallPrompt = null;
});

registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
