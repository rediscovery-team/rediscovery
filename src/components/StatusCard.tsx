import { ATTRS, ATTR_LABEL, levelInfo, rankOf, type Profile } from '../game';
import { jobOf } from '../insights';
import { Avatar } from './ui';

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
