// src/server/lineOa.ts
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// src/game.ts
var ATTRS = ["con", "foc", "dis", "str", "int"];
var XP_BY_DIFFICULTY = { easy: 25, medium: 50, hard: 80 };
var STAT_BY_DIFFICULTY = { easy: 1, medium: 2, hard: 3 };
var ALL_CLEAR_BONUS = 50;
function completionRatio(quest, entry) {
  if (!entry) return 0;
  if (entry.status === "done") return 1;
  if (entry.status === "skipped") return 0;
  if (quest.target && quest.target > 0) {
    return Math.max(0, Math.min(1, (entry.progress ?? 0) / quest.target));
  }
  return entry.status === "partial" ? 0.5 : 0;
}
function settleDay(quests, entries) {
  let xp = 0;
  const statGains = {};
  const ratios = {};
  let allClear = quests.length > 0;
  for (const q of quests) {
    const ratio = completionRatio(q, entries[q.id]);
    ratios[q.id] = ratio;
    if (ratio < 1) allClear = false;
    if (ratio <= 0) continue;
    xp += Math.round(XP_BY_DIFFICULTY[q.difficulty] * ratio);
    const gain = Math.round(STAT_BY_DIFFICULTY[q.difficulty] * ratio * 10) / 10;
    statGains[q.attr] = Math.round(((statGains[q.attr] ?? 0) + gain) * 10) / 10;
  }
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
function monthMovesBy(p, month) {
  const m = p.moves?.id === month ? p.moves : void 0;
  return { ex: m?.ex ?? 0, relax: m?.relax ?? 0, ch: m?.ch ?? 0 };
}
function monthMoves(p, month) {
  return p.moves?.id === month ? p.moves.count : 0;
}
function nextMoves(p, date, doneNow, applied, appliedTotal) {
  const month = date.slice(0, 7);
  if (month < MOVES_START) return { id: month, count: 0, ex: 0, relax: 0, ch: 0 };
  const old = monthMovesBy(p, month);
  const by = {};
  for (const k of MOVE_KINDS) by[k] = Math.max(0, old[k] + doneNow[k] - (applied[k] ?? 0));
  const sum = (x) => (x.ex ?? 0) + (x.relax ?? 0) + (x.ch ?? 0);
  return { id: month, count: Math.max(0, monthMoves(p, month) + sum(doneNow) - (appliedTotal ?? sum(applied))), ...by };
}

// src/dayApply.ts
function applyDayChange(profile, day, quests, entries, date) {
  const result = settleDay(quests, entries);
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
      movesByApplied: byNow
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
    const profile = pSnap.data();
    if (!profile?.onboarded) return false;
    const dSnap = await tx.get(dayRef);
    const qSnap = await tx.get(db.collection(`users/${uid}/quests`).where("active", "==", true));
    const day = dSnap.exists ? dSnap.data() : { entries: {}, settled: false };
    if (day.settled) return false;
    const quests = qSnap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const entries = checkinEntries(quests, { ...day.entries }, kind);
    if (!entries) return false;
    const { profilePatch, dayDoc } = applyDayChange(profile, day, quests, entries, date);
    tx.update(userRef, profilePatch);
    tx.set(dayRef, dayDoc);
    return true;
  });
}
async function handleEvents(db, events) {
  const replies = [];
  for (const ev of events) {
    if (ev.type !== "message" || ev.message?.type !== "text" || !ev.source?.userId) continue;
    const kind = checkinKind(ev.message.text ?? "");
    if (!kind) continue;
    const oaUid = ev.source.userId;
    const link = await db.doc(`lineOaLinks/${oaUid}`).get();
    if (link.exists) {
      await checkinUser(db, String(link.get("uid")), kind);
      continue;
    }
    const token = randomBytes(16).toString("hex");
    await db.doc(`lineLinkTokens/${token}`).set({ oaUid, kind, date: today(), exp: Date.now() + TOKEN_TTL });
    if (ev.replyToken) {
      replies.push({
        replyToken: ev.replyToken,
        text: `\u7B2C\u4E00\u6B21\u4F7F\u7528\uFF0C\u8ACB\u9EDE\u4E0B\u9762\u7684\u9023\u7D50\uFF0C\u7528 LINE \u767B\u5165\u300C\u5065\u904B\u52D5\u300DApp\uFF08\u53EA\u8981\u4E00\u6B21\uFF09\u3002\u7D81\u5B9A\u5F8C\uFF0C\u5728\u9019\u88E1\u6309\u300C\u904B\u52D5\u7D00\u9304\u300D\u300C\u62C9\u4F38\u7D00\u9304\u300D\u5C31\u6703\u81EA\u52D5\u5E6B\u4F60\u8A18\u5206\uFF0C\u4E0A\u6392\u884C\u699C\uFF01
${MINI_APP_URL}?link=${token}`
      });
    }
  }
  return replies;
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
  await fetch("https://api.line.me/v2/bot/message/reply", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ replyToken, messages: [{ type: "text", text }] })
  });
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
