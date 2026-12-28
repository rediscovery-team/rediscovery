import { isElder, ELDER_TEMPLATES } from '../elder';
import { useMemo, useState } from 'react';
import { ATTRS, ATTR_LABEL, CHALLENGE_DAYS, dayNumber, type Profile, type Quest } from '../game';
import {
  CHAPTERS, MAX_BARS, bars, challengeProgress, habitFirstVsNow, habitRates, jobOf, planSuggestions, rangeDates, summary, type QuestMap, type Range, type Suggestion,
} from '../insights';
import { friendlyError } from '../net';
import { addQuest, updateQuest, useDays } from '../store';
import { QUEST_TEMPLATES, fmt } from '../data';

const pct = (r: number) => `${Math.round(r * 100)}%`;

/** quests：現在的活動；all：再加上後來拿掉的（以前做過的還是要算進完成率） */
export default function Insights({ uid, profile, quests, all, today }: { uid: string; profile: Profile; quests: Quest[]; all: Quest[]; today: string }) {
  const days = useDays(uid);
  const [range, setRange] = useState<Range>('all');
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const elder = isElder();
  const start = profile.challengeStart;
  // 拿掉的活動不給 createdAt：只看有紀錄的日子，不會一直算成「今天沒做」
  const qmap = useMemo<QuestMap>(() => Object.fromEntries(all.map((q) => [q.id, q.active ? q : { target: q.target, freqPerWeek: q.freqPerWeek }])), [all]);

  const prog = challengeProgress(start, today);
  const next = CHAPTERS[prog.chapter + 1];
  const dayNo = Math.max(1, dayNumber(start, today)); // 66 天之後繼續往上數，和「今天」頁一樣

  if (!days) return <div className="empty" style={{ marginTop: 24 }}>讀取中…</div>;

  const chart = bars(range, start, today, days, qmap);
  const s = summary(rangeDates(range, start, today), days, qmap);
  const habits = habitRates(quests, days, start, today);
  const avgHabit = habits.length ? habits.reduce((a, h) => a + h.rate, 0) / habits.length : 0;
  const statScale = Math.max(20, ...ATTRS.map((a) => profile.stats[a]));
  const job = jobOf(profile.stats);
  const compares = quests.map((q) => habitFirstVsNow(q, days, today)).filter((c) => c !== null);
  const templateFor = (t: Suggestion) => (elder ? ELDER_TEMPLATES : QUEST_TEMPLATES).find((x) => x.attr === t.attr && !quests.some((q) => q.title === x.title));
  // 「新增」的建議要真的有活動可以加才列出來
  const tips = planSuggestions(habits, today).filter((t) => !dismissed.includes(t.text || `add-${t.attr}`) && (t.kind !== 'add' || templateFor(t)));

  async function apply(t: Suggestion) {
    setBusy(true);
    setError('');
    try {
      if (t.kind === 'add') {
        const tpl = templateFor(t);
        if (tpl) await addQuest(uid, tpl, quests.length, all);
      } else if (t.questId && t.patch) {
        await updateQuest(uid, t.questId, { ...t.patch, adjustedAt: Date.now() });
      }
      setDismissed((d) => [...d, t.text || `add-${t.attr}`]);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ marginTop: 18, gap: 16 }}>
      {/* 旅程 */}
      <section className="sys">
        <div className="sys-title">前方旅程</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div className="day-big">第 <span className="num">{dayNo}</span> 天{dayNo <= CHALLENGE_DAYS && <small className="num">/ {CHALLENGE_DAYS}</small>}</div>
          <div className="small muted">{dayNo > CHALLENGE_DAYS ? '66 天走完了' : <>還剩 <span className="num">{prog.remaining}</span> 天</>}</div>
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
        <div className="small muted" style={{ marginTop: 14 }}>{range === 'week' ? '每日完成率' : elder ? `每週完成率${chart.length === MAX_BARS ? '（最近 12 週）' : ''}・下面的數字是第幾週` : '每週完成率'}</div>
        <div className="chart" role="img" aria-label="完成率長條圖">
          <div className="avg-line" style={{ bottom: `${s.rate * 100}%` }}><span>平均 {pct(s.rate)}</span></div>
          {chart.map((b) => (
            <div className="bar-col" key={b.label}>
              <div className="bar-track">
                {b.rate !== null && <div className="bar-fill" style={{ height: `${Math.max(3, b.rate * 100)}%` }} title={pct(b.rate)} />}
              </div>
              <div className="bar-label">{elder ? b.label.replace('W', '') : b.label}</div>
            </div>
          ))}
        </div>
        <div className="tiles">
          <div className="tile"><div className="k">{elder ? '做完的活動' : '已完成任務'}</div><div className="v num">{s.done}</div></div>
          <div className="tile"><div className="k">{elder ? '有動的天數' : '活躍天數'}</div><div className="v num">{s.activeDays}</div></div>
          <div className="tile"><div className="k">{elder ? '平均一天' : '日均任務'}</div><div className="v num">{s.perDay.toFixed(1)}</div></div>
        </div>
        <div style={{ marginTop: 12 }}>
          {elder ? '這段期間，排好的活動做到了 ' : '這段期間你完成了排定任務的 '}<b className="num glow-text">{pct(s.rate)}</b>。
        </div>
      </section>

      {/* 各習慣 */}
      <section className="sys">
        <div className="sys-title">{elder ? '每個活動做得怎麼樣' : '每個習慣的真實情況'}</div>
        {habits.length === 0 ? (
          <div className="muted small">{elder ? '還沒有活動。' : '還沒有任務。'}</div>
        ) : (
          habits.map((h) => (
            <div key={h.quest.id} className="habit">
              <div className="row between">
                <b>{h.quest.title}</b>
                <span className="num" style={{ fontSize: 18, fontWeight: 800 }}>{pct(h.rate)}</span>
              </div>
              <div className="habit-track">
                <i style={{ width: pct(h.rate), background: ATTR_LABEL[h.quest.attr].color }} />
                <span className="marker" style={{ left: pct(avgHabit) }} title={elder ? '全部的平均' : '你的平均'} />
              </div>
              <div className="row between small muted">
                <span>{h.done} / {h.expected} 次</span>
                <span>{elder ? '全部的平均' : '你的平均'} {pct(avgHabit)}</span>
              </div>
            </div>
          ))
        )}
      </section>

      {/* 職業（長輩模式不顯示） */}
      {!isElder() && <section className="sys">
        <div className="sys-title">職業判定</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div style={{ fontSize: 30, fontWeight: 900 }} className="glow-text">{job.name}</div>
          <div className="row small">
            {job.main.map((a) => <span key={a} className="pill" style={{ color: ATTR_LABEL[a].color, borderColor: ATTR_LABEL[a].color }}>{ATTR_LABEL[a].full}</span>)}
          </div>
        </div>
        <div className="muted" style={{ marginTop: 6 }}>{job.desc}</div>
        <div className="small muted" style={{ marginTop: 6 }}>依五大屬性的分布判定，屬性改變職業也會跟著變。</div>
      </section>}

      {/* 計畫建議 */}
      <section className="sys">
        <div className="sys-title">{elder ? '給您的建議' : '系統建議'}</div>
        {error && <div className="error">{error}</div>}
        {tips.length === 0 ? (
          <div className="small muted">{elder ? '現在的活動很適合您，繼續保持。用滿 10 天之後，會依照做到的情形給您建議。' : '目前的計畫很合適，繼續保持。持續 10 天以上，系統會依完成率給你調整建議。'}</div>
        ) : (
          tips.slice(0, 4).map((t) => {
            const tpl = t.kind === 'add' ? templateFor(t) : null;
            const text = !tpl ? t.text
              : elder ? `還沒有和「${ATTR_LABEL[t.attr!].full}」有關的活動，試試「${tpl.title}」？`
              : `你還沒有提升「${ATTR_LABEL[t.attr!].full}」的任務，試試「${tpl.title}」？`;
            return (
              <div key={text} className="habit">
                <div className="small" style={{ lineHeight: 1.7 }}>
                  <span className="pill" style={{ marginRight: 6 }}>{t.kind === 'reduce' ? '減量' : t.kind === 'increase' ? '加量' : '新增'}</span>
                  {text}
                </div>
                <div className="row" style={{ marginTop: 6 }}>
                  <button className="btn sm primary" disabled={busy} onClick={() => apply(t)}>{t.kind === 'add' ? (elder ? '加入活動' : '加入任務') : '套用'}</button>
                  <button className="btn sm ghost" disabled={busy} onClick={() => setDismissed((d) => [...d, t.text || `add-${t.attr}`])}>先不要</button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* 習慣：第 1 週 vs 最近 */}
      <section className="sys">
        <div className="sys-title">{elder ? '剛開始和最近比一比' : '習慣：第 1 週 vs 最近'}</div>
        {compares.length === 0 ? (
          <div className="small muted">{elder ? '每個活動記錄滿 8 天之後，這裡會比較剛開始和最近 7 次做得怎麼樣。' : '每個習慣記錄滿 8 天後，這裡會比較你剛開始和最近 7 次的表現。'}</div>
        ) : (
          compares.map((c) => {
            const up = c.now > c.first;
            const show = (v: number) => (c.kind === 'amount' ? `${fmt(v)} ${c.quest.unit}` : pct(v));
            return (
              <div key={c.quest.id} className="growth">
                <div className="row between">
                  <b>{c.quest.title}</b>
                  <span className="small" style={{ color: up ? 'var(--ok)' : c.now < c.first ? 'var(--danger)' : 'var(--muted)' }}>
                    {up ? '▲ 進步' : c.now < c.first ? '▼ 退步' : '— 持平'}
                  </span>
                </div>
                <div className="row between small muted">
                  <span>第 1 週平均 <b className="num" style={{ color: 'var(--text)' }}>{show(c.first)}</b></span>
                  <span>最近平均 <b className="num" style={{ color: 'var(--text)' }}>{show(c.now)}</b></span>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* 屬性成長 */}
      <section className="sys">
        <div className="sys-title">{elder ? '五力：第 1 天和現在' : '第 1 天 vs 現在'}</div>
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
              <div className="growth-row"><span className="small muted">第 1 天</span><div className="habit-track"><i style={{ width: `${(from / statScale) * 100}%`, background: elder ? '#b39b7d' : 'rgba(255,255,255,0.25)' }} /></div><span className="num small">{Math.floor(from)}</span></div>
              <div className="growth-row"><span className="small muted">現在</span><div className="habit-track"><i style={{ width: `${(now / statScale) * 100}%`, background: ATTR_LABEL[a].color }} /></div><span className="num small">{Math.floor(now)}</span></div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
