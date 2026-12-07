import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// 網頁版 Firebase 設定本來就會公開在前端，安全性靠 Firestore 規則把關
const firebaseConfig = {
  apiKey: 'AIzaSyCJRWjiW8XmPFTevNp2r_9lUFNeHsoAC4k',
  authDomain: 'rediscovery-c26c8.firebaseapp.com',
  projectId: 'rediscovery-c26c8',
  storageBucket: 'rediscovery-c26c8.firebasestorage.app',
  messagingSenderId: '932625322401',
  appId: '1:932625322401:web:c016a1d54d14ddc9203be0',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// 離線快取：沒網路時也能打勾，連線後自動同步
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
