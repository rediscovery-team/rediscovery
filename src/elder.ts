// 長輩模式（Old school）的遊戲內容：用語、五力、活動清單、問卷
// 設計原則（見 README「長輩模式」）：
// - 不懲罰：沒有懲罰任務、沒有扣分，跳過就是「今天先休息」
// - 不比賽：不顯示排行榜與商店，只跟昨天的自己比
// - 看得懂：XP 叫「活力值」、任務叫「活動」，屬性對應國健署「長者量六力」的行動、認知、營養、心情等面向
import { ATTR_LABEL, type Attr } from './game';
import type { QuestTemplate } from './data';

export function isElder(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'elder';
}

/** 依模式選字：w('XP', '活力值') */
export function w<T>(normal: T, elder: T): T {
  return isElder() ? elder : normal;
}

const NORMAL_ATTR = Object.fromEntries(Object.entries(ATTR_LABEL).map(([k, v]) => [k, { ...v }])) as typeof ATTR_LABEL;

/** 長輩五力：顏色用深一點，淺色底上看得清楚 */
export const ELDER_ATTR: typeof ATTR_LABEL = {
  str: { short: '行', full: '行動', color: '#b91c1c' },
  int: { short: '腦', full: '動腦', color: '#7e22ce' },
  dis: { short: '作', full: '作息', color: '#1d4ed8' },
  con: { short: '心', full: '心情', color: '#15803d' },
  foc: { short: '交', full: '交流', color: '#0e7490' },
};

/** 切換模式時，換掉全站共用的屬性名稱 */
export function applyElderLabels(on: boolean) {
  const src = on ? ELDER_ATTR : NORMAL_ATTR;
  (Object.keys(src) as Attr[]).forEach((k) => Object.assign(ATTR_LABEL[k], src[k]));
}

/** 長輩的活動清單（取代年輕人版的跑步、伏地挺身、深度工作） */
export const ELDER_TEMPLATES: QuestTemplate[] = [
  // KJ 2026-12-15 定案：6 項
  // KJ 2026-12-21（後來改回）：運動、放鬆又可以按 ➕ 記錄做了幾分鐘；做滿 10／5 分鐘算完成，
  // 排行榜一天最多各 1 分（做再久也一樣）；不能自己另外新增或刪除
  { key: 'e-exercise', title: '運動', fixed: true, attr: 'str', difficulty: 'easy', freqPerWeek: 7, target: 10, unit: '分鐘', note: '散步、健康操、坐站、單腳站（扶椅背）都算・動作放慢，頭暈胸悶就先停' },
  { key: 'e-relax', title: '伸展（放鬆）', fixed: true, attr: 'con', difficulty: 'easy', freqPerWeek: 7, target: 5, unit: '分鐘', note: '轉轉脖子、聳聳肩，手腳慢慢拉開，配合深呼吸・不痛就好，不要勉強' },
  // KJ 2026-12-21：本週挑戰（跟著每週的挑戰影片做完就打勾），一樣算運動排行榜，一天最多 1 分
  { key: 'e-challenge', title: '本週挑戰', fixed: true, attr: 'str', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', note: '跟著本週挑戰影片做完一次就打勾・每週一換新的影片' },
  { key: 'e-water', title: '喝水', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: 8, unit: '杯', note: '一杯為 300ml・一天 6–8 杯' },
  { key: 'e-protein', title: '蛋豆魚肉', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', note: '一天吃到 2 份就打勾，肌肉才有力' }, // KJ 2026-12-21：不用選幾份，打勾就好
  { key: 'e-brain', title: '動腦', attr: 'int', difficulty: 'easy', freqPerWeek: 7, target: 15, unit: '分鐘', note: '看報、下棋、唱歌、麻將都算' },
  { key: 'e-sun', title: '曬太陽', attr: 'con', difficulty: 'easy', freqPerWeek: 5, target: 15, unit: '分鐘' },
];

/** 第一次使用全部都有（KJ 2026-12-15）：運動、伸展是固定的，其他可以改 */
export const ELDER_DEFAULT_PICKS = ELDER_TEMPLATES.map((t) => t.key);
export const ELDER_FIXED = ELDER_TEMPLATES.filter((t) => t.fixed);

/** 第一次使用的問卷（一樣決定初始五力） */
export const ELDER_QUESTIONS: { attr: Attr; q: string; options: [string, string, string] }[] = [
  { attr: 'str', q: '您平常走路或運動嗎？', options: ['很少出門', '每天走一點', '每天 30 分鐘以上'] },
  { attr: 'int', q: '您會看報紙、下棋或學新東西嗎？', options: ['很少', '偶爾', '常常'] },
  { attr: 'dis', q: '吃飯、睡覺的時間規律嗎？', options: ['不太規律', '還可以', '很規律'] },
  { attr: 'foc', q: '多常跟家人朋友聊天或出門參加活動？', options: ['很少', '每週幾次', '幾乎每天'] },
  { attr: 'con', q: '最近心情怎麼樣？', options: ['常常悶悶的', '普通', '很開心'] },
];

/** 長輩新手導覽：3 步就好 */
export const ELDER_TOUR = [
  { icon: '☀', title: '歡迎使用', body: '每天做幾個簡單的小活動，身體健康、心情也好。這份說明只有 3 頁。' },
  { icon: '✓', title: '做完就按一下', body: '做完一個活動，按右邊的圓圈就好。喝水、運動這種有數量的，可以按「＋」慢慢加。活動下面的小字是做法建議。' },
  { icon: '★', title: '做完就打勾', body: '做完一項就打勾，馬上拿到活力值；按錯了再按一次就好。沒做完也沒關係，不會扣分，明天再來。' },
];

/** 「12 月 25 日 星期五」 */
export function dateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${m} 月 ${d} 日 星期${'日一二三四五六'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}`;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 18) return '下午好';
  return '晚安';
}

/** 「伸展（放鬆）」活動卡上的連結：跳到 教練 → 運動 最上面的放鬆影片 */
export const RELAX_TITLE = '伸展（放鬆）';
export const CHALLENGE_TITLE = '本週挑戰';
const OPEN_RELAX = 'openRelax';
/** where：relax＝放鬆影片（最上面）、challenge＝本週挑戰影片 */
export function openRelaxVideos(where: 'relax' | 'challenge' = 'relax') {
  try { sessionStorage.setItem(OPEN_RELAX, where); } catch { /* ignore */ }
  window.dispatchEvent(new Event('open-relax'));
}
/** 教練頁打開時看一下要不要直接開運動頁；用完由 clearOpenRelax 清掉 */
export function wantsOpenRelax(): boolean {
  try { return !!sessionStorage.getItem(OPEN_RELAX); } catch { return false; }
}
/** 要跳到哪一區 */
export function openRelaxTarget(): string | null {
  try { return sessionStorage.getItem(OPEN_RELAX); } catch { return null; }
}
export function clearOpenRelax() {
  try { sessionStorage.removeItem(OPEN_RELAX); } catch { /* ignore */ }
}
