import { useEffect, useRef, useState } from 'react';
import { todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, useRecent, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';
import { AMBIENCES, chime, playAmbience, stopAmbience, type Ambience } from './sound';

interface Run {
  phase: 'focus' | 'break';
  minutes: number; // 這一段的總長
  endAt: number;
  pausedLeft: number | null; // 暫停時剩下的毫秒
  startedAt: number;
  leaves: number;
}

interface FocusDoc { minutes: number; endedAt: number; date: string; leaves: number }

const KEY = 'focusRun';
const FOCUS_WORDS = /專注|番茄鐘|心流/;

function load(): Run | null {
  try {
    const s = localStorage.getItem(KEY);
    return s ? (JSON.parse(s) as Run) : null;
  } catch {
    return null;
  }
}

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 專注獎勵：每分鐘 1 XP（最少 10、最多 120），每 30 分鐘專注 +1 */
export function focusReward(minutes: number) {
  if (minutes < 5) return { xp: 0, foc: 0 };
  return { xp: Math.min(120, Math.max(10, Math.round(minutes))), foc: Math.max(0.5, Math.round((minutes / 30) * 2) / 2) };
}

export default function Focus({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const [minutes, setMinutes] = useState(45);
  const [custom, setCustom] = useState(false);
  const [sound, setSound] = useState<Ambience>('rain');
  const [lock, setLock] = useState(true);
  const [breakMin, setBreakMin] = useState(5);
  const [run, setRun] = useState<Run | null>(load);
  const [muted, setMuted] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const recent = useRecent<FocusDoc>(uid, 'focus', 'endedAt', 20);
  const finishing = useRef(false);

  const todayMin = (recent ?? []).filter((f) => f.date === todayKey()).reduce((a, f) => a + f.minutes, 0);

  useEffect(() => {
    try {
      if (run) localStorage.setItem(KEY, JSON.stringify(run));
      else localStorage.removeItem(KEY);
    } catch { /* ignore */ }
  }, [run]);

  useEffect(() => {
    if (!run || run.pausedLeft !== null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [run]);

  // 專注中離開頁面就記一次
  useEffect(() => {
    if (!run || run.phase !== 'focus') return;
    const onHide = () => { if (document.hidden) setRun((r) => (r ? { ...r, leaves: r.leaves + 1 } : r)); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [run?.phase]);

  // 螢幕保持開啟
  useEffect(() => {
    if (!run) return;
    let lockRef: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((l) => { lockRef = l; }).catch(() => {});
    return () => { void lockRef?.release(); };
  }, [!!run]);

  const left = run ? (run.pausedLeft ?? run.endAt - now) : 0;

  useEffect(() => {
    if (run && run.pausedLeft === null && left <= 0 && !finishing.current) void complete(true);
  }, [left]);

  function start(phase: Run['phase'], mins: number) {
    setRun({ phase, minutes: mins, endAt: Date.now() + mins * 60000, pausedLeft: null, startedAt: Date.now(), leaves: 0 });
    if (phase === 'focus') {
      if (!muted) playAmbience(sound);
      if (lock) document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  async function complete(natural: boolean) {
    if (!run) return;
    finishing.current = true;
    stopAmbience();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    const r = run;
    setRun(null);
    if (natural) chime();
    if (r.phase === 'break') { finishing.current = false; return; }
    const focused = Math.round((natural ? r.minutes * 60000 : r.minutes * 60000 - (r.pausedLeft ?? r.endAt - Date.now())) / 60000);
    const { xp, foc } = focusReward(focused);
    try {
      if (focused >= 1) {
        const res = await recordWithReward(
          uid, ['focus', `f${Date.now()}`],
          { minutes: focused, plannedMinutes: r.minutes, endedAt: Date.now(), date: todayKey(), leaves: r.leaves },
          xp, foc ? { foc } : {},
        );
        const auto = xp > 0 ? await autoCompleteQuests(uid, quests, FOCUS_WORDS) : [];
        const notes = [
          r.leaves > 0 ? `這次專注中離開了 ${r.leaves} 次。` : '全程沒有離開，太強了！',
          xp === 0 ? '專注滿 5 分鐘才會獲得 XP。' : '',
          auto.length ? `已自動完成今日任務：${auto.join('、')}` : '',
        ].filter(Boolean);
        setReward({ r: res, note: notes.join(' ') });
      }
    } finally {
      finishing.current = false;
    }
  }

  // ---------- 計時中 ----------
  if (run) {
    const total = run.minutes * 60000;
    const frac = Math.min(1, Math.max(0, 1 - left / total));
    const R = 120;
    const C = 2 * Math.PI * R;
    return (
      <div className="focus-run">
        <div className="small muted" style={{ letterSpacing: '0.3em' }}>{run.phase === 'focus' ? '專注中' : '休息中'}</div>
        <div className="ring-wrap">
          <svg viewBox="0 0 280 280" className="ring" aria-hidden>
            <circle cx="140" cy="140" r={R} className="ring-bg" />
            <circle cx="140" cy="140" r={R} className="ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
          <div className="ring-time num glow-text">{mmss(left)}</div>
        </div>
        <div className="small muted">共 {run.minutes} 分鐘{run.phase === 'focus' && run.leaves > 0 ? `・已離開 ${run.leaves} 次` : ''}</div>
        <div className="row" style={{ marginTop: 28, width: '100%', maxWidth: 360 }}>
          <button className="btn" onClick={() => { if (run.phase === 'break' || confirm('要提前結束這次專注嗎？')) void complete(false); }}>結束</button>
          <button
            className="btn primary grow"
            onClick={() => setRun((r) => (!r ? r : r.pausedLeft !== null ? { ...r, endAt: Date.now() + r.pausedLeft, pausedLeft: null } : { ...r, pausedLeft: r.endAt - Date.now() }))}
          >
            {run.pausedLeft !== null ? '▶ 繼續' : '❚❚ 暫停'}
          </button>
          {run.phase === 'focus' && (
            <button className="btn" aria-label={muted ? '開啟聲音' : '關閉聲音'} onClick={() => { if (muted) playAmbience(sound); else stopAmbience(); setMuted(!muted); }}>
              {muted ? '🔇' : '🔊'}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- 設定 ----------
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>專注計時器</div>
        <span className="grow" />
        <span className="chip small">今天 <b className="num" style={{ margin: '0 4px' }}>{todayMin}</b> 分鐘</span>
      </div>

      <div className="sys stack">
        <div className="field">
          <label>專注時長</label>
          <div className="seg">
            {[15, 30, 45, 60].map((m) => (
              <button key={m} className={!custom && minutes === m ? 'on' : ''} onClick={() => { setCustom(false); setMinutes(m); }}>{m} 分</button>
            ))}
            <button className={custom ? 'on' : ''} onClick={() => setCustom(true)}>自訂</button>
          </div>
          {custom && (
            <input className="input" type="number" inputMode="numeric" min={1} max={180} value={minutes} onChange={(e) => setMinutes(Math.max(1, Math.min(180, Number(e.target.value) || 1)))} />
          )}
        </div>

        <div className="field">
          <label>背景音</label>
          <div className="tiles" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginTop: 0 }}>
            {AMBIENCES.map((a) => (
              <button key={a.id} className={`choice ${sound === a.id ? 'on' : ''}`} onClick={() => setSound(a.id)}>
                <b>{a.name}</b>
                <div className="small muted">{a.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <label className="row between choice" style={{ cursor: 'pointer' }}>
          <span>
            <b>專注鎖定</b>
            <div className="small muted">全螢幕專注，並記錄你中途離開幾次（網頁無法封鎖其他 App）</div>
          </span>
          <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} style={{ width: 22, height: 22, accentColor: 'var(--accent)' }} />
        </label>

        <div className="field">
          <label>專注後的休息時間</label>
          <div className="seg">
            {[0, 5, 10, 15].map((m) => (
              <button key={m} className={breakMin === m ? 'on' : ''} onClick={() => setBreakMin(m)}>{m === 0 ? '不休息' : `${m} 分`}</button>
            ))}
          </div>
        </div>

        <button className="btn primary block" onClick={() => start('focus', minutes)}>開始專注（{minutes} 分鐘）</button>
        <div className="small muted">完成後每分鐘 +1 XP，並提升專注屬性。</div>
      </div>

      {reward && (
        <RewardPopup
          title="專注完成。"
          reward={reward.r}
          note={reward.note}
          onClose={() => { setReward(null); if (breakMin > 0 && reward.r.xp > 0) start('break', breakMin); }}
        />
      )}
    </div>
  );
}
