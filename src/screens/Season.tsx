import { isElder } from '../elder';
import { useState } from 'react';
import type { Profile, Quest } from '../game';
import { DIVISIONS, PROMOTE_AT, KEEP_AT, seasonDaysLeft, seasonField, seasonId, seasonLabel, seasonXp, toPromote } from '../season';
import { useFriendIds, useLeaderboard, useMovesBoard, usePublicMany, type PublicProfile } from '../socialStore';
import { MOVES_START, monthMoves, movesField } from '../moves';
import { prizesFor } from '../prizes';
import { Avatar } from '../components/ui';
import Achievements from './Achievements';

type Board = 'friends' | 'division' | 'all';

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
  // 長輩版沒有好友分頁，預設看全部
  const [board, setBoard] = useState<Board>(elder ? 'all' : 'friends');
  const all = useLeaderboard(sid);
  const friendIds = useFriendIds(uid) ?? [];
  const friends = usePublicMany(friendIds);
  const field = seasonField(sid);
  const scoreOf = (p: PublicProfile) => (p.seasonId === sid ? p[field as `season_${string}`] ?? p.seasonXp ?? 0 : 0);
  const blocked = new Set(profile.blocked ?? []);

  let rows: PublicProfile[] = [];
  if (all) {
    if (board === 'all') rows = all;
    else if (board === 'division') rows = all.filter((p) => (p.division ?? 0) === div);
    else {
      const mine = all.find((p) => p.uid === uid);
      rows = [...friends, ...(mine ? [mine] : [])];
      rows.sort((a, b) => scoreOf(b) - scoreOf(a));
    }
  }
  rows = rows.filter((p) => !blocked.has(p.uid));
  const goal = Number.isFinite(PROMOTE_AT[div]) ? PROMOTE_AT[div] : Math.max(xp, KEEP_AT[div]) || 1;

  return (
    <>
      <section className="sys stack">
        <div className="sys-title">{seasonLabel(sid)}</div>
        <div className="row between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="small muted">目前組別</div>
            <div className="division" style={{ color: d.color, textShadow: `0 0 12px ${d.color}` }}>{d.name}組</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="small muted">本季 {unit}</div>
            <div className="num glow-text" style={{ fontSize: 26, fontWeight: 800 }}>{xp.toLocaleString()}</div>
          </div>
        </div>
        <div className="meter"><div style={{ width: `${Math.min(100, (xp / goal) * 100)}%` }} /></div>
        <div className="small muted">
          {need === null ? '已經是最高的大師組，守住它！' : need === 0 ? `已達晉級門檻，月底升上${DIVISIONS[div + 1].name}組` : `再 ${need.toLocaleString()} ${unit} 晉級${DIVISIONS[div + 1].name}組`}
          {div > 0 && xp < KEEP_AT[div] && <>・低於 {KEEP_AT[div].toLocaleString()} {unit} 會降級</>}
          ・本季剩 <span className="num">{seasonDaysLeft()}</span> 天
        </div>
        <div className="small muted">每月 1 日結算：拿到該組別的頭像外框，晉級再送一張桌布。</div>
      </section>

      <section className="sys">
        <div className="row between">
          <div className="sys-title" style={{ marginBottom: 0 }}>排行榜</div>
          <div className="seg" style={{ width: 190 }}>
            {((elder ? ['division', 'all'] : ['friends', 'division', 'all']) as Board[]).map((b) => (
              <button key={b} className={board === b ? 'on' : ''} onClick={() => setBoard(b)}>
                {b === 'friends' ? '好友' : b === 'division' ? '同組' : '全部'}
              </button>
            ))}
          </div>
        </div>
        <div style={{ marginTop: 10 }}>
          {!all ? (
            <div className="empty">讀取中…</div>
          ) : rows.length === 0 ? (
            <div className="empty">{board === 'friends' ? '還沒有好友。到「好友」分頁加朋友一起比賽！' : '這一季還沒有人上榜。'}</div>
          ) : (
            rows.map((p, i) => (
              <div key={p.uid} className={`list-row ${p.uid === uid ? 'me' : ''}`}>
                <span className={`rank-no ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
                <Avatar id={p.avatar} size="xs" frame={p.frame} />
                <div className="grow">
                  <div className="ellipsis" style={{ fontWeight: 700 }}>{p.name}{p.uid === uid ? '（你）' : ''}</div>
                  <div className="small muted">{elder ? `等級 ${p.level}` : `Lv.${p.level}・${p.job}`}・<span style={{ color: DIVISIONS[p.division ?? 0].color }}>{DIVISIONS[p.division ?? 0].name}</span></div>
                </div>
                <span className="num" style={{ fontWeight: 800 }}>{scoreOf(p).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </>
  );
}

const MEDAL = ['🥇', '🥈', '🥉'];

/** 每月運動・伸展排行榜：完成「運動」或「伸展（放鬆）」一次算 1 次，前三名有獎品 */
function MovesBoard({ uid, profile }: { uid: string; profile: Profile }) {
  // 還沒開始（2027/1/1 前）：先預告 1 月的排行榜
  const soon = seasonId() < MOVES_START;
  const month = soon ? MOVES_START : seasonId();
  const field = movesField(month);
  const all = useMovesBoard(month);
  const blocked = new Set(profile.blocked ?? []);
  const rows = (all ?? []).filter((p) => !blocked.has(p.uid));
  const countOf = (p: PublicProfile) => ((p as unknown as Record<string, number>)[field] ?? 0);
  const mine = monthMoves(profile, month);
  const myRank = rows.findIndex((p) => p.uid === uid);
  const prizes = prizesFor(month);
  const m = Number(month.slice(5));

  return (
    <section className="sys stack moves-board">
      <div className="sys-title">{m} 月運動排行榜{soon ? '（敬請期待）' : ''}</div>
      <div className="small muted">
        {soon ? `${month.slice(0, 4)} 年 ${m} 月 1 日到 ${m} 月 31 日計分：` : ''}每完成一次「運動」或「伸展（放鬆）」就算 1 次。每月月底結算，前三名有獎品！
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
      <div className="row between moves-me">
        <span>我這個月</span>
        <b><span className="num">{mine}</span> 次{myRank >= 0 ? `・第 ${myRank + 1} 名` : ''}</b>
      </div>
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
              <span className="num" style={{ fontWeight: 800 }}>{countOf(p)} 次</span>
            </div>
          ))
        )}
      </div>
        </>
      )}
    </section>
  );
}
