// 主畫面圖示：網頁 App 只能在「加入主畫面」的當下決定圖示，
// 所以這裡做的是：先換掉頁面上的圖示連結，使用者再去加入主畫面。

export const HOME_ICONS = [
  { id: 'default', name: '系統' },
  { id: 'hunter', name: '獵' },
  { id: 'jade', name: '翠' },
  { id: 'shadow', name: '影' },
  { id: 'light', name: '光' },
  { id: 'holy', name: '聖' },
  { id: 'flame', name: '焰' },
] as const;

export type HomeIconId = (typeof HOME_ICONS)[number]['id'];

// 2026-12-14：主畫面圖示固定成「健運動」，不再跟著角色換
export function currentHomeIcon(): HomeIconId {
  return 'default';
}

export function iconUrl(id: string, size: 180 | 512 = 180) {
  return `/icons/${id}-${size}.png`;
}

export function applyHomeIcon(_id: HomeIconId) {
  // 圖示固定，不再切換；保留函式讓舊程式呼叫不會出錯
  return;
}

/** 已經是從主畫面開啟的 App */
export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function platform(): 'ios' | 'android' | 'other' {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

// Android Chrome 會在可以安裝時送出這個事件，先存起來，讓按鈕直接跳出安裝視窗
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPromptEvent;
  listeners.forEach((f) => f());
});

export function canPromptInstall() {
  return deferred !== null;
}

export function onInstallAvailable(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}
