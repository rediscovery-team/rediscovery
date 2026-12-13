import { useState } from 'react';
import type { Profile } from '../game';
import { updateProfile } from '../store';
import { ELDER_AVATARS, isElderAvatar } from '../data';
import { THEMES, applyTheme, currentTheme, type ThemeId } from '../theme';

export default function PersonalSettings({ uid, profile }: { uid: string; profile: Profile }) {
  const [name, setName] = useState(profile.name);
  const [theme, setTheme] = useState<ThemeId>(currentTheme());
  const [saved, setSaved] = useState('');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei';

  function pickTheme(id: ThemeId) {
    setTheme(id);
    applyTheme(id);
    // 長輩模式不懲罰：一起把懲罰任務關掉
    updateProfile(uid, id === 'elder' ? { theme: id, penaltyOff: true, penalty: null, ...(isElderAvatar(profile.avatar) ? {} : { avatar: ELDER_AVATARS[0].id }) } : { theme: id }).catch(() => {});
  }

  async function saveName() {
    const n = name.trim().slice(0, 16);
    if (!n || n === profile.name) return;
    await updateProfile(uid, { name: n });
    setSaved('已更新名稱');
  }

  return (
    <div className="stack">
      <div style={{ fontWeight: 700, marginTop: 4 }}>個人設定</div>
      <div className="field">
        <label>{theme === 'elder' ? '名字' : '玩家名稱'}</label>
        <div className="row" style={{ gap: 8 }}>
          <input className="input grow" value={name} maxLength={16} onChange={(e) => { setName(e.target.value); setSaved(''); }} />
          <button className="btn sm" disabled={!name.trim() || name.trim() === profile.name} onClick={saveName}>儲存</button>
        </div>
        {saved && <span className="small muted">{saved}</span>}
      </div>
      <label className="row between elder-toggle" style={{ cursor: 'pointer' }}>
        <span>
          <b>長輩模式</b>
          <span className="small muted" style={{ display: 'block' }}>大字、大按鈕；活動換成適合長輩的內容，不排名、不扣分</span>
        </span>
        <input type="checkbox" checked={theme === 'elder'} onChange={(e) => pickTheme(e.target.checked ? 'elder' : 'system')} style={{ width: 28, height: 28, accentColor: 'var(--accent)' }} />
      </label>
      {theme !== 'elder' && <div className="field">
        <label>主題色</label>
        <div className="theme-row" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))' }}>
          {THEMES.filter((t) => t.id !== 'elder' && (!t.item || (profile.owned ?? []).includes(t.item))).map((t) => (
            <button
              key={t.id}
              className={`theme-swatch ${theme === t.id ? 'on' : ''}`}
              onClick={() => pickTheme(t.id)}
              aria-pressed={theme === t.id}
              aria-label={`主題：${t.name}`}
            >
              <i style={{ background: t.color, boxShadow: `0 0 10px ${t.color}` }} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      </div>}
      {theme !== 'elder' && <label className="row between" style={{ cursor: 'pointer' }}>
        <span>
          <b>懲罰任務</b>
          <span className="small muted" style={{ display: 'block' }}>完成度低於 50% 的隔天出現；沒做會扣 30 XP</span>
        </span>
        <input type="checkbox" checked={!profile.penaltyOff} onChange={(e) => updateProfile(uid, { penaltyOff: !e.target.checked, ...(e.target.checked ? {} : { penalty: null }) })} style={{ width: 22, height: 22, accentColor: 'var(--accent)' }} />
      </label>}
      <div className="small muted">時區：{tz}（依手機設定，每日任務在當地午夜換日）</div>
    </div>
  );
}
