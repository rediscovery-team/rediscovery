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
  // 主要 7 項（KJ 2026-12-13 定案）
  { key: 'e-walk', title: '散步', attr: 'str', difficulty: 'easy', freqPerWeek: 7, target: 30, unit: '分鐘', note: '早上或傍晚，走慢一點沒關係' },
  { key: 'e-strength', title: '肌力平衡運動', attr: 'str', difficulty: 'medium', freqPerWeek: 3, target: null, unit: '', note: '坐站 10 下×2 組・單腳站左右各 30 秒（扶椅背）・動作放慢，頭暈胸悶就先停' },
  { key: 'e-water', title: '喝水', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: 8, unit: '杯', note: '一天 6–8 杯' },
  { key: 'e-protein', title: '蛋豆魚肉', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: 2, unit: '份', note: '一天 2 份，肌肉才有力' },
  { key: 'e-medicine', title: '按時吃藥、量血壓', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '' },
  { key: 'e-brain', title: '動腦', attr: 'int', difficulty: 'easy', freqPerWeek: 7, target: 15, unit: '分鐘', note: '看報、下棋、唱歌、麻將都算' },
  { key: 'e-talk', title: '跟人說說話', attr: 'foc', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', note: '打電話給家人，或去社區據點' },
  // 其他
  { key: 'e-stretch', title: '椅子伸展操', attr: 'str', difficulty: 'easy', freqPerWeek: 5, target: null, unit: '', note: '坐著做，約 10 分鐘' },
  { key: 'e-sleep', title: '晚上 11 點前睡覺', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '' },
  { key: 'e-sun', title: '曬太陽', attr: 'con', difficulty: 'easy', freqPerWeek: 5, target: 15, unit: '分鐘' },
  { key: 'e-breath', title: '深呼吸放鬆', attr: 'con', difficulty: 'easy', freqPerWeek: 7, target: 5, unit: '分鐘' },
  { key: 'e-eyes', title: '看遠方', attr: 'con', difficulty: 'easy', freqPerWeek: 7, target: 5, unit: '分鐘', note: '護眼：看窗外或遠處的綠色植物' },
];

/** 第一次使用時預設勾選：散步、喝水、吃藥量血壓、跟人說說話 */
export const ELDER_DEFAULT_PICKS = ['e-walk', 'e-water', 'e-medicine', 'e-talk'];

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
  { icon: '✓', title: '做完就按一下', body: '做完一個活動，按右邊的圓圈就好。喝水、散步這種有數量的，可以按「＋」慢慢加。活動下面的小字是做法建議。' },
  { icon: '★', title: '做完就打勾', body: '做完一項就打勾，馬上拿到活力值；按錯了再按一次就好。沒做完也沒關係，不會扣分，明天再來。' },
];

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 11) return '早安';
  if (h < 14) return '午安';
  if (h < 18) return '下午好';
  return '晚安';
}
