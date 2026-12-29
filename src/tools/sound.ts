// 背景音全部用 Web Audio 即時產生，不需要下載任何音檔

export type Ambience = 'off' | 'white' | 'rain' | 'deep';

export const AMBIENCES: { id: Ambience; name: string; desc: string }[] = [
  { id: 'off', name: '靜音', desc: '無音訊' },
  { id: 'rain', name: '雨聲', desc: '窗外的細雨' },
  { id: 'deep', name: '低頻', desc: '像遠方的海浪' },
  { id: 'white', name: '白噪音', desc: '遮蔽環境雜音' },
];

let ctx: AudioContext | null = null;
let current: { stop: () => void } | null = null;

let idle: ReturnType<typeof setTimeout> | undefined;

/** 全 App 共用一個 AudioContext（iPhone 開太多個會沒聲音）；30 秒沒聲音就先休眠，省電 */
export function audio(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  // iPhone 接完電話後狀態是 interrupted，也要叫醒
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  clearTimeout(idle);
  idle = setTimeout(() => { if (!current) ctx?.suspend().catch(() => {}); }, 30_000);
  return ctx;
}

function noiseBuffer(c: AudioContext, kind: Ambience): AudioBuffer {
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'deep') {
      last = (last + 0.02 * w) / 1.02; // 棕噪音
      d[i] = last * 3.5;
    } else {
      d[i] = w;
    }
  }
  return buf;
}

export function playAmbience(kind: Ambience) {
  stopAmbience();
  if (kind === 'off') return;
  const c = audio();
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, kind);
  src.loop = true;
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(kind === 'white' ? 0.06 : 0.25, c.currentTime + 1.5);
  let node: AudioNode = src;
  if (kind === 'rain') {
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    node.connect(hp);
    hp.connect(lp);
    node = lp;
  }
  node.connect(gain);
  gain.connect(c.destination);
  src.start();
  current = {
    stop: () => {
      gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.4);
      setTimeout(() => src.stop(), 450);
    },
  };
}

export function stopAmbience() {
  current?.stop();
  current = null;
}

/** 上次播結束提示音的時間：接著跳出的獎勵視窗就不再響一次 */
export let chimedAt = 0;

/** 結束提示音 */
export function chime() {
  chimedAt = Date.now();
  const c = audio();
  [660, 880, 1320].forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = f;
    o.type = 'sine';
    const t = c.currentTime + i * 0.18;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + 1.3);
  });
}
