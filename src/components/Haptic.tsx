// iPhone 沒有給網頁用的震動功能（Vibration API），唯一會震的是系統的原生開關（iOS 17.4 起）。
// 所以在按鈕上面蓋一個看不見的開關：手指按到開關會輕震一下，再照常執行按鈕的動作。
// 其他手機直接顯示原本的按鈕。
import { useState, type MouseEvent, type ReactNode } from 'react';
import { buzzKind, touchPrefs } from '../touch';

interface Props {
  children: ReactNode; // 原本的 <button>，要自己帶同一個 onClick（給鍵盤和旁白用）
  onTap: (e: MouseEvent) => void;
  disabled?: boolean;
  sfx?: string;
}

export default function Haptic({ children, onTap, disabled, sfx }: Props) {
  const [ios] = useState(() => buzzKind() === 'ios');
  if (!ios || !touchPrefs().buzz) return <>{children}</>;
  return (
    <span className="hap">
      {children}
      {!disabled && <input type="checkbox" className="hap-switch" tabIndex={-1} aria-hidden data-sfx={sfx} onClick={onTap} {...{ switch: '' }} />}
    </span>
  );
}
