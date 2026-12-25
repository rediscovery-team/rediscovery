import { useState } from 'react';
import type { Quest } from '../game';
import { fmt, stepFor } from '../data';
import { w } from '../elder';
import { Modal } from './ui';

interface Props {
  quest: Quest;
  current: number;
  onClose: () => void;
  /** finish = true 表示「今天就到這裡」 */
  onSave: (total: number, finish: boolean) => void;
}

export default function QuantitySheet({ quest, current, onClose, onSave }: Props) {
  const target = quest.target ?? 1;
  const step = stepFor(quest.target, quest.unit);
  const remaining = Math.max(step, step === 1 ? Math.ceil(target - current) : target - current);
  const [amount, setAmount] = useState(remaining);
  const total = Math.round((current + amount) * 100) / 100;

  return (
    <Modal sheet onClose={onClose} title={w('記錄進度', '記下來')}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{quest.title}{w('：這次完成多少？', '：這次做了多少？')}</div>
        <div className="stepper">
          <button onClick={() => setAmount((a) => Math.max(step, Math.round((a - step) * 100) / 100))} aria-label="減少">−</button>
          <div className="val">{fmt(amount)}<span style={{ fontSize: 16, marginLeft: 4 }}>{quest.unit}</span></div>
          <button onClick={() => setAmount((a) => Math.round((a + step) * 100) / 100)} aria-label="增加">+</button>
        </div>
        <div className="muted">
          {w('累計', '今天總共')}：<span className="num">{fmt(total)} / {fmt(target)} {quest.unit}</span>
          {total >= target && <span style={{ color: 'var(--ok)', marginLeft: 8 }}>{w('達標！', '做到了！')}</span>}
        </div>
        <div className="stack" style={{ marginTop: 18 }}>
          <button className="btn primary block" onClick={() => onSave(total, total >= target)}>
            {total >= target ? w('完成任務', '做完了') : w('記錄，稍後繼續', '先記下來，等一下再做')}
          </button>
          {total < target && (
            <button className="btn block" onClick={() => onSave(total, true)}>
              {w('☾ 今天就到這裡（部分完成）', '今天先做到這裡')}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
