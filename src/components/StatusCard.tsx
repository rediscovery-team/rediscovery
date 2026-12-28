import { ATTRS, ATTR_LABEL, levelInfo, rankOf, type Profile } from '../game';
import { jobOf } from '../insights';
import { Avatar } from './ui';
import { greeting } from '../elder';

export default function StatusCard({ profile, onEditAvatar }: { profile: Profile; onEditAvatar?: () => void }) {
  const { level, into, needed } = levelInfo(profile.xp);
  const filled = Math.floor((into / needed) * 10);
  const scale = Math.max(50, ...ATTRS.map((a) => profile.stats[a]));

  return (
    <section className="sys status" aria-label="狀態視窗">
      <div>
        <div className="sys-title">STATUS</div>
        <div className="player-name">{profile.name}</div>
        <div className="lv">
          <span className="label">LV.</span>
          <span className="value glow-text">{level}</span>
        </div>
        <div className="xp-bar" aria-label={`經驗值 ${into} / ${needed}`}>
          {Array.from({ length: 10 }, (_, i) => <span key={i} className={i < filled ? 'on' : ''} />)}
        </div>
        <div className="small muted">
          還差 <span className="num" style={{ color: 'var(--text)' }}>{needed - into}</span> XP 升到 Lv.{level + 1}
        </div>
        <div className="stats">
          {ATTRS.map((a) => (
            <div className="stat" key={a}>
              <div className="k">{ATTR_LABEL[a].full}</div>
              <div className="v">{Math.floor(profile.stats[a])}</div>
              <div className="bar">
                <i style={{ width: `${Math.min(100, (profile.stats[a] / scale) * 100)}%`, background: ATTR_LABEL[a].color }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <button className="avatar-btn" onClick={onEditAvatar} aria-label="更換角色形象">
          <Avatar id={profile.avatar} frame={profile.frame} />
          <span className="edit" aria-hidden>✎</span>
        </button>
        <div className="rank">{rankOf(level)} 級</div>
        <div className="small muted" style={{ textAlign: 'center', marginTop: 4 }}>{jobOf(profile.stats).name}</div>
      </div>
    </section>
  );
}

/** 長輩模式的首頁卡：問好、今天做了幾項、今天得到多少活力值與等級（不顯示段位、職業） */
export function ElderStatus({ profile, day, done, total, streak, gained, onEditAvatar }: { profile: Profile; day: number; done: number; total: number; streak: number; gained: number; onEditAvatar?: () => void }) {
  const { level, into, needed } = levelInfo(profile.xp);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const all = total > 0 && done === total;
  return (
    <section className="sys stack elder-status" aria-label="今天的狀態">
      <div className="row between" style={{ alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 28, fontWeight: 900, lineHeight: 1.3 }}>{greeting()}，{profile.name}</div>
          <div className="muted">{streak > 1 ? <>已經連續 <b style={{ color: 'var(--text)' }}>{streak}</b> 天，真棒</> : <>今天是第 <b style={{ color: 'var(--text)' }}>{day}</b> 天</>}</div>
        </div>
        <button className="avatar-btn" onClick={onEditAvatar} aria-label="更換頭像">
          <Avatar id={profile.avatar} frame={profile.frame} size="sm" />
        </button>
      </div>
      <div>
        <div style={{ fontSize: 22, fontWeight: 700 }}>
          {all ? '今天的活動都做完了！' : <>今天做完 <span style={{ fontSize: 34, color: 'var(--accent)' }}>{done}</span> / {total} 項</>}
        </div>
        <div className="elder-bar" role="progressbar" aria-label="今天做完的活動" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="muted" style={{ fontSize: 17 }}>
        {gained > 0 && <>今天得到 <b style={{ color: 'var(--text)' }}>{gained}</b> 活力值・</>}
        等級 <b style={{ color: 'var(--text)' }}>{level}</b>，再 {needed - into} 活力值升級
      </div>
    </section>
  );
}
