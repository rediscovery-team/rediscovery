// 英雄榜長條圖（KJ 2026-12-28：照 LINE 官方帳號原本 Notion 英雄榜的本月長條圖做）
// 一人一條，由高到低；顏色分運動／放鬆／週挑戰，上面是總分。人多時左右滑。詳細數字在下面的名單。
import { MOVE_KINDS, MOVE_KIND_LABEL, type MoveKind, type MovesBy } from '../moves';

export interface HeroBar { id: string; name: string; score: number; by: Partial<MovesBy> | undefined; me: boolean }

const HEIGHT = 200; // 最高那一條的高度（px）

/** kinds：這個月有算分的項目（2026 年 12 月沒有週挑戰） */
export default function HeroChart({ bars, kinds = MOVE_KINDS }: { bars: HeroBar[]; kinds?: MoveKind[] }) {
  const max = Math.max(1, ...bars.map((b) => b.score));
  return (
    <div className="hero-chart">
      <div className="hero-legend">
        {kinds.map((k) => <span key={k}><i className={`hero-${k}`} />{MOVE_KIND_LABEL[k]}</span>)}
      </div>
      <div className="hero-scroll" tabIndex={0} role="group" aria-label="英雄榜長條圖，可以左右滑">
        {bars.map((b) => {
          const label = `${b.name}：${b.score} 分（${kinds.map((k) => `${MOVE_KIND_LABEL[k]} ${b.by?.[k] ?? 0}`).join('、')}）`;
          return (
            <div key={b.id} className={`hero-col ${b.me ? 'me' : ''}`} role="img" aria-label={label} title={label}>
              <div className="hero-plot" style={{ height: HEIGHT + 30 }}>
                <div className="num hero-score">{b.score}</div>
                <div className="hero-bar">
                  {[...kinds].reverse().map((k) => {
                    const n = b.by?.[k] ?? 0;
                    return n > 0 ? <div key={k} className={`hero-${k}`} style={{ height: (n / max) * HEIGHT }} /> : null;
                  })}
                </div>
              </div>
              <div className="hero-name">{b.me ? '你' : b.name}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
