import { useState } from 'react';
import { addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import { friendlyError, queued } from '../net';
import { updateProfile } from '../store';
import type { Profile } from '../game';
import { asksSoFar } from '../feedback';
import { Modal } from './ui';

const LABELS = ['', '不太好', '普通', '還不錯', '喜歡', '超喜歡'];

/** 站內回饋：記錄滿 3 天後主動問（按「下次再說」過 4 天再問，最多 3 次），設定裡也可以隨時填 */
export default function Feedback({ uid, profile, onClose }: { uid: string; profile: Profile; onClose: () => void }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function close() {
    await updateProfile(uid, { feedbackAt: Date.now(), feedbackAsks: asksSoFar(profile) + 1 }).catch(() => {});
    onClose();
  }

  async function send() {
    setBusy(true);
    setError('');
    try {
      // 沒網路時會先存在手機裡，連上網路後自動送出，不用一直停在這裡等
      await queued(addDoc(collection(db, 'feedback'), {
        uid,
        rating,
        text: text.trim().slice(0, 1000),
        at: Date.now(),
        ua: navigator.userAgent.slice(0, 200),
      }).then(() => {}));
      await updateProfile(uid, { feedbackAt: Date.now(), feedbackSent: true });
      setDone(true);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={done ? onClose : close} title="想聽聽您的意見">
      {done ? (
        <div className="stack" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 40 }}>🙏</div>
          <div style={{ fontWeight: 700 }}>收到了，謝謝您！</div>
          <div className="small muted">您的意見會讓下一次更新更好用。</div>
          <button className="btn primary block" onClick={onClose}>確認</button>
        </div>
      ) : (
        <div className="stack" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 700 }}>用到現在，您覺得好用嗎？</div>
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
            placeholder="哪裡看不懂、不好按？想要什麼？（可以不寫）" style={{ resize: 'vertical' }}
          />
          {error && <div className="error">{error}</div>}
          <button className="btn primary block" disabled={!rating || busy} onClick={send}>{busy ? '送出中…' : '送出'}</button>
          <button className="btn ghost block" onClick={close}>下次再說</button>
        </div>
      )}
    </Modal>
  );
}
