import { isElder } from '../elder';
import type { Profile, Quest } from '../game';
import { DIVISIONS, PROMOTE_AT, KEEP_AT, seasonDaysLeft, seasonId, seasonLabel, seasonXp, toPromote } from '../season';
import { useLeaderboard, useMovesBoard, type PublicProfile } from '../socialStore';
import { MOVES_START, MOVE_KINDS, MOVE_KIND_LABEL, monthMoves, monthMovesBy, movesByField, movesField, prevMonth, type MoveKind, type MovesBy } from '../moves';
import { ranksOf } from '../boards';
import { IS_DAILYTEN } from '../site';
import { prizesFor } from '../prizes';
import { Avatar } from '../components/ui';
import HeroChart from '../components/HeroChart';
import { DEC_MONTH, DEC_UPDATED, hasLineBoard, lineBoard } from '../decBoard';
import Achievements from './Achievements';

export type SeasonView = 'season' | 'achieve';

export default function Season({ uid, profile, quests, view, onView: setView }: {
  uid: string; profile: Profile; quests: Quest[]; view: SeasonView; onView: (v: SeasonView) => void;
}) {
  const elder = isElder();
  // 長輩版的「我的」：和中二版一樣，獎章與排行榜＋成就
  return (
    <div className="stack" style={{ marginTop: 18, gap: 14 }}>
      {elder && <div style={{ fontSize: 28, fontWeight: 900 }}>我的</div>}
      <div className="seg">
        <button className={view === 'season' ? 'on' : ''} onClick={() => setView('season')}>{elder ? '英雄榜與獎章' : '賽季與排行'}</button>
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
        <div className="sys-title">{elder ? `${Number(sid.slice(5))} 月的活力值` : seasonLabel(sid)}</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="small muted">目前組別</div>
            <div className="division" style={{ color: elder ? d.ink : d.color, textShadow: `0 0 12px ${d.color}` }}>{d.name}組</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="small muted">{elder ? '這個月累積' : `本季 ${unit}`}</div>
            <div className="num glow-text" style={{ fontSize: 26, fontWeight: 800 }}>{xp.toLocaleString()}</div>
          </div>
        </div>
        <div className="meter"><div style={{ width: `${Math.min(100, (xp / goal) * 100)}%` }} /></div>
        <div className="small muted">
          {need === null ? '已經是最高的大師組，守住它！' : need === 0 ? `已達晉級門檻，月底升上${DIVISIONS[div + 1].name}組` : `再 ${need.toLocaleString()} ${unit} 晉級${DIVISIONS[div + 1].name}組`}
          {!elder && div > 0 && xp < KEEP_AT[div] && <>・低於 {KEEP_AT[div].toLocaleString()} {unit} 會降級</>}
          ・{elder ? '這個月還有' : '本季剩'} <span className="num">{seasonDaysLeft()}</span> 天
        </div>
        <div className="small muted">{elder ? `每月 1 日結算，頭像會自動換上「${d.name}外框」。` : '每月 1 日結算：拿到該組別的頭像外框，晉級再送一張桌布。'}</div>
      </section>

      {/* KJ 2026-12-21：一季（1 個月）的總活力值不排名次，改成大家的名單「夥伴們」 */}
      <section className="sys">
        <div className="sys-title">{IS_DAILYTEN ? 'Dailyten' : '健運動'} 夥伴們</div>
        {!all ? (
          <div className="empty">讀取中…</div>
        ) : partners.length === 0 ? (
          <div className="empty">{elder ? '這個月' : '這一季'}還沒有夥伴，邀朋友一起來運動！</div>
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

/** 每個人分數的組成：運動 12　放鬆 8　週挑戰 3 */
function Parts({ by, kinds = MOVE_KINDS }: { by: Partial<MovesBy> | undefined; kinds?: MoveKind[] }) {
  return (
    <div className="small muted moves-parts">
      {kinds.map((k) => <span key={k}>{MOVE_KIND_LABEL[k]} {by?.[k] ?? 0}</span>)}
    </div>
  );
}
const byOf = (p: PublicProfile, month: string) => (p as unknown as Record<string, Partial<MovesBy> | undefined>)[movesByField(month)];

const countOf = (p: PublicProfile, month: string) => ((p as unknown as Record<string, number>)[movesField(month)] ?? 0);

/** 大家一起完成的運動、放鬆、週挑戰總次數 */
function Totals({ sum, label }: { sum: MovesBy; label: string }) {
  return (
    <div className="moves-totals">
      <div className="small muted">{label}</div>
      <div className="row" style={{ gap: 8, alignItems: 'stretch' }}>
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

/** 上個月的結果：前三名＋大家的總次數（KJ 2026-12-21：每月公布）。同分同名次，所以可能不只 3 個人 */
function LastMonth({ uid, month, blocked }: { uid: string; month: string; blocked: Set<string> }) {
  const board = useMovesBoard(month);
  if (!board || board.rows.length === 0) return null;
  // 名次用全部的人算，封鎖的人只是不顯示，不會讓別人的名次往前跳
  const ranks = ranksOf(board.rows.map((p) => countOf(p, month)));
  const winners = board.rows.map((p, i) => ({ p, rank: ranks[i] })).filter((x) => x.rank <= 3 && !blocked.has(x.p.uid));
  const m = Number(month.slice(5));
  return (
    <section className="sys stack moves-board">
      <div className="sys-title">上月英雄榜（{m} 月最終排行）</div>
      <HeroChart bars={board.rows.map((p) => ({ id: p.uid, name: p.name, score: countOf(p, month), by: byOf(p, month), me: p.uid === uid })).filter((b) => !blocked.has(b.id)).slice(0, 20)} />
      <Totals sum={board.total} label={`${m} 月大家一起完成`} />
      <div>
        {winners.map(({ p, rank }) => (
          <div key={p.uid} className="list-row">
            <span className="rank-no top" aria-label={`第 ${rank} 名`}>{MEDAL[rank - 1]}</span>
            <Avatar id={p.avatar} size="xs" frame={p.frame} />
            <div className="grow ellipsis" style={{ fontWeight: 700 }}>{p.name}</div>
            <span className="num" style={{ fontWeight: 800 }}>{countOf(p, month)} 分</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 2026 年 11、12 月：App 還沒開始計分，放 LINE 官方帳號（Notion）的英雄榜 */
const DEC_KINDS: MoveKind[] = ['ex', 'relax'];
function LineBoard({ month, title }: { month: string; title: string }) {
  const rows = lineBoard(month);
  return (
    <section className="sys stack moves-board">
      <div className="sys-title">{title}</div>
      <div className="small muted">
        在 LINE 官方帳號按「運動紀錄」「拉伸紀錄」，每天各算 1 分。{month === DEC_MONTH ? `分數更新到 ${DEC_UPDATED}。` : ''}
      </div>
      <HeroChart kinds={DEC_KINDS} bars={rows.map((r) => ({ id: r.name, name: r.name, score: r.score, by: r.by, me: false }))} />
      <div>
        {rows.map((r) => (
          <div key={r.name} className="list-row">
            <span className={`rank-no ${r.rank <= 3 ? 'top' : ''}`} aria-label={`第 ${r.rank} 名`}>{r.rank <= 3 ? MEDAL[r.rank - 1] : r.rank}</span>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="ellipsis" style={{ fontWeight: 700 }}>{r.name}</div>
              <Parts by={r.by} kinds={DEC_KINDS} />
            </div>
            <span className="num" style={{ fontWeight: 800 }}>{r.score} 分</span>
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
  const now = seasonId();
  const before = prevMonth(now);
  const board = useMovesBoard(month);
  const blocked = new Set(profile.blocked ?? []);
  const mine = monthMoves(profile, month);
  const mineBy = monthMovesBy(profile, month);
  // 排行榜每 30 分鐘才更新，自己的分數用手機上最新的，才不會「我這個月」和名單上的分數不一樣
  const scored = (board?.rows ?? []).filter((p) => p.uid !== uid).map((p) => ({ p, score: countOf(p, month), by: byOf(p, month) }));
  const me = board?.rows.find((p) => p.uid === uid);
  if (mine > 0) scored.push({ p: { ...me, uid, name: profile.name, avatar: profile.avatar, frame: profile.frame } as PublicProfile, score: mine, by: mineBy });
  scored.sort((a, b) => b.score - a.score || Number(b.p.uid === uid) - Number(a.p.uid === uid));
  const ranks = ranksOf(scored.map((x) => x.score));
  const rows = scored.map((x, i) => ({ ...x, rank: ranks[i] })).filter((x) => !blocked.has(x.p.uid));
  const myRank = rows.find((x) => x.p.uid === uid)?.rank ?? 0;
  const prizes = prizesFor(month);
  const m = Number(month.slice(5));
  // 和 Notion 一樣只留本月和上月（KJ 2026-12-28）；2026 年 12 月時「1 月敬請期待」放最下面
  const lastBoard = hasLineBoard(before) ? <LineBoard month={before} title={`上月英雄榜（${Number(before.slice(5))} 月）`} />
      : before >= MOVES_START && <LastMonth uid={uid} month={before} blocked={blocked} />;

  return (
    <>
    {hasLineBoard(now) && <LineBoard month={now} title={`${Number(now.slice(5))} 月英雄榜（本月）`} />}
    {soon && lastBoard}
    <section className="sys stack moves-board">
      <div className="sys-title">{m} 月英雄榜{soon ? '（敬請期待）' : ''}</div>
      <div className="small muted">
        {soon ? `${month.slice(0, 4)} 年 ${m} 月 1 日到 ${m} 月 31 日計分：` : ''}「運動」「伸展（放鬆）」「本週挑戰」打勾各算 1 分，每一項一天最多 1 分。每月月底結算，前三名有獎品！同分的人同一名次，每個人都有獎品。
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
          <b><span className="num">{mine}</span> 分{board && myRank > 0 && myRank <= 100 ? `・第 ${myRank} 名` : ''}</b>
        </div>
        <div className="small muted">{MOVE_KINDS.map((k) => `${MOVE_KIND_LABEL[k]} ${mineBy[k]} 次`).join('・')}</div>
      </div>
      {board && rows.length > 0 && (
        <HeroChart bars={rows.slice(0, 20).map(({ p, score, by }) => ({ id: p.uid, name: p.name, score, by, me: p.uid === uid }))} />
      )}
      {board && rows.length > 0 && <Totals sum={board.total} label="這個月大家一起完成" />}
      <div>
        {!board ? (
          <div className="empty">讀取中…</div>
        ) : rows.length === 0 ? (
          <div className="empty">這個月還沒有人上榜，快去運動拿第一名！</div>
        ) : (
          rows.slice(0, 20).map(({ p, score, by, rank }) => (
            <div key={p.uid} className={`list-row ${p.uid === uid ? 'me' : ''}`}>
              <span className={`rank-no ${rank <= 3 ? 'top' : ''}`} aria-label={`第 ${rank} 名`}>{rank <= 3 ? MEDAL[rank - 1] : rank}</span>
              <Avatar id={p.avatar} size="xs" frame={p.frame} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="ellipsis" style={{ fontWeight: 700 }}>{p.name}{p.uid === uid ? '（你）' : ''}</div>
                <Parts by={by} />
              </div>
              <span className="num" style={{ fontWeight: 800 }}>{score} 分</span>
            </div>
          ))
        )}
      </div>
        </>
      )}
    </section>
    {!soon && lastBoard}
    </>
  );
}
