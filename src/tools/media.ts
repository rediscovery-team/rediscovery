// 日記的照片與語音：壓縮成小檔案後存在 Firestore（不需要另開 Storage）

const MAX_PHOTO_BYTES = 450_000;
export const VOICE_SECONDS = 30;

function dataUrlBytes(url: string) {
  return Math.ceil(((url.length - url.indexOf(',') - 1) * 3) / 4);
}

/** 縮小並壓縮照片，回傳 JPEG data URL（約 450KB 以內） */
export async function compressPhoto(file: File): Promise<string> {
  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error('無法讀取這張照片'));
      i.src = src;
    });
    let edge = 1280;
    let quality = 0.78;
    for (let tries = 0; tries < 6; tries++) {
      const scale = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
      const url = canvas.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(url) <= MAX_PHOTO_BYTES) return url;
      edge = Math.round(edge * 0.8);
      quality = Math.max(0.5, quality - 0.08);
    }
    throw new Error('照片太大，請換一張');
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function canRecord(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

function pickMime(): string | undefined {
  const list = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/aac'];
  return list.find((m) => (MediaRecorder as unknown as { isTypeSupported?: (t: string) => boolean }).isTypeSupported?.(m));
}

export interface Recording {
  stop: () => void;
  done: Promise<string>; // data URL
}

/** 開始錄音，最長 30 秒；呼叫 stop() 或時間到會結束 */
export async function startRecording(onTick: (sec: number) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = pickMime();
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 48_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const started = Date.now();
  const timer = window.setInterval(() => {
    const sec = Math.floor((Date.now() - started) / 1000);
    onTick(sec);
    if (sec >= VOICE_SECONDS && rec.state === 'recording') rec.stop();
  }, 250);
  const done = new Promise<string>((ok, fail) => {
    rec.onstop = () => {
      window.clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/mp4' });
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = () => fail(new Error('錄音儲存失敗'));
      r.readAsDataURL(blob);
    };
  });
  rec.start(1000);
  return { stop: () => rec.state === 'recording' && rec.stop(), done };
}
