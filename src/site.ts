// 同一份程式部署到兩個網址：
//   rediscovery.web.app：Google／Email 登入
//   dailyten.web.app：LINE MINI App（LIFF）登入，內容、功能與資料都一樣（同一個 Firebase 專案）

/** LINE Developers Console → provider「健運動」→ LINE MINI App 頻道「健運動」→ Web app settings → Published 的 LIFF ID
 *  （MINI App 網址 https://miniapp.line.me/2013326568-lkl3AwIH） */
export const LIFF_ID = '2013326568-lkl3AwIH';

/** 本機測試 dailyten：VITE_SITE=dailyten npm run dev */
export const IS_DAILYTEN =
  import.meta.env.VITE_SITE === 'dailyten' || /^dailyten\.(web\.app|firebaseapp\.com)$/.test(location.hostname);

/** 這個網站自己的網址（分享、邀請連結用） */
export const SITE_URL = IS_DAILYTEN ? 'https://dailyten.web.app' : 'https://rediscovery.web.app';
