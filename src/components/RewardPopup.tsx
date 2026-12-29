import { useEffect } from 'react';
import { isElder } from '../elder';
import { feedback } from '../touch';
import { ATTRS, ATTR_LABEL, levelInfo } from '../game';
import type { Reward } from '../store';
import { Modal } from './ui';
import RankUp from './RankUp';

export default function RewardPopup({ title, reward, onClose, note }: { title: string; reward: Reward; onClose: () => void; note?: string }) {
  const before = levelInfo(reward.xpBefore).level;
  const after = levelInfo(reward.xpAfter).level;
  useEffect(() => { if (reward.xp > 0) feedback(after > before ? 'levelup' : 'reward'); }, []);
  const gains = ATTRS.filter((a) => (reward.statGains[a] ?? 0) > 0);
  return (
    <Modal onClose={onClose}>
      <div className="stack" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{title}</div>
        {reward.xp > 0 ? (
          <>
            <div>
              <div className="muted small">獲得的{isElder() ? '活力值' : ' XP'}</div>
              <div className="big-xp glow-text">+{reward.xp}</div>
            </div>
            {after > before && <div className="levelup">{isElder() ? `升級了！等級 ${before} → ${after}` : `LEVEL UP!　Lv.${before} → Lv.${after}`}</div>}
            {!isElder() && <RankUp before={before} after={after} />}
            {gains.length > 0 && (
              <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 14 }}>
                {gains.map((a) => (
                  <span key={a} style={{ color: ATTR_LABEL[a].color }}>
                    {ATTR_LABEL[a].full} <b className="num">+{reward.statGains[a]}</b>
                  </span>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="muted small">紀錄已儲存（今天的獎勵已經領過了）。</div>
        )}
        {note && <div className="small muted">{note}</div>}
        <button className="btn primary block" onClick={onClose}>確認</button>
      </div>
    </Modal>
  );
}
