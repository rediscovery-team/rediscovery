import { isElder } from '../elder';
import { ATTRS, ATTR_LABEL, levelInfo, rankOf, weekDates, ALL_CLEAR_BONUS } from '../game';
import type { SettleOutcome } from '../store';
import type { ShareResult } from '../share';
import { Modal } from './ui';
import { useState } from 'react';
import RankUp from './RankUp';

const WEEKDAY = ['一', '二', '三', '四', '五', '六', '日'];

export default function SettlePopup({ result, date, onClose, onShare }: { result: SettleOutcome; date: string; onClose: () => void; onShare?: () => Promise<ShareResult> }) {
  const [shared, setShared] = useState<ShareResult | 'idle' | 'busy' | 'fail'>('idle');
  const before = levelInfo(result.xpBefore).level;
  const after = levelInfo(result.xpAfter).level;
  const rankUp = rankOf(after) !== rankOf(before);
  const gains = ATTRS.filter((a) => (result.statGains[a] ?? 0) > 0);
  const active = new Set(result.activeDates);
  const elder = isElder();

  return (
    <Modal onClose={onClose} title={elder ? '昨天的紀錄' : '昨日結算'}>
      <div className="stack" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>
          {elder ? (result.allClear ? '昨天的活動全部做完了，真棒！' : result.xp > 0 ? '辛苦了，昨天做得很好！' : '昨天休息了一天') : result.allClear ? '昨天的任務全部完成。' : '昨天的任務已結算。'}
        </div>
        <div>
          <div className="muted small">昨天獲得的{elder ? '活力值' : ' XP'}</div>
          <div className="big-xp glow-text">+{result.xp}</div>
          {result.allClear && <div className="small" style={{ color: 'var(--gold)' }}>{elder ? '包含全部做完的加分' : '含全數完成獎勵'} +{ALL_CLEAR_BONUS}</div>}
        </div>

        {after > before && (
          <div className="levelup">{elder ? `升級了！等級 ${before} → ${after}` : `LEVEL UP!　Lv.${before} → Lv.${after}`}</div>
        )}
        {rankUp && !elder && <RankUp before={before} after={after} />}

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
            <b>{elder ? '這個星期' : '本週打卡'}</b>
            <span className="muted small">連續 <span className="num" style={{ color: 'var(--hot, #fdba74)' }}>{result.dayStreak}</span> 天</span>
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

        {result.crystals > 0 && !elder && <div className="small">魔晶石 <b className="num glow-text">+{result.crystals}</b>（可以到商店兌換）</div>}
        {result.xp === 0 && <div className="muted small">{elder ? '休息一天也沒關係，今天再一起動一動。' : '昨天沒有完成任務。今天，系統會再給你一次機會。'}</div>}
        <button className="btn primary block" onClick={onClose}>確認</button>
        {onShare && result.xp > 0 && (
          <button
            className="btn ghost block"
            disabled={shared === 'busy'}
            onClick={() => { setShared('busy'); onShare().then(setShared, () => setShared('fail')); }}
          >
            {shared === 'shared' ? '分享好了 ✓（再分享一次）' : shared === 'copied' ? '已複製文字，貼給親友就可以了 ✓' : shared === 'fail' ? '分享失敗，再試一次' : '分享給親友'}
          </button>
        )}
      </div>
    </Modal>
  );
}
