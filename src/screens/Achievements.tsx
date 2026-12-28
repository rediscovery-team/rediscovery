import { isElder } from '../elder';
import { useState } from 'react';
import type { Profile, Quest } from '../game';
import { TIER, achievementsFor, factsOf, type Achievement } from '../achievements';
import Badge from '../components/Badge';
import { Modal } from '../components/ui';

const GROUPS: Achievement['group'][] = ['起步', '連續', '成長', '習慣', '工具'];

export default function Achievements({ profile, quests }: { profile: Profile; quests: Quest[] }) {
  const facts = factsOf(profile, quests);
  const have = profile.achievements ?? {};
  const [open, setOpen] = useState<Achievement | null>(null);
  const list = achievementsFor(isElder(), have);
  const count = list.filter((a) => have[a.id]).length;

  return (
    <div className="stack" style={{ marginTop: 8 }}>
      <div className="sys stack">
        <div className="sys-title">{isElder() ? '我的成就' : '成就圖鑑'}</div>
        <div style={{ fontSize: 28, fontWeight: 800, whiteSpace: 'nowrap' }}>
          <span className="num">{count}</span>
          <small className="muted num" style={{ fontSize: 16 }}> / {list.length} 已解鎖</small>
        </div>
        <div className="small muted">點徽章看條件。拿到可以加{isElder() ? '活力值' : ' XP'}：銅 20・銀 50・金 100・傳說 200</div>
        <div className="meter" aria-label={`已解鎖 ${count} / ${list.length}`}>
          <div style={{ width: `${(count / list.length) * 100}%` }} />
        </div>
      </div>

      {GROUPS.filter((g) => list.some((a) => a.group === g)).map((g) => (
        <section key={g} className="stack" style={{ gap: 8 }}>
          <div className="small muted" style={{ letterSpacing: '0.2em' }}>{g}</div>
          <div className="badge-grid">
            {list.filter((a) => a.group === g).map((a) => {
              const unlocked = !!have[a.id];
              const [cur, goal] = a.progress(facts);
              return (
                <button key={a.id} className={`badge-cell ${unlocked ? 'on' : ''}`} onClick={() => setOpen(a)}>
                  <Badge a={a} locked={!unlocked} size={58} />
                  <span className="badge-name">{unlocked ? a.title : '？？？'}</span>
                  {!unlocked && goal > 1 && <span className="badge-prog num">{cur}/{goal}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}


      {open && (
        <Modal onClose={() => setOpen(null)} title="成就">
          <AchievementCard a={open} unlockedAt={have[open.id]} progress={open.progress(facts)} />
          <button className="btn primary block" style={{ marginTop: 14 }} onClick={() => setOpen(null)}>確認</button>
        </Modal>
      )}
    </div>
  );
}

export function AchievementCard({ a, unlockedAt, progress }: { a: Achievement; unlockedAt?: number; progress?: [number, number] }) {
  const t = TIER[a.tier];
  return (
    <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
      <Badge a={a} locked={!unlockedAt} size={110} />
      <div style={{ fontSize: 22, fontWeight: 800 }}>{unlockedAt ? a.title : '未解鎖'}</div>
      <div className="muted">{a.desc}</div>
      <div className="small" style={{ color: isElder() ? t.ink : t.color }}>{t.name}級成就・+{t.xp} {isElder() ? '活力值' : 'XP'}</div>
      {unlockedAt ? (
        <div className="small muted">解鎖於 {new Date(unlockedAt).toLocaleDateString('zh-TW')}</div>
      ) : (
        progress && <div className="small muted num">進度 {progress[0]} / {progress[1]}</div>
      )}
    </div>
  );
}
