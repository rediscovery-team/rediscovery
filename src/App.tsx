import { useEffect, useState } from 'react';
import { useAuthUser, useProfile } from './store';
import Login from './screens/Login';
import Awakening from './screens/Awakening';
import Home from './screens/Home';

/** 等太久還沒好：告訴使用者是網路的問題，並給一個按鈕重新整理，不要一直停在「讀取中」 */
const SLOW_MS = 8000;

function Loading({ text = '準備中', failed = false }: { text?: string; failed?: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="center">
      <div className="sys stack" style={{ minWidth: 240, textAlign: 'center' }} role="status">
        <div className="sys-title">健運動</div>
        {failed ? <div style={{ fontWeight: 700 }}>資料讀取失敗</div> : <div className="glow-text">{text}…</div>}
        {(slow || failed) && (
          <>
            <div className="muted" style={{ lineHeight: 1.7 }}>網路比較慢，或現在沒有網路。<br />您的紀錄都還在，請檢查網路後再試一次。</div>
            <button className="btn primary block" onClick={() => location.reload()}>重新整理</button>
          </>
        )}
      </div>
    </div>
  );
}

function Player({ uid }: { uid: string }) {
  const { profile, failed } = useProfile(uid);
  if (profile === undefined) return <Loading text="讀取您的資料" failed={failed} />;
  if (!profile || !profile.onboarded) return <Awakening uid={uid} />;
  return <Home uid={uid} profile={profile} />;
}

export default function App() {
  const user = useAuthUser();
  if (user === undefined) return <Loading />;
  if (!user) return <Login />;
  return <Player key={user.uid} uid={user.uid} />;
}
