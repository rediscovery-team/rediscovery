import { useEffect, useState } from 'react';
import type { Profile } from '../game';
import { achievementNews } from '../achievements';
import { isElder } from '../elder';
import { timeAgo } from '../social';
import { updateProfile, type InboxMsg } from '../store';
import { Modal } from './ui';

const ICON: Record<InboxMsg['type'], string> = {
  achievement: '🏅',
  season: '⛉',
  friend: '🤝',
  poke: '👉',
  comment: '💬',
  system: '!',
  levelup: '▲',
};

export function unreadCount(items: InboxMsg[], p: Profile): number {
  const seen = p.inboxSeen ?? 0;
  return items.filter((m) => m.at > seen).length;
}

export default function Inbox({ uid, profile, items, onClose }: { uid: string; profile: Profile; items: InboxMsg[]; onClose: () => void }) {
  // 打開就算已讀，但這次打開期間「新」的記號要留著，不然看不出哪幾則是新的
  const [seen] = useState(profile.inboxSeen ?? 0);
  const newest = Math.max(0, ...items.map((m) => m.at));
  useEffect(() => {
    // 後台寫的訊息時間可能比手機的鐘快一點，所以至少記到最新那一則
    if (newest > (profile.inboxSeen ?? 0)) updateProfile(uid, { inboxSeen: Math.max(Date.now(), newest) }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest]);
  return (
    <Modal title="訊息中心" onClose={onClose}>
      {items.length === 0 ? (
        <div className="empty">{isElder() ? '還沒有訊息。拿到成就、每個月結算時，會在這裡告訴您。' : '還沒有訊息。成就解鎖、賽季結算、好友互動都會出現在這裡。'}</div>
      ) : (
        <div>
          {items.map((m) => (
            <div key={m.id} className="list-row" style={{ alignItems: 'flex-start' }}>
              <span style={{ width: 26, textAlign: 'center', fontSize: 18 }}>{ICON[m.type] ?? '!'}</span>
              <div className="grow">
                <div style={{ fontWeight: m.at > seen ? 700 : 400 }}>{m.type === 'achievement' ? achievementNews(m.text, isElder()) : m.text}</div>
                <div className="small muted">{timeAgo(m.at)}</div>
              </div>
              {m.at > seen && <span className="pill" style={{ color: 'var(--accent-2)' }}>新</span>}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
