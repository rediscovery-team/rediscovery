import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PENALTY_XP, dayRate, penaltyTask, settlePenalty, type Quest, type DayLog } from '../src/game.ts';
import { nextDivision, rolloverSeason, seasonDaysLeft, seasonField, seasonRewards, seasonXp, toPromote } from '../src/season.ts';
import { ITEMS, cannotBuy, crystalsFromTier, crystalsFromXp } from '../src/shop.ts';
import { habitFirstVsNow, jobOf, planSuggestions } from '../src/insights.ts';
import { bmr, dailyGoal, sumMeals } from '../src/nutrition.ts';
import { BREATHS, breathPhase, cycleSeconds, lineAt, MEDITATIONS, mindfulReward } from '../src/tools/mindful.ts';
import { makeFriendCode, normalizeCode, pairStreak, waitingOn } from '../src/social.ts';

const quest = (o: Partial<Quest> = {}): Quest => ({
  id: 'q', title: '喝水', attr: 'dis', difficulty: 'easy', freqPerWeek: 7, target: null, unit: '', active: true,
  order: 0, createdAt: Date.UTC(2026, 11, 1), streak: 0, bestStreak: 0, lastDoneDate: null, weekKey: null, weekCount: 0, ...o,
});

test('penalty: low completion creates tomorrow penalty, missing it costs XP', () => {
  const r1 = settlePenalty(null, '2026-12-08', 0.3);
  assert.equal(r1.xpLoss, 0);
  assert.equal(r1.next?.date, '2026-12-09');
  assert.equal(r1.next?.task, penaltyTask('2026-12-09'));
  // 隔天沒完成懲罰 → 扣 XP；當天表現好 → 不再有懲罰
  const r2 = settlePenalty(r1.next, '2026-12-09', 0.8);
  assert.equal(r2.xpLoss, PENALTY_XP);
  assert.equal(r2.next, null);
  // 完成懲罰 → 不扣
  const r3 = settlePenalty({ ...r1.next!, done: true }, '2026-12-09', 1);
  assert.equal(r3.xpLoss, 0);
  // 關閉懲罰
  assert.equal(settlePenalty(null, '2026-12-08', 0, true).next, null);
  assert.equal(dayRate({ a: 1, b: 0 }), 0.5);
  assert.equal(dayRate({}), 1);
});

test('season rollover, promotion and rewards', () => {
  const first = rolloverSeason({ xp: 500 }, '2026-12-08');
  assert.deepEqual(first, { season: { id: '2026-12', baseXp: 500, division: 0 }, result: null });
  assert.equal(rolloverSeason({ xp: 900, season: first!.season }, '2026-12-31'), null);
  const p = { xp: 2500, season: first!.season };
  assert.equal(seasonXp(p), 2000);
  const next = rolloverSeason(p, '2027-01-01')!;
  assert.equal(next.result?.next, 1);
  assert.deepEqual(next.result?.rewards, ['frame-d0', 'wall-d1']);
  assert.deepEqual(next.season, { id: '2027-01', baseXp: 2500, division: 1 });
  assert.equal(nextDivision(2, 500), 1); // 降級
  assert.equal(nextDivision(0, 0), 0);
  assert.equal(nextDivision(4, 99999), 4);
  assert.equal(toPromote(4, 0), null);
  assert.equal(toPromote(0, 1000), 500);
  assert.equal(seasonField('2026-12'), 'season_202612');
  assert.equal(seasonDaysLeft('2026-12-31'), 1);
  assert.equal(seasonDaysLeft('2026-02-01'), 28);
  // 所有獎勵都在商店物品裡
  for (let d = 0; d < 5; d++) for (const id of seasonRewards(d, Math.min(4, d + 1))) assert.ok(ITEMS.some((i) => i.id === id), id);
});

test('shop', () => {
  const item = ITEMS.find((i) => i.id === 'frame-neon')!;
  assert.equal(cannotBuy({ crystals: 10 }, item), '魔晶石不足');
  assert.equal(cannotBuy({ crystals: 1000 }, item), null);
  assert.equal(cannotBuy({ crystals: 1000, owned: ['frame-neon'] }, item), '已擁有');
  assert.equal(cannotBuy({ crystals: 1000 }, ITEMS.find((i) => i.id === 'frame-d4')!), '賽季獎勵');
  assert.equal(crystalsFromXp(255), 25);
  assert.equal(crystalsFromTier(4), 80);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
});

test('job from stats', () => {
  assert.equal(jobOf({ con: 10, foc: 10, dis: 10, str: 10, int: 10 }).name, '全能者');
  assert.equal(jobOf({ con: 5, foc: 5, dis: 5, str: 30, int: 5 }).name, '戰士');
  assert.equal(jobOf({ con: 5, foc: 5, dis: 5, str: 30, int: 29 }).name, '魔劍士');
  assert.equal(jobOf({ con: 20, foc: 5, dis: 21, str: 5, int: 5 }).name, '指揮官');
});

test('habit first week vs now', () => {
  const q = quest({ target: 2, unit: '升' });
  const days: Record<string, DayLog> = {};
  for (let i = 1; i <= 14; i++) {
    const d = `2026-12-${String(i).padStart(2, '0')}`;
    days[d] = { settled: true, entries: { q: { status: 'partial', progress: i <= 7 ? 1 : 1.5 } } };
  }
  const c = habitFirstVsNow(q, days, '2026-12-14')!;
  assert.equal(c.kind, 'amount');
  assert.equal(c.first, 1);
  assert.equal(c.now, 1.5);
  assert.equal(habitFirstVsNow(q, { '2026-12-01': days['2026-12-01'] }, '2026-12-14'), null);
});

test('plan suggestions', () => {
  const low = quest({ id: 'a', target: 30, unit: '分鐘' });
  const high = quest({ id: 'b', title: '早起', difficulty: 'easy' });
  const s = planSuggestions([{ quest: low, rate: 0.2, expected: 10 }, { quest: high, rate: 0.95, expected: 14 }], '2026-12-20');
  assert.equal(s[0].kind, 'reduce');
  assert.equal(s[0].patch?.target, 21);
  assert.equal(s[1].kind, 'increase');
  assert.equal(s[1].patch?.difficulty, 'medium');
  // 只有紀律屬性的任務 → 建議補其他 4 個屬性
  assert.equal(s.filter((x) => x.kind === 'add').length, 4);
  // 太新的任務不給建議
  assert.equal(planSuggestions([{ quest: low, rate: 0.1, expected: 2 }], '2026-12-03').filter((x) => x.kind !== 'add').length, 0);
});

test('nutrition goal', () => {
  assert.equal(bmr('m', 30, 175, 70), 1649);
  const g = dailyGoal({ sex: 'm', age: 30, height: 175, weight: 70, activity: 1.55, goal: 'lose' });
  assert.equal(g.kcal, 2160);
  assert.equal(g.protein, 140);
  assert.ok(Math.abs(g.protein * 4 + g.carbs * 4 + g.fat * 9 - g.kcal) < 10);
  assert.equal(dailyGoal({ sex: 'f', age: 80, height: 140, weight: 35, activity: 1.2, goal: 'lose' }).kcal, 1200);
  assert.deepEqual(sumMeals([{ kcal: 100, protein: 1.25, carbs: 2, fat: 3 }, { kcal: 50, protein: 1, carbs: 0, fat: 0 }]), { kcal: 150, protein: 2.3, carbs: 2, fat: 3 });
});

test('breathing and meditation timing', () => {
  const box = BREATHS.find((b) => b.id === 'box')!;
  assert.equal(cycleSeconds(box), 16);
  assert.deepEqual(breathPhase(box, 5), { step: 1, progress: 0.25, cycle: 0 });
  const p48 = BREATHS.find((b) => b.id === '4-8')!;
  assert.equal(breathPhase(p48, 6).step, 2); // 跳過 0 秒的屏息
  assert.equal(breathPhase(p48, 13).cycle, 1);
  for (const m of MEDITATIONS) {
    assert.ok(m.lines.every(([t], i) => i === 0 || t > m.lines[i - 1][0]), m.id);
    assert.ok(m.lines[m.lines.length - 1][0] < m.minutes * 60, m.id);
  }
  assert.equal(lineAt(MEDITATIONS[0], 15), 1);
  assert.deepEqual(mindfulReward(0.5), { xp: 0, foc: 0 });
  assert.equal(mindfulReward(5).xp, 10);
});

test('friends', () => {
  const code = makeFriendCode();
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(normalizeCode(' ab-c12x9 '), 'ABC12X');
  assert.equal(pairStreak(['2026-12-06', '2026-12-07', '2026-12-08'], ['2026-12-07', '2026-12-08'], '2026-12-08'), 2);
  // 今天還沒一起完成 → 從昨天算
  assert.equal(pairStreak(['2026-12-06', '2026-12-07'], ['2026-12-06', '2026-12-07', '2026-12-08'], '2026-12-08'), 2);
  assert.equal(pairStreak([], ['2026-12-08'], '2026-12-08'), 0);
  assert.equal(waitingOn(['2026-12-08'], [], '2026-12-08'), 'friend');
  assert.equal(waitingOn(['2026-12-08'], ['2026-12-08'], '2026-12-08'), null);
});
