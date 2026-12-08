// 商店：用魔晶石兌換頭像外框、桌布、主題色（純資料＋純函式）
import type { Profile } from './game.ts';

export type ItemKind = 'frame' | 'wallpaper' | 'theme';

export interface ShopItem {
  id: string;
  kind: ItemKind;
  name: string;
  desc: string;
  price: number | null; // null = 不能買（賽季獎勵）
  /** frame：外框顏色（漸層）；wallpaper：背景 CSS；theme：主題 id */
  value: string;
}

export const ITEMS: ShopItem[] = [
  // 賽季外框（賽季結算獲得）
  { id: 'frame-d0', kind: 'frame', name: '青銅外框', desc: '完成一個青銅組賽季', price: null, value: 'linear-gradient(135deg,#f3b27a,#7c3f1d)' },
  { id: 'frame-d1', kind: 'frame', name: '白銀外框', desc: '完成一個白銀組賽季', price: null, value: 'linear-gradient(135deg,#f8fafc,#64748b)' },
  { id: 'frame-d2', kind: 'frame', name: '黃金外框', desc: '完成一個黃金組賽季', price: null, value: 'linear-gradient(135deg,#fde68a,#b45309)' },
  { id: 'frame-d3', kind: 'frame', name: '鑽石外框', desc: '完成一個鑽石組賽季', price: null, value: 'linear-gradient(135deg,#cffafe,#0891b2,#a5f3fc)' },
  { id: 'frame-d4', kind: 'frame', name: '大師外框', desc: '完成一個大師組賽季', price: null, value: 'conic-gradient(#c084fc,#38bdf8,#facc15,#c084fc)' },
  // 商店外框
  { id: 'frame-neon', kind: 'frame', name: '霓虹外框', desc: '系統藍霓虹', price: 150, value: 'linear-gradient(135deg,#a5f3fc,#0ea5e9)' },
  { id: 'frame-crimson', kind: 'frame', name: '赤紅外框', desc: '燃燒的紅', price: 150, value: 'linear-gradient(135deg,#fecaca,#dc2626)' },
  { id: 'frame-jade', kind: 'frame', name: '翡翠外框', desc: '沉靜的綠', price: 150, value: 'linear-gradient(135deg,#bbf7d0,#059669)' },
  { id: 'frame-void', kind: 'frame', name: '虛空外框', desc: '暗影紫漩渦', price: 300, value: 'conic-gradient(#312e81,#a855f7,#0f172a,#a855f7,#312e81)' },
  // 賽季桌布（晉級獲得）
  { id: 'wall-d1', kind: 'wallpaper', name: '白銀之門', desc: '晉級白銀組', price: null, value: 'radial-gradient(900px 500px at 50% -120px, rgba(203,213,225,.28), transparent 70%)' },
  { id: 'wall-d2', kind: 'wallpaper', name: '黃金之門', desc: '晉級黃金組', price: null, value: 'radial-gradient(900px 500px at 50% -120px, rgba(250,204,21,.25), transparent 70%)' },
  { id: 'wall-d3', kind: 'wallpaper', name: '鑽石之門', desc: '晉級鑽石組', price: null, value: 'radial-gradient(900px 500px at 50% -120px, rgba(103,232,249,.3), transparent 70%)' },
  { id: 'wall-d4', kind: 'wallpaper', name: '大師之門', desc: '晉級大師組', price: null, value: 'radial-gradient(900px 500px at 50% -120px, rgba(192,132,252,.32), transparent 70%), radial-gradient(500px 400px at 0% 100%, rgba(250,204,21,.12), transparent 70%)' },
  // 商店桌布
  { id: 'wall-stars', kind: 'wallpaper', name: '星塵', desc: '細小的星點', price: 200, value: 'radial-gradient(circle at 20% 30%, #fff9 0 1px, transparent 1.5px), radial-gradient(circle at 70% 60%, #fff7 0 1px, transparent 1.5px), radial-gradient(circle at 40% 80%, #fff8 0 1.2px, transparent 2px), radial-gradient(circle at 85% 15%, #fff9 0 1px, transparent 1.5px), radial-gradient(circle at 10% 70%, #fff6 0 1px, transparent 1.5px), radial-gradient(circle at 55% 25%, #fff7 0 1px, transparent 1.5px)' },
  { id: 'wall-grid', kind: 'wallpaper', name: '系統網格', desc: 'HUD 線框', price: 200, value: 'repeating-linear-gradient(0deg, rgba(var(--acc-rgb),.07) 0 1px, transparent 1px 28px), repeating-linear-gradient(90deg, rgba(var(--acc-rgb),.07) 0 1px, transparent 1px 28px)' },
  { id: 'wall-aurora', kind: 'wallpaper', name: '極光', desc: '綠與紫的極光', price: 250, value: 'radial-gradient(700px 300px at 20% 0%, rgba(52,211,153,.2), transparent 70%), radial-gradient(700px 300px at 80% 10%, rgba(168,85,247,.2), transparent 70%)' },
  { id: 'wall-abyss', kind: 'wallpaper', name: '深淵', desc: '底部湧出的紅光', price: 250, value: 'radial-gradient(800px 400px at 50% 110%, rgba(220,38,38,.25), transparent 70%)' },
  // 主題色
  { id: 'theme-ice', kind: 'theme', name: '冰晶主題', desc: '冷白藍主題色', price: 300, value: 'ice' },
  { id: 'theme-rose', kind: 'theme', name: '薔薇主題', desc: '粉紅主題色', price: 300, value: 'rose' },
];

export function itemOf(id: string | undefined): ShopItem | undefined {
  return id ? ITEMS.find((i) => i.id === id) : undefined;
}

export function owns(p: Pick<Profile, 'owned'>, id: string): boolean {
  return (p.owned ?? []).includes(id);
}

/** 可以買嗎？回傳不能買的原因，可以買回傳 null */
export function cannotBuy(p: Pick<Profile, 'owned' | 'crystals'>, item: ShopItem): string | null {
  if (owns(p, item.id)) return '已擁有';
  if (item.price === null) return '賽季獎勵';
  if ((p.crystals ?? 0) < item.price) return '魔晶石不足';
  return null;
}

/** 結算得到的魔晶石：每 10 XP 1 顆 */
export function crystalsFromXp(xp: number): number {
  return Math.max(0, Math.floor(xp / 10));
}

/** 成就給的魔晶石：銅 10、銀 20、金 40、傳說 80 */
export function crystalsFromTier(tier: number): number {
  return 10 * 2 ** (tier - 1);
}
