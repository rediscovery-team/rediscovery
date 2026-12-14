// 主題色：存在 localStorage（開啟時立即套用）與玩家資料（換手機也會同步）
import { applyElderLabels } from './elder';

export const THEMES = [
  { id: 'system', name: '系統藍', color: '#38bdf8' },
  { id: 'shadow', name: '暗影紫', color: '#a855f7' },
  { id: 'flame', name: '赤焰紅', color: '#f87171' },
  { id: 'jade', name: '翠綠', color: '#34d399' },
  { id: 'gold', name: '黃金', color: '#fbbf24' },
  { id: 'ice', name: '冰晶', color: '#bae6fd', item: 'theme-ice' },
  { id: 'rose', name: '薔薇', color: '#f472b6', item: 'theme-rose' },
  // 長輩模式：淺色暖底、大字、大按鈕（樣式在 src/elder.css）
  { id: 'elder', name: '長輩模式', color: '#c2410c' },
] as { id: string; name: string; color: string; item?: string }[];
export type ThemeId = string;

export function currentTheme(): ThemeId {
  // 第一次打開（還沒存過主題）預設長輩版；中二版要登入後到設定切換
  const t = (typeof localStorage !== 'undefined' && localStorage.getItem('theme')) || 'elder';
  return THEMES.some((x) => x.id === t) ? (t as ThemeId) : 'system';
}

export function applyTheme(id: ThemeId) {
  if (id === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  applyElderLabels(id === 'elder');
  // 手機上方狀態列的顏色跟著深／淺色走
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', id === 'elder' ? '#fbf7f0' : '#03060d');
  try {
    localStorage.setItem('theme', id);
  } catch {
    /* 私密瀏覽可能不能存 */
  }
}

// 登入前在登入畫面選的介面風格（中二版／Old school），登入後要蓋過雲端存的主題
export type UiStyle = 'chuuni' | 'oldschool';
export function currentStyle(): UiStyle {
  return currentTheme() === 'elder' ? 'oldschool' : 'chuuni';
}
export function pickStyle(style: UiStyle) {
  applyTheme(style === 'oldschool' ? 'elder' : 'system');
  try {
    localStorage.setItem('stylePicked', '1');
  } catch {
    /* 私密瀏覽可能不能存 */
  }
}
/** 讀取並清除「登入前選過風格」的記號 */
export function takeStylePicked(): boolean {
  try {
    const v = localStorage.getItem('stylePicked') === '1';
    localStorage.removeItem('stylePicked');
    return v;
  } catch {
    return false;
  }
}
