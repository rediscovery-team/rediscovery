import { useEffect, useRef, useState } from 'react';
import { todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';
import { MEDITATIONS, lineAt, mindfulReward, type Meditation as Med } from './mindful';
import { AMBIENCES, chime, playAmbience, stopAmbience, type Ambience } from './sound';

const WORDS = /冥想|靜心|放鬆|感恩|感謝/;

/** 用手機內建的語音朗讀引導語（不用下載音檔） */
function speak(text: string, voiceOn: boolean) {
  if (!voiceOn || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'zh-TW';
  u.rate = 0.85;
  u.pitch = 1;
  const v = synth.getVoices().find((x) => x.lang === 'zh-TW') ?? synth.getVoices().find((x) => x.lang.startsWith('zh'));
  if (v) u.voice = v;
  synth.speak(u);
}

function mmss(s: number) {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

export default function Meditation({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const [med, setMed] = useState<Med | null>(null);
  const [voice, setVoice] = useState(true);
  const [sound, setSound] = useState<Ambience>('rain');
  // 播放狀態：offset = 暫停時的秒數；startAt = 開始播放的時間點
  const [play, setPlay] = useState<{ offset: number; startAt: number | null } | null>(null);
  const [now, setNow] = useState(Date.now());
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const spoken = useRef(-1);
  const listened = useRef(0);

  const t = play ? play.offset + (play.startAt ? (now - play.startAt) / 1000 : 0) : 0;
  const total = med ? med.minutes * 60 : 0;
  const idx = med ? lineAt(med, t) : 0;

  useEffect(() => {
    if (!play?.startAt) return;
    const i = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(i);
  }, [play?.startAt]);

  // 進到新的一句就朗讀
  useEffect(() => {
    if (!med || !play?.startAt) return;
    if (idx !== spoken.current) {
      spoken.current = idx;
      speak(med.lines[idx][1], voice);
    }
  }, [idx, med, play?.startAt, voice]);

  useEffect(() => {
    if (med && play && t >= total) finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t >= total]);

  useEffect(() => () => { stopAmbience(); try { speechSynthesis.cancel(); } catch { /* ignore */ } }, []);

  function start(m: Med) {
    setMed(m);
    spoken.current = -1;
    listened.current = 0;
    setNow(Date.now());
    setPlay({ offset: 0, startAt: Date.now() });
    if (sound !== 'off') playAmbience(sound);
  }

  function pause() {
    if (!play) return;
    if (play.startAt) {
      listened.current += (Date.now() - play.startAt) / 1000;
      setPlay({ offset: t, startAt: null });
      try { speechSynthesis.cancel(); } catch { /* ignore */ }
      stopAmbience();
    } else {
      spoken.current = -1;
      setNow(Date.now());
      setPlay({ offset: play.offset, startAt: Date.now() });
      if (sound !== 'off') playAmbience(sound);
    }
  }

  function seek(d: number) {
    if (!play) return;
    const to = Math.max(0, Math.min(total - 1, t + d));
    if (play.startAt) listened.current += (Date.now() - play.startAt) / 1000;
    spoken.current = -1;
    setNow(Date.now());
    setPlay({ offset: to, startAt: play.startAt ? Date.now() : null });
  }

  async function finish(natural: boolean) {
    if (!med || !play) return;
    if (play.startAt) listened.current += (Date.now() - play.startAt) / 1000;
    const mins = Math.round((listened.current / 60) * 10) / 10;
    const m = med;
    setPlay(null);
    setMed(null);
    stopAmbience();
    try { speechSynthesis.cancel(); } catch { /* ignore */ }
    if (natural) chime();
    if (mins < 1) return;
    const { xp, foc } = mindfulReward(mins);
    const res = await recordWithReward(uid, ['mindful', `m${Date.now()}`], { kind: 'meditation', script: m.id, minutes: mins, date: todayKey(), endedAt: Date.now() }, xp, foc ? { foc } : {});
    const auto = await autoCompleteQuests(uid, quests, WORDS);
    setReward({ r: res, note: auto.length ? `已自動完成今日任務：${auto.join('、')}` : undefined });
  }

  if (med && play) {
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => finish(false)} aria-label="結束">✕</button>
          <div style={{ fontSize: 20, fontWeight: 900, marginLeft: 6 }}>{med.name}</div>
        </div>
        <div className="sys stack" style={{ marginTop: 20 }}>
          <div className="sys-title">引導</div>
          <div className="subtitle" aria-live="polite">{med.lines[idx][1]}</div>
          {idx + 1 < med.lines.length && <div className="small muted" style={{ textAlign: 'center' }}>下一句：{med.lines[idx + 1][1]}</div>}
        </div>
        <input
          type="range" min={0} max={total} value={Math.floor(t)} aria-label="播放進度"
          onChange={(e) => seek(Number(e.target.value) - t)}
        />
        <div className="row between small muted num"><span>{mmss(t)}</span><span>{mmss(total)}</span></div>
        <div className="row" style={{ justifyContent: 'center', gap: 18 }}>
          <button className="icon-btn" onClick={() => seek(-15)} aria-label="倒轉 15 秒">↺15</button>
          <button className="btn primary" style={{ minWidth: 110 }} onClick={pause}>{play.startAt ? '暫停' : '繼續'}</button>
          <button className="icon-btn" onClick={() => seek(15)} aria-label="快轉 15 秒">15↻</button>
        </div>
        <label className="row small" style={{ justifyContent: 'center' }}>
          <input type="checkbox" checked={voice} onChange={(e) => { setVoice(e.target.checked); if (!e.target.checked) speechSynthesis.cancel(); }} /> 語音朗讀
        </label>
      </div>
    );
  }

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>冥想</div>
      </div>
      {MEDITATIONS.map((m) => (
        <button key={m.id} className="choice row between" onClick={() => start(m)}>
          <span>
            <b>{m.name}</b>
            <span className="small muted" style={{ display: 'block' }}>{m.desc}</span>
          </span>
          <span className="pill num">{m.minutes} 分</span>
        </button>
      ))}
      <div className="field">
        <label>背景音</label>
        <div className="seg">
          {AMBIENCES.map((a) => (
            <button key={a.id} className={sound === a.id ? 'on' : ''} onClick={() => setSound(a.id)}>{a.name}</button>
          ))}
        </div>
      </div>
      <label className="row small"><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> 用手機語音朗讀引導語（也會顯示字幕）</label>
      <div className="small muted">聽完每分鐘 +2 XP，並提升專注屬性。iPhone 請關閉靜音模式才聽得到聲音。</div>
      {reward && <RewardPopup title="冥想完成。" reward={reward.r} note={reward.note} onClose={() => setReward(null)} />}
    </div>
  );
}
