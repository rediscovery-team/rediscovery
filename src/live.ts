// 會跟著時間、網路變動的狀態
import { useEffect, useState } from 'react';
import { todayKey } from './game';

/** 手機當地的今天。App 開著跨過半夜、或隔天早上從背景叫回來，都會自動換成新的一天 */
export function useToday(): string {
  const [today, setToday] = useState(() => todayKey());
  useEffect(() => {
    const check = () => setToday(todayKey());
    check();
    const t = setInterval(check, 20_000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    window.addEventListener('pageshow', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  return today;
}

/** 手機現在有沒有網路 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const check = () => setOnline(navigator.onLine !== false);
    check();
    window.addEventListener('online', check);
    window.addEventListener('offline', check);
    return () => {
      window.removeEventListener('online', check);
      window.removeEventListener('offline', check);
    };
  }, []);
  return online;
}
