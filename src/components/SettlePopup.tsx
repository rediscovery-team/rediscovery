import { ATTRS, ATTR_LABEL, levelInfo, rankOf, weekDates, ALL_CLEAR_BONUS } from '../game';
import type { SettleOutcome } from '../store';
import { Modal } from './ui';
import { useState } from 'react';
import RankUp from './RankUp';

const WEEKDAY = ['一', '二', '三', '四', '五', '六', '日'];

export default function SettlePopup({ result, date, onClose, onShare }: { result: SettleOutcome; date: string; onClose: () => void; onShare?: () => Promise<unknown> }) {
  const [shared, setShared] = useState<'idle' | 'busy' | 'done' | 'fail'>('idle');
  const before = levelInfo(result.xpBefore).level;
  const after = levelInfo(result.xpAfter).level;
  const rankUp = rankOf(after) !== rankOf(before);
  const gains = ATTRS.filter((a) => (result.statGains[a] ?? 0) > 0);
  const active = new Set(result.activeDates);

  return (
    <Modal onClose={onClose} title="系統通知">
      <div className="stack" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>
          {result.allClear ? '每日任務全部完成。' : '今日任務已結算。'}
        </div>
        <div>
          <div className="muted small">獲得的 XP</div>
          <div className="big-xp glow-text">+{result.xp}</div>
          {result.allClear && <div className="small" style={{ color: 'var(--gold)' }}>含全數完成獎勵 +{ALL_CLEAR_BONUS}</div>}
        </div>

        {after > before && (
          <div className="levelup">LEVEL UP!　Lv.{before} → Lv.{after}</div>
        )}
        {rankUp && <RankUp before={before} after={after} />}

        {gains.length > 0 && (
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 14 }}>
            {gains.map((a) => (
              <span key={a} style={{ color: ATTR_LABEL[a].color }}>
                {ATTR_LABEL[a].full} <b className="num">+{result.statGains[a]}</b>
              </span>
            ))}
          </div>
        )}

        <div className="sys" style={{ padding: 14 }}>
          <div className="row between">
            <b>本週打卡</b>
            <span className="muted small">連續 <span className="num" style={{ color: '#fdba74' }}>{result.dayStreak}</span> 天</span>
          </div>
          <div className="week">
            {weekDates(date).map((d, i) => (
              <div key={d}>
                <div className="d">{WEEKDAY[i]}</div>
                <div className={`flame ${active.has(d) ? 'on' : ''}`}>🔥</div>
              </div>
            ))}
          </div>
        </div>

        {result.crystals > 0 && <div className="small">魔晶石 <b className="num glow-text">+{result.crystals}</b>（可以到商店兌換）</div>}
        {result.penaltyLoss > 0 && <div className="small" style={{ color: 'var(--danger)' }}>懲罰任務沒有完成：−{result.penaltyLoss} XP</div>}
        {result.nextPenalty && (
          <div className="sys penalty small" style={{ padding: 12, textAlign: 'left' }}>
            今天完成度低於 50%，明天會出現懲罰任務：<b>{result.nextPenalty.task}</b>
          </div>
        )}
        {result.xp === 0 && <div className="muted small">今天沒有完成任務。明天，系統會再給你一次機會。</div>}
        <button className="btn primary block" onClick={onClose}>確認</button>
        {onShare && result.xp > 0 && (
          <button
            className="btn ghost block"
            disabled={shared === 'busy' || shared === 'done'}
            onClick={() => { setShared('busy'); onShare().then(() => setShared('done'), () => setShared('fail')); }}
          >
            {shared === 'done' ? '已分享到動態' : shared === 'fail' ? '分享失敗，再試一次' : '分享到動態'}
          </button>
        )}
      </div>
    </Modal>
  );
}
