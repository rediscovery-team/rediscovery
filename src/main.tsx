import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './elder.css';
import './touch.css';
import { startTouch } from './touch';
import { startMonitor } from './monitor';
import { applyElderLabels, isElder } from './elder';
import { IS_DAILYTEN } from './site';
import { captureOaLink } from './line';
import { captureHeroLink } from './heroLink';

// 從 LINE 聊天室點開：自動改用手機預設瀏覽器（LINE 支援 openExternalBrowser=1），
// 因為 Google 登入、通知、加到桌面在 LINE 裡都不能用。只跳一次，不會一直重新整理。
// MINI App（LIFF 瀏覽器，UA 有「LIFF」）不支援這個參數，跳了只是整頁多載入一次，所以不跳。
if (/Line\//i.test(navigator.userAgent) && !/LIFF/.test(navigator.userAgent) && !new URLSearchParams(location.search).has('openExternalBrowser')) {
  const u = new URL(location.href);
  u.searchParams.set('openExternalBrowser', '1');
  location.replace(u.toString());
}

// dailyten：官方帳號給的綁定連結（?link=…），登入後在 Home 配對
if (IS_DAILYTEN) captureOaLink();
// 官方帳號「英雄榜」按鈕（?go=hero）：登入後直接打開英雄榜
captureHeroLink();

// 長輩模式：開啟時換成長輩版的屬性名稱
applyElderLabels(isElder());

startMonitor();
// 按鈕的聲音、震動、彈動
startTouch();


// Service Worker：推播＋離線快取（每次打開都會檢查有沒有新版）
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' }).then((r) => r.update()).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
