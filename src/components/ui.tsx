import type { ReactNode } from 'react';
import { avatarOf } from '../data';

export function Avatar({ id, size = 'lg' }: { id: string; size?: 'lg' | 'sm' }) {
  const a = avatarOf(id);
  return (
    <div className={`avatar ${size === 'sm' ? 'sm' : ''}`} style={{ background: `linear-gradient(135deg, ${a.from}, ${a.to})` }}>
      {a.img ? <img src={a.img} alt="" className="avatar-img" /> : a.glyph}
    </div>
  );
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

const SOON: Record<Exclude<NavKey, 'quests'>, { title: string; items: string[]; ver: string }> = {
  insight: { title: '洞察', items: ['數字概覽與每週完成率', '各習慣完成率', '66 天旅程章節', '職業判定'], ver: 'MVP 下一輪' },
  tools: { title: '工具', items: ['鍛煉追蹤', '專注計時器', '日記', '呼吸／冥想', '卡路里', '健康資訊庫'], ver: 'MVP 下一輪起' },
  season: { title: '賽季', items: ['成就圖鑑', '月賽季段位', '排行榜', '賽季獎勵'], ver: 'V1.1' },
  friends: { title: '好友', items: ['好友列表', '動態牆', '好友連續打卡', '訪客通行證'], ver: 'V1.1' },
  shop: { title: '商店', items: ['頭像與外框', '主題', 'Pro 訂閱'], ver: 'V2' },
};

export function ComingSoon({ tab }: { tab: Exclude<NavKey, 'quests'> }) {
  const s = SOON[tab];
  return (
    <div className="sys stack" style={{ marginTop: 24 }}>
      <div className="sys-title">區域未開放</div>
      <div style={{ fontSize: 24, fontWeight: 800 }}>{s.title}</div>
      <div className="muted">此區域尚未解鎖，預計在 {s.ver} 開放：</div>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>
        {s.items.map((i) => <li key={i}>{i}</li>)}
      </ul>
    </div>
  );
}
