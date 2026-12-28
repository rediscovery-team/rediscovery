// 公開資料（publicProfiles/{uid}）：好友、排行榜看得到的部分（純函式）
// App（src/store.ts）和 LINE 官方帳號記分的後台（src/server/lineOa.ts）共用：
// 以前後台記分只改玩家資料、沒改這份，所以在 LINE 按按鈕的分數不會上排行榜。
import { levelInfo, rankOf, type Profile } from './game.ts';
import { jobOf } from './insights.ts';
import { seasonField, seasonXp } from './season.ts';
import { MOVES_START, monthMoves, monthMovesBy, movesByField, movesField } from './moves.ts';

export interface PublicProfile {
  uid: string;
  name: string;
  avatar: string;
  frame?: string;
  level: number;
  rank: string;
  job: string;
  xp: number;
  dayStreak: number;
  lastActiveDate: string | null;
  activeDates: string[];
  friendCode: string;
  seasonId: string;
  seasonXp: number;
  division: number;
  updatedAt: number;
  [season: `season_${string}`]: number;
}

/**
 * month（YYYY-MM）由呼叫的人給：後台在 UTC 時區，不能自己抓「今天」。
 * 換月之後，上個月的次數（p.moves.id）也一起寫，月底最後幾下打勾才不會漏掉。
 */
export function publicOf(uid: string, p: Profile, month: string): Omit<PublicProfile, 'updatedAt'> {
  const level = levelInfo(p.xp).level;
  const sid = p.season?.id ?? month;
  const sxp = seasonXp(p);
  const months = new Set([month]);
  if (p.moves && p.moves.id >= MOVES_START) months.add(p.moves.id);
  return {
    uid,
    name: p.name,
    avatar: p.avatar,
    ...(p.frame ? { frame: p.frame } : {}),
    level,
    rank: rankOf(level),
    job: jobOf(p.stats).name,
    xp: p.xp,
    dayStreak: p.dayStreak ?? 0,
    lastActiveDate: p.lastActiveDate ?? null,
    activeDates: (p.activeDates ?? []).slice(-66),
    friendCode: p.friendCode ?? '',
    seasonId: sid,
    seasonXp: sxp,
    division: p.season?.division ?? 0,
    [seasonField(sid)]: sxp,
    ...Object.fromEntries([...months].flatMap((m) => [[movesField(m), monthMoves(p, m)], [movesByField(m), monthMovesBy(p, m)]])),
  };
}
