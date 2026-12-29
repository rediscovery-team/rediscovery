import { useRef, type MouseEvent, type ReactNode } from 'react';
import { avatarOf } from '../data';
import { itemOf } from '../shop';
import { isElder } from '../elder';
import Haptic from './Haptic';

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
  children, onClose, sheet = false, title,
}: { children: ReactNode; onClose?: () => void; sheet?: boolean; title?: string }) {
  // 手指連按兩下時，第二下會落在剛跳出來的視窗上（把視窗關掉，或直接按到「完成」），所以前 0.4 秒先不接受
  const openedAt = useRef(Date.now());
  const settle = (e: MouseEvent) => {
    if (Date.now() - openedAt.current < 400) { e.stopPropagation(); e.preventDefault(); }
  };
  return (
    <div className={`overlay ${sheet ? 'sheet' : ''}`} onClickCapture={settle} onClick={onClose} role="dialog" aria-modal="true">
      <div className="sys modal" onClick={(e) => e.stopPropagation()}>
        <div className="row between">
          <div className="sys-title">{title ?? (isElder() ? '通知' : '系統通知')}</div>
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

// 長輩模式：分頁名稱改成白話；「我的」= 原本的賽季頁（獎章、排行榜、成就）；不購物
const ELDER_NAV: Partial<Record<NavKey, string>> = { quests: '今天', insight: '紀錄', tools: '教練', season: '我的' };
// 長輩版用一看就懂的圖示（不用劍、盾牌）
const ELDER_ICON: Partial<Record<NavKey, string>> = { quests: '☀️', insight: '📅', tools: '🏃', season: '🙂' };

export function BottomNav({ value, onChange }: { value: NavKey; onChange: (k: NavKey) => void }) {
  const elder = isElder();
  const items = elder ? NAV.filter((n) => ELDER_NAV[n.key]).map((n) => ({ ...n, label: ELDER_NAV[n.key]!, icon: ELDER_ICON[n.key] ?? n.icon })) : NAV;
  return (
    <nav className="bottom-nav">
      <div className="inner">
        {items.map((n) => (
          <Haptic key={n.key} onTap={() => onChange(n.key)}>
            <button className={value === n.key ? 'on' : ''} onClick={() => onChange(n.key)}>
              <b>{n.icon}</b>
              {n.label}
            </button>
          </Haptic>
        ))}
      </div>
    </nav>
  );
}
