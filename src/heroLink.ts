// 英雄榜連結（KJ 2026-12-28）：LINE 官方帳號的「英雄榜」按鈕開 …?go=hero，登入後直接打開「我的 → 英雄榜」
const KEY = 'openHero';

/** 網址是不是要開英雄榜；從 MINI App 打開時參數會包在 liff.state 裡 */
export function isHeroLink(search: string): boolean {
  const p = new URLSearchParams(search);
  if (p.get('go') === 'hero') return true;
  const state = p.get('liff.state');
  return !!state && new URLSearchParams(state.slice(state.indexOf('?') + 1)).get('go') === 'hero';
}

/** 先記起來，登入（可能會跳到別頁再回來）後再用 */
export function captureHeroLink() {
  try { if (isHeroLink(location.search)) sessionStorage.setItem(KEY, '1'); } catch { /* ignore */ }
}
export function wantsHero(): boolean {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function clearHero() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}
