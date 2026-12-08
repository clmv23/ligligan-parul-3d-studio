import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Optional local inspection hook for ?debug=1 (used by e2e tests). Nothing is sent anywhere.
if (new URLSearchParams(location.search).has('debug')) {
  Promise.all([import('./state/store'), import('./state/transport')]).then(([store, transport]) => {
    (window as unknown as Record<string, unknown>).__parol = { useStudio: store.useStudio, transport };
  });
}
