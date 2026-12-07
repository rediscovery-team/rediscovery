/* Rediscovery 推播 Service Worker：在背景接收 Firebase Cloud Messaging 通知 */
importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.0.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyCJRWjiW8XmPFTevNp2r_9lUFNeHsoAC4k',
  authDomain: 'rediscovery-c26c8.firebaseapp.com',
  projectId: 'rediscovery-c26c8',
  storageBucket: 'rediscovery-c26c8.firebasestorage.app',
  messagingSenderId: '932625322401',
  appId: '1:932625322401:web:c016a1d54d14ddc9203be0',
});

// 帶 notification 欄位的訊息，Firebase 會自動顯示在通知中心；這裡只需要初始化
firebase.messaging();

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// App 內「測試通知」與點擊通知：打開（或切回）App
self.addEventListener('notificationclick', (event) => {
  const link = (event.notification.data && (event.notification.data.link || (event.notification.data.FCM_MSG && event.notification.data.FCM_MSG.fcmOptions && event.notification.data.FCM_MSG.fcmOptions.link))) || '/';
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.navigate && c.navigate(link).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(link);
    }),
  );
});
