// 按鈕回饋（WBS 2.17）：聲音、震動、按下去的彈動。
// 一般按鈕由 startTouch() 統一處理，不用每個按鈕自己接；要指定聲音就加 data-sfx="…"，"none" = 由程式自己播。
import { audio, chimedAt } from './tools/sound.ts';
import { BUZZ, playNotes, type Sfx, type Voice } from './touchSounds.ts';

export type SoundLevel = 'off' | 'soft' | 'clear';
export interface TouchPrefs { sound: SoundLevel; buzz: boolean }

const KEY = 'touchPrefs';
const VOLUME: Record<SoundLevel, number> = { off: 0, soft: 0.12, clear: 0.3 };
const VOICE: Voice = 'wood';

/** 設定跟著這台手機（每台手機的喇叭和震動不同），不存到帳號 */
export function parsePrefs(raw: string | null): TouchPrefs {
  try {
    const p = JSON.parse(raw ?? '{}') as Partial<TouchPrefs> | null;
    return { sound: p?.sound && p.sound in VOLUME ? p.sound : 'clear', buzz: p?.buzz !== false };
  } catch {
    return { sound: 'clear', buzz: true };
  }
}

let prefs: TouchPrefs | null = null;
export function touchPrefs(): TouchPrefs {
  if (!prefs) {
    let raw: string | null = null;
    try { raw = localStorage.getItem(KEY); } catch { /* 私密瀏覽 */ }
    prefs = parsePrefs(raw);
  }
  return prefs;
}
export function setTouchPrefs(p: Partial<TouchPrefs>): TouchPrefs {
  prefs = { ...touchPrefs(), ...p };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* 私密瀏覽：這次打開有效 */ }
  return prefs;
}

/** android：程式可以指定震動；ios：只有原生開關被手指按到時會輕震一下；none：這台裝置不會震 */
export function buzzKind(): 'android' | 'ios' | 'none' {
  if (typeof navigator === 'undefined') return 'none';
  if (/iPhone|iPod/i.test(navigator.userAgent)) return 'switch' in HTMLInputElement.prototype ? 'ios' : 'none';
  return typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0 ? 'android' : 'none';
}

let last = 0;
/** 播一個回饋。0.08 秒內重複的不算（同一下按到兩個地方） */
export function feedback(kind: Sfx) {
  const now = Date.now();
  if (now - last < 80) return;
  last = now;
  const p = touchPrefs();
  if (p.buzz && buzzKind() === 'android') {
    try { navigator.vibrate(BUZZ[kind]); } catch { /* ignore */ }
  }
  if (p.sound === 'off' || (kind === 'reward' && now - chimedAt < 4000)) return;
  try {
    const c = audio();
    const go = () => playNotes(c, kind, VOICE, VOLUME[p.sound]);
    if (c.state === 'running') go();
    // 手機要先碰過畫面才准發聲；等太久的就不播，不要在下一次按的時候才突然響
    else c.resume().then(() => { if (Date.now() - now < 300) go(); }).catch(() => {});
  } catch { /* 不支援 Web Audio */ }
}

const PRESSABLE = 'button, a[href], summary, [role="button"], input[type="checkbox"], input[type="radio"]';

/** 這個元素按下去要播什麼；null = 不播 */
export function sfxOf(el: Element): Sfx | null {
  const set = el.getAttribute('data-sfx');
  if (set) return set === 'none' ? null : (set in BUZZ ? (set as Sfx) : 'tap');
  if (el.closest('.bottom-nav')) return 'nav';
  if (el.getAttribute('aria-label') === '關閉') return 'close';
  return 'tap';
}

export function startTouch() {
  // iPhone 的 Safari 要有人聽 touchstart，:active（按下去變小）才會生效
  document.addEventListener('touchstart', () => {}, { passive: true });
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest(PRESSABLE) : null;
    if (!el || el.matches(':disabled')) return;
    const kind = sfxOf(el);
    if (kind) feedback(kind);
    // 手指點很快時 :active 一閃就過，放開後再補一個小彈動
    const face = el.classList.contains('hap-switch') ? el.previousElementSibling : el;
    if (face && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      face.animate?.([{ scale: '0.96' }, { scale: '1.02', offset: 0.6 }, { scale: '1' }], { duration: 220, easing: 'ease-out' });
    }
  }, true);
}
