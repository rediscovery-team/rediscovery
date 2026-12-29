// 按鈕音效（WBS 2.17）：全部用 Web Audio 即時產生，不用下載音檔，也沒有版權問題。
// 音高放在 390–1400 Hz：年紀大了先聽不清楚的是高音，太高的提示音長輩會聽不到。

export type Sfx = 'tap' | 'nav' | 'up' | 'down' | 'close' | 'done' | 'undo' | 'rest' | 'reward' | 'levelup';
export type Voice = 'wood' | 'drop' | 'bell';

/** f 音高（Hz）、t 幾秒後開始、d 長度（秒）、g 音量（0–1） */
export interface Note { f: number; t: number; d: number; g: number }

const G4 = 392, C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880, C6 = 1046.5, E6 = 1318.5;

export const SOUNDS: Record<Sfx, Note[]> = {
  tap: [{ f: C5, t: 0, d: 0.09, g: 0.5 }],
  nav: [{ f: G5, t: 0, d: 0.12, g: 0.45 }],
  up: [{ f: E5, t: 0, d: 0.09, g: 0.5 }],
  down: [{ f: G4, t: 0, d: 0.09, g: 0.55 }],
  close: [{ f: E5, t: 0, d: 0.08, g: 0.4 }, { f: C5, t: 0.06, d: 0.12, g: 0.4 }],
  done: [{ f: G5, t: 0, d: 0.2, g: 0.7 }, { f: C6, t: 0.09, d: 0.45, g: 0.75 }],
  undo: [{ f: E5, t: 0, d: 0.12, g: 0.45 }, { f: G4, t: 0.09, d: 0.2, g: 0.45 }],
  rest: [{ f: D5, t: 0, d: 0.25, g: 0.4 }, { f: G4, t: 0.12, d: 0.35, g: 0.4 }],
  reward: [
    { f: C5, t: 0, d: 0.25, g: 0.55 }, { f: E5, t: 0.1, d: 0.25, g: 0.6 },
    { f: G5, t: 0.2, d: 0.3, g: 0.65 }, { f: C6, t: 0.3, d: 0.7, g: 0.75 },
  ],
  levelup: [
    { f: G4, t: 0, d: 0.25, g: 0.55 }, { f: C5, t: 0.11, d: 0.25, g: 0.6 }, { f: E5, t: 0.22, d: 0.25, g: 0.6 },
    { f: G5, t: 0.33, d: 0.3, g: 0.65 }, { f: A5, t: 0.5, d: 0.2, g: 0.6 }, { f: C6, t: 0.62, d: 0.9, g: 0.7 }, { f: E6, t: 0.62, d: 0.9, g: 0.35 },
  ],
};

/** 安卓的震動長度（毫秒：震、停、震…）。太短（10 以下）很多手機感覺不到 */
export const BUZZ: Record<Sfx, number[]> = {
  tap: [14], nav: [14], up: [12], down: [12], close: [12],
  done: [18, 50, 32], undo: [22], rest: [22],
  reward: [20, 70, 20, 70, 45], levelup: [20, 70, 20, 70, 20, 90, 60],
};

/** 每種音色：由哪幾個泛音疊起來（倍數、音量、長度倍數）、起音要不要由低往高滑 */
const VOICES: Record<Voice, { parts: [number, number, number][]; glide: number; long: number }> = {
  wood: { parts: [[1, 1, 1], [3.93, 0.22, 0.25]], glide: 1, long: 1 },
  drop: { parts: [[1, 1, 1]], glide: 0.55, long: 1 },
  bell: { parts: [[1, 0.8, 1], [2.76, 0.25, 0.6]], glide: 1, long: 1.8 },
};

/** 把一個音效排進 ctx；volume 0–1 */
export function playNotes(ctx: AudioContext, kind: Sfx, voice: Voice, volume: number) {
  const v = VOICES[voice];
  const t0 = ctx.currentTime + 0.005;
  for (const n of SOUNDS[kind]) {
    for (const [mult, amp, len] of v.parts) {
      const t = t0 + n.t;
      const d = n.d * len * v.long;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(n.f * mult * v.glide, t);
      if (v.glide !== 1) o.frequency.exponentialRampToValueAtTime(n.f * mult, t + Math.min(0.06, d * 0.6));
      // 起音 4 毫秒、結尾漸弱，才不會有「啪」的爆音
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(n.g * amp * volume, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + d + 0.02);
    }
  }
}
