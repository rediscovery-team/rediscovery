// 同一份程式部署到兩個網址：
//   rediscovery.web.app：Google／Email 登入
//   dailyten.web.app：LINE MINI App（LIFF）登入，內容、功能與資料都一樣（同一個 Firebase 專案）

/** LINE Developers Console → LINE MINI App 頻道 → LIFF ID（例如 2001234567-AbCdEfGh） */
export const LIFF_ID = '';

/** 本機測試 dailyten：VITE_SITE=dailyten npm run dev */
export const IS_DAILYTEN =
  import.meta.env.VITE_SITE === 'dailyten' || /^dailyten\.(web\.app|firebaseapp\.com)$/.test(location.hostname);

/** 這個網站自己的網址（分享、邀請連結用） */
export const SITE_URL = IS_DAILYTEN ? 'https://dailyten.web.app' : 'https://rediscovery.web.app';
