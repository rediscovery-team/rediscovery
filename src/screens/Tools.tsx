import { useEffect, useLayoutEffect, useState } from 'react';
import type { Profile, Quest } from '../game';
import Workout from '../tools/Workout';
import Focus from '../tools/Focus';
import Journal from '../tools/Journal';
import Breath from '../tools/Breath';
import Meditation from '../tools/Meditation';
import Calories from '../tools/Calories';
import Library from '../tools/Library';
import ElderExercise from '../tools/ElderExercise';
import { clearOpenRelax, isElder, openRelaxTarget, wantsOpenRelax } from '../elder';

type ToolKey = 'workout' | 'focus' | 'journal' | 'breath' | 'meditate' | 'calories' | 'library';

const TOOLS: { key: ToolKey | null; icon: string; name: string; desc: string; color: string }[] = [
  { key: 'workout', icon: '⚔', name: '鍛煉', desc: '推／拉／腿・組數計時', color: '#f87171' },
  { key: 'focus', icon: '◷', name: '專注', desc: '計時・背景音', color: '#22d3ee' },
  { key: 'journal', icon: '✎', name: '日記', desc: '心情・每日提問', color: '#c084fc' },
  { key: 'breath', icon: '≋', name: '呼吸', desc: '4-8・4-7-8・方框', color: '#38bdf8' },
  { key: 'meditate', icon: '◯', name: '冥想', desc: '語音引導・字幕', color: '#a78bfa' },
  { key: 'calories', icon: '◐', name: '卡路里', desc: '每日熱量・P/C/F', color: '#4ade80' },
  { key: 'library', icon: '▤', name: '健康資訊庫', desc: '營養・心理・運動', color: '#facc15' },
];

export default function Tools({ uid, quests, profile }: { uid: string; quests: Quest[]; profile: Profile }) {
  const [open, setOpen] = useState<ToolKey | null>(() => {
    // 計時或訓練進行中時，重新整理後直接回到那個工具
    try {
      // 從「伸展（放鬆）」活動卡的連結過來：直接打開運動頁（放鬆影片在最上面）
      if (wantsOpenRelax()) return 'workout';
      if (isElder()) return null;
      if (localStorage.getItem('focusRun')) return 'focus';
      if (localStorage.getItem('workoutSession')) return 'workout';
    } catch { /* ignore */ }
    return null;
  });
  const back = () => setOpen(null);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [open]);
  useEffect(() => {
    if (!wantsOpenRelax()) return;
    const where = openRelaxTarget();
    clearOpenRelax();
    if (where === 'challenge') setTimeout(() => document.getElementById('challenge')?.scrollIntoView({ block: 'start' }), 60);
  }, []);
  const elder = isElder();
  // 長輩版：教練只放「運動」（不用器材）和「健康資訊」
  const tools = elder
    ? TOOLS.filter((t) => t.key === 'workout' || t.key === 'library').map((t) =>
        t.key === 'workout'
          ? { ...t, icon: '🏃', name: '運動', desc: '放鬆影片・本週挑戰' }
          : { ...t, icon: '📖', name: '健康資訊', desc: '運動・營養・心理・長照' })
    : TOOLS;

  if (open === 'workout' && elder) return <ElderExercise uid={uid} quests={quests} onBack={back} />;
  if (open === 'workout') return <Workout uid={uid} quests={quests} onBack={back} />;
  if (open === 'focus') return <Focus uid={uid} quests={quests} onBack={back} />;
  if (open === 'journal') return <Journal uid={uid} quests={quests} onBack={back} />;
  if (open === 'breath') return <Breath uid={uid} quests={quests} onBack={back} />;
  if (open === 'meditate') return <Meditation uid={uid} quests={quests} onBack={back} />;
  if (open === 'calories') return <Calories uid={uid} profile={profile} onBack={back} />;
  if (open === 'library') return <Library onBack={back} onExercise={elder ? () => { setOpen('workout'); window.scrollTo(0, 0); } : undefined} />;

  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 14 }}>{elder ? '教練' : '工具'}</div>
      <div className="tool-grid">
        {tools.map((t) => (
          <button
            key={t.name}
            className={`tool-card ${t.key ? '' : 'locked'}`}
            disabled={!t.key}
            onClick={() => t.key && setOpen(t.key)}
          >
            <span className="tool-icon" style={{ color: t.color, borderColor: t.color, boxShadow: t.key ? `0 0 14px ${t.color}66` : 'none' }}>{t.icon}</span>
            <b>{t.name}</b>
            <span className="small muted">{t.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
