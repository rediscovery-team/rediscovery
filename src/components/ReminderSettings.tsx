import { useEffect, useState } from 'react';
import type { Profile } from '../game';
import { updateProfile } from '../store';
import { disablePush, enablePush, pushState, testNotification, type PushState } from '../push';
import { DEFAULT_HOUR, DEFAULT_TZ, REMINDER_HOURS } from '../reminder';
import { platform } from '../homeIcon';
import { friendlyError, withTimeout } from '../net';
import { IS_DAILYTEN } from '../site';

const HELP: Partial<Record<PushState, string>> = {
  'in-app': '你正在 LINE／Facebook 等 App 的內建瀏覽器裡，這裡收不到通知。請點右上角「⋯」→「用瀏覽器開啟」。',
  'ios-browser': 'iPhone 要先把健運動加到主畫面才能收通知：在 Safari 按「分享」（新版 iPhone 在右下角「⋯」裡）→「加入主畫面」，再從主畫面的圖示打開，回到這裡開啟通知。',
  'ios-old': '需要 iOS 16.4 以上才能收網頁通知，請先更新 iPhone 系統。',
  unsupported: '這個瀏覽器不支援網頁通知。Android 請用 Chrome；iPhone 請用 Safari 並加到主畫面。',
  denied:
    platform() === 'ios'
      ? '通知被拒絕了，手機不會再跳出詢問。請到 iPhone「設定」→「通知」→「健運動」打開「允許通知」，再回來按一次開啟。'
      : '通知被封鎖了。請點網址列左邊的鎖頭 →「通知」改成「允許」，或到手機「設定」→「應用程式」→ Chrome →「通知」打開。',
};

export default function ReminderSettings({ uid, profile }: { uid: string; profile: Profile }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const hour = profile.reminderHour ?? DEFAULT_HOUR;

  useEffect(() => {
    pushState().then(setState);
  }, []);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const turnOn = () =>
    run(async () => {
      const s = await withTimeout(enablePush(uid), 20_000);
      setState(s);
      if (s === 'on') {
        await updateProfile(uid, {
          reminderOn: true,
          reminderHour: hour,
          reminderTz: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ,
        });
        await testNotification();
        setMsg('已開啟！剛剛送出一則測試通知，看看通知中心有沒有出現。');
      }
    });

  const turnOff = () =>
    run(async () => {
      await disablePush(uid);
      await updateProfile(uid, { reminderOn: false });
      setState(await pushState());
      setMsg('已關閉每日提醒。');
    });

  const on = state === 'on' && profile.reminderOn !== false;

  // LINE 裡面（MINI App）收不到網頁通知，提醒由官方帳號傳，這裡沒有東西可以設定
  if (IS_DAILYTEN && state === 'in-app') {
    return (
      <div className="stack">
        <div style={{ fontWeight: 700, marginTop: 4 }}>每日提醒</div>
        <div className="small muted">您是在 LINE 裡面打開的，提醒由 LINE 官方帳號傳給您，這裡不用設定。</div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div style={{ fontWeight: 700, marginTop: 4 }}>每日提醒</div>
      <div className="small muted">每天固定時間提醒您今天的活動；早上 9 點另外提醒您運動。</div>

      {state && HELP[state] && <div className="error" style={{ lineHeight: 1.6 }}>{HELP[state]}</div>}

      <div className="field">
        <label>提醒時間</label>
        <select
          className="input"
          value={hour}
          disabled={busy}
          onChange={(e) => run(() => updateProfile(uid, { reminderHour: Number(e.target.value) }))}
        >
          {REMINDER_HOURS.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}:00
            </option>
          ))}
        </select>
      </div>

      {state !== null && !['in-app', 'ios-browser', 'ios-old', 'unsupported'].includes(state) &&
        (on ? (
          <div className="chips">
            <button className="btn sm" disabled={busy} onClick={() => run(testNotification)}>
              傳送測試通知
            </button>
            <button className="btn sm ghost" disabled={busy} onClick={turnOff}>
              關閉提醒
            </button>
          </div>
        ) : (
          <button className="btn primary block" disabled={busy} onClick={turnOn}>
            🔔 開啟每日提醒
          </button>
        ))}

      {on && <div className="small muted">已開啟：每天約 {String(hour).padStart(2, '0')}:00 提醒（可能晚幾分鐘）。</div>}
      {on && (
        <label className="row between" style={{ cursor: 'pointer' }}>
          <span>
            <b>早上 9 點運動提醒</b>
            <span className="small muted" style={{ display: 'block' }}>每天 09:00 提醒您記得運動</span>
          </span>
          <input
            type="checkbox"
            checked={profile.exerciseReminderOn !== false}
            disabled={busy}
            onChange={(e) => run(() => updateProfile(uid, { exerciseReminderOn: e.target.checked }))}
            style={{ width: 22, height: 22, accentColor: 'var(--accent)' }}
          />
        </label>
      )}
      {msg && <div className="small">{msg}</div>}
    </div>
  );
}
