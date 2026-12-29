import { useState } from 'react';
import type { Quest } from '../game';
import { fmt, stepFor } from '../data';
import { Modal } from './ui';

interface Props {
  quest: Quest;
  current: number;
  onClose: () => void;
  /** finish = true 表示「今天就到這裡」 */
  onSave: (total: number, finish: boolean) => void;
  /** 記錯了：把今天記的清掉，重新記 */
  onReset: () => void;
}

export default function QuantitySheet({ quest, current, onClose, onSave, onReset }: Props) {
  const target = quest.target ?? 1;
  const step = stepFor(quest.target, quest.unit);
  const remaining = Math.max(step, step === 1 ? Math.ceil(target - current) : target - current);
  const [amount, setAmount] = useState(remaining);
  const total = Math.round((current + amount) * 100) / 100;

  return (
    <Modal sheet onClose={onClose} title="記錄進度">
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 700 }}>{quest.title}：這次完成多少？</div>
        <div className="stepper">
          <button onClick={() => setAmount((a) => Math.max(step, Math.round((a - step) * 100) / 100))} data-sfx="down" aria-label="減少">−</button>
          <div className="val">{fmt(amount)}<span style={{ fontSize: 16, marginLeft: 4 }}>{quest.unit}</span></div>
          <button onClick={() => setAmount((a) => Math.round((a + step) * 100) / 100)} data-sfx="up" aria-label="增加">+</button>
        </div>
        <div className="muted">
          累計：<span className="num">{fmt(total)} / {fmt(target)} {quest.unit}</span>
          {total >= target && <span style={{ color: 'var(--ok)', marginLeft: 8 }}>達標！</span>}
        </div>
        <div className="stack" style={{ marginTop: 18 }}>
          <button className="btn primary block" data-sfx="none" onClick={() => onSave(total, total >= target)}>
            {total >= target ? '完成' : '記錄，稍後繼續'}
          </button>
          {total < target && (
            <button className="btn block" data-sfx="none" onClick={() => onSave(total, true)}>
              ☾ 今天就到這裡（部分完成）
            </button>
          )}
          {current > 0 && (
            <button className="btn ghost block" data-sfx="none" onClick={onReset}>
              記錯了，重新記（已經記的 {fmt(current)} {quest.unit}會清掉）
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
