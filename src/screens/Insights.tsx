import { useMemo, useState } from 'react';
import { ATTRS, ATTR_LABEL, CHALLENGE_DAYS, todayKey, type Profile, type Quest } from '../game';
import { CHAPTERS, bars, challengeProgress, habitRates, rangeDates, summary, type Range } from '../insights';
import { useDays } from '../store';

const pct = (r: number) => `${Math.round(r * 100)}%`;

export default function Insights({ uid, profile, quests }: { uid: string; profile: Profile; quests: Quest[] }) {
  const days = useDays(uid);
  const [range, setRange] = useState<Range>('all');
  const today = todayKey();
  const start = profile.challengeStart;
  const qmap = useMemo(() => Object.fromEntries(quests.map((q) => [q.id, q])), [quests]);

  const prog = challengeProgress(start, today);
  const next = CHAPTERS[prog.chapter + 1];

  if (!days) return <div className="empty" style={{ marginTop: 24 }}>讀取中…</div>;

  const chart = bars(range, start, today, days, qmap);
  const s = summary(rangeDates(range, start, today), days, qmap);
  const habits = habitRates(quests, days, start, today);
  const avgHabit = habits.length ? habits.reduce((a, h) => a + h.rate, 0) / habits.length : 0;
  const statScale = Math.max(20, ...ATTRS.map((a) => profile.stats[a]));

  return (
    <div className="stack" style={{ marginTop: 18, gap: 16 }}>
      {/* 旅程 */}
      <section className="sys">
        <div className="sys-title">前方旅程</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div className="day-big">第 <span className="num">{prog.day}</span> 天<small className="num">/ {CHALLENGE_DAYS}</small></div>
          <div className="small muted">還剩 <span className="num">{prog.remaining}</span> 天</div>
        </div>
        <div className="quest-progress" style={{ height: 6, marginTop: 12 }}>
          <i style={{ width: `${(prog.day / CHALLENGE_DAYS) * 100}%` }} />
        </div>
        <div className="chapters">
          {CHAPTERS.map((c, i) => (
            <span key={c.name} className={`chapter ${i < prog.chapter ? 'past' : i === prog.chapter ? 'now' : ''}`}>
              {i === prog.chapter ? '▸ ' : ''}{c.name}
            </span>
          ))}
        </div>
        <div className="small muted">
          {next ? <>距離「{next.name}」還有 <span className="num">{next.from - prog.day}</span> 天</> : '已抵達最終章「傳奇」'}
        </div>
      </section>

      {/* 數字概覽 */}
      <section className="sys">
        <div className="row between">
          <div className="sys-title" style={{ marginBottom: 0 }}>數字概覽</div>
          <div className="seg" style={{ width: 168 }}>
            {(['week', 'month', 'all'] as Range[]).map((r) => (
              <button key={r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>
                {r === 'week' ? '週' : r === 'month' ? '月' : '全部'}
              </button>
            ))}
          </div>
        </div>
        <div className="small muted" style={{ marginTop: 14 }}>{range === 'week' ? '每日完成率' : '每週完成率'}</div>
        <div className="chart" role="img" aria-label="完成率長條圖">
          <div className="avg-line" style={{ bottom: `${s.rate * 100}%` }}><span>平均 {pct(s.rate)}</span></div>
          {chart.map((b) => (
            <div className="bar-col" key={b.label}>
              <div className="bar-track">
                {b.rate !== null && <div className="bar-fill" style={{ height: `${Math.max(3, b.rate * 100)}%` }} title={pct(b.rate)} />}
              </div>
              <div className="bar-label">{b.label}</div>
            </div>
          ))}
        </div>
        <div className="tiles">
          <div className="tile"><div className="k">已完成任務</div><div className="v num">{s.done}</div></div>
          <div className="tile"><div className="k">活躍天數</div><div className="v num">{s.activeDays}</div></div>
          <div className="tile"><div className="k">日均任務</div><div className="v num">{s.perDay.toFixed(1)}</div></div>
        </div>
        <div style={{ marginTop: 12 }}>
          這段期間你完成了排定任務的 <b className="num glow-text">{pct(s.rate)}</b>。
        </div>
      </section>

      {/* 各習慣 */}
      <section className="sys">
        <div className="sys-title">每個習慣的真實情況</div>
        {habits.length === 0 ? (
          <div className="muted small">還沒有任務。</div>
        ) : (
          habits.map((h) => (
            <div key={h.quest.id} className="habit">
              <div className="row between">
                <b>{h.quest.title}</b>
                <span className="num" style={{ fontSize: 18, fontWeight: 800 }}>{pct(h.rate)}</span>
              </div>
              <div className="habit-track">
                <i style={{ width: pct(h.rate), background: ATTR_LABEL[h.quest.attr].color }} />
                <span className="marker" style={{ left: pct(avgHabit) }} title="你的平均" />
              </div>
              <div className="row between small muted">
                <span>{h.done} / {h.expected} 次</span>
                <span>你的平均 {pct(avgHabit)}</span>
              </div>
            </div>
          ))
        )}
      </section>

      {/* 屬性成長 */}
      <section className="sys">
        <div className="sys-title">第 1 天 vs 現在</div>
        {ATTRS.map((a) => {
          const from = profile.startStats?.[a] ?? profile.stats[a];
          const now = profile.stats[a];
          return (
            <div key={a} className="growth">
              <div className="row between">
                <span style={{ color: ATTR_LABEL[a].color, fontWeight: 700 }}>{ATTR_LABEL[a].full}</span>
                <span className="small" style={{ color: now > from ? 'var(--ok)' : 'var(--muted)' }}>
                  {now > from ? `▲ ${Math.round((now - from) * 10) / 10}` : '—'}
                </span>
              </div>
              <div className="growth-row"><span className="small muted">第 1 天</span><div className="habit-track"><i style={{ width: `${(from / statScale) * 100}%`, background: 'rgba(255,255,255,0.25)' }} /></div><span className="num small">{Math.floor(from)}</span></div>
              <div className="growth-row"><span className="small muted">現在</span><div className="habit-track"><i style={{ width: `${(now / statScale) * 100}%`, background: ATTR_LABEL[a].color }} /></div><span className="num small">{Math.floor(now)}</span></div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
