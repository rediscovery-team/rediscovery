import { useEffect } from 'react';
import type { Profile } from '../game';
import { timeAgo } from '../social';
import { w } from '../elder';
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
  const seen = profile.inboxSeen ?? 0;
  // 打開就算已讀
  useEffect(() => {
    if (items.some((m) => m.at > seen)) updateProfile(uid, { inboxSeen: Date.now() }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Modal title={w('訊息中心', '訊息')} onClose={onClose}>
      {items.length === 0 ? (
        <div className="empty">{w('還沒有訊息。成就解鎖、賽季結算、好友互動都會出現在這裡。', '還沒有訊息。拿到新成就時會寫在這裡。')}</div>
      ) : (
        <div>
          {items.map((m) => (
            <div key={m.id} className="list-row" style={{ alignItems: 'flex-start' }}>
              <span style={{ width: 26, textAlign: 'center', fontSize: 18 }}>{ICON[m.type] ?? '!'}</span>
              <div className="grow">
                <div style={{ fontWeight: m.at > seen ? 700 : 400 }}>{m.text}</div>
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
