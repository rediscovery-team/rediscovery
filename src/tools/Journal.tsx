import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { daysBetween, todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, useRecent, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';

export const MOODS = [
  { v: 1, emoji: '😞', name: '沉重' },
  { v: 2, emoji: '😐', name: '平緩' },
  { v: 3, emoji: '🙂', name: '穩定' },
  { v: 4, emoji: '😄', name: '輕盈' },
  { v: 5, emoji: '🤩', name: '巔峰' },
] as const;

const PROMPTS = [
  '這週你對自己了解到了什麼？',
  '今天有哪一件小事讓你覺得自己變強了？',
  '如果明天只能完成一件事，你會選哪一件？',
  '今天最讓你分心的是什麼？明天可以怎麼避開？',
  '寫下 3 件今天值得感謝的事。',
  '一年後的你，會想對今天的你說什麼？',
  '今天你在哪個時刻最有能量？',
  '最近有什麼習慣正在悄悄改變你？',
  '今天有沒有一個選擇，你做得比以前更好？',
  '你現在最想升級的是哪一項能力？為什麼？',
];

interface JournalDoc { date: string; mood: number; text: string; prompt: string; updatedAt: number }

const JOURNAL_WORDS = /日記|日誌|反思|感謝/;
const JOURNAL_XP = 25;

export default function Journal({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const today = todayKey();
  const prompt = PROMPTS[Math.abs(daysBetween('2026-01-01', today)) % PROMPTS.length];
  const [mood, setMood] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const recent = useRecent<JournalDoc>(uid, 'journals', 'date', 30);

  // 今天已經寫過就帶出來繼續編輯
  useEffect(() => {
    getDoc(doc(db, 'users', uid, 'journals', today)).then((s) => {
      if (s.exists()) {
        const d = s.data() as JournalDoc;
        setMood(d.mood ?? null);
        setText(d.text ?? '');
      }
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, [uid, today]);

  async function save() {
    if (!text.trim() && !mood) return;
    setBusy(true);
    try {
      const r = await recordWithReward(
        uid, ['journals', today],
        { date: today, mood: mood ?? 3, text: text.trim().slice(0, 5000), prompt, updatedAt: Date.now() },
        JOURNAL_XP, { con: 1 }, true,
      );
      const auto = await autoCompleteQuests(uid, quests, JOURNAL_WORDS);
      setReward({ r, note: auto.length ? `已自動完成今日任務：${auto.join('、')}` : undefined });
    } catch {
      alert('儲存失敗，請檢查網路後再試一次');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>日記</div>
      </div>

      <div className="sys">
        <div className="sys-title">今天的思考</div>
        <div style={{ fontSize: 18, fontWeight: 700 }}>「{prompt}」</div>
        <div className="small muted" style={{ marginTop: 6 }}>自我認知增長得比任何習慣都快。</div>
      </div>

      <div className="sys">
        <div className="small muted" style={{ letterSpacing: '0.1em' }}>你感覺怎麼樣？</div>
        <div className="moods">
          {MOODS.map((m) => (
            <button key={m.v} className={`mood ${mood === m.v ? 'on' : ''}`} onClick={() => setMood(m.v)} aria-pressed={mood === m.v}>
              <span className="emoji">{m.emoji}</span>
              <span className="small">{m.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="sys stack">
        <textarea
          className="input" rows={7} maxLength={5000} disabled={!loaded}
          placeholder="你今晚在想什麼？" value={text} onChange={(e) => setText(e.target.value)}
          style={{ resize: 'vertical', lineHeight: 1.7 }}
        />
        <div className="row between">
          <span className="small muted">寫日記 +{JOURNAL_XP} XP・自信 +1（每天一次）</span>
          <button className="btn primary" disabled={busy || !loaded || (!text.trim() && !mood)} onClick={save}>儲存</button>
        </div>
      </div>

      <div className="small muted" style={{ letterSpacing: '0.1em' }}>時間線</div>
      {!recent ? (
        <div className="empty">讀取中…</div>
      ) : recent.length === 0 ? (
        <div className="empty">還沒有日記。</div>
      ) : (
        recent.map((j) => {
          const m = MOODS.find((x) => x.v === j.mood);
          return (
            <div key={j.id} className="quest" style={{ padding: 14 }}>
              <div className="row between small muted">
                <span>{j.date}</span>
                <span>{m ? `${m.emoji} ${m.name}` : ''}</span>
              </div>
              {j.prompt && <div className="small" style={{ color: 'var(--accent-2)', marginTop: 6 }}>「{j.prompt}」</div>}
              <div style={{ whiteSpace: 'pre-wrap', marginTop: 6, lineHeight: 1.7 }}>{j.text}</div>
            </div>
          );
        })
      )}

      {reward && <RewardPopup title="日記已儲存。" reward={reward.r} note={reward.note} onClose={() => setReward(null)} />}
    </div>
  );
}
