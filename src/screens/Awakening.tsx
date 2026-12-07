import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { PICKABLE_AVATARS, AWAKENING_QUESTIONS, QUEST_TEMPLATES, homeIconOfAvatar } from '../data';
import { applyHomeIcon, type HomeIconId } from '../homeIcon';
import { ATTRS, ATTR_LABEL, DIFFICULTY_LABEL, initialStats, type Attr } from '../game';
import { completeAwakening } from '../store';
import { Avatar } from '../components/ui';

const STEPS = 4;

export default function Awakening({ uid }: { uid: string }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(auth.currentUser?.displayName?.slice(0, 20) ?? '');
  const [avatar, setAvatar] = useState<string>(PICKABLE_AVATARS[0].id);
  const [answers, setAnswers] = useState<Partial<Record<Attr, number>>>({});
  const [picked, setPicked] = useState<string[]>(['wake', 'water', 'read']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const stats = initialStats(answers);
  const allAnswered = AWAKENING_QUESTIONS.every((q) => answers[q.attr] !== undefined);

  async function finish() {
    setBusy(true);
    setError('');
    try {
      const icon = homeIconOfAvatar(avatar);
      if (icon) applyHomeIcon(icon as HomeIconId);
      await completeAwakening(uid, {
        name,
        avatar,
        answers,
        templates: QUEST_TEMPLATES.filter((t) => picked.includes(t.key)),
      });
    } catch {
      setError('系統寫入失敗，請檢查網路後再試一次');
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <div style={{ width: 'min(480px, 100%)' }}>
        <div className="progress-dots">
          {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>

        {step === 0 && (
          <div className="sys stack">
            <div className="sys-title">系統通知</div>
            <div className="typing" style={{ fontSize: 18, fontWeight: 700 }}>你已滿足成為「玩家」的條件。</div>
            <div style={{ lineHeight: 1.8 }}>
              從今天起，系統會每天發布任務。完成任務可以獲得經驗值、提升屬性與等級。
              <br />
              接下來的 <b className="num glow-text">66</b> 天，是你重新認識自己的旅程。
            </div>
            <div className="muted small">要接受嗎？</div>
            <button className="btn primary block" onClick={() => setStep(1)}>接受</button>
            <button className="btn ghost sm" onClick={() => signOut(auth)}>登出</button>
          </div>
        )}

        {step === 1 && (
          <div className="sys stack">
            <div className="sys-title">玩家登錄</div>
            <div style={{ display: 'flex', justifyContent: 'center' }}><Avatar id={avatar} /></div>
            <div className="field">
              <label htmlFor="name">玩家名稱</label>
              <input id="name" className="input" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} placeholder="你的名字" />
            </div>
            <div className="field">
              <label>選擇你的角色（每個角色獲得的 XP 都一樣，也會是主畫面圖示）</label>
              <div className="avatars">
                {PICKABLE_AVATARS.map((a) => (
                  <button key={a.id} className={`avatar-pick ${avatar === a.id ? 'on' : ''}`} onClick={() => setAvatar(a.id)} aria-label={a.glyph}>
                    <Avatar id={a.id} size="sm" />
                  </button>
                ))}
              </div>
            </div>
            <button className="btn primary block" disabled={!name.trim()} onClick={() => setStep(2)}>下一步</button>
          </div>
        )}

        {step === 2 && (
          <div className="sys stack">
            <div className="sys-title">能力檢測</div>
            <div className="muted small">誠實回答，系統會依此計算你的初始屬性。</div>
            {AWAKENING_QUESTIONS.map((q) => (
              <div className="field" key={q.attr}>
                <label>{q.q}</label>
                <div className="seg">
                  {q.options.map((o, i) => (
                    <button key={o} type="button" className={answers[q.attr] === i ? 'on' : ''} onClick={() => setAnswers((x) => ({ ...x, [q.attr]: i }))}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <div className="stats" style={{ marginTop: 4 }}>
              {ATTRS.map((a) => (
                <div className="stat" key={a} style={{ textAlign: 'center' }}>
                  <div className="k">{ATTR_LABEL[a].full}</div>
                  <div className="v" style={{ color: ATTR_LABEL[a].color }}>{stats[a]}</div>
                </div>
              ))}
            </div>
            <div className="row">
              <button className="btn ghost" onClick={() => setStep(1)}>上一步</button>
              <button className="btn primary grow" disabled={!allAnswered} onClick={() => setStep(3)}>下一步</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="sys stack">
            <div className="sys-title">選擇每日任務</div>
            <div className="muted small">先挑 3–6 個就好，之後隨時可以新增或修改。</div>
            {QUEST_TEMPLATES.map((t) => {
              const on = picked.includes(t.key);
              return (
                <button
                  key={t.key}
                  className={`choice ${on ? 'on' : ''}`}
                  onClick={() => setPicked((p) => (on ? p.filter((k) => k !== t.key) : [...p, t.key]))}
                >
                  <div className="row between">
                    <b>{t.title}{t.target ? ` ${t.target} ${t.unit}` : ''}</b>
                    <span>{on ? '✓' : ''}</span>
                  </div>
                  <div className="small muted">
                    <span style={{ color: ATTR_LABEL[t.attr].color }}>{ATTR_LABEL[t.attr].full}</span>
                    ・{t.freqPerWeek === 7 ? '每天' : `${t.freqPerWeek}x/週`}・{DIFFICULTY_LABEL[t.difficulty]}
                  </div>
                </button>
              );
            })}
            {error && <div className="error">{error}</div>}
            <div className="row">
              <button className="btn ghost" onClick={() => setStep(2)}>上一步</button>
              <button className="btn primary grow" disabled={busy || picked.length === 0} onClick={finish}>
                開始第 1 天（{picked.length} 個任務）
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
