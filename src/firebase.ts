import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, GoogleAuthProvider } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// 網頁版 Firebase 設定本來就會公開在前端，安全性靠 Firestore 規則把關
const firebaseConfig = {
  apiKey: 'AIzaSyCJRWjiW8XmPFTevNp2r_9lUFNeHsoAC4k',
  // 用自己的網域處理登入，Safari／iPhone 的跨網站追蹤保護才不會讓 Google 登入失敗
  authDomain: location.hostname === 'rediscovery.web.app' ? 'rediscovery.web.app' : 'rediscovery-c26c8.firebaseapp.com',
  projectId: 'rediscovery-c26c8',
  storageBucket: 'rediscovery-c26c8.firebasestorage.app',
  messagingSenderId: '932625322401',
  appId: '1:932625322401:web:c016a1d54d14ddc9203be0',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// 離線快取：沒網路時也能打勾，連線後自動同步
// 本機測試：VITE_EMULATOR=1 npm run dev 會連到 Firebase 模擬器（firebase emulators:start --only auth,firestore）
const emulator = import.meta.env.VITE_EMULATOR === '1';

export const db = initializeFirestore(app, {
  localCache: emulator ? memoryLocalCache() : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
