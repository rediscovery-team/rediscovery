import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './elder.css';
import { startMonitor } from './monitor';
import { applyElderLabels, isElder } from './elder';

// 從 LINE 點開：自動改用手機預設瀏覽器（LINE 支援 openExternalBrowser=1），
// 因為 Google 登入、通知、加到桌面在 LINE 裡都不能用。只跳一次，不會一直重新整理。
if (/Line\//i.test(navigator.userAgent) && !new URLSearchParams(location.search).has('openExternalBrowser')) {
  const u = new URL(location.href);
  u.searchParams.set('openExternalBrowser', '1');
  location.replace(u.toString());
}

// 長輩模式：開啟時換成長輩版的屬性名稱
applyElderLabels(isElder());

startMonitor();

// iOS 26 桌面 App 的 bug：有時網頁以為視窗比螢幕矮（差一個狀態列高），
// position:fixed; bottom:0 的底部選單就會浮在半空中、下面多一塊空白，而且每個分頁不一樣。
// 量出差多少，用 --nav-drop 把選單往下補到螢幕最底。
function fixNavDrop() {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const portrait = window.innerHeight > window.innerWidth;
  const gap = standalone && portrait ? screen.height - window.innerHeight : 0;
  const drop = gap > 0 && gap < 140 ? gap : 0;
  document.documentElement.style.setProperty('--nav-drop', `${drop}px`);
}
fixNavDrop();
window.addEventListener('resize', fixNavDrop);
window.visualViewport?.addEventListener('resize', fixNavDrop);
window.addEventListener('scroll', fixNavDrop, { passive: true });
document.addEventListener('click', () => setTimeout(fixNavDrop, 50));
window.addEventListener('pageshow', fixNavDrop);

// Service Worker：推播＋離線快取（每次打開都會檢查有沒有新版）
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).then((r) => r.update()).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
