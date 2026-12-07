import { useAuthUser, useProfile } from './store';
import Login from './screens/Login';
import Awakening from './screens/Awakening';
import Home from './screens/Home';

function Loading({ text = '系統連線中' }: { text?: string }) {
  return (
    <div className="center">
      <div className="sys" style={{ minWidth: 240, textAlign: 'center' }}>
        <div className="sys-title">SYSTEM</div>
        <div className="glow-text">{text}…</div>
      </div>
    </div>
  );
}

function Player({ uid }: { uid: string }) {
  const profile = useProfile(uid);
  if (profile === undefined) return <Loading text="讀取玩家資料" />;
  if (!profile || !profile.onboarded) return <Awakening uid={uid} />;
  return <Home uid={uid} profile={profile} />;
}

export default function App() {
  const user = useAuthUser();
  if (user === undefined) return <Loading />;
  if (!user) return <Login />;
  return <Player key={user.uid} uid={user.uid} />;
}
