import { isElder } from './elder';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, runTransaction, setDoc, updateDoc, writeBatch, deleteField,
  query, orderBy, limit, getDocs, where, deleteDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  addStats, initialStats, nextDayStreak, nextQuestState, settleDay, todayKey,
  type Attr, type DayEntry, type DayLog, type Profile, type Quest, type SettleResult,
} from './game';
import type { QuestTemplate } from './data';
import type { Stats } from './game';
import { EMPTY_COUNTERS, TIER, achievementXp, type Achievement, type Counters } from './achievements';
import { dayRate, settlePenalty, type Penalty } from './game';
import { crystalsFromTier, crystalsFromXp, type ShopItem, cannotBuy } from './shop';
import { DIVISIONS, rolloverSeason, seasonLabel } from './season';

const countersOf = (p: Profile): Counters => ({ ...EMPTY_COUNTERS, ...(p.counters ?? {}) });

const userRef = (uid: string) => doc(db, 'users', uid);
const questsRef = (uid: string) => collection(db, 'users', uid, 'quests');
const dayRef = (uid: string, date: string) => doc(db, 'users', uid, 'days', date);

// ---------- 訂閱 ----------

export function useAuthUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user; // undefined = 還在確認登入狀態
}

export function useProfile(uid: string) {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  useEffect(
    () => onSnapshot(userRef(uid), (s) => setProfile(s.exists() ? (s.data() as Profile) : null)),
    [uid],
  );
  return profile;
}

export function useQuests(uid: string) {
  const [quests, setQuests] = useState<Quest[]>([]);
  useEffect(
    () =>
      onSnapshot(questsRef(uid), (s) => {
        const list = s.docs.map((d) => ({ ...(d.data() as Omit<Quest, 'id'>), id: d.id }));
        list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
        setQuests(list.filter((q) => q.active));
      }),
    [uid],
  );
  return quests;
}

export function useDay(uid: string, date: string) {
  const [day, setDay] = useState<DayLog | null>(null);
  useEffect(() => {
    setDay(null);
    return onSnapshot(dayRef(uid, date), (s) =>
      setDay(s.exists() ? (s.data() as DayLog) : { entries: {}, settled: false }),
    );
  }, [uid, date]);
  return day;
}

// ---------- 覺醒（第一次設定） ----------

export function newQuestData(t: Omit<QuestTemplate, 'key'>, order: number): Omit<Quest, 'id'> {
  return {
    title: t.title.trim(),
    note: t.note ?? '',
    attr: t.attr,
    difficulty: t.difficulty,
    freqPerWeek: t.freqPerWeek,
    target: t.target,
    unit: t.unit,
    active: true,
    order,
    createdAt: Date.now(),
    streak: 0,
    bestStreak: 0,
    lastDoneDate: null,
    weekKey: null,
    weekCount: 0,
  };
}

export async function completeAwakening(
  uid: string,
  input: { name: string; avatar: string; answers: Partial<Record<Attr, number>>; templates: QuestTemplate[] },
) {
  const stats = initialStats(input.answers);
  const profile: Profile = {
    name: input.name.trim().slice(0, 20),
    avatar: input.avatar,
    challengeStart: todayKey(),
    xp: 0,
    stats,
    startStats: stats,
    dayStreak: 0,
    bestDayStreak: 0,
    lastActiveDate: null,
    activeDates: [],
    onboarded: true,
    createdAt: Date.now(),
    ...(input.avatar.startsWith('p-') ? { homeIcon: input.avatar.slice(2) } : {}),
  };
  const batch = writeBatch(db);
  input.templates.forEach((t, i) => batch.set(doc(questsRef(uid)), newQuestData(t, i)));
  batch.set(userRef(uid), profile);
  await batch.commit();
}

export async function updateProfile(uid: string, patch: Partial<Profile>) {
  await updateDoc(userRef(uid), patch);
}

// ---------- 任務 ----------

export async function addQuest(uid: string, t: Omit<QuestTemplate, 'key'>, order: number) {
  await setDoc(doc(questsRef(uid)), newQuestData(t, order));
}

export async function updateQuest(uid: string, id: string, patch: Partial<Quest>) {
  const { id: _ignore, ...rest } = patch;
  await updateDoc(doc(questsRef(uid), id), rest);
}

/** 封存而不刪除，過去的紀錄才看得到 */
export async function archiveQuest(uid: string, id: string) {
  await updateDoc(doc(questsRef(uid), id), { active: false });
}

export async function setEntry(uid: string, date: string, questId: string, entry: DayEntry | null) {
  const value = entry === null ? deleteField() : entry;
  await setDoc(dayRef(uid, date), { entries: { [questId]: value }, settled: false }, { merge: true });
}

// ---------- 結算 ----------

export interface SettleOutcome extends SettleResult {
  xpBefore: number;
  xpAfter: number;
  dayStreak: number;
  activeDates: string[];
  penaltyLoss: number; // 沒完成懲罰任務被扣的 XP
  nextPenalty: Penalty | null; // 明天的懲罰任務
  crystals: number; // 獲得的魔晶石
}

export async function settle(
  uid: string,
  date: string,
  quests: Quest[],
  skipRemaining: boolean,
): Promise<SettleOutcome> {
  return runTransaction(db, async (tx) => {
    const pSnap = await tx.get(userRef(uid));
    const dSnap = await tx.get(dayRef(uid, date));
    const qSnaps = await Promise.all(quests.map((q) => tx.get(doc(questsRef(uid), q.id))));
    if (!pSnap.exists()) throw new Error('找不到玩家資料');
    const profile = pSnap.data() as Profile;
    const day: DayLog = dSnap.exists() ? (dSnap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) throw new Error('今天已經結算過了');

    const entries = { ...day.entries };
    if (skipRemaining) {
      for (const q of quests) {
        const e = entries[q.id];
        if (!e || e.status === 'pending') entries[q.id] = { ...e, status: (e?.progress ?? 0) > 0 ? 'partial' : 'skipped' };
      }
    }
    const fresh = qSnaps.filter((s) => s.exists()).map((s) => ({ ...(s.data() as Quest), id: s.id }));
    const result = settleDay(fresh, entries);
    const active = Object.values(result.ratios).some((r) => r > 0);
    const streak = nextDayStreak(profile, date, active);

    for (const q of fresh) {
      tx.update(doc(questsRef(uid), q.id), nextQuestState(q, date, result.ratios[q.id] ?? 0));
    }
    const c = countersOf(profile);
    const pen = settlePenalty(profile.penalty, date, dayRate(result.ratios), !!profile.penaltyOff || isElder());
    const xpAfter = Math.max(0, profile.xp + result.xp - pen.xpLoss);
    const crystals = crystalsFromXp(result.xp);
    tx.update(userRef(uid), {
      xp: xpAfter,
      stats: addStats(profile.stats, result.statGains),
      ...streak,
      counters: { ...c, settled: c.settled + 1, allClear: c.allClear + (result.allClear ? 1 : 0) },
      penalty: pen.next,
      crystals: (profile.crystals ?? 0) + crystals,
    });
    tx.set(dayRef(uid, date), {
      entries,
      settled: true,
      xpGained: result.xp,
      statGains: result.statGains,
      allClear: result.allClear,
    });

    return {
      ...result,
      xpBefore: profile.xp,
      xpAfter,
      dayStreak: streak.dayStreak,
      activeDates: streak.activeDates,
      penaltyLoss: pen.xpLoss,
      nextPenalty: pen.next && pen.next.date > date ? pen.next : null,
      crystals,
    };
  });
}

// ---------- 洞察：所有日紀錄 ----------

export function useDays(uid: string) {
  const [days, setDays] = useState<Record<string, DayLog> | null>(null);
  useEffect(
    () =>
      onSnapshot(collection(db, 'users', uid, 'days'), (s) => {
        const out: Record<string, DayLog> = {};
        s.docs.forEach((d) => { out[d.id] = d.data() as DayLog; });
        setDays(out);
      }),
    [uid],
  );
  return days;
}

/** 讀取某個子集合最近的紀錄 */
export function useRecent<T>(uid: string, name: 'workouts' | 'focus' | 'journals' | 'mindful', field: string, n = 30) {
  const [items, setItems] = useState<(T & { id: string })[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'users', uid, name), orderBy(field, 'desc'), limit(n)), (s) =>
        setItems(s.docs.map((d) => ({ ...(d.data() as T), id: d.id }))),
      ),
    [uid, name, field, n],
  );
  return items;
}

// ---------- 工具：給 XP 並存紀錄 ----------

export interface Reward {
  xp: number;
  statGains: Partial<Stats>;
  xpBefore: number;
  xpAfter: number;
}

/**
 * 一次寫入：紀錄文件 + 玩家 XP／屬性。
 * once = true 時，同一份文件只會給一次 XP（例如每天的日記）。
 */
export async function recordWithReward(
  uid: string,
  path: [string, string],
  data: Record<string, unknown>,
  xp: number,
  statGains: Partial<Stats>,
  once = false,
): Promise<Reward> {
  return runTransaction(db, async (tx) => {
    const pRef = userRef(uid);
    const rRef = doc(db, 'users', uid, path[0], path[1]);
    const pSnap = await tx.get(pRef);
    const rSnap = await tx.get(rRef);
    const profile = pSnap.data() as Profile;
    const already = once && rSnap.exists() && (rSnap.data() as { rewarded?: boolean }).rewarded;
    const gain = already ? 0 : xp;
    tx.set(rRef, { ...data, rewarded: true }, { merge: true });
    // 成就用累計：只在新紀錄時累加
    const c = countersOf(profile);
    const isNew = !rSnap.exists();
    const counters =
      path[0] === 'workouts' && isNew ? { ...c, workouts: c.workouts + 1 }
      : path[0] === 'focus' && isNew ? { ...c, focusMin: c.focusMin + Number(data.minutes ?? 0) }
      : path[0] === 'journals' && isNew ? { ...c, journals: c.journals + 1 }
      : null;
    if (gain > 0 || counters) {
      tx.update(pRef, {
        ...(gain > 0 ? { xp: profile.xp + gain, stats: addStats(profile.stats, statGains) } : {}),
        ...(counters ? { counters } : {}),
      });
    }
    return { xp: gain, statGains: gain ? statGains : {}, xpBefore: profile.xp, xpAfter: profile.xp + gain };
  });
}

/**
 * 工具完成後，自動把名稱相符的今日任務打勾（例如寫完日記 → 「寫日記」任務完成）。
 * 只動「今天、還沒結算、還沒處理」的任務；回傳打勾的任務名稱。
 */
export async function autoCompleteQuests(uid: string, quests: Quest[], keywords: RegExp): Promise<string[]> {
  const date = todayKey();
  const matched = quests.filter((q) => keywords.test(q.title) && !q.target);
  if (!matched.length) return [];
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(dayRef(uid, date));
    const day: DayLog = snap.exists() ? (snap.data() as DayLog) : { entries: {}, settled: false };
    if (day.settled) return [];
    const done: string[] = [];
    const entries = { ...day.entries };
    for (const q of matched) {
      const e = entries[q.id];
      if (!e || e.status === 'pending') {
        entries[q.id] = { status: 'done' };
        done.push(q.title);
      }
    }
    if (done.length) tx.set(dayRef(uid, date), { entries, settled: false }, { merge: true });
    return done;
  });
}

// ---------- 成就 ----------

/** 舊玩家第一次使用成就系統時，從歷史紀錄補算累計數字 */
export async function backfillCounters(uid: string) {
  const sub = (n: string) => getDocs(collection(db, 'users', uid, n));
  const [days, workouts, focus, journals] = await Promise.all([sub('days'), sub('workouts'), sub('focus'), sub('journals')]);
  const dayList = days.docs.map((d) => d.data() as DayLog);
  const counters: Counters = {
    settled: dayList.filter((d) => d.settled).length,
    allClear: dayList.filter((d) => d.settled && d.allClear).length,
    workouts: workouts.docs.length,
    focusMin: focus.docs.reduce((s, d) => s + Number((d.data() as { minutes?: number }).minutes ?? 0), 0),
    journals: journals.docs.length,
  };
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    if (snap.exists() && !(snap.data() as Profile).counters) tx.update(userRef(uid), { counters });
  });
}

/** 記錄新解鎖的成就並發放 XP；回傳實際新解鎖的成就與 XP 變化 */
export async function unlockAchievements(uid: string, list: Achievement[]) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const profile = snap.data() as Profile;
    const have = profile.achievements ?? {};
    const fresh = list.filter((a) => !have[a.id]);
    if (!fresh.length) return null;
    const now = Date.now();
    const xp = achievementXp(fresh);
    tx.update(userRef(uid), {
      achievements: { ...have, ...Object.fromEntries(fresh.map((a) => [a.id, now])) },
      xp: profile.xp + xp,
      crystals: (profile.crystals ?? 0) + fresh.reduce((n, a) => n + crystalsFromTier(a.tier), 0),
    });
    return { fresh, reward: { xp, statGains: {}, xpBefore: profile.xp, xpAfter: profile.xp + xp } as Reward };
  }).then((r) => {
    // 訊息中心另外寫，失敗也不影響成就
    r?.fresh.forEach((a) => addInbox(uid, { type: 'achievement', text: `解鎖成就「${a.title}」（${TIER[a.tier].name}級）` }).catch(() => {}));
    return r;
  });
}

// ---------- 懲罰任務 ----------

export async function completePenalty(uid: string) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const p = (snap.data() as Profile).penalty;
    if (p && !p.done) tx.update(userRef(uid), { penalty: { ...p, done: true } });
  });
}

// ---------- 訊息中心 ----------

export const inboxRef = (uid: string) => collection(db, 'users', uid, 'inbox');

export interface InboxMsg {
  id: string;
  type: 'achievement' | 'season' | 'friend' | 'poke' | 'system' | 'comment' | 'levelup';
  text: string;
  at: number;
  from?: string;
  fromName?: string;
}

export function useInbox(uid: string) {
  const [items, setItems] = useState<InboxMsg[]>([]);
  useEffect(
    () =>
      onSnapshot(query(inboxRef(uid), orderBy('at', 'desc'), limit(60)), (s) =>
        setItems(s.docs.map((d) => ({ ...(d.data() as Omit<InboxMsg, 'id'>), id: d.id }))),
      ),
    [uid],
  );
  return items;
}

export async function addInbox(uid: string, msg: Omit<InboxMsg, 'id' | 'at'>) {
  await setDoc(doc(inboxRef(uid)), { ...msg, at: Date.now() });
}

// ---------- 賽季 ----------

/** 打開 App 時呼叫：建立本季或結算上一季（發獎勵＋寫訊息） */
export async function syncSeason(uid: string) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    if (!snap.exists()) return null;
    const p = snap.data() as Profile;
    const r = rolloverSeason(p);
    if (!r) return null;
    const patch: Partial<Profile> = { season: r.season };
    if (r.result) {
      const res = r.result;
      patch.owned = Array.from(new Set([...(p.owned ?? []), ...res.rewards]));
      tx.set(doc(db, 'users', uid, 'seasons', res.id), { ...res, at: Date.now() });
      const move = res.next > res.division ? `晉級到${DIVISIONS[res.next].name}組` : res.next < res.division ? `降到${DIVISIONS[res.next].name}組` : `留在${DIVISIONS[res.next].name}組`;
      tx.set(doc(inboxRef(uid)), {
        type: 'season',
        text: `${seasonLabel(res.id)}結算：本季 ${res.xp.toLocaleString()} XP，${move}。獲得獎勵已放進商店的「我的物品」。`,
        at: Date.now(),
      });
    }
    tx.update(userRef(uid), patch);
    return r.result;
  });
}

// ---------- 商店 ----------

export async function buyItem(uid: string, item: ShopItem) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef(uid));
    const p = snap.data() as Profile;
    const why = cannotBuy(p, item);
    if (why) throw new Error(why);
    tx.update(userRef(uid), { crystals: (p.crystals ?? 0) - (item.price ?? 0), owned: [...(p.owned ?? []), item.id] });
  });
}

// ---------- 卡路里 ----------

export function useMeals<T>(uid: string, date: string) {
  const [items, setItems] = useState<(T & { id: string })[] | null>(null);
  useEffect(
    () =>
      onSnapshot(query(collection(db, 'users', uid, 'meals'), where('date', '==', date)), (s) => {
        const list = s.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
        list.sort((a, b) => ((a as { at?: number }).at ?? 0) - ((b as { at?: number }).at ?? 0));
        setItems(list);
      }),
    [uid, date],
  );
  return items;
}

export async function addMeal(uid: string, meal: Record<string, unknown>) {
  await setDoc(doc(collection(db, 'users', uid, 'meals')), meal);
}

export async function deleteMeal(uid: string, id: string) {
  await deleteDoc(doc(db, 'users', uid, 'meals', id));
}
