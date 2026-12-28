/* 健運動 Service Worker
 * 1. 推播：自己處理 push 事件（不從 CDN 載入 Firebase SDK，iPhone 上更穩定）
 * 2. 離線：App 外殼與靜態檔案快取，沒網路也能打開
 */
const VERSION = 'v6';
const SHELL = `shell-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const SHELL_URLS = ['/', '/index.html', '/icons/default-180.png?v=5'];

/** 外殼，加上 index.html 用到的程式和樣式：第一次打開時這些檔案在 Service Worker 啟動前就載完了，不另外存的話，第二次沒網路就打不開 */
async function precache() {
  const shell = await caches.open(SHELL);
  await shell.addAll(SHELL_URLS);
  const html = await (await shell.match('/index.html')).text();
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  const assets = await caches.open(ASSETS);
  await assets.addAll(files);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precache()
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ---------- 離線快取 ----------
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Firebase、Google 字型等交給瀏覽器
  if (url.pathname.startsWith('/__/')) return; // Firebase 登入等保留路徑，不快取

  // 介紹頁、教學頁等獨立 HTML：交給瀏覽器
  if (url.pathname.endsWith('.html') && url.pathname !== '/index.html') return;

  // App 頁面：先走網路（拿最新版），沒網路再用快取
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // 只存正常的頁面：伺服器出錯、公共 Wi-Fi 的登入頁不能蓋掉可以離線打開的版本
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/'))),
    );
    return;
  }

  // 編譯後的檔案（檔名含雜湊，不會變）與圖示、頭像：快取優先
  if (/^\/(assets|icons|img|avatars)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            // 更新版本後舊檔案不見了，主機會回傳 index.html；不能把它當成程式存起來
            if (res.ok && !/text\/html/.test(res.headers.get('content-type') || '')) {
              const copy = res.clone();
              caches.open(ASSETS).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// ---------- 推播 ----------
function readPayload(event) {
  if (!event.data) return {};
  try {
    return event.data.json();
  } catch (e) {
    return { notification: { body: event.data.text() } };
  }
}

self.addEventListener('push', (event) => {
  const p = readPayload(event);
  const n = p.notification || {};
  const d = p.data || {};
  const link = (p.fcmOptions && p.fcmOptions.link) || d.link || '/';
  const title = n.title || d.title || '健運動';
  // iPhone 規定：每一則推播都必須顯示通知，否則可能被取消訂閱
  event.waitUntil(
    self.registration.showNotification(title, {
      body: n.body || d.body || '',
      icon: n.icon || '/icons/default-180.png?v=5',
      badge: n.badge || '/icons/default-180.png?v=5',
      tag: n.tag || d.tag || undefined,
      data: { link },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  const link = (event.notification.data && event.notification.data.link) || '/';
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      return self.clients.openWindow(link);
    }),
  );
});
