import { isElder } from '../elder';
import { useState } from 'react';
import type { Profile, Quest } from '../game';
import { DIVISIONS, PROMOTE_AT, KEEP_AT, seasonDaysLeft, seasonField, seasonId, seasonLabel, seasonXp, toPromote } from '../season';
import { useLeaderboard, useMovesBoard, type PublicProfile } from '../socialStore';
import { MOVES_START, MOVE_KINDS, MOVE_KIND_LABEL, monthMoves, monthMovesBy, movesByField, movesField, prevMonth, type MovesBy } from '../moves';
import { IS_DAILYTEN } from '../site';
import { prizesFor } from '../prizes';
import { Avatar } from '../components/ui';
import Achievements from './Achievements';

export default function Season({ uid, profile, quests }: { uid: string; profile: Profile; quests: Quest[] }) {
  const [view, setView] = useState<'season' | 'achieve'>('season');
  const elder = isElder();
  // 長輩版的「我的」：和中二版一樣，獎章與排行榜＋成就
  return (
    <div className="stack" style={{ marginTop: 18, gap: 14 }}>
      {elder && <div style={{ fontSize: 28, fontWeight: 900 }}>我的</div>}
      <div className="seg">
        <button className={view === 'season' ? 'on' : ''} onClick={() => setView('season')}>{elder ? '獎章與排行榜' : '賽季與排行'}</button>
        <button className={view === 'achieve' ? 'on' : ''} onClick={() => setView('achieve')}>{elder ? '我的成就' : '成就圖鑑'}</button>
      </div>
      {view === 'season' ? (
        <>
          <MovesBoard uid={uid} profile={profile} />
          <SeasonBoard uid={uid} profile={profile} />
        </>
      ) : <Achievements profile={profile} quests={quests} />}
    </div>
  );
}

function SeasonBoard({ uid, profile }: { uid: string; profile: Profile }) {
  const sid = profile.season?.id ?? seasonId();
  const div = profile.season?.division ?? 0;
  const xp = seasonXp(profile);
  const need = toPromote(div, xp);
  const d = DIVISIONS[div];
  const elder = isElder();
  const unit = elder ? '活力值' : 'XP';
  const all = useLeaderboard(sid);
  const blocked = new Set(profile.blocked ?? []);
  // 夥伴名單：不排名，依名字排
  const partners = (all ?? []).filter((p) => !blocked.has(p.uid)).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  const goal = Number.isFinite(PROMOTE_AT[div]) ? PROMOTE_AT[div] : Math.max(xp, KEEP_AT[div]) || 1;

  return (
    <>
      <section className="sys stack">
        <div className="sys-title">{elder ? `${Number(sid.slice(5))} 月的獎章` : seasonLabel(sid)}</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="small muted">{elder ? '目前的獎章' : '目前組別'}</div>
            <div className="division" style={{ color: d.color, textShadow: `0 0 12px ${d.color}` }}>{d.name}{elder ? '獎章' : '組'}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="small muted">{elder ? '這個月的' : '本季 '}{unit}</div>
            <div className="num glow-text" style={{ fontSize: 26, fontWeight: 800 }}>{xp.toLocaleString()}</div>
          </div>
        </div>
        <div className="meter"><div style={{ width: `${Math.min(100, (xp / goal) * 100)}%` }} /></div>
        <div className="small muted">
          {elder ? (
            need === null ? '已經是最高的大師獎章，太厲害了！' : need === 0 ? `下個月會換成${DIVISIONS[div + 1].name}獎章` : `這個月再 ${need.toLocaleString()} 活力值，就能換成${DIVISIONS[div + 1].name}獎章`
          ) : <>{need === null ? '已經是最高的大師組，守住它！' : need === 0 ? `已達晉級門檻，月底升上${DIVISIONS[div + 1].name}組` : `再 ${need.toLocaleString()} ${unit} 晉級${DIVISIONS[div + 1].name}組`}
          {div > 0 && xp < KEEP_AT[div] && <>・低於 {KEEP_AT[div].toLocaleString()} {unit} 會降級</>}
          ・本季剩 <span className="num">{seasonDaysLeft()}</span> 天</>}
        </div>
        {!elder && <div className="small muted">每月 1 日結算：拿到該組別的頭像外框，晉級再送一張桌布。</div>}
      </section>

      {/* KJ 2026-12-21：一季（1 個月）的總活力值不排名次，改成大家的名單「夥伴們」 */}
      <section className="sys">
        <div className="sys-title">{IS_DAILYTEN ? 'Dailyten' : '健運動'} 夥伴們</div>
        {!all ? (
          <div className="empty">讀取中…</div>
        ) : partners.length === 0 ? (
          <div className="empty">這個月還沒有夥伴，邀朋友一起來運動！</div>
        ) : (
          <div className="partners">
            {partners.map((p) => (
              <div key={p.uid} className={`partner ${p.uid === uid ? 'me' : ''}`}>
                <Avatar id={p.avatar} size="sm" frame={p.frame} />
                <div className="ellipsis" style={{ fontWeight: 700 }}>{p.name}{p.uid === uid ? '（你）' : ''}</div>
                <div className="small muted">等級 {p.level}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

const MEDAL = ['🥇', '🥈', '🥉'];

const byOf = (p: PublicProfile, month: string): MovesBy => {
  const v = (p as unknown as Record<string, Partial<MovesBy> | undefined>)[movesByField(month)];
  return { ex: v?.ex ?? 0, relax: v?.relax ?? 0, ch: v?.ch ?? 0 };
};
const countOf = (p: PublicProfile, month: string) => ((p as unknown as Record<string, number>)[movesField(month)] ?? 0);

/** 大家一起完成的運動、放鬆、週挑戰總次數 */
function Totals({ rows, month, label }: { rows: PublicProfile[]; month: string; label: string }) {
  const sum: MovesBy = { ex: 0, relax: 0, ch: 0 };
  for (const p of rows) { const b = byOf(p, month); for (const k of MOVE_KINDS) sum[k] += b[k]; }
  return (
    <div className="moves-totals">
      <div className="small muted">{label}</div>
      <div className="row" style={{ gap: 8 }}>
        {MOVE_KINDS.map((k) => (
          <div key={k} className="moves-total">
            <div className="num">{sum[k].toLocaleString()}</div>
            <div className="small">{MOVE_KIND_LABEL[k]}（次）</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 上個月的結果：前三名＋大家的總次數（KJ 2026-12-21：每月公布） */
function LastMonth({ month, blocked }: { month: string; blocked: Set<string> }) {
  const all = useMovesBoard(month);
  if (!all || all.length === 0) return null;
  const rows = all.filter((p) => !blocked.has(p.uid));
  const m = Number(month.slice(5));
  return (
    <section className="sys stack moves-board">
      <div className="sys-title">📣 {m} 月運動排行榜結果</div>
      <Totals rows={rows} month={month} label={`${m} 月大家一起完成`} />
      <div>
        {rows.slice(0, 3).map((p, i) => (
          <div key={p.uid} className="list-row">
            <span className="rank-no top">{MEDAL[i]}</span>
            <Avatar id={p.avatar} size="xs" frame={p.frame} />
            <div className="grow ellipsis" style={{ fontWeight: 700 }}>{p.name}</div>
            <span className="num" style={{ fontWeight: 800 }}>{countOf(p, month)} 分</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 每月運動排行榜：運動、伸展（放鬆）、本週挑戰各一天最多 1 分，前三名有獎品 */
function MovesBoard({ uid, profile }: { uid: string; profile: Profile }) {
  // 還沒開始（2027/1/1 前）：先預告 1 月的排行榜
  const soon = seasonId() < MOVES_START;
  const month = soon ? MOVES_START : seasonId();
  const last = prevMonth(month);
  const all = useMovesBoard(month);
  const blocked = new Set(profile.blocked ?? []);
  const rows = (all ?? []).filter((p) => !blocked.has(p.uid));
  const mine = monthMoves(profile, month);
  const mineBy = monthMovesBy(profile, month);
  const myRank = rows.findIndex((p) => p.uid === uid);
  const prizes = prizesFor(month);
  const m = Number(month.slice(5));

  return (
    <>
    {!soon && last >= MOVES_START && <LastMonth month={last} blocked={blocked} />}
    <section className="sys stack moves-board">
      <div className="sys-title">{m} 月運動排行榜{soon ? '（敬請期待）' : ''}</div>
      <div className="small muted">
        {soon ? `${month.slice(0, 4)} 年 ${m} 月 1 日到 ${m} 月 31 日計分：` : ''}「運動」「伸展（放鬆）」「本週挑戰」打勾各算 1 分，每一項一天最多 1 分。每月月底結算，前三名有獎品！
      </div>
      <div className="prize-row">
        {[1, 2, 3].map((place) => {
          const pz = prizes.find((x) => x.place === place);
          return (
            <div key={place} className="prize">
              {pz?.img ? <img src={pz.img} alt={pz.name} /> : <div className="prize-ph">🎁</div>}
              <div className="prize-place">{MEDAL[place - 1]} 第 {place} 名</div>
              <div className="small muted">{pz?.name ?? '獎品即將公布'}</div>
            </div>
          );
        })}
      </div>
{!soon && (
        <>
      <div className="moves-me">
        <div className="row between">
          <span>我這個月</span>
          <b><span className="num">{mine}</span> 分{myRank >= 0 ? `・第 ${myRank + 1} 名` : ''}</b>
        </div>
        <div className="small muted">{MOVE_KINDS.map((k) => `${MOVE_KIND_LABEL[k]} ${mineBy[k]} 次`).join('・')}</div>
      </div>
      {all && rows.length > 0 && <Totals rows={rows} month={month} label="這個月大家一起完成" />}
      <div>
        {!all ? (
          <div className="empty">讀取中…</div>
        ) : rows.length === 0 ? (
          <div className="empty">這個月還沒有人上榜，快去運動拿第一名！</div>
        ) : (
          rows.slice(0, 20).map((p, i) => (
            <div key={p.uid} className={`list-row ${p.uid === uid ? 'me' : ''}`}>
              <span className={`rank-no ${i < 3 ? 'top' : ''}`}>{i < 3 ? MEDAL[i] : i + 1}</span>
              <Avatar id={p.avatar} size="xs" frame={p.frame} />
              <div className="grow ellipsis" style={{ fontWeight: 700 }}>{p.name}{p.uid === uid ? '（你）' : ''}</div>
              <span className="num" style={{ fontWeight: 800 }}>{countOf(p, month)} 分</span>
            </div>
          ))
        )}
      </div>
        </>
      )}
    </section>
    </>
  );
}
