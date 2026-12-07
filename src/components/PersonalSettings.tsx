import { useState } from 'react';
import type { Profile } from '../game';
import { updateProfile } from '../store';
import { THEMES, applyTheme, currentTheme, type ThemeId } from '../theme';

export default function PersonalSettings({ uid, profile }: { uid: string; profile: Profile }) {
  const [name, setName] = useState(profile.name);
  const [theme, setTheme] = useState<ThemeId>(currentTheme());
  const [saved, setSaved] = useState('');
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei';

  function pickTheme(id: ThemeId) {
    setTheme(id);
    applyTheme(id);
    updateProfile(uid, { theme: id }).catch(() => {});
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
        <label>玩家名稱</label>
        <div className="row" style={{ gap: 8 }}>
          <input className="input grow" value={name} maxLength={16} onChange={(e) => { setName(e.target.value); setSaved(''); }} />
          <button className="btn sm" disabled={!name.trim() || name.trim() === profile.name} onClick={saveName}>儲存</button>
        </div>
        {saved && <span className="small muted">{saved}</span>}
      </div>
      <div className="field">
        <label>主題色</label>
        <div className="theme-row">
          {THEMES.map((t) => (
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
      </div>
      <div className="small muted">時區：{tz}（依手機設定，每日任務在當地午夜換日）</div>
    </div>
  );
}
