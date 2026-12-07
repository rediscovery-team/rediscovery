import type { Attr, Difficulty } from './game';

/** 原創獵人徽章（不使用任何既有作品的角色） */
export const AVATARS = [
  { id: 'blade', glyph: '劍', from: '#0ea5e9', to: '#1e3a8a' },
  { id: 'shield', glyph: '盾', from: '#22d3ee', to: '#0f766e' },
  { id: 'bow', glyph: '弓', from: '#a3e635', to: '#166534' },
  { id: 'flame', glyph: '焰', from: '#fb923c', to: '#9a3412' },
  { id: 'frost', glyph: '霜', from: '#93c5fd', to: '#3730a3' },
  { id: 'thunder', glyph: '雷', from: '#facc15', to: '#854d0e' },
  { id: 'shadow', glyph: '影', from: '#a78bfa', to: '#312e81' },
  { id: 'moon', glyph: '月', from: '#e2e8f0', to: '#334155' },
] as const;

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

/** 依數量給 +/- 的間距 */
export function stepFor(target: number | null): number {
  if (!target) return 1;
  if (target <= 5) return 0.25;
  if (target <= 30) return 1;
  return 5;
}

export function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}
