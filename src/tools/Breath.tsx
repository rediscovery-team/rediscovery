import { useEffect, useRef, useState } from 'react';
import { todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';
import { BREATHS, BREATH_LABEL, breathPhase, mindfulReward, type BreathPattern } from './mindful';
import { chime } from './sound';

const WORDS = /呼吸|冥想|放鬆|靜心/;

export default function Breath({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const [pattern, setPattern] = useState<BreathPattern>(BREATHS[0]);
  const [minutes, setMinutes] = useState(3);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const lastStep = useRef(-1);

  const elapsed = startAt ? (now - startAt) / 1000 : 0;
  const total = minutes * 60;

  useEffect(() => {
    if (!startAt) return;
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [startAt]);

  const phase = breathPhase(pattern, elapsed);
  // 換步驟時輕震動（Android 支援）
  useEffect(() => {
    if (!startAt) return;
    if (phase.step !== lastStep.current) {
      lastStep.current = phase.step;
      try { navigator.vibrate?.(30); } catch { /* ignore */ }
    }
  }, [phase.step, startAt]);

  useEffect(() => {
    if (startAt && elapsed >= total) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed >= total]);

  async function finish(natural: boolean) {
    if (!startAt) return;
    const mins = Math.round((natural ? total : elapsed) / 60 * 10) / 10;
    setStartAt(null);
    lastStep.current = -1;
    if (natural) chime();
    if (mins < 1) return;
    const { xp, foc } = mindfulReward(mins);
    const res = await recordWithReward(uid, ['mindful', `b${Date.now()}`], { kind: 'breath', pattern: pattern.id, minutes: mins, date: todayKey(), endedAt: Date.now() }, xp, foc ? { foc } : {});
    const auto = await autoCompleteQuests(uid, quests, WORDS);
    setReward({ r: res, note: auto.length ? `已自動完成今日任務：${auto.join('、')}` : undefined });
  }

  if (startAt) {
    const [inh, , exh] = [0, 1, 2];
    const scale = phase.step === inh ? 0.6 + 0.4 * phase.progress : phase.step === exh ? 1 - 0.4 * phase.progress : phase.step === 1 ? 1 : 0.6;
    const left = Math.max(0, Math.ceil(pattern.steps[phase.step] * (1 - phase.progress)));
    return (
      <div className="stack" style={{ marginTop: 12, alignItems: 'center', textAlign: 'center' }}>
        <div className="small muted">{pattern.name}・第 {phase.cycle + 1} 輪</div>
        <div className="breath-stage" style={{ width: '100%' }}>
          <div className="breath-ball" style={{ transform: `scale(${scale})`, transition: 'transform 0.1s linear' }}>
            <div>
              <div style={{ fontSize: 26, fontWeight: 900 }}>{BREATH_LABEL[phase.step]}</div>
              <div className="num" style={{ fontSize: 30 }}>{left}</div>
            </div>
          </div>
        </div>
        <div className="num muted">{Math.floor(elapsed / 60)}:{String(Math.floor(elapsed % 60)).padStart(2, '0')} / {minutes}:00</div>
        <button className="btn block" onClick={() => finish(false)}>結束</button>
      </div>
    );
  }

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>呼吸練習</div>
      </div>
      <div className="stack">
        {BREATHS.map((b) => (
          <button key={b.id} className={`choice ${pattern.id === b.id ? 'on' : ''}`} onClick={() => setPattern(b)}>
            <b>{b.name}</b>
            <div className="small muted">{b.desc}</div>
          </button>
        ))}
      </div>
      <div className="field">
        <label>時間</label>
        <div className="seg">
          {[1, 3, 5, 10].map((m) => (
            <button key={m} className={minutes === m ? 'on' : ''} onClick={() => setMinutes(m)}>{m} 分鐘</button>
          ))}
        </div>
      </div>
      <button className="btn primary block" onClick={() => { setNow(Date.now()); setStartAt(Date.now()); }}>開始</button>
      <div className="small muted">跟著圓圈縮放呼吸。完成後每分鐘 +2 XP，並提升專注屬性。</div>
      {reward && <RewardPopup title="呼吸練習完成。" reward={reward.r} note={reward.note} onClose={() => setReward(null)} />}
    </div>
  );
}
