import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, runTransaction, setDoc, updateDoc, writeBatch, deleteField,
  query, orderBy, limit, getDocs,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  addStats, initialStats, nextDayStreak, nextQuestState, settleDay, todayKey,
  type Attr, type DayEntry, type DayLog, type Profile, type Quest, type SettleResult,
} from './game';
import type { QuestTemplate } from './data';
import type { Stats } from './game';
import { EMPTY_COUNTERS, achievementXp, type Achievement, type Counters } from './achievements';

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
    tx.update(userRef(uid), {
      xp: profile.xp + result.xp,
      stats: addStats(profile.stats, result.statGains),
      ...streak,
      counters: { ...c, settled: c.settled + 1, allClear: c.allClear + (result.allClear ? 1 : 0) },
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
      xpAfter: profile.xp + result.xp,
      dayStreak: streak.dayStreak,
      activeDates: streak.activeDates,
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
export function useRecent<T>(uid: string, name: 'workouts' | 'focus' | 'journals', field: string, n = 30) {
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
    });
    return { fresh, reward: { xp, statGains: {}, xpBefore: profile.xp, xpAfter: profile.xp + xp } as Reward };
  });
}
