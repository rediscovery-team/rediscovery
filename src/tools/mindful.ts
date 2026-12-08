// 呼吸練習與冥想引導的內容（原創腳本）

export interface BreathPattern {
  id: string;
  name: string;
  desc: string;
  /** 吸、停、吐、停（秒），0 表示略過 */
  steps: [number, number, number, number];
}

export const BREATHS: BreathPattern[] = [
  { id: '4-8', name: '4-8 放鬆呼吸', desc: '吸 4 秒、吐 8 秒。拉長吐氣，讓身體慢下來。', steps: [4, 0, 8, 0] },
  { id: '4-7-8', name: '4-7-8 助眠呼吸', desc: '吸 4、停 7、吐 8。睡前或焦慮時使用。', steps: [4, 7, 8, 0] },
  { id: 'box', name: '方框呼吸', desc: '吸、停、吐、停各 4 秒。穩定情緒、提升專注。', steps: [4, 4, 4, 4] },
  { id: 'coherent', name: '協調呼吸', desc: '吸 5.5 秒、吐 5.5 秒，每分鐘約 5.5 次。', steps: [5.5, 0, 5.5, 0] },
];

export const BREATH_LABEL = ['吸氣', '屏息', '吐氣', '停留'] as const;

/** 一輪的秒數 */
export function cycleSeconds(p: BreathPattern): number {
  return p.steps.reduce((a, b) => a + b, 0);
}

/** 給定經過秒數，回傳目前在第幾步、這一步的進度 0–1 */
export function breathPhase(p: BreathPattern, elapsed: number): { step: number; progress: number; cycle: number } {
  const total = cycleSeconds(p);
  const cycle = Math.floor(elapsed / total);
  let t = elapsed - cycle * total;
  for (let i = 0; i < 4; i++) {
    const len = p.steps[i];
    if (!len) continue;
    if (t < len) return { step: i, progress: t / len, cycle };
    t -= len;
  }
  return { step: 0, progress: 0, cycle: cycle + 1 };
}

/** 呼吸與冥想的獎勵：每分鐘 2 XP（最少 5、最多 60），專注 +0.5／5 分鐘 */
export function mindfulReward(minutes: number) {
  if (minutes < 1) return { xp: 0, foc: 0 };
  return { xp: Math.min(60, Math.max(5, Math.round(minutes * 2))), foc: Math.max(0.5, Math.round((minutes / 5) * 0.5 * 2) / 2) };
}

export interface Meditation {
  id: string;
  name: string;
  desc: string;
  minutes: number;
  /** [開始秒數, 引導語] */
  lines: [number, string][];
}

export const MEDITATIONS: Meditation[] = [
  {
    id: 'awareness',
    name: '五分鐘呼吸覺察',
    desc: '最基本的練習：把注意力放回呼吸。',
    minutes: 5,
    lines: [
      [0, '歡迎。找一個舒服的姿勢坐好，雙腳踩地，背部自然挺直。'],
      [12, '輕輕閉上眼睛，或者讓視線落在前方的地面。'],
      [22, '先深深吸一口氣……再慢慢吐出來。'],
      [34, '現在，讓呼吸回到自然的節奏，不需要控制它。'],
      [50, '把注意力放在鼻尖，感覺空氣進來時比較涼，出去時比較暖。'],
      [80, '如果發現自己在想別的事，沒關係，這很正常。'],
      [95, '溫柔地注意到「我在想事情」，然後把注意力帶回呼吸。'],
      [130, '每一次把注意力帶回來，就像做了一下專注力的伏地挺身。'],
      [170, '感覺胸口和腹部，隨著呼吸起伏。'],
      [210, '吸氣，知道自己在吸氣。吐氣，知道自己在吐氣。'],
      [250, '再停留在呼吸上一會兒。'],
      [275, '準備好時，動一動手指和腳趾。'],
      [288, '慢慢睜開眼睛。今天的練習完成了。'],
    ],
  },
  {
    id: 'bodyscan',
    name: '十分鐘身體掃描',
    desc: '從頭到腳放鬆，釋放累積的緊繃。',
    minutes: 10,
    lines: [
      [0, '找個可以躺下或靠著的地方，讓身體被完全支撐。'],
      [14, '閉上眼睛，做三次深呼吸。吸氣……吐氣。'],
      [40, '把注意力帶到頭頂。感覺頭皮，讓它放鬆。'],
      [70, '來到額頭和眉心，讓皺起的地方鬆開。'],
      [100, '眼睛、臉頰、下巴。讓牙齒微微分開，舌頭放鬆。'],
      [135, '脖子和肩膀。很多壓力藏在這裡，吐氣時讓肩膀往下沉。'],
      [175, '雙臂、手肘、手腕，一直到每一根手指。'],
      [215, '胸口和上背。感覺呼吸讓胸口擴張、收回。'],
      [255, '腹部。讓肚子隨著呼吸自然鼓起、放下。'],
      [295, '下背和骨盆，讓身體的重量交給地面或椅子。'],
      [340, '大腿、膝蓋、小腿。'],
      [385, '腳踝、腳掌、腳趾。感覺雙腳完全放鬆。'],
      [430, '現在感受整個身體，從頭到腳，像一個完整的整體。'],
      [480, '在這份放鬆裡多停留一下。'],
      [540, '慢慢加深呼吸，動一動手腳。'],
      [575, '準備好時，睜開眼睛。謝謝你照顧自己的身體。'],
    ],
  },
  {
    id: 'sleep',
    name: '睡前放鬆',
    desc: '放下今天，讓大腦準備入睡。',
    minutes: 8,
    lines: [
      [0, '今天辛苦了。躺好，讓自己舒服一點。'],
      [12, '我們一起做幾次 4-8 呼吸：吸氣四秒……吐氣八秒。'],
      [40, '再一次。吸氣……慢慢吐氣。'],
      [70, '想一想今天發生的事，不評價，只是看著它們像雲一樣飄過。'],
      [110, '如果有還沒做完的事，告訴自己：明天再處理，現在是休息的時間。'],
      [150, '感覺身體越來越重，越來越沉，陷進床裡。'],
      [200, '每一次吐氣，都把一點緊張送出去。'],
      [250, '想像一個讓你安心的地方，也許是海邊，也許是森林。'],
      [300, '聽見那裡的聲音，感覺那裡的溫度。'],
      [360, '你很安全。可以放心地休息了。'],
      [420, '接下來不用再聽我的聲音，就這樣慢慢睡去。晚安。'],
    ],
  },
  {
    id: 'gratitude',
    name: '感恩練習',
    desc: '找到三件值得感謝的事，提升自信與正向感受。',
    minutes: 5,
    lines: [
      [0, '坐好，閉上眼睛，先深呼吸兩次。'],
      [20, '想一件今天讓你感謝的小事，再小都可以，例如一杯好喝的咖啡。'],
      [60, '讓那個畫面變清楚，感覺當時的心情。'],
      [90, '想第二件：一個幫助過你的人。在心裡對他說聲謝謝。'],
      [140, '想第三件：你自己做到的一件事。今天的你，也值得被感謝。'],
      [190, '把這三件事放在胸口，感覺那份溫暖。'],
      [240, '帶著這份感覺，慢慢睜開眼睛。可以把它們寫進今天的日記。'],
    ],
  },
];

/** 目前時間對應的引導語索引 */
export function lineAt(m: Meditation, t: number): number {
  let idx = 0;
  m.lines.forEach(([s], i) => { if (t >= s) idx = i; });
  return idx;
}
