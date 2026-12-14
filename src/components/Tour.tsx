import { useState } from 'react';
import { Modal } from './ui';

const STEPS = [
  { icon: '◈', title: '歡迎，獵人', body: '系統已為你啟動。接下來 66 天，每天完成任務、累積經驗值，把自己升級。這份導覽只要 30 秒。' },
  { icon: '⚔', title: '每日任務', body: '按右邊的 ✓ 完成任務；數量型任務（例如喝水 2 升）可以一點一點記錄。往右滑也能完成，往左滑會出現「部分完成／跳過」。' },
  { icon: '✦', title: '打勾就拿 XP', body: '完成任務打勾的當下就拿到 XP 和屬性點，取消打勾會收回；全部完成再加 50 XP。每天 24:00 系統自動結算紀錄。' },
  { icon: '▲', title: '升級與段位', body: '五大屬性：自信、專注、紀律、力量、智慧。累積 XP 會升級，等級到了會晉升獵人段位 E → D → C → B → A → S。' },
  { icon: '▦', title: '洞察與工具', body: '「洞察」看完成率與 66 天旅程章節；「工具」有鍛煉追蹤、專注計時器、日記，用完會自動幫對應的任務打勾。' },
  { icon: '⛉', title: '成就', body: '「賽季」分頁裡有 23 個成就，解鎖可以拿額外 XP。看完這份導覽，你就會解鎖第一個。' },
  { icon: '⚙', title: '設定', body: '右上角 ⚙ 可以換角色形象、主題色，開啟每日提醒推播。iPhone 記得先「加入主畫面」再開提醒。' },
];

export default function Tour({ onDone, steps = STEPS }: { onDone: () => void; steps?: { icon: string; title: string; body: string }[] }) {
  const [i, setI] = useState(0);
  const s = steps[i];
  const last = i === steps.length - 1;
  return (
    <Modal onClose={onDone} title={`${steps === STEPS ? '系統導覽' : '使用說明'} ${i + 1} / ${steps.length}`}>
      <div className="stack tour" style={{ textAlign: 'center' }}>
        <div className="tour-icon" key={i}>{s.icon}</div>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{s.title}</div>
        <div className="muted" style={{ lineHeight: 1.8, textAlign: 'left' }}>{s.body}</div>
        <div className="tour-dots" aria-hidden="true">
          {steps.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {i > 0 ? <button className="btn ghost grow" onClick={() => setI(i - 1)}>上一步</button> : <button className="btn ghost grow" onClick={onDone}>略過</button>}
          <button className="btn primary grow" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? (steps === STEPS ? '開始冒險' : '開始使用') : '下一步'}</button>
        </div>
      </div>
    </Modal>
  );
}
