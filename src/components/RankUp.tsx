import { rankOf } from '../game';

/** 段位晉升演出：放射光束＋大字段位 */
export default function RankUp({ before, after }: { before: number; after: number }) {
  const from = rankOf(before);
  const to = rankOf(after);
  if (from === to) return null;
  return (
    <div className="rankup" role="status" aria-label={`獵人等級晉升：${from} 級到 ${to} 級`}>
      <div className="rankup-rays" />
      <div className="rankup-label">[系統] 獵人等級晉升</div>
      <div className="rankup-row">
        <span className="rankup-old">{from}</span>
        <span className="rankup-arrow">→</span>
        <span className="rankup-new">{to}</span>
      </div>
      <div className="small muted">你已成為 {to} 級獵人。</div>
    </div>
  );
}
