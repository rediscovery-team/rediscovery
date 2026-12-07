import { useState } from 'react';
import type { Quest } from '../game';
import Workout from '../tools/Workout';
import Focus from '../tools/Focus';
import Journal from '../tools/Journal';

type ToolKey = 'workout' | 'focus' | 'journal';

const TOOLS: { key: ToolKey | null; icon: string; name: string; desc: string; color: string }[] = [
  { key: 'workout', icon: '⚔', name: '鍛煉', desc: '推／拉／腿・組數計時', color: '#f87171' },
  { key: 'focus', icon: '◷', name: '專注', desc: '計時・背景音', color: '#22d3ee' },
  { key: 'journal', icon: '✎', name: '日記', desc: '心情・每日提問', color: '#c084fc' },
  { key: null, icon: '≋', name: '呼吸', desc: '即將開放', color: '#7d93b4' },
  { key: null, icon: '◯', name: '冥想', desc: '即將開放', color: '#7d93b4' },
  { key: null, icon: '◐', name: '卡路里', desc: '即將開放', color: '#7d93b4' },
  { key: null, icon: '▤', name: '健康資訊庫', desc: '即將開放', color: '#7d93b4' },
];

export default function Tools({ uid, quests }: { uid: string; quests: Quest[] }) {
  const [open, setOpen] = useState<ToolKey | null>(() => {
    // 計時或訓練進行中時，重新整理後直接回到那個工具
    try {
      if (localStorage.getItem('focusRun')) return 'focus';
      if (localStorage.getItem('workoutSession')) return 'workout';
    } catch { /* ignore */ }
    return null;
  });
  const back = () => setOpen(null);

  if (open === 'workout') return <Workout uid={uid} quests={quests} onBack={back} />;
  if (open === 'focus') return <Focus uid={uid} quests={quests} onBack={back} />;
  if (open === 'journal') return <Journal uid={uid} quests={quests} onBack={back} />;

  return (
    <div style={{ marginTop: 18 }}>
      <div style={{ fontSize: 28, fontWeight: 900, marginBottom: 14 }}>工具</div>
      <div className="tool-grid">
        {TOOLS.map((t) => (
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
