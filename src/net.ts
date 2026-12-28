// 網路不穩時的小工具：判斷是不是連不到、等太久就放棄、把錯誤換成看得懂的話

/** 沒有網路，或錯誤是「連不到伺服器」 */
export function isOffline(e?: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (!e) return false;
  const { code = '', message = '' } = e as { code?: string; message?: string };
  return /(^|\/)(unavailable|deadline-exceeded|network-request-failed)$/.test(code)
    || /offline|network|failed to fetch|load failed/i.test(message);
}

/** 等太久就當作連不到：網路很慢時 Firestore 會一直重試，畫面會卡住 */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(Object.assign(new Error('等太久沒有回應'), { code: 'unavailable' })), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/**
 * Firestore 的一般寫入在沒網路時會先存在手機、連上線再送出，但 promise 要到送出才完成。
 * 最多等 3 秒，畫面才不會一直停在「儲存中」；被拒絕（權限、格式不對）還是會丟出錯誤。
 */
export function queued(p: Promise<void>): Promise<void> {
  return Promise.race([p, new Promise<void>((r) => setTimeout(r, isOffline() ? 0 : 3000))]);
}

/** 給使用者看的錯誤：我們自己寫的中文照樣顯示，套件丟出來的英文換成一句看得懂的話 */
export function friendlyError(e: unknown): string {
  if (isOffline(e)) return '網路連不上，請檢查網路後再試一次';
  const message = (e as Error)?.message ?? '';
  return /[\u4e00-\u9fff]/.test(message) ? message : '沒有成功，請再試一次';
}
