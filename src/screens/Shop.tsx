import { useState } from 'react';
import type { Profile } from '../game';
import { ITEMS, cannotBuy, owns, type ItemKind, type ShopItem } from '../shop';
import { buyItem, updateProfile } from '../store';
import { applyTheme } from '../theme';
import { Avatar } from '../components/ui';

const KINDS: { v: ItemKind; name: string }[] = [
  { v: 'frame', name: '頭像外框' },
  { v: 'wallpaper', name: '桌布' },
  { v: 'theme', name: '主題色' },
];

export default function Shop({ uid, profile }: { uid: string; profile: Profile }) {
  const [kind, setKind] = useState<ItemKind>('frame');
  const [msg, setMsg] = useState('');
  const crystals = profile.crystals ?? 0;

  const equipped = (i: ShopItem) =>
    i.kind === 'frame' ? profile.frame === i.id : i.kind === 'wallpaper' ? profile.wallpaper === i.id : profile.theme === i.value;

  async function buy(i: ShopItem) {
    setMsg('');
    if (!confirm(`用 ${i.price} 魔晶石兌換「${i.name}」？`)) return;
    try {
      await buyItem(uid, i);
      setMsg(`已兌換「${i.name}」`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '兌換失敗');
    }
  }

  async function equip(i: ShopItem) {
    const on = equipped(i);
    if (i.kind === 'frame') await updateProfile(uid, { frame: on ? '' : i.id });
    else if (i.kind === 'wallpaper') await updateProfile(uid, { wallpaper: on ? '' : i.id });
    else {
      const t = on ? 'system' : i.value;
      applyTheme(t);
      await updateProfile(uid, { theme: t });
    }
  }

  return (
    <div className="stack" style={{ marginTop: 18, gap: 14 }}>
      <section className="sys stack">
        <div className="sys-title">商店</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="small muted">魔晶石</div>
            <div className="num glow-text" style={{ fontSize: 32, fontWeight: 800 }}>◆ {crystals.toLocaleString()}</div>
          </div>
          <div className="small muted" style={{ textAlign: 'right', lineHeight: 1.7 }}>
            結算每 10 XP 得 1 顆<br />解鎖成就得 10–80 顆
          </div>
        </div>
        {msg && <div className="small" style={{ color: msg.startsWith('已') ? 'var(--ok)' : 'var(--danger)' }}>{msg}</div>}
      </section>

      <div className="seg">
        {KINDS.map((k) => (
          <button key={k.v} className={kind === k.v ? 'on' : ''} onClick={() => setKind(k.v)}>{k.name}</button>
        ))}
      </div>

      <div className="shop-grid">
        {ITEMS.filter((i) => i.kind === kind).map((i) => {
          const have = owns(profile, i.id);
          const why = cannotBuy(profile, i);
          const on = equipped(i);
          return (
            <div key={i.id} className={`shop-item ${on ? 'on' : ''}`}>
              <Preview item={i} profile={profile} />
              <div>
                <b>{i.name}</b>
                <div className="small muted">{i.desc}</div>
              </div>
              {have ? (
                <button className={`btn sm ${on ? 'primary' : ''}`} onClick={() => equip(i)}>{on ? '使用中' : '使用'}</button>
              ) : i.price === null ? (
                <span className="small muted">賽季獎勵</span>
              ) : (
                <button className="btn sm" disabled={!!why} onClick={() => buy(i)}>◆ {i.price}</button>
              )}
            </div>
          );
        })}
      </div>
      <div className="small muted">Pro 訂閱與更多商品會在之後的版本開放。</div>
    </div>
  );
}

function Preview({ item, profile }: { item: ShopItem; profile: Profile }) {
  if (item.kind === 'frame') {
    return <div className="shop-preview"><Avatar id={profile.avatar} size="sm" frame={item.id} /></div>;
  }
  if (item.kind === 'wallpaper') {
    return <div className="shop-preview" style={{ backgroundImage: item.value }} />;
  }
  const color = item.value === 'ice' ? '#bae6fd' : '#f472b6';
  return (
    <div className="shop-preview">
      <span style={{ width: 34, height: 34, borderRadius: '50%', background: color, boxShadow: `0 0 16px ${color}` }} />
    </div>
  );
}
