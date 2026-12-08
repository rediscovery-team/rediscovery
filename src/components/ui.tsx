import type { ReactNode } from 'react';
import { avatarOf } from '../data';
import { itemOf } from '../shop';

export function Avatar({ id, size = 'lg', frame }: { id: string; size?: 'lg' | 'sm' | 'xs'; frame?: string }) {
  const a = avatarOf(id);
  const f = itemOf(frame);
  const inner = (
    <div className={`avatar ${size !== 'lg' ? size : ''}`} style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})` }}>
      {a.img ? <img src={a.img} alt="" className="avatar-img" /> : a.glyph}
    </div>
  );
  if (!f) return inner;
  return <div className={`avatar-frame ${size}`} style={{ background: f.value }}>{inner}</div>;
}

export function Modal({
  children, onClose, sheet = false, title = '系統通知',
}: { children: ReactNode; onClose?: () => void; sheet?: boolean; title?: string }) {
  return (
    <div className={`overlay ${sheet ? 'sheet' : ''}`} onClick={onClose} role="dialog" aria-modal="true">
      <div className="sys modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <div className="sys-title">{title}</div>
          {onClose && (
            <button className="icon-btn" style={{ width: 32, height: 32, marginTop: -12 }} onClick={onClose} aria-label="關閉">
              ✕
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export const NAV = [
  { key: 'quests', icon: '⚔', label: '任務' },
  { key: 'insight', icon: '◈', label: '洞察' },
  { key: 'tools', icon: '▦', label: '工具' },
  { key: 'season', icon: '⛉', label: '賽季' },
  { key: 'friends', icon: '◎', label: '好友' },
  { key: 'shop', icon: '◆', label: '商店' },
] as const;

export type NavKey = (typeof NAV)[number]['key'];

export function BottomNav({ value, onChange }: { value: NavKey; onChange: (k: NavKey) => void }) {
  return (
    <nav className="bottom-nav">
      <div className="inner">
        {NAV.map((n) => (
          <button key={n.key} className={value === n.key ? 'on' : ''} onClick={() => onChange(n.key)}>
            <b>{n.icon}</b>
            {n.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
