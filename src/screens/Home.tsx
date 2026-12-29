import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { IS_DAILYTEN, SITE_URL } from '../site';
import { lineSignOut, linkOaIfPending } from '../line';
import { auth } from '../firebase';
import {
  CHALLENGE_DAYS, addDays, anyDone, completionRatio, dayNumber, liveDayStreak, todayKey, type DayEntry, type Profile, type Quest,
} from '../game';
import {
  addQuest, applyPending, archiveQuest, closedDay, closePastDays, ensureFixedQuests, flushWrites, saveEntry, syncPublic, updateProfile, updateQuest,
  useAllQuests, useDay, type EntryResult, type SettleOutcome,
} from '../store';
import { useOnline, useToday } from '../live';
import { feedback as touchFx } from '../touch';
import TouchSettings from '../components/TouchSettings';
import { friendlyError, withTimeout } from '../net';
import { shareText } from '../share';
import HomeIconPicker from '../components/HomeIconPicker';
import ReminderSettings from '../components/ReminderSettings';
import PersonalSettings from '../components/PersonalSettings';
import Tour from '../components/Tour';
import Feedback from '../components/Feedback';
import { applyTheme, takeStylePicked } from '../theme';
import { disablePush, enablePush, pushState, type PushState } from '../push';
import { AchievementCard } from './Achievements';
import { factsOf, newlyUnlocked, worded, type Achievement } from '../achievements';
import { backfillCounters, unlockAchievements, type Reward } from '../store';
import { ELDER_AVATARS, homeIconOfAvatar, isElderAvatar } from '../data';
import { Avatar } from '../components/ui';
import { HOME_ICONS, applyHomeIcon, currentHomeIcon, type HomeIconId } from '../homeIcon';
import StatusCard, { ElderStatus } from '../components/StatusCard';
import { dateLabel, isElder, ELDER_TOUR, ELDER_FIXED } from '../elder';
import Insights from './Insights';
import Tools from './Tools';
import QuestList from '../components/QuestList';
import { shouldAskFeedback } from '../feedback';
import QuestCard, { type Tap } from '../components/QuestCard';
import QuestEditor from '../components/QuestEditor';
import QuantitySheet from '../components/QuantitySheet';
import SettlePopup from '../components/SettlePopup';
import NotifyGate, { needsNotifyGate } from '../components/NotifyGate';
import { BottomNav, Modal, type NavKey } from '../components/ui';
import Season, { type SeasonView } from './Season';
import Friends, { pendingInvite } from './Friends';
import { clearHero, wantsHero } from '../heroLink';
import Shop from './Shop';
import Inbox, { unreadCount } from '../components/Inbox';
import { syncSeason, useInbox } from '../store';
import { ensureFriendCode } from '../socialStore';
import { itemOf } from '../shop';
import { levelInfo } from '../game';

type Tab = 'todo' | 'done' | 'skipped';

/** 這張卡放在哪一頁；做滿了就算「做完了」（例如後來把目標改少，之前記的已經夠了） */
function bucket(q: Quest, e?: DayEntry): Tab {
  if (completionRatio(q, e) >= 1) return 'done';
  if (!e || e.status === 'pending') return 'todo';
  return e.status === 'skipped' ? 'skipped' : 'done';
}

const NONE: Quest[] = [];

/** 「昨天的紀錄」一天只跳一次：記住這個帳號看過哪一天 */
const SEEN_KEY = 'settleSeen';
function firstLook(uid: string, date: string): boolean {
  const v = `${uid}:${date}`;
  try {
    if (localStorage.getItem(SEEN_KEY) === v) return false;
    localStorage.setItem(SEEN_KEY, v);
  } catch { /* 私密瀏覽可能不能存 */ }
  return true;
}

export default function Home({ uid, profile }: { uid: string; profile: Profile }) {
  const today = useToday();
  const online = useOnline();
  const [nav, setNav] = useState<NavKey>(() => (pendingInvite() ? 'friends' : wantsHero() ? 'season' : 'quests'));
  const [seasonView, setSeasonView] = useState<SeasonView>('season');
  useEffect(clearHero, []); // 只有從連結進來的這一次直接打開英雄榜
  const [inbox, setInbox] = useState(false);
  // 「伸展（放鬆）」卡上的「相關影片可參考這裡」→ 切到教練頁（Tools 會直接打開運動頁的放鬆影片）
  useEffect(() => {
    const go = () => setNav('tools');
    window.addEventListener('open-relax', go);
    return () => window.removeEventListener('open-relax', go);
  }, []);
  const inboxItems = useInbox(uid);
  const unread = unreadCount(inboxItems, profile);

  // 固定活動、好友代碼（排行榜要用）：沒網路時先不做，連上網路再補
  useEffect(() => {
    if (!online) return;
    // 運動、伸展（放鬆）是每個人固定要有的活動（每月運動排行榜就是算這兩項）
    ensureFixedQuests(uid, ELDER_FIXED).catch(() => {});
    ensureFriendCode(uid, profile).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, online]);

  // 賽季：建立本季或結算上一季。App 一直開著跨過月底也會換月
  useEffect(() => {
    if (online) syncSeason(uid).catch(() => {});
  }, [uid, today, online]);

  // 公開資料（好友、排行榜）有變化就同步
  useEffect(() => {
    const t = setTimeout(() => syncPublic(uid, profile).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [uid, profile]);

  // 桌布
  useEffect(() => {
    const w = itemOf(profile.wallpaper);
    if (w) document.documentElement.style.setProperty('--wall', w.value);
    else document.documentElement.style.removeProperty('--wall');
  }, [profile.wallpaper]);
  const [date, setDate] = useState(today);
  const [tab, setTab] = useState<Tab>('todo');
  const [editing, setEditing] = useState<Quest | 'new' | null>(null);
  const [counting, setCounting] = useState<Quest | null>(null);
  const [result, setResult] = useState<SettleOutcome | null>(null);
  const [resultDate, setResultDate] = useState('');
  const [settings, setSettings] = useState(false);
  const [tour, setTour] = useState(!profile.tourDone);
  const [feedback, setFeedback] = useState(false);
  const finishTour = () => {
    setTour(false);
    if (!profile.tourDone) updateProfile(uid, { tourDone: true }).catch(() => {});
  };

  /** 換日期：今天先看「還沒做」，以前的日子先看「做完了」 */
  function goTo(d: string) {
    setDate(d);
    setTab(d === today ? 'todo' : 'done');
  }
  // 新的一天（App 開著跨過半夜、或隔天早上再打開）：回到今天，昨天開到一半的數量視窗也關掉
  const shownDay = useRef(today);
  useEffect(() => {
    if (shownDay.current === today) return;
    shownDay.current = today;
    goTo(today);
    setCounting(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  // 長輩版：還沒開通知就先擋住畫面，一步一步引導（iPhone 加到桌面／安卓用 Chrome）
  const [notify, setNotify] = useState<PushState | null>(null);
  // 推播權杖會過期：每次打開 App 時，若已開啟提醒就悄悄更新一次；
  // 登出過、但手機已經允許通知的，也直接幫他重新開啟，不用再走一次引導
  useEffect(() => {
    let gone = false;
    (async () => {
      let st = await pushState();
      const allowed = 'Notification' in window && Notification.permission === 'granted';
      if (profile.reminderOn !== false && (st === 'on' || (st === 'off' && allowed && profile.reminderOn))) {
        const next = await withTimeout(enablePush(uid), 15_000).catch(() => st);
        if (st === 'off') st = next;
      }
      if (!gone) setNotify(st);
    })().catch(() => {});
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  const gate = isElder() && needsNotifyGate(profile, notify);

  // 中二版已拿掉：所有人一律長輩版；舊帳號第一次打開時把雲端設定也改成長輩版
  useEffect(() => {
    takeStylePicked();
    applyTheme('elder');
    if (profile.theme !== 'elder') updateProfile(uid, { theme: 'elder', penaltyOff: true, penalty: null, ...(isElderAvatar(profile.avatar) ? {} : { avatar: ELDER_AVATARS[0].id }) }).catch(() => {});
  }, [profile.theme]);

  // 換手機登入時，套用之前選過的主畫面圖示
  useEffect(() => {
    const saved = profile.homeIcon as HomeIconId | undefined;
    if (saved && saved !== currentHomeIcon() && HOME_ICONS.some((i) => i.id === saved)) applyHomeIcon(saved);
  }, [profile.homeIcon]);

  const loaded = useAllQuests(uid); // null = 還在讀
  const allQuests = loaded ?? NONE; // 包含後來拿掉的活動：看以前的日子要用
  const quests = useMemo(() => allQuests.filter((q) => q.active), [allQuests]);
  const day = useDay(uid, date);
  const todayLog = useDay(uid, today); // 看以前的日子時，連續天數還是要知道今天做了沒

  // 成就：資料一變就檢查有沒有新解鎖的成就
  const [unlocked, setUnlocked] = useState<{ list: Achievement[]; reward: Reward } | null>(null);
  const checking = useRef(false);
  useEffect(() => {
    if (checking.current || !loaded) return;
    if (!profile.counters) {
      checking.current = true;
      backfillCounters(uid).catch(() => {}).finally(() => { checking.current = false; });
      return;
    }
    const fresh = newlyUnlocked(profile, factsOf(profile, allQuests));
    if (!fresh.length) return;
    checking.current = true;
    unlockAchievements(uid, fresh)
      .then((r) => r && setUnlocked((prev) => (prev ? { list: [...prev.list, ...r.fresh], reward: { ...prev.reward, xp: prev.reward.xp + r.reward.xp, xpAfter: r.reward.xpAfter } } : { list: r.fresh, reward: r.reward })))
      .catch(() => {})
      .finally(() => { checking.current = false; });
  }, [uid, profile, loaded, allQuests]);
  useEffect(() => { if (unlocked) touchFx('reward'); }, [unlocked]);
  const entries = useMemo(() => day?.entries ?? {}, [day]);

  // 每天第一次打開（或 App 開著跨過半夜）：把以前還沒結算的日子補上，並顯示「昨天的紀錄」。
  // 平常後台半夜 00:05 就結算好了（scripts/close-days.ts），所以昨天已經結算過也要顯示
  const latest = useRef(profile);
  latest.current = profile;
  const openedDay = useRef('');
  const [opened, setOpened] = useState(false); // 檢查過了才主動問意見，兩個視窗才不會互相蓋掉
  useEffect(() => {
    if (!online || !quests.length || openedDay.current === today) return;
    openedDay.current = today;
    (async () => {
      const yesterday = addDays(today, -1);
      const closed = await closePastDays(uid, quests);
      let out = closed?.date === yesterday ? closed.outcome : null;
      if (!out) {
        const log = await closedDay(uid, yesterday);
        const p = latest.current;
        if (log) {
          out = {
            xp: log.xpGained ?? 0, statGains: log.statGains ?? {}, allClear: !!log.allClear, ratios: {}, crystals: 0,
            xpBefore: p.xp, xpAfter: p.xp, dayStreak: liveDayStreak(p, today), activeDates: p.activeDates ?? [],
          };
        }
      }
      if (out && firstLook(uid, yesterday)) {
        setResultDate(yesterday);
        setResult(out);
      }
    })().catch(() => {}).finally(() => setOpened(true));
  }, [uid, today, online, quests]);

  const [toast, setToast] = useState<{ text: string; ms: number } | null>(null);
  const say = (text: string, ms = 2200) => setToast({ text, ms });
  // 從官方帳號的綁定連結進來：配對帳號，之後在 LINE 按「運動紀錄」「拉伸紀錄」就會記分
  useEffect(() => {
    if (!IS_DAILYTEN) return;
    linkOaIfPending()
      .then((r) => { if (r) say(r.ok ? (r.recorded ? '綁定好了，今天的分數也記上了！' : '綁定好了！') : '綁定連結已經用過或過期了', 4000); })
      .catch(() => say('綁定失敗，請再按一次官方帳號的按鈕', 4000));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.ms);
    return () => clearTimeout(t);
  }, [toast]);

  /** 活力值變了多少、有沒有升級 */
  function announce(r: EntryResult) {
    const level = levelInfo(r.xpAfter).level;
    if (level > levelInfo(r.xpBefore).level) { say(`+${r.xp} 活力值，升級了！現在是等級 ${level}`, 4500); touchFx('levelup'); }
    else if (r.xp > 0) say(`+${r.xp} 活力值`);
    else if (r.xp < 0) say(`已收回 ${-r.xp} 活力值`);
  }

  // 一次只送一筆：連續打好幾個勾時照順序存，不會同時搶著改同一份資料
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const savingIds = useRef(new Set<string>());
  const [saving, setSaving] = useState<string[]>([]);
  const [popId, setPopId] = useState(''); // 剛打勾成功的活動，勾勾彈一下
  useEffect(() => {
    if (!popId) return;
    const t = setTimeout(() => setPopId(''), 900);
    return () => clearTimeout(t);
  }, [popId]);
  /** 按下去馬上給聲音和震動：做完、全部做完、記了一些、休息、取消 */
  function markFx(q: Quest, entry: DayEntry | null) {
    if (!entry || (entry.status === 'pending' && !entry.progress)) return touchFx('undo');
    if (completionRatio(q, entry) < 1) return touchFx(entry.status === 'skipped' ? 'rest' : 'up');
    const rest = shown.filter((x) => x.id !== q.id);
    touchFx(rest.length > 0 && rest.every((x) => completionRatio(x, entries[x.id]) >= 1) ? 'reward' : 'done');
  }
  /** 記錄一項活動（entry = null 是取消） */
  function mark(q: Quest, entry: DayEntry | null) {
    if (savingIds.current.has(q.id)) return; // 還在存，再按不算
    savingIds.current.add(q.id);
    setSaving([...savingIds.current]);
    markFx(q, entry);
    const at = date;
    queue.current = queue.current
      .then(() => saveEntry(uid, at, quests, q.id, entry))
      .then((r) => { if (entry && completionRatio(q, entry) >= 1) setPopId(q.id); return r; })
      .then((r) => (r.offline ? say(entry ? '已經記下來了，連上網路就會加分' : '已經取消了，連上網路後會更新活力值', 3500) : announce(r)))
      .catch((e) => say(friendlyError(e), 4500))
      .finally(() => { savingIds.current.delete(q.id); setSaving([...savingIds.current]); });
  }

  /** 改了活動之後（改難度、拿掉最後一個還沒做的），今天的活力值馬上重算；不然要到下一次打勾才會突然加減 */
  function recount() {
    if (!online || !Object.keys(todayLog?.entries ?? {}).length) return;
    queue.current = queue.current.then(() => applyPending(uid, today, quests)).then(announce).catch(() => {});
  }

  // 沒網路時打的勾（pendingApply）：連上網路後送出去、把活力值補上；沒成功就每 15 秒再試
  const waiting = !!todayLog?.pendingApply;
  const ready = quests.length > 0;
  useEffect(() => {
    if (!waiting || !online || !ready) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      try {
        await flushWrites(); // 網路很慢時這裡會等，不放進排隊，這段時間還是可以繼續打勾
        queue.current = queue.current
          .then(() => (stop ? null : applyPending(uid, today, quests)))
          .then((r) => { if (r) announce(r); })
          .catch(() => {});
        await queue.current;
      } catch { /* 還是送不出去，等一下再試 */ }
      if (!stop) timer = setTimeout(run, 15_000);
    };
    void run();
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, online, ready, uid, today]);

  const n = dayNumber(profile.challengeStart, date);
  const isToday = date === today;
  const editable = !!day && !day.settled && isToday && date >= profile.challengeStart;
  // 以前的日子：當天有紀錄的都列出來（包含後來拿掉的），後來才加的不列
  const shown = useMemo(() => {
    if (isToday && !day?.settled) return quests;
    return allQuests.filter((q) => entries[q.id] || (!day?.settled && q.active && todayKey(new Date(q.createdAt)) <= date));
  }, [isToday, day, quests, allQuests, entries, date]);

  const groups = useMemo(() => {
    const g: Record<Tab, Quest[]> = { todo: [], done: [], skipped: [] };
    for (const q of shown) g[bucket(q, entries[q.id])].push(q);
    return g;
  }, [shown, entries]);

  // 打勾後卡片會移到「做完了」，下面那張會補上來；手指按兩下時，第二下會按到下一張。
  // 所以清單剛變動的 0.6 秒內，按在同一個位置的不算
  // 長輩版不分頁籤，看整份清單的順序有沒有變
  const listKey = isElder() ? date : `${date}|${tab}`;
  const listIds = (isElder() ? [...groups.todo, ...groups.done, ...groups.skipped] : groups[tab]).map((q) => q.id).join();
  const list = useRef({ key: listKey, ids: listIds, movedAt: 0 });
  useLayoutEffect(() => {
    const l = list.current;
    if (l.key === listKey && l.ids !== listIds) l.movedAt = Date.now();
    l.key = listKey;
    l.ids = listIds;
  }, [listKey, listIds]);
  const lastTap = useRef({ clientX: -99, clientY: -99 });
  const steady = (fn: () => void) => (tap?: Tap) => {
    const { clientX: x, clientY: y } = lastTap.current;
    const again = !!tap && Math.hypot(tap.clientX - x, tap.clientY - y) < 40 && Date.now() - list.current.movedAt < 600;
    if (tap) lastTap.current = { clientX: tap.clientX, clientY: tap.clientY };
    if (!again) fn();
  };

  function emptyText(): string {
    if (!isToday) return tab === 'todo' ? '這一天沒有「還沒做」的活動。' : tab === 'done' ? '這一天沒有做完的活動。' : '這一天沒有休息的活動。';
    if (tab === 'done') return '還沒有做完的活動，慢慢來。';
    if (tab === 'skipped') return '今天沒有休息的活動。';
    if (!quests.length) return '還沒有活動，按下面的「新增活動」加一個。';
    if (groups.skipped.length === shown.length) return '今天都先休息，明天再一起動一動。';
    return shown.every((q) => completionRatio(q, entries[q.id]) >= 1) ? '今天的活動都做完了，真厲害！' : '今天的活動都記好了，辛苦了！';
  }

  async function act(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      say(friendlyError(e), 4500);
    }
  }

  const [leaving, setLeaving] = useState(false);
  async function logout() {
    setLeaving(true);
    // 這台手機不再收這個帳號的提醒，換別人登入時才不會收到前一個人的
    await withTimeout(disablePush(uid), 4000).catch(() => {});
    await act(() => (IS_DAILYTEN ? lineSignOut() : signOut(auth)));
    setLeaving(false);
  }

  const streak = liveDayStreak(profile, today, anyDone(allQuests, todayLog?.entries ?? {}));
  const elder = isElder();
  // 長輩模式沒有商店
  const view: NavKey = elder && (nav === 'shop' || nav === 'friends') ? 'quests' : nav;
  // 換分頁從最上面開始看，不要停在上一頁捲到的位置
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [view]);

  const card = (q: Quest) => {
    const e = entries[q.id];
    const some = (e?.progress ?? 0) > 0;
    return (
      <QuestCard
        key={q.id}
        quest={q}
        entry={e}
        date={date}
        isToday={isToday}
        locked={!editable}
        saving={saving.includes(q.id)}
        pop={popId === q.id}
        onCheck={steady(() => (q.target ? setCounting(q) : mark(q, { status: 'done' })))}
        onPartial={steady(() => mark(q, { status: 'partial' }))}
        // 已經做了一些才說要休息：留著做過的，不會把分數收回去
        onSkip={steady(() => mark(q, some ? { status: 'partial', progress: e?.progress } : { status: 'skipped' }))}
        // 「今天就到這裡」按錯了：回到還沒做，做過的分鐘數還在
        onUndo={steady(() => mark(q, e?.status === 'partial' && some ? { status: 'pending', progress: e.progress } : null))}
        onEdit={() => setEditing(q)}
      />
    );
  };

  return (
    <div className="app">
      <header className="row between">
        {elder ? <div className="elder-date">{dateLabel(today)}</div> : <div className="chips">
          <span className={`chip ${streak > 0 ? 'hot' : ''}`} title="連續天數">🔥 <span className="num">{streak}</span></span>
          <span className="chip" title="累積經驗值">✦ <span className="num">{profile.xp.toLocaleString()}</span> XP</span>
        </div>}
        <div className="head-btns">
          <button className="icon-btn" onClick={() => setInbox(true)} aria-label={`訊息中心${unread ? `，${unread} 則未讀` : ''}`}>
            ✉{unread > 0 && <span className="dot-count num">{unread > 9 ? '9+' : unread}</span>}
          </button>
          <button className="icon-btn" onClick={() => setSettings(true)} aria-label="設定">⚙</button>
        </div>
      </header>

      {view === 'insight' ? (
        <Insights uid={uid} profile={profile} quests={quests} all={allQuests} today={today} />
      ) : view === 'tools' ? (
        <Tools uid={uid} quests={quests} profile={profile} />
      ) : view === 'season' ? (
        <Season uid={uid} profile={profile} quests={allQuests} view={seasonView} onView={setSeasonView} />
      ) : view === 'friends' ? (
        <Friends uid={uid} profile={profile} />
      ) : view === 'shop' ? (
        <Shop uid={uid} profile={profile} />
      ) : (
        <>
          {elder ? (!isToday && (
            <div className="stack" style={{ margin: '18px 0 14px', gap: 10 }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{dateLabel(date)}</div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn ghost grow" disabled={date <= profile.challengeStart} onClick={() => goTo(addDays(date, -1))}>‹ 前一天</button>
                <button className="btn primary grow" onClick={() => goTo(today)}>回到今天</button>
              </div>
            </div>
          )) : (
          <div className="day-head">
            <div>
              <div className="day-big">
                第 <span className="num">{n}</span> 天{n <= CHALLENGE_DAYS && <small className="num">/ {CHALLENGE_DAYS}</small>}
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                {n > CHALLENGE_DAYS ? '66 天挑戰已完成，繼續升級吧！' : isToday ? '今日任務已發布' : date}
              </div>
            </div>
            <div className="row">
              <button className="icon-btn" disabled={date <= profile.challengeStart} onClick={() => goTo(addDays(date, -1))} aria-label="前一天">‹</button>
              <button className="icon-btn" disabled={isToday} onClick={() => goTo(addDays(date, 1))} aria-label="後一天">›</button>
            </div>
          </div>
          )}

          {elder ? isToday && (
            <div style={{ marginTop: 14 }}>
              <ElderStatus profile={profile} day={n} done={groups.done.length} total={shown.length} streak={streak} gained={day?.xpApplied ?? 0} onEditAvatar={() => setSettings(true)} />
            </div>
          ) : (
            <StatusCard profile={profile} onEditAvatar={() => setSettings(true)} />
          )}

          {elder ? isToday && <h2 className="list-head">今天的活動</h2> : <div className="tabs">
            <button className={`tab ${tab === 'todo' ? 'on' : ''}`} onClick={() => setTab('todo')}>待辦<em>{groups.todo.length}</em></button>
            <button className={`tab ${tab === 'done' ? 'on' : ''}`} onClick={() => setTab('done')}>完成<em>{groups.done.length}</em></button>
            <button className={`tab ${tab === 'skipped' ? 'on' : ''}`} onClick={() => setTab('skipped')}>已跳過<em>{groups.skipped.length}</em></button>
            <span className="grow" />
            <button className="icon-btn" onClick={() => setEditing('new')} aria-label="新增任務">＋</button>
          </div>}

          {day?.settled && (
            <div className="sys small" style={{ marginBottom: 12, padding: 12 }}>
              {elder ? '這一天完成了：' : '這一天已結算：'}獲得 <b className="num glow-text">+{day.xpGained ?? 0} {elder ? '活力值' : 'XP'}</b>
              {day.allClear ? (elder ? '（全部做完）' : '（全數完成）') : ''}
            </div>
          )}
          {!elder && editable && day && (day.xpApplied ?? 0) > 0 && (
            <div className="sys small" style={{ marginBottom: 12, padding: 12 }}>
              今天已經得到 <b className="num glow-text">+{day.xpApplied} XP</b>，每天 24:00 自動結算。
            </div>
          )}
          {day && !day.settled && !editable && (
            <div className="sys small muted" style={{ marginBottom: 12, padding: 12 }}>{elder ? '這一天的紀錄只能查看。' : '這一天還沒結算，只能查看。'}</div>
          )}
          {isToday && (!online || waiting) && (
            <div className="sys small" style={{ marginBottom: 12, padding: 12 }} role="status">
              {online ? '有幾個勾還沒加分，正在補上…' : '現在沒有網路。可以照常打勾，連上網路後會自動加分。'}
            </div>
          )}

          {!day || !loaded ? (
            <div className="empty">讀取中…</div>
          ) : elder ? (
            <>
              <QuestList groups={groups} empty={isToday || !shown.length ? emptyText() : null} render={card} />
              {isToday && (
                <div className="stack" style={{ marginTop: 18, gap: 10 }}>
                  <button className="btn ghost block" onClick={() => setEditing('new')}>＋ 新增活動</button>
                  {date > profile.challengeStart && <button className="btn ghost block" onClick={() => { goTo(addDays(today, -1)); window.scrollTo(0, 0); }}>看昨天的紀錄</button>}
                </div>
              )}
            </>
          ) : groups[tab].length === 0 ? (
            <div className="empty">{emptyText()}</div>
          ) : (
            groups[tab].map(card)
          )}
        </>
      )}

      {toast && <div className="toast" role="status">{toast.text}</div>}

      <BottomNav value={view} onChange={(k) => { setSeasonView('season'); setNav(k); }} />

      {editing && (
        <QuestEditor
          quest={editing === 'new' ? undefined : editing}
          others={quests.filter((q) => editing === 'new' || q.id !== editing.id).map((q) => q.title)}
          onClose={() => setEditing(null)}
          onSave={(d) => (editing === 'new' ? addQuest(uid, d, quests.length, allQuests) : updateQuest(uid, editing.id, d).then(recount))}
          onArchive={editing === 'new' ? undefined : () => archiveQuest(uid, editing.id).then(recount)}
        />
      )}

      {counting && (
        <QuantitySheet
          quest={counting}
          current={entries[counting.id]?.progress ?? 0}
          onClose={() => setCounting(null)}
          onSave={(total, finish) => {
            const q = counting;
            setCounting(null);
            const status = total >= (q.target ?? 1) ? 'done' : finish ? 'partial' : 'pending';
            mark(q, { status, progress: total });
          }}
          onReset={() => { const q = counting; setCounting(null); mark(q, null); }}
        />
      )}

      {result && (
        <SettlePopup
          result={result}
          date={resultDate || date}
          onClose={() => { setResult(null); setResultDate(''); }}
          onShare={() => shareText(
            `我在「健運動」第 ${dayNumber(profile.challengeStart, resultDate || date)} 天，${result.allClear ? '活動全部做完了' : '有動一動'}！得到 ${result.xp} 活力值，已經連續 ${result.dayStreak} 天。一起來動一動：${SITE_URL}`,
          )}
        />
      )}

      {inbox && <Inbox uid={uid} profile={profile} items={inboxItems} onClose={() => setInbox(false)} />}

      {gate && notify && <NotifyGate uid={uid} profile={profile} state={notify} onState={setNotify} />}

      {tour && !gate && !result && <Tour onDone={finishTour} steps={elder ? ELDER_TOUR : undefined} />}

      {(feedback || (opened && !gate && !tour && !result && !unlocked && shouldAskFeedback(profile))) && (
        <Feedback uid={uid} profile={profile} onClose={() => setFeedback(false)} />
      )}

      {!gate && !tour && !result && unlocked && (
        <Modal onClose={() => setUnlocked(null)} title={elder ? '達成新成就' : '成就解鎖'}>
          <div className="stack achieve-pop">
            {unlocked.list.map((a) => (
              <AchievementCard key={a.id} a={worded(a, elder)} unlockedAt={Date.now()} />
            ))}
            <div className="big-xp glow-text" style={{ textAlign: 'center' }}>+{unlocked.reward.xp} {elder ? '活力值' : 'XP'}</div>
            {levelInfo(unlocked.reward.xpAfter).level > levelInfo(unlocked.reward.xpBefore).level && (
              <div className="levelup">升級了！現在是等級 {levelInfo(unlocked.reward.xpAfter).level}</div>
            )}
            <button className="btn primary block" onClick={() => setUnlocked(null)}>確認</button>
            <button className="btn ghost block" onClick={() => { setUnlocked(null); setSeasonView('achieve'); setNav('season'); }}>{elder ? '看我的成就' : '查看成就圖鑑'}</button>
          </div>
        </Modal>
      )}

      {settings && (
        <Modal onClose={() => setSettings(false)} title="設定">
          <div className="stack">
            <div className="small muted">
              {elder ? '名字' : '玩家'}：{profile.name}<br />
              {elder ? '開始日期' : '挑戰開始'}：{profile.challengeStart}<br />
              最長連續：{Math.max(profile.bestDayStreak ?? 0, streak)} 天
            </div>
            {elder ? (
              <>
                <div style={{ fontWeight: 700, marginTop: 4 }}>選一個頭像</div>
                <div className="avatars">
                  {ELDER_AVATARS.map((a) => (
                    <button key={a.id} className={`avatar-pick ${profile.avatar === a.id ? 'on' : ''}`} onClick={() => act(() => updateProfile(uid, { avatar: a.id }))} aria-label={a.glyph} aria-pressed={profile.avatar === a.id}>
                      <Avatar id={a.id} size="sm" />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 700, marginTop: 4 }}>角色形象</div>
                <HomeIconPicker
                  initial={homeIconOfAvatar(profile.avatar) ?? undefined}
                  onPicked={(id) => act(() => updateProfile(uid, id === 'default' ? { homeIcon: id } : { homeIcon: id, avatar: `p-${id}` }))}
                />
              </>
            )}
            <PersonalSettings uid={uid} profile={profile} />
            <TouchSettings />
            <ReminderSettings uid={uid} profile={profile} />
            <button className="btn ghost block" onClick={() => { setSettings(false); setFeedback(true); }}>意見回饋</button>
            <button className="btn ghost block" onClick={() => { setSettings(false); setTour(true); }}>重看新手導覽</button>
            <button className="btn danger block" disabled={leaving} onClick={logout}>{leaving ? '登出中…' : '登出'}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
