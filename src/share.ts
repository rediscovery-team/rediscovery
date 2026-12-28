// 分享給親友：手機有內建的分享畫面就用內建的；沒有（例如安卓的 LINE 裡面）就開 LINE 的分享畫面；電腦就複製文字
import { platform } from './homeIcon';

export type ShareResult = 'shared' | 'line' | 'copied' | 'cancelled';

export async function shareText(text: string): Promise<ShareResult> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      // 使用者自己關掉分享畫面：不是錯誤，但也不能說「已分享」
      if ((e as Error)?.name === 'AbortError') return 'cancelled';
    }
  }
  if (platform() !== 'other') {
    // LINE 官方的分享網址，只有手機能用：https://developers.line.biz/en/docs/line-login/using-line-url-scheme/
    const url = `https://line.me/R/share?text=${encodeURIComponent(text)}`;
    if (!window.open(url, '_blank')) location.href = url;
    return 'line';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
