import { useState } from 'react';
import { buzzKind, feedback, setTouchPrefs, touchPrefs, type SoundLevel } from '../touch';

const LEVELS: { id: SoundLevel; name: string }[] = [
  { id: 'off', name: '關掉' },
  { id: 'soft', name: '小聲' },
  { id: 'clear', name: '清楚' },
];

/** 設定 → 按鈕的聲音和震動（存在這台手機） */
export default function TouchSettings() {
  const [p, setP] = useState(touchPrefs);
  const kind = buzzKind();
  const change = (next: Parameters<typeof setTouchPrefs>[0]) => {
    setP(setTouchPrefs(next));
    feedback('done'); // 馬上聽到、感覺到新的設定
  };
  return (
    <div className="stack">
      <div style={{ fontWeight: 700, marginTop: 4 }}>按鈕的聲音和震動</div>
      <div className="seg" role="group" aria-label="按鈕的聲音">
        {LEVELS.map((l) => (
          <button key={l.id} data-sfx="none" className={p.sound === l.id ? 'on' : ''} aria-pressed={p.sound === l.id} onClick={() => change({ sound: l.id })}>{l.name}</button>
        ))}
      </div>
      {kind !== 'none' && (
        <label className="row between" style={{ cursor: 'pointer' }}>
          <span>
            <b>按下去輕輕震動</b>
            <span className="small muted" style={{ display: 'block' }}>
              {kind === 'ios' ? 'iPhone 在打勾和按下方選單時會震一下' : '打勾、升級時會震久一點'}
            </span>
          </span>
          <input type="checkbox" data-sfx="none" checked={p.buzz} onChange={(e) => change({ buzz: e.target.checked })} style={{ width: 28, height: 28, flex: 'none', accentColor: 'var(--accent)' }} />
        </label>
      )}
      <div className="small muted">聽不到聲音時，請看看手機是不是開了靜音，或把音量調大。</div>
    </div>
  );
}
