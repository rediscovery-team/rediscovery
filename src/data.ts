import type { Attr, Difficulty } from './game';

/** 玩家頭像：角色插圖＋文字徽章 */
export interface AvatarDef {
  id: string;
  glyph: string;
  from: string;
  to: string;
  img?: string;
  /** 長輩版（Old school）專用的動物頭像 */
  elder?: boolean;
}

export const AVATARS: AvatarDef[] = [
  { id: 'p-hunter', glyph: '獵', from: '#38bdf8', to: '#1e3a8a', img: '/icons/hunter-180.png' },
  { id: 'p-jade', glyph: '翠', from: '#34d399', to: '#065f46', img: '/icons/jade-180.png' },
  { id: 'p-shadow', glyph: '影', from: '#a78bfa', to: '#312e81', img: '/icons/shadow-180.png' },
  { id: 'p-light', glyph: '光', from: '#facc15', to: '#854d0e', img: '/icons/light-180.png' },
  { id: 'p-holy', glyph: '聖', from: '#fde68a', to: '#78350f', img: '/icons/holy-180.png' },
  { id: 'p-flame', glyph: '焰', from: '#fb923c', to: '#9a3412', img: '/icons/flame-180.png' },
  // 長輩版：2D 溫馨動物（public/avatars/*.svg）
  { id: 'e-cat', glyph: '貓', from: '#fde7c8', to: '#fde7c8', img: '/avatars/cat.svg', elder: true },
  { id: 'e-dog', glyph: '狗', from: '#e6f0d8', to: '#e6f0d8', img: '/avatars/dog.svg', elder: true },
  { id: 'e-rabbit', glyph: '兔', from: '#fbe1e6', to: '#fbe1e6', img: '/avatars/rabbit.svg', elder: true },
  { id: 'e-bear', glyph: '熊', from: '#efe3d3', to: '#efe3d3', img: '/avatars/bear.svg', elder: true },
  { id: 'e-panda', glyph: '貓熊', from: '#dcefe6', to: '#dcefe6', img: '/avatars/panda.svg', elder: true },
  { id: 'e-chick', glyph: '小雞', from: '#dbe9f7', to: '#dbe9f7', img: '/avatars/chick.svg', elder: true },
  { id: 'blade', glyph: '劍', from: '#0ea5e9', to: '#1e3a8a' },
  { id: 'shield', glyph: '盾', from: '#22d3ee', to: '#0f766e' },
  { id: 'bow', glyph: '弓', from: '#a3e635', to: '#166534' },
  { id: 'flame', glyph: '焰', from: '#fb923c', to: '#9a3412' },
  { id: 'frost', glyph: '霜', from: '#93c5fd', to: '#3730a3' },
  { id: 'thunder', glyph: '雷', from: '#facc15', to: '#854d0e' },
  { id: 'shadow', glyph: '影', from: '#a78bfa', to: '#312e81' },
  { id: 'moon', glyph: '月', from: '#e2e8f0', to: '#334155' },
];

/** 選得到的頭像（角色插圖）；舊的文字徽章只保留給已經選過的玩家顯示 */
export const PICKABLE_AVATARS = AVATARS.filter((a) => a.img && !a.elder);
/** 長輩版選得到的動物頭像 */
export const ELDER_AVATARS = AVATARS.filter((a) => a.elder);
export const isElderAvatar = (id: string) => id.startsWith('e-');

/** 頭像對應的主畫面圖示 id，例如 p-jade → jade */
export function homeIconOfAvatar(avatarId: string): string | null {
  return avatarId.startsWith('p-') ? avatarId.slice(2) : null;
}

export function avatarOf(id: string) {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export interface QuestTemplate {
  key: string;
  title: string;
  attr: Attr;
  difficulty: Difficulty;
  freqPerWeek: number;
  target: number | null;
  unit: string;
  note?: string;
  fixed?: boolean; // 固定活動：一定要有，不能修改或拿掉
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  { key: 'wake', title: '早上 7:30 前起床', attr: 'dis', difficulty: 'easy', freqPerWeek: 5, target: null, unit: '', note: '不賴床，直接起床' },
  { key: 'water', title: '喝水', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: 2, unit: '升' },
  { key: 'run', title: '跑步', attr: 'str', difficulty: 'medium', freqPerWeek: 3, target: 3, unit: '公里' },
  { key: 'pushup', title: '伏地挺身', attr: 'str', difficulty: 'easy', freqPerWeek: 5, target: 30, unit: '下' },
  { key: 'read', title: '閱讀', attr: 'int', difficulty: 'medium', freqPerWeek: 5, target: 20, unit: '頁' },
  { key: 'learn', title: '學一項新技能', attr: 'int', difficulty: 'medium', freqPerWeek: 3, target: 30, unit: '分鐘' },
  { key: 'meditate', title: '冥想', attr: 'foc', difficulty: 'easy', freqPerWeek: 7, target: 10, unit: '分鐘' },
  { key: 'deepwork', title: '深度工作', attr: 'foc', difficulty: 'hard', freqPerWeek: 5, target: 60, unit: '分鐘' },
  { key: 'social', title: '社群媒體不超過 1 小時', attr: 'foc', difficulty: 'medium', freqPerWeek: 7, target: null, unit: '' },
  { key: 'journal', title: '寫日記', attr: 'con', difficulty: 'medium', freqPerWeek: 3, target: null, unit: '' },
  { key: 'gratitude', title: '寫下 3 件感謝的事', attr: 'con', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '' },
];

export const AWAKENING_QUESTIONS: { attr: Attr; q: string; options: [string, string, string] }[] = [
  { attr: 'str', q: '你多常運動？', options: ['幾乎不運動', '每週 1–2 次', '每週 3 次以上'] },
  { attr: 'int', q: '最近一個月，你讀完幾本書或上完幾堂課？', options: ['0', '1–2', '3 以上'] },
  { attr: 'dis', q: '你的作息規律嗎？', options: ['很亂', '還算可以', '很規律'] },
  { attr: 'foc', q: '你能專心做一件事多久不滑手機？', options: ['不到 15 分鐘', '15–45 分鐘', '45 分鐘以上'] },
  { attr: 'con', q: '你對現在的自己有多滿意？', options: ['不太滿意', '普通', '滿意'] },
];

/** 可以有小數的單位（1.5 升、0.5 份）；其他像分鐘、杯、次、首、步都是整數 */
export function hasFraction(unit: string): boolean {
  return /^(公?升|公?里|公?斤|台斤|小時|份|l|km|kg)$/i.test(unit.trim());
}

/** 依數量給 +/- 的間距 */
export function stepFor(target: number | null, unit = ''): number {
  if (!target) return 1;
  // 分鐘、杯、首這種數得出來的單位一次加減 1，不要出現 0.25 分鐘、2.75 首（KJ 2026-12-21）
  if (target <= 5 && hasFraction(unit)) return 0.25;
  if (target <= 30) return 1;
  if (target <= 100) return 5;
  // 數字很大（例如 3000 步）：大約 20 下以內就能調到
  const base = 10 ** Math.floor(Math.log10(target / 20));
  const n = target / 20 / base;
  return base * (n >= 5 ? 5 : n >= 2 ? 2 : 1);
}

export function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}
