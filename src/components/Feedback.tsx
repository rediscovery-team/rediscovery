import { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { updateProfile } from '../store';
import { Modal } from './ui';

const LABELS = ['', '不太好', '普通', '還不錯', '喜歡', '超喜歡'];

/** 站內回饋：結算滿 3 天後主動問一次，設定裡也可以隨時填 */
export default function Feedback({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function close() {
    await updateProfile(uid, { feedbackAt: Date.now() }).catch(() => {});
    onClose();
  }

  async function send() {
    setBusy(true);
    try {
      await addDoc(collection(db, 'feedback'), {
        uid,
        rating,
        text: text.trim().slice(0, 1000),
        at: Date.now(),
        ua: navigator.userAgent.slice(0, 200),
      });
      await updateProfile(uid, { feedbackAt: Date.now() });
      setDone(true);
    } catch {
      alert('送出失敗，請檢查網路後再試一次');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={close} title="系統詢問">
      {done ? (
        <div className="stack" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🙏</div>
          <div style={{ fontWeight: 700 }}>收到了，謝謝你！</div>
          <div className="small muted">你的意見會直接影響下一次更新。</div>
          <button className="btn primary block" onClick={onClose}>確認</button>
        </div>
      ) : (
        <div className="stack" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>你喜歡使用 Rediscovery 嗎？</div>
          <div className="stars" role="radiogroup" aria-label="評分">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} role="radio" aria-checked={rating === n} aria-label={`${n} 顆星`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>
                ★
              </button>
            ))}
          </div>
          <div className="small muted" style={{ minHeight: 18 }}>{LABELS[rating]}</div>
          <textarea
            className="input" rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="哪裡好用？哪裡卡卡的？想要什麼功能？（選填）" style={{ resize: 'vertical' }}
          />
          <button className="btn primary block" disabled={!rating || busy} onClick={send}>送出</button>
          <button className="btn ghost block" onClick={close}>下次再說</button>
        </div>
      )}
    </Modal>
  );
}
