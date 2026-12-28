// src/server/lineOa.ts
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// src/game.ts
var ATTRS = ["con", "foc", "dis", "str", "int"];
var XP_BY_DIFFICULTY = { easy: 25, medium: 50, hard: 80 };
var STAT_BY_DIFFICULTY = { easy: 1, medium: 2, hard: 3 };
var ALL_CLEAR_BONUS = 50;
function todayKey(now = /* @__PURE__ */ new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function xpToNext(level) {
  return 100 + 25 * (level - 1);
}
function levelInfo(totalXp) {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level += 1;
  }
  return { level, into: rest, needed: xpToNext(level) };
}
var RANKS = [
  { min: 55, rank: "S" },
  { min: 40, rank: "A" },
  { min: 30, rank: "B" },
  { min: 20, rank: "C" },
  { min: 10, rank: "D" },
  { min: 1, rank: "E" }
];
function rankOf(level) {
  return (RANKS.find((r) => level >= r.min) ?? RANKS[RANKS.length - 1]).rank;
}
function completionRatio(quest, entry) {
  if (!entry) return 0;
  if (entry.status === "done") return 1;
  if (entry.status === "skipped") return 0;
  if (quest.target && quest.target > 0) {
    return Math.max(0, Math.min(1, (entry.progress ?? 0) / quest.target));
  }
  return entry.status === "partial" ? 0.5 : 0;
}
function settleDay(quests, entries, cleared = []) {
  let xp = 0;
  const statGains = {};
  const ratios = {};
  let allClear = quests.some((q) => q.active !== false);
  for (const q of quests) {
    const removed = q.active === false;
    if (removed && !entries[q.id]) continue;
    const ratio = completionRatio(q, entries[q.id]);
    ratios[q.id] = ratio;
    if (ratio < 1 && !removed) allClear = false;
    if (ratio <= 0) continue;
    xp += Math.round(XP_BY_DIFFICULTY[q.difficulty] * ratio);
    const gain = Math.round(STAT_BY_DIFFICULTY[q.difficulty] * ratio * 10) / 10;
    statGains[q.attr] = Math.round(((statGains[q.attr] ?? 0) + gain) * 10) / 10;
  }
  if (!allClear && cleared.length > 0) allClear = cleared.every((id) => (ratios[id] ?? 0) >= 1);
  if (allClear) xp += ALL_CLEAR_BONUS;
  return { xp, statGains, allClear, ratios };
}
function addStats(base, gains) {
  const out = { ...base };
  for (const a of ATTRS) out[a] = Math.round((out[a] + (gains[a] ?? 0)) * 10) / 10;
  return out;
}
function statsDiff(after, before) {
  const out = {};
  for (const a of ATTRS) {
    const d = Math.round(((after[a] ?? 0) - (before[a] ?? 0)) * 10) / 10;
    if (d !== 0) out[a] = d;
  }
  return out;
}

// src/shop.ts
var ITEMS = [
  // 賽季外框（賽季結算獲得）
  { id: "frame-d0", kind: "frame", name: "\u9752\u9285\u5916\u6846", desc: "\u5B8C\u6210\u4E00\u500B\u9752\u9285\u7D44\u8CFD\u5B63", price: null, value: "linear-gradient(135deg,#f3b27a,#7c3f1d)" },
  { id: "frame-d1", kind: "frame", name: "\u767D\u9280\u5916\u6846", desc: "\u5B8C\u6210\u4E00\u500B\u767D\u9280\u7D44\u8CFD\u5B63", price: null, value: "linear-gradient(135deg,#f8fafc,#64748b)" },
  { id: "frame-d2", kind: "frame", name: "\u9EC3\u91D1\u5916\u6846", desc: "\u5B8C\u6210\u4E00\u500B\u9EC3\u91D1\u7D44\u8CFD\u5B63", price: null, value: "linear-gradient(135deg,#fde68a,#b45309)" },
  { id: "frame-d3", kind: "frame", name: "\u947D\u77F3\u5916\u6846", desc: "\u5B8C\u6210\u4E00\u500B\u947D\u77F3\u7D44\u8CFD\u5B63", price: null, value: "linear-gradient(135deg,#cffafe,#0891b2,#a5f3fc)" },
  { id: "frame-d4", kind: "frame", name: "\u5927\u5E2B\u5916\u6846", desc: "\u5B8C\u6210\u4E00\u500B\u5927\u5E2B\u7D44\u8CFD\u5B63", price: null, value: "conic-gradient(#c084fc,#38bdf8,#facc15,#c084fc)" },
  // 商店外框
  { id: "frame-neon", kind: "frame", name: "\u9713\u8679\u5916\u6846", desc: "\u7CFB\u7D71\u85CD\u9713\u8679", price: 150, value: "linear-gradient(135deg,#a5f3fc,#0ea5e9)" },
  { id: "frame-crimson", kind: "frame", name: "\u8D64\u7D05\u5916\u6846", desc: "\u71C3\u71D2\u7684\u7D05", price: 150, value: "linear-gradient(135deg,#fecaca,#dc2626)" },
  { id: "frame-jade", kind: "frame", name: "\u7FE1\u7FE0\u5916\u6846", desc: "\u6C89\u975C\u7684\u7DA0", price: 150, value: "linear-gradient(135deg,#bbf7d0,#059669)" },
  { id: "frame-void", kind: "frame", name: "\u865B\u7A7A\u5916\u6846", desc: "\u6697\u5F71\u7D2B\u6F29\u6E26", price: 300, value: "conic-gradient(#312e81,#a855f7,#0f172a,#a855f7,#312e81)" },
  // 賽季桌布（晉級獲得）
  { id: "wall-d1", kind: "wallpaper", name: "\u767D\u9280\u4E4B\u9580", desc: "\u6649\u7D1A\u767D\u9280\u7D44", price: null, value: "radial-gradient(900px 500px at 50% -120px, rgba(203,213,225,.28), transparent 70%)" },
  { id: "wall-d2", kind: "wallpaper", name: "\u9EC3\u91D1\u4E4B\u9580", desc: "\u6649\u7D1A\u9EC3\u91D1\u7D44", price: null, value: "radial-gradient(900px 500px at 50% -120px, rgba(250,204,21,.25), transparent 70%)" },
  { id: "wall-d3", kind: "wallpaper", name: "\u947D\u77F3\u4E4B\u9580", desc: "\u6649\u7D1A\u947D\u77F3\u7D44", price: null, value: "radial-gradient(900px 500px at 50% -120px, rgba(103,232,249,.3), transparent 70%)" },
  { id: "wall-d4", kind: "wallpaper", name: "\u5927\u5E2B\u4E4B\u9580", desc: "\u6649\u7D1A\u5927\u5E2B\u7D44", price: null, value: "radial-gradient(900px 500px at 50% -120px, rgba(192,132,252,.32), transparent 70%), radial-gradient(500px 400px at 0% 100%, rgba(250,204,21,.12), transparent 70%)" },
  // 商店桌布
  { id: "wall-stars", kind: "wallpaper", name: "\u661F\u5875", desc: "\u7D30\u5C0F\u7684\u661F\u9EDE", price: 200, value: "radial-gradient(circle at 20% 30%, #fff9 0 1px, transparent 1.5px), radial-gradient(circle at 70% 60%, #fff7 0 1px, transparent 1.5px), radial-gradient(circle at 40% 80%, #fff8 0 1.2px, transparent 2px), radial-gradient(circle at 85% 15%, #fff9 0 1px, transparent 1.5px), radial-gradient(circle at 10% 70%, #fff6 0 1px, transparent 1.5px), radial-gradient(circle at 55% 25%, #fff7 0 1px, transparent 1.5px)" },
  { id: "wall-grid", kind: "wallpaper", name: "\u7CFB\u7D71\u7DB2\u683C", desc: "HUD \u7DDA\u6846", price: 200, value: "repeating-linear-gradient(0deg, rgba(var(--acc-rgb),.07) 0 1px, transparent 1px 28px), repeating-linear-gradient(90deg, rgba(var(--acc-rgb),.07) 0 1px, transparent 1px 28px)" },
  { id: "wall-aurora", kind: "wallpaper", name: "\u6975\u5149", desc: "\u7DA0\u8207\u7D2B\u7684\u6975\u5149", price: 250, value: "radial-gradient(700px 300px at 20% 0%, rgba(52,211,153,.2), transparent 70%), radial-gradient(700px 300px at 80% 10%, rgba(168,85,247,.2), transparent 70%)" },
  { id: "wall-abyss", kind: "wallpaper", name: "\u6DF1\u6DF5", desc: "\u5E95\u90E8\u6E67\u51FA\u7684\u7D05\u5149", price: 250, value: "radial-gradient(800px 400px at 50% 110%, rgba(220,38,38,.25), transparent 70%)" },
  // 主題色
  { id: "theme-ice", kind: "theme", name: "\u51B0\u6676\u4E3B\u984C", desc: "\u51B7\u767D\u85CD\u4E3B\u984C\u8272", price: 300, value: "ice" },
  { id: "theme-rose", kind: "theme", name: "\u8594\u8587\u4E3B\u984C", desc: "\u7C89\u7D05\u4E3B\u984C\u8272", price: 300, value: "rose" }
];
function itemOf(id) {
  return id ? ITEMS.find((i) => i.id === id) : void 0;
}
function crystalsFromXp(xp) {
  return Math.max(0, Math.floor(xp / 10));
}

// src/moves.ts
var MOVES_START = "2027-01";
function isMoveQuest(q) {
  return /運動|伸展|放鬆|挑戰/.test(q.title);
}
var MOVE_KINDS = ["ex", "relax", "ch"];
function moveKind(title) {
  return /挑戰/.test(title) ? "ch" : /伸展|放鬆/.test(title) ? "relax" : "ex";
}
function movesBy(quests, entries) {
  const by = { ex: 0, relax: 0, ch: 0 };
  for (const q of quests) {
    if (q.fixed && isMoveQuest(q) && entries[q.id]?.status === "done") by[moveKind(q.title)] = 1;
  }
  return by;
}
function movesField(month) {
  return `moves_${month.replace("-", "")}`;
}
function movesByField(month) {
  return `movesBy_${month.replace("-", "")}`;
}
function monthMovesBy(p, month) {
  const m = p.moves?.id === month ? p.moves : void 0;
  return { ex: m?.ex ?? 0, relax: m?.relax ?? 0, ch: m?.ch ?? 0 };
}
function monthMoves(p, month) {
  return p.moves?.id === month ? p.moves.count : 0;
}
function nextMoves(p, date, doneNow, applied, appliedTotal) {
  const month = date.slice(0, 7);
  if (p.moves && p.moves.id > month) return { id: p.moves.id, count: p.moves.count, ...monthMovesBy(p, p.moves.id) };
  if (month < MOVES_START) return { id: month, count: 0, ex: 0, relax: 0, ch: 0 };
  const old = monthMovesBy(p, month);
  const by = {};
  for (const k of MOVE_KINDS) by[k] = Math.max(0, old[k] + doneNow[k] - (applied[k] ?? 0));
  const sum = (x) => (x.ex ?? 0) + (x.relax ?? 0) + (x.ch ?? 0);
  return { id: month, count: Math.max(0, monthMoves(p, month) + sum(doneNow) - (appliedTotal ?? sum(applied))), ...by };
}

// src/dayApply.ts
function removedIds(quests, entries) {
  const have = new Set(quests.map((q) => q.id));
  return Object.keys(entries ?? {}).filter((id) => !have.has(id));
}
function applyDayChange(profile, day, quests, entries, date) {
  const result = settleDay(quests, entries, day.clearedWith);
  const clearedWith = day.clearedWith ?? (result.allClear ? quests.filter((q) => q.active !== false).map((q) => q.id) : null);
  const xp = result.xp - (day.xpApplied ?? 0);
  const crystalsNow = crystalsFromXp(result.xp);
  const crystals = crystalsNow - (day.crystalsApplied ?? 0);
  const byNow = movesBy(quests, entries);
  const movesNow = byNow.ex + byNow.relax + byNow.ch;
  const moves = nextMoves(profile, date, byNow, day.movesByApplied ?? {}, day.movesApplied ?? 0);
  return {
    xp,
    profilePatch: {
      moves,
      xp: Math.max(0, profile.xp + xp),
      stats: addStats(profile.stats, statsDiff(result.statGains, day.statsApplied ?? {})),
      crystals: Math.max(0, (profile.crystals ?? 0) + crystals)
    },
    dayDoc: {
      entries,
      settled: false,
      xpApplied: result.xp,
      statsApplied: result.statGains,
      crystalsApplied: crystalsNow,
      movesApplied: movesNow,
      movesByApplied: byNow,
      ...clearedWith ? { clearedWith } : {},
      // 以前結算過的日子：留著記號，再結算時天數才不會重複加
      ...day.closedOnce ? { closedOnce: true, allClear: !!day.allClear } : {}
    }
  };
}
function checkinKind(text) {
  if (/做完.*「運動」/.test(text)) return "ex";
  if (/做完.*「(拉伸|伸展|放鬆)」/.test(text)) return "relax";
  return null;
}
var CHECKIN_TITLE = { ex: "\u904B\u52D5", relax: "\u4F38\u5C55\uFF08\u653E\u9B06\uFF09" };
function checkinEntries(quests, entries, kind) {
  const q = quests.find((x) => x.fixed && x.active && x.title === CHECKIN_TITLE[kind]);
  if (!q) return null;
  const cur = entries[q.id];
  if (cur?.status === "done") return null;
  return { ...entries, [q.id]: { status: "done", ...q.target ? { progress: Math.max(cur?.progress ?? 0, q.target) } : {} } };
}

// src/data.ts
var AVATARS = [
  { id: "p-hunter", glyph: "\u7375", from: "#38bdf8", to: "#1e3a8a", img: "/icons/hunter-180.png" },
  { id: "p-jade", glyph: "\u7FE0", from: "#34d399", to: "#065f46", img: "/icons/jade-180.png" },
  { id: "p-shadow", glyph: "\u5F71", from: "#a78bfa", to: "#312e81", img: "/icons/shadow-180.png" },
  { id: "p-light", glyph: "\u5149", from: "#facc15", to: "#854d0e", img: "/icons/light-180.png" },
  { id: "p-holy", glyph: "\u8056", from: "#fde68a", to: "#78350f", img: "/icons/holy-180.png" },
  { id: "p-flame", glyph: "\u7130", from: "#fb923c", to: "#9a3412", img: "/icons/flame-180.png" },
  // 長輩版：2D 溫馨動物（public/avatars/*.svg）
  { id: "e-cat", glyph: "\u8C93", from: "#fde7c8", to: "#fde7c8", img: "/avatars/cat.svg", elder: true },
  { id: "e-dog", glyph: "\u72D7", from: "#e6f0d8", to: "#e6f0d8", img: "/avatars/dog.svg", elder: true },
  { id: "e-rabbit", glyph: "\u5154", from: "#fbe1e6", to: "#fbe1e6", img: "/avatars/rabbit.svg", elder: true },
  { id: "e-bear", glyph: "\u718A", from: "#efe3d3", to: "#efe3d3", img: "/avatars/bear.svg", elder: true },
  { id: "e-panda", glyph: "\u8C93\u718A", from: "#dcefe6", to: "#dcefe6", img: "/avatars/panda.svg", elder: true },
  { id: "e-chick", glyph: "\u5C0F\u96DE", from: "#dbe9f7", to: "#dbe9f7", img: "/avatars/chick.svg", elder: true },
  { id: "blade", glyph: "\u528D", from: "#0ea5e9", to: "#1e3a8a" },
  { id: "shield", glyph: "\u76FE", from: "#22d3ee", to: "#0f766e" },
  { id: "bow", glyph: "\u5F13", from: "#a3e635", to: "#166534" },
  { id: "flame", glyph: "\u7130", from: "#fb923c", to: "#9a3412" },
  { id: "frost", glyph: "\u971C", from: "#93c5fd", to: "#3730a3" },
  { id: "thunder", glyph: "\u96F7", from: "#facc15", to: "#854d0e" },
  { id: "shadow", glyph: "\u5F71", from: "#a78bfa", to: "#312e81" },
  { id: "moon", glyph: "\u6708", from: "#e2e8f0", to: "#334155" }
];
var PICKABLE_AVATARS = AVATARS.filter((a) => a.img && !a.elder);
var ELDER_AVATARS = AVATARS.filter((a) => a.elder);

// src/insights.ts
var JOBS = {
  str: { name: "\u6230\u58EB", desc: "\u4EE5\u8EAB\u9AD4\u70BA\u6B66\u5668\uFF0C\u9760\u884C\u52D5\u7A81\u7834\u4E00\u5207\u3002" },
  int: { name: "\u6CD5\u5E2B", desc: "\u4EE5\u77E5\u8B58\u70BA\u529B\u91CF\uFF0C\u6301\u7E8C\u5B78\u7FD2\u8207\u601D\u8003\u3002" },
  foc: { name: "\u523A\u5BA2", desc: "\u5FC3\u7121\u65C1\u9A16\uFF0C\u5728\u95DC\u9375\u6642\u523B\u5168\u529B\u4E00\u64CA\u3002" },
  dis: { name: "\u9A0E\u58EB", desc: "\u56B4\u5B88\u7D00\u5F8B\uFF0C\u65E5\u5FA9\u4E00\u65E5\u5B88\u8B77\u81EA\u5DF1\u7684\u7BC0\u594F\u3002" },
  con: { name: "\u9818\u8896", desc: "\u76F8\u4FE1\u81EA\u5DF1\uFF0C\u4E5F\u5E36\u52D5\u8EAB\u908A\u7684\u4EBA\u524D\u9032\u3002" }
};
var PAIR_JOBS = {
  "str+int": { name: "\u9B54\u528D\u58EB", desc: "\u8EAB\u9AD4\u8207\u982D\u8166\u540C\u6642\u935B\u934A\u7684\u7A00\u6709\u8077\u696D\u3002" },
  "str+foc": { name: "\u72C2\u6230\u58EB", desc: "\u5C08\u6CE8\u5730\u628A\u529B\u91CF\u63A8\u5230\u6975\u9650\u3002" },
  "str+dis": { name: "\u8056\u9A0E\u58EB", desc: "\u898F\u5F8B\u8A13\u7DF4\u3001\u7A69\u5B9A\u8B8A\u5F37\u3002" },
  "str+con": { name: "\u9B25\u58EB", desc: "\u81EA\u4FE1\u53C8\u5F37\u58EF\uFF0C\u6562\u65BC\u6311\u6230\u3002" },
  "int+foc": { name: "\u8CE2\u8005", desc: "\u9577\u6642\u9593\u6DF1\u5EA6\u601D\u8003\u7684\u6C42\u77E5\u8005\u3002" },
  "int+dis": { name: "\u5B78\u8005", desc: "\u6BCF\u5929\u7D2F\u7A4D\u4E00\u9EDE\uFF0C\u77E5\u8B58\u8907\u5229\u6210\u9577\u3002" },
  "int+con": { name: "\u5148\u77E5", desc: "\u7528\u77E5\u8B58\u770B\u898B\u65B9\u5411\uFF0C\u4E26\u52C7\u6562\u8AAA\u51FA\u4F86\u3002" },
  "foc+dis": { name: "\u6697\u6BBA\u8005", desc: "\u7CBE\u6E96\u3001\u5B89\u975C\u3001\u5F9E\u4E0D\u5931\u624B\u7684\u57F7\u884C\u529B\u3002" },
  "foc+con": { name: "\u904A\u4FE0", desc: "\u81EA\u5728\u800C\u5C08\u6CE8\uFF0C\u8D70\u81EA\u5DF1\u7684\u8DEF\u3002" },
  "dis+con": { name: "\u6307\u63EE\u5B98", desc: "\u4EE5\u8EAB\u4F5C\u5247\uFF0C\u81EA\u5F8B\u5E36\u4F86\u4FE1\u4EFB\u3002" }
};
function jobOf(stats) {
  const sorted = [...ATTRS].sort((a2, b2) => stats[b2] - stats[a2]);
  const vals = ATTRS.map((a2) => stats[a2]);
  const avg = vals.reduce((x, y) => x + y, 0) / vals.length;
  const spread = Math.max(...vals) - Math.min(...vals);
  if (avg > 0 && spread <= avg * 0.15) return { name: "\u5168\u80FD\u8005", desc: "\u4E94\u5927\u5C6C\u6027\u5E73\u5747\u767C\u5C55\uFF0C\u6C92\u6709\u77ED\u677F\u3002", main: [] };
  const [a, b] = sorted;
  if (stats[a] - stats[b] <= stats[a] * 0.1) {
    const key = ATTRS.indexOf(a) < ATTRS.indexOf(b) ? `${a}+${b}` : `${b}+${a}`;
    const pair = PAIR_JOBS[key] ?? PAIR_JOBS[`${b}+${a}`] ?? PAIR_JOBS[`${a}+${b}`];
    if (pair) return { ...pair, main: [a, b] };
  }
  return { ...JOBS[a], main: [a] };
}

// src/season.ts
var DIVISIONS = [
  { name: "\u9752\u9285", color: "#d08b5b", ink: "#8a4b1a" },
  { name: "\u767D\u9280", color: "#cbd5e1", ink: "#475569" },
  { name: "\u9EC3\u91D1", color: "#facc15", ink: "#854d0e" },
  { name: "\u947D\u77F3", color: "#67e8f9", ink: "#0e7490" },
  { name: "\u5927\u5E2B", color: "#c084fc", ink: "#7e22ce" }
];
var PROMOTE_AT = [1500, 2500, 3500, 4500, Infinity];
var KEEP_AT = [0, 600, 1e3, 1500, 2e3];
function seasonId(date = todayKey()) {
  return date.slice(0, 7);
}
function seasonField(id) {
  return `season_${id.replace("-", "")}`;
}
function seasonXp(p) {
  return p.season ? Math.max(0, p.xp - p.season.baseXp) : 0;
}
function nextDivision(division, xp) {
  if (xp >= PROMOTE_AT[division]) return Math.min(DIVISIONS.length - 1, division + 1);
  if (division > 0 && xp < KEEP_AT[division]) return division - 1;
  return division;
}
function seasonRewards(division, next) {
  const out = [`frame-d${division}`];
  if (next > division) out.push(`wall-d${next}`);
  return out;
}
function rolloverSeason(p, date = todayKey()) {
  const id = seasonId(date);
  if (!p.season) return { season: { id, baseXp: p.xp, division: 0 }, result: null };
  if (p.season.id >= id) return null;
  const xp = seasonXp(p);
  const next = nextDivision(p.season.division, xp);
  return {
    season: { id, baseXp: p.xp, division: next },
    result: { id: p.season.id, xp, division: p.season.division, next, rewards: seasonRewards(p.season.division, next) }
  };
}
function seasonPatch(p, date = todayKey()) {
  const r = rolloverSeason(p, date);
  if (!r) return null;
  const patch = { season: r.season };
  if (!r.result) return { patch, result: null, text: "" };
  const { id, xp, division, next, rewards } = r.result;
  patch.owned = Array.from(/* @__PURE__ */ new Set([...p.owned ?? [], ...rewards]));
  const frame = `frame-d${division}`;
  const wear = !p.frame || /^frame-d\d$/.test(p.frame);
  if (wear) patch.frame = frame;
  const move = next > division ? `\u5347\u4E0A${DIVISIONS[next].name}\u7D44` : next < division ? `\u964D\u5230${DIVISIONS[next].name}\u7D44` : `\u7559\u5728${DIVISIONS[next].name}\u7D44`;
  const text = `${Number(id.slice(5))} \u6708\u7D50\u7B97\uFF1A\u9019\u500B\u6708\u7D2F\u7A4D ${xp.toLocaleString("en-US")} \u6D3B\u529B\u503C\uFF0C${move}\u3002${wear ? "\u982D\u50CF\u63DB\u4E0A\u4E86" : "\u62FF\u5230\u4E86"}\u300C${itemOf(frame)?.name ?? "\u5916\u6846"}\u300D\u3002`;
  return { patch, result: r.result, text };
}

// src/publicProfile.ts
function publicOf(uid, p, month) {
  const level = levelInfo(p.xp).level;
  const sid = p.season?.id ?? month;
  const sxp = seasonXp(p);
  const months = /* @__PURE__ */ new Set([month]);
  if (p.moves && p.moves.id >= MOVES_START) months.add(p.moves.id);
  return {
    uid,
    name: p.name,
    avatar: p.avatar,
    ...p.frame ? { frame: p.frame } : {},
    level,
    rank: rankOf(level),
    job: jobOf(p.stats).name,
    xp: p.xp,
    dayStreak: p.dayStreak ?? 0,
    lastActiveDate: p.lastActiveDate ?? null,
    activeDates: (p.activeDates ?? []).slice(-66),
    friendCode: p.friendCode ?? "",
    seasonId: sid,
    seasonXp: sxp,
    division: p.season?.division ?? 0,
    [seasonField(sid)]: sxp,
    ...Object.fromEntries([...months].flatMap((m) => [[movesField(m), monthMoves(p, m)], [movesByField(m), monthMovesBy(p, m)]]))
  };
}

// src/reminder.ts
var DEFAULT_TZ = "Asia/Taipei";
function zonedParts(now, tz) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23"
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
var REMINDER_HOURS = Array.from({ length: 18 }, (_, i) => i + 5);

// src/server/lineOa.ts
var MINI_APP_URL = "https://miniapp.line.me/2013326568-lkl3AwIH";
var TOKEN_TTL = 7 * 24 * 60 * 60 * 1e3;
function verifySignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  const want = createHmac("sha256", secret).update(rawBody).digest();
  const got = Buffer.from(signature, "base64");
  return got.length === want.length && timingSafeEqual(got, want);
}
var today = () => zonedParts(/* @__PURE__ */ new Date(), DEFAULT_TZ).date;
async function checkinUser(db, uid, kind, date = today()) {
  const userRef = db.doc(`users/${uid}`);
  const dayRef = db.doc(`users/${uid}/days/${date}`);
  return db.runTransaction(async (tx) => {
    const pSnap = await tx.get(userRef);
    const stored = pSnap.data();
    if (!stored?.onboarded) return false;
    const dSnap = await tx.get(dayRef);
    const qSnap = await tx.get(db.collection(`users/${uid}/quests`).where("active", "==", true));
    const day = dSnap.exists ? dSnap.data() : { entries: {}, settled: false };
    if (day.settled) return false;
    const active = qSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const entries = checkinEntries(active, { ...day.entries }, kind);
    if (!entries) return false;
    const gone = removedIds(active, day.entries).map((id) => db.doc(`users/${uid}/quests/${id}`));
    const goneSnaps = gone.length ? await tx.getAll(...gone) : [];
    const quests = [...active, ...goneSnaps.filter((d) => d.exists).map((d) => ({ ...d.data(), id: d.id, active: false }))];
    const season = seasonPatch(stored, date);
    const profile = { ...stored, ...season?.patch };
    const { profilePatch, dayDoc } = applyDayChange(profile, day, quests, entries, date);
    const patch = { ...season?.patch, ...profilePatch };
    tx.update(userRef, patch);
    tx.set(dayRef, dayDoc);
    tx.set(db.doc(`publicProfiles/${uid}`), { ...publicOf(uid, { ...profile, ...patch }, date.slice(0, 7)), updatedAt: Date.now() }, { merge: true });
    if (season?.result) {
      tx.set(db.doc(`users/${uid}/seasons/${season.result.id}`), { ...season.result, at: Date.now() });
      tx.set(db.collection(`users/${uid}/inbox`).doc(), { type: "season", text: season.text, at: Date.now() });
    }
    return true;
  });
}
async function handleEvents(db, events) {
  const replies = [];
  for (const ev of events) {
    try {
      const r = await handleEvent(db, ev);
      if (r) replies.push(r);
    } catch (e) {
      console.error("lineOa event failed", e);
    }
  }
  return replies;
}
async function handleEvent(db, ev) {
  if (ev.type !== "message" || ev.message?.type !== "text" || !ev.source?.userId) return null;
  const kind = checkinKind(ev.message.text ?? "");
  if (!kind) return null;
  const oaUid = ev.source.userId;
  const link = await db.doc(`lineOaLinks/${oaUid}`).get();
  if (link.exists) {
    await checkinUser(db, String(link.get("uid")), kind);
    return null;
  }
  const token = randomBytes(16).toString("hex");
  await db.doc(`lineLinkTokens/${token}`).set({ oaUid, kind, date: today(), exp: Date.now() + TOKEN_TTL });
  if (!ev.replyToken) return null;
  return {
    replyToken: ev.replyToken,
    text: `\u7B2C\u4E00\u6B21\u4F7F\u7528\uFF0C\u8ACB\u9EDE\u4E0B\u9762\u7684\u9023\u7D50\uFF0C\u7528 LINE \u767B\u5165\u300C\u5065\u904B\u52D5\u300DApp\uFF08\u53EA\u8981\u4E00\u6B21\uFF09\u3002\u7D81\u5B9A\u5F8C\uFF0C\u5728\u9019\u88E1\u6309\u300C\u904B\u52D5\u7D00\u9304\u300D\u300C\u62C9\u4F38\u7D00\u9304\u300D\u5C31\u6703\u81EA\u52D5\u5E6B\u4F60\u8A18\u5206\uFF0C\u4E0A\u6392\u884C\u699C\uFF01
${MINI_APP_URL}?link=${token}`
  };
}
async function linkAccount(db, uid, token) {
  if (!/^[a-f0-9]{32}$/.test(token)) return { ok: false, reason: "bad-token" };
  const ref = db.doc(`lineLinkTokens/${token}`);
  const snap = await ref.get();
  if (!snap.exists) return { ok: false, reason: "used-or-missing" };
  const t = snap.data();
  await ref.delete();
  if (t.exp < Date.now()) return { ok: false, reason: "expired" };
  await db.doc(`lineOaLinks/${t.oaUid}`).set({ uid, at: Date.now() });
  const recorded = t.date === today() ? await checkinUser(db, uid, t.kind, t.date).catch(() => false) : false;
  return { ok: true, recorded };
}
async function issueAccessToken(channelId, secret) {
  const res = await fetch("https://api.line.me/v2/oauth/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: channelId, client_secret: secret })
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`token ${res.status}`);
  return j.access_token;
}
async function reply(accessToken, replyToken, text) {
  const res = await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ replyToken, messages: [{ type: "text", text }] })
  });
  if (!res.ok) console.error("LINE reply failed", res.status, (await res.text().catch(() => "")).slice(0, 300));
}
export {
  MINI_APP_URL,
  checkinUser,
  handleEvents,
  issueAccessToken,
  linkAccount,
  reply,
  verifySignature
};
