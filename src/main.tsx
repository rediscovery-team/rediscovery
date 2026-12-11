import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './elder.css';
import { startMonitor } from './monitor';

startMonitor();

// Service Worker：推播＋離線快取（每次打開都會檢查有沒有新版）
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).then((r) => r.update()).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
