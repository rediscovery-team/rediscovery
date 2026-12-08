// 主題色：存在 localStorage（開啟時立即套用）與玩家資料（換手機也會同步）
export const THEMES = [
  { id: 'system', name: '系統藍', color: '#38bdf8' },
  { id: 'shadow', name: '暗影紫', color: '#a855f7' },
  { id: 'flame', name: '赤焰紅', color: '#f87171' },
  { id: 'jade', name: '翠綠', color: '#34d399' },
  { id: 'gold', name: '黃金', color: '#fbbf24' },
  { id: 'ice', name: '冰晶', color: '#bae6fd', item: 'theme-ice' },
  { id: 'rose', name: '薔薇', color: '#f472b6', item: 'theme-rose' },
] as { id: string; name: string; color: string; item?: string }[];
export type ThemeId = string;

export function currentTheme(): ThemeId {
  const t = (typeof localStorage !== 'undefined' && localStorage.getItem('theme')) || 'system';
  return THEMES.some((x) => x.id === t) ? (t as ThemeId) : 'system';
}

export function applyTheme(id: ThemeId) {
  if (id === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem('theme', id);
  } catch {
    /* 私密瀏覽可能不能存 */
  }
}
