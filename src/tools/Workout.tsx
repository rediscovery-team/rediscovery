import { useEffect, useMemo, useState } from 'react';
import { todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, useRecent, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';
import { Modal } from '../components/ui';
import {
  EXERCISES, GROUPS, TEMPLATES, doneSets, newExercise, volumeOf, workoutReward, type WorkoutExercise,
} from './exercises';

interface Session {
  title: string;
  exercises: WorkoutExercise[];
  startedAt: number | null; // null = 草稿
  pausedMs: number;
  pausedAt: number | null;
}

interface WorkoutDoc {
  title: string;
  endedAt: number;
  durationSec: number;
  sets: number;
  volume: number;
  exercises: WorkoutExercise[];
}

const DRAFT_KEY = 'workoutSession';
const REST_SEC = 60;
const WORKOUT_WORDS = /鍛鍊|鍛煉|健身|重訓|訓練|運動|伏地挺身|深蹲/;

function loadDraft(): Session | null {
  try {
    const s = localStorage.getItem(DRAFT_KEY);
    return s ? (JSON.parse(s) as Session) : null;
  } catch {
    return null;
  }
}

function mmss(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export default function Workout({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const [session, setSession] = useState<Session | null>(loadDraft);
  const [picking, setPicking] = useState(false);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const recent = useRecent<WorkoutDoc>(uid, 'workouts', 'endedAt', 10);
  const now = useNow(!!session?.startedAt || !!restUntil);

  useEffect(() => {
    try {
      if (session) localStorage.setItem(DRAFT_KEY, JSON.stringify(session));
      else localStorage.removeItem(DRAFT_KEY);
    } catch { /* ignore */ }
  }, [session]);

  useEffect(() => {
    if (restUntil && now >= restUntil) setRestUntil(null);
  }, [now, restUntil]);

  const elapsed = session?.startedAt
    ? ((session.pausedAt ?? now) - session.startedAt - session.pausedMs) / 1000
    : 0;

  function update(fn: (s: Session) => Session) {
    setSession((s) => (s ? fn(s) : s));
  }

  function editSet(ei: number, si: number, patch: Partial<WorkoutExercise['sets'][number]>) {
    update((s) => ({
      ...s,
      exercises: s.exercises.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j !== si ? x : { ...x, ...patch })) })),
    }));
  }

  function toggleDone(ei: number, si: number) {
    const set = session!.exercises[ei].sets[si];
    editSet(ei, si, { done: !set.done });
    if (!set.done) {
      if (!session!.startedAt) update((s) => ({ ...s, startedAt: Date.now() }));
      setRestUntil(Date.now() + REST_SEC * 1000);
    }
  }

  async function finish() {
    if (!session) return;
    const sets = doneSets(session.exercises);
    if (sets === 0 && !confirm('還沒有完成任何一組，確定要結束嗎？（不會獲得 XP）')) return;
    setBusy(true);
    try {
      const { xp, str } = workoutReward(sets);
      const id = `w${Date.now()}`;
      const data: WorkoutDoc = {
        title: session.title,
        endedAt: Date.now(),
        durationSec: Math.round(elapsed),
        sets,
        volume: volumeOf(session.exercises),
        exercises: session.exercises,
      };
      const r = await recordWithReward(uid, ['workouts', id], { ...data, date: todayKey() }, xp, { str });
      const auto = sets > 0 ? await autoCompleteQuests(uid, quests, WORKOUT_WORDS) : [];
      setSession(null);
      setRestUntil(null);
      setReward({ r, note: auto.length ? `已自動完成今日任務：${auto.join('、')}` : undefined });
    } catch {
      alert('儲存失敗，請檢查網路後再試一次');
    } finally {
      setBusy(false);
    }
  }

  async function quickLog() {
    setBusy(true);
    try {
      const r = await recordWithReward(
        uid, ['workouts', `quick-${todayKey()}`],
        { title: '在別處完成的訓練', endedAt: Date.now(), durationSec: 0, sets: 0, volume: 0, exercises: [], date: todayKey() },
        30, { str: 1 }, true,
      );
      const auto = await autoCompleteQuests(uid, quests, WORKOUT_WORDS);
      setReward({ r, note: auto.length ? `已自動完成今日任務：${auto.join('、')}` : undefined });
    } finally {
      setBusy(false);
    }
  }

  // ---------- 訓練中／草稿 ----------
  if (session) {
    const live = !!session.startedAt;
    const total = session.exercises.reduce((a, e) => a + e.sets.length, 0);
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row between">
          <button className="icon-btn" onClick={() => { if (confirm('要放棄這次訓練嗎？')) setSession(null); }} aria-label="放棄">✕</button>
          <div className="grow" style={{ marginLeft: 8 }}>
            <div className="small muted">{live ? '訓練中' : '草稿'}</div>
            <input className="input" style={{ padding: '6px 8px', fontWeight: 800, fontSize: 18 }} value={session.title} maxLength={30} onChange={(e) => update((s) => ({ ...s, title: e.target.value }))} />
          </div>
          <div className="chip num" style={{ fontSize: 18, marginLeft: 8, color: live ? 'var(--accent-2)' : 'var(--muted)' }}>
            {live ? (session.pausedAt ? '❚❚ ' : '● ') : ''}{mmss(elapsed)}
          </div>
        </div>
        {live && <div className="small muted">已完成 <span className="num">{doneSets(session.exercises)} / {total}</span> 組・訓練量 <span className="num">{volumeOf(session.exercises).toLocaleString()}</span> kg</div>}

        {restUntil && (
          <div className="sys row between" style={{ padding: 12, position: 'sticky', top: 8, zIndex: 10 }}>
            <span>休息中 <b className="num glow-text">{mmss(Math.max(0, (restUntil - now) / 1000))}</b></span>
            <button className="btn sm" onClick={() => setRestUntil(null)}>跳過休息</button>
          </div>
        )}

        {session.exercises.length === 0 && <div className="empty">新增第一個動作，設定組數、次數和重量，然後開始。</div>}

        {session.exercises.map((e, ei) => (
          <div className="sys" key={`${e.name}-${ei}`} style={{ padding: 14 }}>
            <div className="row between">
              <b style={{ fontSize: 18 }}>{e.name}</b>
              <button className="btn ghost sm" onClick={() => update((s) => ({ ...s, exercises: s.exercises.filter((_, i) => i !== ei) }))} aria-label={`移除 ${e.name}`}>移除</button>
            </div>
            <div className="set-head small muted">
              <span>組</span><span>{e.kind === 'time' ? '秒數' : '次數'}</span><span>{e.kind === 'weight' ? '重量 kg' : ''}</span><span>完成</span>
            </div>
            {e.sets.map((x, si) => (
              <div className={`set-row ${x.done ? 'done' : ''}`} key={si}>
                <span className="num">{si + 1}</span>
                <Stepper value={x.reps} step={e.kind === 'time' ? 5 : 1} onChange={(v) => editSet(ei, si, { reps: v })} />
                {e.kind === 'weight' ? <Stepper value={x.weight} step={2.5} onChange={(v) => editSet(ei, si, { weight: v })} /> : <span />}
                <button className={`check ${x.done ? 'done' : ''}`} style={{ width: 40, height: 40 }} onClick={() => toggleDone(ei, si)} aria-label={`第 ${si + 1} 組完成`}>✓</button>
              </div>
            ))}
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn ghost sm grow" disabled={e.sets.length <= 1} onClick={() => update((s) => ({ ...s, exercises: s.exercises.map((y, i) => (i !== ei ? y : { ...y, sets: y.sets.slice(0, -1) })) }))}>− 組</button>
              <button className="btn ghost sm grow" onClick={() => update((s) => ({ ...s, exercises: s.exercises.map((y, i) => (i !== ei ? y : { ...y, sets: [...y.sets, { ...y.sets[y.sets.length - 1], done: false }] })) }))}>＋ 組</button>
            </div>
          </div>
        ))}

        <button className="btn block" style={{ borderStyle: 'dashed' }} onClick={() => setPicking(true)}>＋ 新增動作</button>

        <div className="row" style={{ marginTop: 6 }}>
          {live ? (
            <>
              <button className="btn" onClick={() => update((s) => (s.pausedAt ? { ...s, pausedMs: s.pausedMs + Date.now() - s.pausedAt, pausedAt: null } : { ...s, pausedAt: Date.now() }))}>
                {session.pausedAt ? '▶ 繼續' : '❚❚ 暫停'}
              </button>
              <button className="btn primary grow" disabled={busy} onClick={finish}>✓ 完成訓練</button>
            </>
          ) : (
            <>
              <button className="btn" onClick={() => setSession(null)}>放棄</button>
              <button className="btn primary grow" disabled={session.exercises.length === 0} onClick={() => update((s) => ({ ...s, startedAt: Date.now() }))}>開始鍛煉</button>
            </>
          )}
        </div>

        {picking && (
          <ExercisePicker
            onClose={() => setPicking(false)}
            onPick={(name) => { update((s) => ({ ...s, exercises: [...s.exercises, newExercise(name)] })); setPicking(false); }}
          />
        )}
      </div>
    );
  }

  // ---------- 首頁 ----------
  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>鍛煉追蹤器</div>
      </div>

      <div className="sys stack">
        <div className="sys-title">今天練點什麼</div>
        <div className="muted small">從快速開始挑一組訓練，或從零建立自己的訓練：動作、組數、重量都由你決定。完成後獲得力量 XP。</div>
        <button className="btn primary block" onClick={() => setSession({ title: '新的訓練', exercises: [], startedAt: null, pausedMs: 0, pausedAt: null })}>＋ 建立訓練</button>
      </div>

      <button className="btn block" disabled={busy} onClick={quickLog}>在別處練過了？標為完成</button>

      <div className="small muted" style={{ letterSpacing: '0.1em' }}>快速開始</div>
      <div className="tiles" style={{ marginTop: 0 }}>
        {TEMPLATES.map((t) => (
          <button key={t.key} className="tile tool-tile" onClick={() => setSession({ title: `${t.title}日`, exercises: t.build(), startedAt: null, pausedMs: 0, pausedAt: null })}>
            <span className="tool-dot" style={{ background: t.color }} />
            <b>{t.title}</b>
            <span className="small muted">{t.build().map((e) => e.name).slice(0, 2).join('・')}…</span>
          </button>
        ))}
      </div>

      <div className="small muted" style={{ letterSpacing: '0.1em', marginTop: 6 }}>最近</div>
      {!recent ? (
        <div className="empty">讀取中…</div>
      ) : recent.length === 0 ? (
        <div className="empty">還沒有訓練紀錄。完成的訓練會出現在這裡。</div>
      ) : (
        recent.map((w) => (
          <div key={w.id} className="quest" style={{ padding: 12 }}>
            <div className="row between">
              <div>
                <b>{w.title}</b>
                <div className="small muted">
                  {new Date(w.endedAt).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short' })}
                  {w.sets > 0 && ` ・ ${w.sets} 組 ・ ${Math.round(w.durationSec / 60)} 分鐘`}
                </div>
              </div>
              {w.volume > 0 && <span className="chip num">{w.volume.toLocaleString()} kg</span>}
            </div>
          </div>
        ))
      )}

      {reward && <RewardPopup title="訓練完成。" reward={reward.r} note={reward.note} onClose={() => setReward(null)} />}
    </div>
  );
}

function Stepper({ value, step, onChange }: { value: number; step: number; onChange: (v: number) => void }) {
  const fix = (v: number) => Math.max(0, Math.round(v * 100) / 100);
  return (
    <div className="mini-stepper">
      <button onClick={() => onChange(fix(value - step))} aria-label="減少">−</button>
      <span className="num">{value}</span>
      <button onClick={() => onChange(fix(value + step))} aria-label="增加">+</button>
    </div>
  );
}

function ExercisePicker({ onClose, onPick }: { onClose: () => void; onPick: (name: string) => void }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => EXERCISES.filter((e) => !q || e.name.includes(q.trim())), [q]);
  return (
    <Modal onClose={onClose} title="選擇動作">
      <div className="stack">
        <input className="input" placeholder="搜尋動作" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        {GROUPS.map((g) => {
          const items = list.filter((e) => e.group === g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="small muted" style={{ marginBottom: 6 }}>{g} <span className="num">{items.length}</span></div>
              <div className="pick-wrap">
                {items.map((e) => <button key={e.name} className="btn ghost sm" onClick={() => onPick(e.name)}>{e.name}</button>)}
              </div>
            </div>
          );
        })}
        {q.trim() && !EXERCISES.some((e) => e.name === q.trim()) && (
          <button className="btn block" onClick={() => onPick(q.trim())}>＋ 新增自訂動作「{q.trim()}」</button>
        )}
      </div>
    </Modal>
  );
}
