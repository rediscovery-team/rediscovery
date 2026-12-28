// 長輩版：登入後先完成「通知設定」才能使用（防呆引導）
// 自動偵測 iPhone／安卓，一步一步帶：
//   iPhone：用 Safari 打開 → 加到主畫面 → 從主畫面圖示打開 → 開啟通知 → 按「允許」
//   安卓：用 Chrome 打開 → 開啟每日提醒 → 按「允許」
import { useEffect, useState } from 'react';
import type { Profile } from '../game';
import { updateProfile } from '../store';
import { enablePush, pushState, testNotification, type PushState } from '../push';
import { DEFAULT_HOUR, DEFAULT_TZ } from '../reminder';
import { platform } from '../homeIcon';
import { friendlyError, withTimeout } from '../net';
import { IS_DAILYTEN } from '../site';

/** 需不需要擋住畫面：只有長輩版、手機、還沒開通知、沒有自己關掉提醒 */
export function needsNotifyGate(profile: Profile, state: PushState | null): boolean {
  if (!state || state === 'on') return false;
  // dailyten 是 LINE MINI App，LINE 裡收不到網頁推播，提醒改由 LINE 官方帳號傳，不擋畫面
  if (IS_DAILYTEN) return false;
  if (platform() === 'other') return false;
  if (profile.reminderOn === false) return false;
  return true;
}

const isLine = /Line\//i.test(navigator.userAgent);
/** iPhone 上的 Chrome、Firefox、Edge、Google App 等：要改用 Safari 才能放到桌面 */
const IOS_OTHER = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|YaBrowser|DuckDuckGo|Brave/i.test(navigator.userAgent);
const IOS_BROWSER_NAME = /CriOS/i.test(navigator.userAgent) ? 'Chrome'
  : /FxiOS/i.test(navigator.userAgent) ? 'Firefox'
  : /EdgiOS/i.test(navigator.userAgent) ? 'Edge'
  : /GSA\//i.test(navigator.userAgent) ? 'Google App' : '其他瀏覽器';

/** iOS 26 以後 Safari 的分享改到右下角「⋯」裡（UA 的 OS 版本凍結在 18，要看 Version/26） */
const SAFARI_NEW = (() => {
  const ua = navigator.userAgent;
  const v = ua.match(/Version\/(\d+)/);
  const os = ua.match(/OS (\d+)_/);
  return (v ? Number(v[1]) >= 26 : false) || (os ? Number(os[1]) >= 26 : false);
})();

/** iPhone：直接用 Safari 打開這個網址（iOS 17 以上大多可用） */
function safariUrl() {
  return `x-safari-${window.location.origin}${window.location.pathname}`;
}

/** LINE：網址加 openExternalBrowser=1，用手機預設瀏覽器打開 */
function lineExternalUrl() {
  const u = new URL(window.location.href);
  u.searchParams.set('openExternalBrowser', '1');
  return u.toString();
}

/** 安卓：直接用 Chrome 打開這個網址 */
function chromeIntentUrl() {
  const { host, pathname, search } = window.location;
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;end`;
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="gate-step">
      <span className="gate-num">{n}</span>
      <div>{children}</div>
    </div>
  );
}

export default function NotifyGate({ uid, profile, state, onState }: {
  uid: string;
  profile: Profile;
  state: PushState;
  onState: (s: PushState) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [done, setDone] = useState(false);
  const [stuck, setStuck] = useState(false); // 開啟失敗或等太久：讓人可以先跳過，不要永遠卡在這一頁
  const os = platform();

  // 從手機設定改完回來時，自動再檢查一次
  useEffect(() => {
    const recheck = () => document.visibilityState === 'visible' && pushState().then(onState);
    document.addEventListener('visibilitychange', recheck);
    return () => document.removeEventListener('visibilitychange', recheck);
  }, [onState]);

  async function turnOn() {
    setBusy(true);
    setErr('');
    const slow = setTimeout(() => setStuck(true), 10_000);
    try {
      const s = await withTimeout(enablePush(uid), 25_000);
      if (s === 'on') {
        await updateProfile(uid, {
          reminderOn: true,
          reminderHour: profile.reminderHour ?? DEFAULT_HOUR,
          reminderTz: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ,
        });
        await testNotification().catch(() => {});
        setDone(true);
      } else {
        onState(s);
      }
    } catch (e) {
      setErr(`${friendlyError(e)}。還是不行的話，可以先跳過，之後到「設定」再打開。`);
      setStuck(true);
    } finally {
      clearTimeout(slow);
      setBusy(false);
    }
  }

  const copyLink = () =>
    navigator.clipboard?.writeText(window.location.origin).then(() => setCopied(true)).catch(() => {});

  let title = '';
  let body: React.ReactNode = null;
  let skippable = false;
  let compact = false;

  if (done) {
    title = '設定好了！';
    body = (
      <>
        <p className="gate-lead">剛剛手機應該跳出一則通知。以後每天早上 9 點會提醒你運動，還有每天的活動。</p>
        <button className="btn primary block gate-btn" onClick={() => onState('on')}>開始使用</button>
      </>
    );
  } else if (state === 'in-app') {
    title = os === 'ios' ? '請改用 Safari 打開' : '請改用 Chrome 打開';
    body = os === 'android' ? (
      <>
        <p className="gate-lead">你現在是在 {isLine ? 'LINE' : '其他 App'} 裡面打開的，這裡收不到提醒。</p>
        <a className="btn primary block gate-btn" href={chromeIntentUrl()}>用 Chrome 打開</a>
        <p className="small muted">{isLine ? '按了沒反應的話：點右下方「⋯」→「用預設瀏覽器開啟」。' : '按了沒反應的話：點右上角「⋮」→「用瀏覽器開啟」。'}</p>
      </>
    ) : (
      <>
        <p className="gate-lead">你現在是在 {isLine ? 'LINE' : '其他 App'} 裡面打開的，這裡收不到提醒。</p>
        {isLine && <a className="btn primary block gate-btn" href={lineExternalUrl()}>用 Safari 打開</a>}
        <Step n={1}>{isLine ? '按了沒反應的話：點右下方的「⋯」' : '點右上角（或右下角）的「⋯」或分享圖示'}</Step>
        <Step n={2}>選「用預設瀏覽器開啟」或「用 Safari 開啟」</Step>
        <button className="btn block gate-btn" onClick={copyLink}>{copied ? '已複製網址，貼到 Safari 打開' : '找不到的話：複製網址'}</button>
      </>
    );
  } else if (state === 'ios-browser' && IOS_OTHER) {
    title = '請改用 Safari 打開';
    body = (
      <>
        <p className="gate-lead">你現在用的是 {IOS_BROWSER_NAME}。iPhone 一定要用 <b>Safari</b>（藍色指南針圖示 🧭）才能把 App 放到桌面、收到提醒。</p>
        <a className="btn primary block gate-btn" href={safariUrl()}>用 Safari 打開</a>
        <p className="small muted">按了沒反應的話：</p>
        <Step n={1}>按下面的按鈕複製網址</Step>
        <Step n={2}>回到手機桌面，打開 <b>Safari</b> 🧭</Step>
        <Step n={3}>點上面的網址列，按住 →「貼上並前往」</Step>
        <button className="btn block gate-btn" onClick={copyLink}>{copied ? '已複製網址 ✓' : '複製網址'}</button>
      </>
    );
  } else if (state === 'ios-browser') {
    // 說明放在畫面最上面的小卡片：按分享後，下面跳出來的選單才不會蓋住說明
    compact = true;
    title = '把 App 放到手機桌面';
    body = (
      <ol className="gate-mini">
        <li>
          按「<b>分享</b>」<b className="gate-icon">⬆︎</b>
          <span className="gate-sub">{SAFARI_NEW ? '在右下角「⋯」裡面；有的 iPhone 在最下面中間' : '在最下面中間；有的 iPhone 要先按右下角「⋯」'}</span>
        </li>
        <li>
          往上滑，按「<b>加入主畫面</b>」
          <span className="gate-sub">沒看到就按「更多」或「編輯動作」找</span>
        </li>
        <li>右上角按「<b>加入</b>」或「<b>新增</b>」</li>
        <li>回到手機桌面，點 <b>健運動</b> 圖示打開</li>
      </ol>
    );
  } else if (state === 'denied') {
    title = '通知被關掉了';
    body = (
      <>
        <p className="gate-lead">剛剛按到「不允許」了，沒關係，照下面改回來：</p>
        {os === 'ios' ? (
          <>
            <Step n={1}>打開 iPhone 的「設定」</Step>
            <Step n={2}>點「通知」，找到「健運動」</Step>
            <Step n={3}>打開「允許通知」，再回到這裡</Step>
          </>
        ) : (
          <>
            <Step n={1}>點網址列左邊的小圖示（鎖頭或兩條線）</Step>
            <Step n={2}>點「權限」→「通知」，改成「允許」</Step>
            <Step n={3}>回到這裡，按下面的按鈕</Step>
          </>
        )}
        <button className="btn primary block gate-btn" disabled={busy} onClick={() => pushState().then(onState)}>我改好了，再檢查一次</button>
      </>
    );
  } else if (state === 'ios-old') {
    title = '手機系統需要更新';
    skippable = true;
    body = <p className="gate-lead">iPhone 要 iOS 16.4 以上才收得到提醒。請到「設定 → 一般 → 軟體更新」更新後再打開。</p>;
  } else if (state === 'unsupported') {
    title = os === 'android' ? '請改用 Chrome 打開' : '這個瀏覽器收不到提醒';
    skippable = true;
    body = os === 'android' ? (
      <>
        <p className="gate-lead">這個瀏覽器收不到提醒，請用 Chrome 打開。</p>
        <a className="btn primary block gate-btn" href={chromeIntentUrl()}>用 Chrome 打開</a>
      </>
    ) : (
      <p className="gate-lead">iPhone 請用 Safari 打開，並放到手機桌面。</p>
    );
  } else {
    // off：可以開了
    title = '打開每日提醒';
    body = (
      <>
        <p className="gate-lead">每天早上提醒你運動、記得今天的活動。</p>
        <Step n={1}>按下面的大按鈕</Step>
        <Step n={2}>手機會跳出詢問，請按「<b>允許</b>」</Step>
        <div className="gate-mock" aria-hidden="true">
          <div className="small">「健運動」想要傳送通知</div>
          <div className="gate-mock-row"><span>不允許</span><span className="yes">允許 👈</span></div>
        </div>
        <button className="btn primary block gate-btn" disabled={busy} onClick={turnOn}>{busy ? '設定中…' : '🔔 打開提醒'}</button>
      </>
    );
  }

  if (compact) {
    return (
      <div className="gate gate-compact" role="dialog" aria-modal="true" aria-label={title}>
        <div className="gate-float">
          <div className="gate-float-title">📲 {title}</div>
          {body}
        </div>
        <div className="gate-hint">照上面的步驟做 👆<br />分享按鈕在畫面下面 👇</div>
      </div>
    );
  }

  return (
    <div className="gate" role="dialog" aria-modal="true" aria-label={title}>
      <div className="gate-card">
        <div className="gate-badge">{os === 'ios' ? ' iPhone' : os === 'android' ? '安卓手機' : '手機'}・第一次設定</div>
        <h2 className="gate-title">{title}</h2>
        {body}
        {err && <div className="error">{err}</div>}
        {(skippable || (stuck && !done)) && <button className="btn ghost sm" onClick={() => onState('on')}>先跳過</button>}
      </div>
    </div>
  );
}
