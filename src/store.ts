import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection, doc, onSnapshot, runTransaction, setDoc, updateDoc, writeBatch, deleteField,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import {
  addStats, initialStats, nextDayStreak, nextQuestState, settleDay, todayKey,
  type Attr, type DayEntry, type DayLog, type Profile, type Quest, type SettleResult,
} from './game';
import type { QuestTemplate } from './data';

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
    tx.update(userRef(uid), {
      xp: profile.xp + result.xp,
      stats: addStats(profile.stats, result.statGains),
      ...streak,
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
