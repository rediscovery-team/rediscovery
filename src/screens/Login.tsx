import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signInWithRedirect,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { currentStyle } from '../theme';
import { IS_DAILYTEN } from '../site';
import { lineLogin, lineSignInIfReady, signedOut } from '../line';
import { isOffline } from '../net';

const ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'Email 或密碼不正確',
  'auth/wrong-password': 'Email 或密碼不正確',
  'auth/user-not-found': 'Email 或密碼不正確。還沒有帳號的話，請按下面的「註冊」',
  'auth/missing-password': '請輸入密碼',
  'auth/user-disabled': '這個帳號已經停用，請聯絡工作人員',
  'auth/invalid-email': 'Email 格式不正確',
  'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入',
  'auth/weak-password': '密碼至少要 6 個字元',
  'auth/too-many-requests': '嘗試太多次了，請稍後再試',
  'auth/popup-closed-by-user': '登入視窗被關閉了',
  'auth/cancelled-popup-request': '登入視窗被關閉了',
  'auth/unauthorized-domain': '這個網址還沒加入 Firebase 允許的網域',
};

const OFFLINE = '網路連不上，請檢查網路後再試一次';

function message(e: unknown) {
  const code = (e as { code?: string })?.code ?? '';
  if (ERRORS[code]) return ERRORS[code];
  if (isOffline(e)) return OFFLINE;
  return `發生錯誤，請再試一次（${code || '未知錯誤'}）`;
}

// LINE、Facebook、Instagram 等 App 內建瀏覽器，Google 不允許在裡面登入
const IN_APP = /Line\/|FBAN|FBAV|Instagram|Messenger|MicroMessenger|; wv\)/i.test(navigator.userAgent);
const IN_LINE = /Line\//i.test(navigator.userAgent);
/** LINE 支援網址加 openExternalBrowser=1，直接用手機預設瀏覽器打開 */
function lineExternalUrl() {
  const u = new URL(window.location.href);
  u.searchParams.set('openExternalBrowser', '1');
  return u.toString();
}

export default function Login() {
  return IS_DAILYTEN ? <LineLoginScreen /> : <DefaultLogin />;
}

/** dailyten.web.app：只用 LINE 登入（LINE MINI App 裡打開會自動登入） */
function LineLoginScreen() {
  const [busy, setBusy] = useState(() => !signedOut.get()); // 剛登出就停在這一頁，不要又自動登入
  const [error, setError] = useState('');

  useEffect(() => {
    if (signedOut.get()) return;
    lineSignInIfReady()
      .catch((e) => setError(lineMessage(e)))
      .finally(() => setBusy(false));
  }, []);

  async function start() {
    setBusy(true);
    setError('');
    signedOut.set(false);
    try {
      // LINE 已經登入的話（在 LINE 裡打開、或剛剛只是連線失敗），直接再試一次就好，不用再跳一次 LINE 登入頁
      if (await lineSignInIfReady()) return;
      await lineLogin();
    } catch (e) {
      setError(lineMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="center">
      <div className="stack" style={{ width: 'min(400px, 100%)' }}>
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div className="num glow-text" style={{ fontSize: 30, fontWeight: 800, letterSpacing: '0.18em' }}>健運動</div>
          <div className="muted" style={{ marginTop: 6 }}>每天動一動，身體好、心情好</div>
        </div>
        <div className="sys stack">
          <div className="sys-title">歡迎</div>
          <div style={{ lineHeight: 1.7 }}>每天幾個簡單的小活動，身體好、心情好。<br />用 LINE 登入就可以開始。</div>
          {error && <div className="error" style={{ lineHeight: 1.6 }}>{error}</div>}
          <button className="btn primary block line-btn" disabled={busy} onClick={start}>
            {busy ? '登入中…' : '用 LINE 登入'}
          </button>
          <div className="row small" style={{ justifyContent: 'center', gap: 16 }}>
            <a href="/about.html">認識 健運動</a>
          </div>
        </div>
      </div>
    </div>
  );
}

function lineMessage(e: unknown) {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'line/no-liff-id') return 'LINE 登入還在設定中，請稍後再試';
  if (code === 'line/reopen') return '請先關掉這個畫面，再從 LINE 打開一次';
  if (isOffline(e)) return OFFLINE;
  if (code.startsWith('functions/')) return 'LINE 登入暫時有問題，請再按一次「用 LINE 登入」';
  return `LINE 登入失敗，請再試一次（${code || (e as Error)?.message || '未知錯誤'}）`;
}

function DefaultLogin() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  // 中二版已拿掉，一律長輩版（Old school）
  const style = currentStyle();

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      // 彈出視窗被擋時，改用整頁跳轉登入
      if ((e as { code?: string })?.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw e;
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(() =>
      mode === 'in'
        ? signInWithEmailAndPassword(auth, email, password)
        : createUserWithEmailAndPassword(auth, email, password),
    );
  }

  return (
    <div className="center">
      <div className="stack" style={{ width: 'min(400px, 100%)' }}>
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <div className="num glow-text" style={{ fontSize: 30, fontWeight: 800, letterSpacing: '0.18em' }}>
            健運動
          </div>
          <div className="muted" style={{ marginTop: 6 }}>{style === 'oldschool' ? '每天動一動，身體好、心情好' : '把人生變成一場升級遊戲'}</div>
        </div>

        <div className="sys stack">
          <div className="sys-title">{style === 'oldschool' ? '歡迎' : '系統通知'}</div>
          {style === 'oldschool' ? (
            <div style={{ lineHeight: 1.7 }}>每天幾個簡單的小活動，身體好、心情好。<br />登入就可以開始。</div>
          ) : (
            <div style={{ lineHeight: 1.7 }}>
              你已獲得成為<b className="glow-text">「玩家」</b>的資格。
              <br />
              登入以接受每日任務。
            </div>
          )}

          {IN_APP && (
            <div className="error" style={{ lineHeight: 1.6 }}>
              {IN_LINE ? (
                <>
                  你正在 LINE 裡面，Google 不允許在這裡登入。
                  <br />
                  請點<b>右下方「⋯」</b>，選「<b>用預設瀏覽器開啟</b>」（iPhone 是 Safari、安卓是 Chrome），或改用下方 Email 登入。
                  <a className="btn primary block" style={{ marginTop: 10 }} href={lineExternalUrl()}>用瀏覽器打開</a>
                </>
              ) : (
                <>
                  你正在 Facebook／Instagram 等 App 的內建瀏覽器裡，Google 不允許在這裡登入。
                  請點右上角「⋯」選「用瀏覽器開啟」（Safari 或 Chrome），或改用下方 Email 登入。
                </>
              )}
            </div>
          )}
          <button className="btn primary block" disabled={busy} onClick={() => run(googleSignIn)}>
            使用 Google 登入
          </button>

          <div className="row muted small" style={{ justifyContent: 'center' }}>— 或使用 Email —</div>

          <form className="stack" onSubmit={submit}>
            <div className="field">
              <label htmlFor="email">EMAIL</label>
              <input id="email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pw">密碼</label>
              <input
                id="pw" className="input" type="password" required minLength={6}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <div className="error">{error}</div>}
            {info && <div className="small" style={{ color: 'var(--ok)' }}>{info}</div>}
            <button className="btn block" disabled={busy} type="submit">
              {mode === 'in' ? '登入' : style === 'oldschool' ? '註冊' : '註冊並覺醒'}
            </button>
          </form>

          <div className="row between small">
            <button className="btn ghost sm" type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
              {mode === 'in' ? '還沒有帳號？註冊' : '已經有帳號？登入'}
            </button>
            {mode === 'in' && (
              <button
                className="btn ghost sm" type="button" disabled={!email || busy}
                onClick={() => run(async () => { await sendPasswordResetEmail(auth, email); setInfo('重設密碼的信已寄出'); })}
              >
                忘記密碼
              </button>
            )}
          </div>
          <div className="row small" style={{ justifyContent: 'center', gap: 16 }}>
            <a href="/about.html">認識 健運動</a>
            <a href="/guide.html">安裝教學</a>
          </div>
        </div>
      </div>
    </div>
  );
}
