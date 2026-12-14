import { useEffect, useState } from 'react';
import {
  HOME_ICONS, applyHomeIcon, canPromptInstall, currentHomeIcon, iconUrl, isStandalone,
  onInstallAvailable, platform, promptInstall, type HomeIconId,
} from '../homeIcon';

export default function HomeIconPicker({ onPicked, initial }: { onPicked?: (id: HomeIconId) => void; initial?: string }) {
  const [picked, setPicked] = useState<HomeIconId>(
    HOME_ICONS.some((i) => i.id === initial) ? (initial as HomeIconId) : currentHomeIcon(),
  );
  const [canInstall, setCanInstall] = useState(canPromptInstall());
  const [done, setDone] = useState(false);
  const standalone = isStandalone();
  const os = platform();

  useEffect(() => onInstallAvailable(() => setCanInstall(true)), []);

  function pick(id: HomeIconId) {
    setPicked(id);
    applyHomeIcon(id);
    onPicked?.(id);
  }

  return (
    <div className="stack">
      <div className="small muted">選一個角色：它會是你在遊戲裡的頭像，也是加入手機主畫面時的圖示（「系統」只換主畫面圖示）。</div>
      <div className="icon-grid">
        {HOME_ICONS.map((i) => (
          <button
            key={i.id}
            className={`icon-pick ${picked === i.id ? 'on' : ''}`}
            onClick={() => pick(i.id)}
            aria-label={`主畫面圖示：${i.name}`}
            aria-pressed={picked === i.id}
          >
            <img src={iconUrl(i.id)} alt="" width={56} height={56} />
            <span>{i.name}</span>
          </button>
        ))}
      </div>

      {standalone && (
        <div className="sys small" style={{ padding: 12, lineHeight: 1.7 }}>
          你現在是從主畫面開啟的。手機不允許 App 自己更換已經放上主畫面的圖示，
          要換成新圖示，請先把主畫面上的 Rediscovery <b>刪除</b>，再用瀏覽器打開
          <b> rediscovery.web.app </b>重新加入一次（資料不會不見）。
        </div>
      )}

      {!standalone && canInstall && (
        <button
          className="btn primary block"
          onClick={async () => { if (await promptInstall()) setDone(true); setCanInstall(canPromptInstall()); }}
        >
          加入主畫面
        </button>
      )}
      {done && <div className="small" style={{ color: 'var(--ok)' }}>已加入主畫面！</div>}

      {!standalone && !canInstall && (
        <div className="small" style={{ lineHeight: 1.8 }}>
          <b>加入主畫面的方法</b>
          {os === 'ios' ? (
            <ol style={{ margin: '6px 0 0', paddingLeft: 20 }}>
              <li>用 <b>Safari</b> 開啟這個網頁</li>
              <li>點下方的「分享」按鈕（方框加向上箭頭；新版 iPhone 先按右下角「⋯」再按「分享」）</li>
              <li>選「加入主畫面」，再按「新增」</li>
            </ol>
          ) : os === 'android' ? (
            <ol style={{ margin: '6px 0 0', paddingLeft: 20 }}>
              <li>用 <b>Chrome</b> 開啟這個網頁</li>
              <li>點右上角「⋮」</li>
              <li>選「加到主畫面」或「安裝應用程式」</li>
            </ol>
          ) : (
            <div className="muted">請用手機的 Safari（iPhone）或 Chrome（Android）開啟 rediscovery.web.app。</div>
          )}
          <div className="muted" style={{ marginTop: 6 }}>如果之前已經加過，請先把舊的刪掉再加，才會換成新圖示。</div>
          <a href="/guide.html" target="_blank" rel="noopener">看圖解教學 ›</a>
        </div>
      )}
    </div>
  );
}
