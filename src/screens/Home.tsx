import { useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import {
  CHALLENGE_DAYS, addDays, dayNumber, liveDayStreak, todayKey, type DayEntry, type Profile, type Quest,
} from '../game';
import { addQuest, archiveQuest, setEntry, settle, updateProfile, updateQuest, useDay, useQuests, type SettleOutcome } from '../store';
import HomeIconPicker from '../components/HomeIconPicker';
import ReminderSettings from '../components/ReminderSettings';
import PersonalSettings from '../components/PersonalSettings';
import Tour from '../components/Tour';
import Feedback from '../components/Feedback';
import { THEMES, applyTheme, currentTheme, takeStylePicked, type ThemeId } from '../theme';
import { enablePush, pushState } from '../push';
import { AchievementCard } from './Achievements';
import { factsOf, newlyUnlocked, type Achievement } from '../achievements';
import { backfillCounters, unlockAchievements, type Reward } from '../store';
import { ELDER_AVATARS, homeIconOfAvatar, isElderAvatar } from '../data';
import { Avatar } from '../components/ui';
import { HOME_ICONS, applyHomeIcon, currentHomeIcon, type HomeIconId } from '../homeIcon';
import StatusCard, { ElderStatus } from '../components/StatusCard';
import { isElder, ELDER_TOUR } from '../elder';
import Insights from './Insights';
import Tools from './Tools';
import QuestCard from '../components/QuestCard';
import QuestEditor from '../components/QuestEditor';
import QuantitySheet from '../components/QuantitySheet';
import SettlePopup from '../components/SettlePopup';
import { BottomNav, Modal, type NavKey } from '../components/ui';
import Season from './Season';
import Friends, { pendingInvite } from './Friends';
import Shop from './Shop';
import Inbox, { unreadCount } from '../components/Inbox';
import { completePenalty, syncSeason, useInbox } from '../store';
import { createPost, ensureFriendCode, syncPublic } from '../socialStore';
import { itemOf } from '../shop';
import { levelInfo } from '../game';

type Tab = 'todo' | 'done' | 'skipped';

function bucket(e?: DayEntry): Tab {
  if (!e || e.status === 'pending') return 'todo';
  return e.status === 'skipped' ? 'skipped' : 'done';
}

export default function Home({ uid, profile }: { uid: string; profile: Profile }) {
  const today = todayKey();
  const [nav, setNav] = useState<NavKey>(() => (pendingInvite() ? 'friends' : 'quests'));
  const [inbox, setInbox] = useState(false);
  const inboxItems = useInbox(uid);
  const unread = unreadCount(inboxItems, profile);

  // 賽季：建立本季或結算上一季；好友代碼：讓自己出現在排行榜
  useEffect(() => {
    syncSeason(uid).catch(() => {});
    ensureFriendCode(uid, profile).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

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
  const [settings, setSettings] = useState(false);
  const [tour, setTour] = useState(!profile.tourDone);
  const [feedback, setFeedback] = useState(false);
  const finishTour = () => {
    setTour(false);
    if (!profile.tourDone) updateProfile(uid, { tourDone: true }).catch(() => {});
  };

  // 推播權杖會過期：每次打開 App 時，若已開啟提醒就悄悄更新一次
  useEffect(() => {
    if (profile.reminderOn === false) return;
    pushState().then((st) => {
      if (st === 'on') enablePush(uid).catch(() => {});
    });
  }, [uid, profile.reminderOn]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 換手機登入時，套用之前選過的主題色
  // 但如果剛在登入畫面選過風格（中二版／Old school），以剛選的為準並存回雲端
  useEffect(() => {
    if (takeStylePicked()) {
      const now = currentTheme();
      if (profile.theme !== now) updateProfile(uid, { theme: now, ...(now === 'elder' ? { penaltyOff: true, penalty: null, ...(isElderAvatar(profile.avatar) ? {} : { avatar: ELDER_AVATARS[0].id }) } : {}) }).catch(() => {});
      return;
    }
    const t = profile.theme as ThemeId | undefined;
    if (t && t !== currentTheme() && THEMES.some((x) => x.id === t)) applyTheme(t);
  }, [profile.theme]);

  // 換手機登入時，套用之前選過的主畫面圖示
  useEffect(() => {
    const saved = profile.homeIcon as HomeIconId | undefined;
    if (saved && saved !== currentHomeIcon() && HOME_ICONS.some((i) => i.id === saved)) applyHomeIcon(saved);
  }, [profile.homeIcon]);

  const quests = useQuests(uid);
  const day = useDay(uid, date);

  // 成就：資料一變就檢查有沒有新解鎖的成就
  const [unlocked, setUnlocked] = useState<{ list: Achievement[]; reward: Reward } | null>(null);
  const checking = useRef(false);
  useEffect(() => {
    if (checking.current) return;
    if (!profile.counters) {
      checking.current = true;
      backfillCounters(uid).catch(() => {}).finally(() => { checking.current = false; });
      return;
    }
    const fresh = newlyUnlocked(profile, factsOf(profile, quests));
    if (!fresh.length) return;
    checking.current = true;
    unlockAchievements(uid, fresh)
      .then((r) => r && setUnlocked((prev) => (prev ? { list: [...prev.list, ...r.fresh], reward: { ...prev.reward, xp: prev.reward.xp + r.reward.xp, xpAfter: r.reward.xpAfter } } : { list: r.fresh, reward: r.reward })))
      .catch(() => {})
      .finally(() => { checking.current = false; });
  }, [uid, profile, quests]);
  const entries = day?.entries ?? {};

  const n = dayNumber(profile.challengeStart, date);
  const isToday = date === today;
  const editable = !!day && !day.settled && (isToday || date === addDays(today, -1)) && date >= profile.challengeStart;
  // 結算過的日子，只顯示當天有紀錄的任務
  const shown = day?.settled ? quests.filter((q) => entries[q.id]) : quests;

  const groups = useMemo(() => {
    const g: Record<Tab, Quest[]> = { todo: [], done: [], skipped: [] };
    for (const q of shown) g[bucket(entries[q.id])].push(q);
    return g;
  }, [shown, entries]);

  async function act(fn: () => Promise<unknown>) {
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : '操作失敗，請再試一次');
    }
  }

  async function doSettle(skipRemaining: boolean) {
    if (skipRemaining && !confirm(isElder()
      ? `剩下的 ${groups.todo.length} 項今天先休息，不會扣分。確定嗎？`
      : `剩下的 ${groups.todo.length} 個任務會標記為跳過，確定要結算嗎？`)) return;
    setBusy(true);
    await act(async () => setResult(await settle(uid, date, quests, skipRemaining)));
    setBusy(false);
  }

  const streak = liveDayStreak(profile, today);
  const elder = isElder();
  // 長輩模式沒有商店
  const view: NavKey = elder && nav === 'shop' ? 'quests' : nav;

  return (
    <div className="app">
      <header className="row between">
        <div className="chips">
          <span className={`chip ${streak > 0 ? 'hot' : ''}`} title="連續天數">🔥 <span className="num">{streak}</span></span>
          <span className="chip" title="累積經驗值">✦ <span className="num">{profile.xp.toLocaleString()}</span> {elder ? '活力值' : 'XP'}</span>
        </div>
        <div className="head-btns">
          <button className="icon-btn" onClick={() => setInbox(true)} aria-label={`訊息中心${unread ? `，${unread} 則未讀` : ''}`}>
            ✉{unread > 0 && <span className="dot-count num">{unread > 9 ? '9+' : unread}</span>}
          </button>
          <button className="icon-btn" onClick={() => setSettings(true)} aria-label="設定">⚙</button>
        </div>
      </header>

      {view === 'insight' ? (
        <Insights uid={uid} profile={profile} quests={quests} />
      ) : view === 'tools' ? (
        <Tools uid={uid} quests={quests} profile={profile} />
      ) : view === 'season' ? (
        <Season uid={uid} profile={profile} quests={quests} />
      ) : view === 'friends' ? (
        <Friends uid={uid} profile={profile} />
      ) : view === 'shop' ? (
        <Shop uid={uid} profile={profile} />
      ) : (
        <>
          <div className="day-head">
            <div>
              <div className="day-big">
                第 <span className="num">{n}</span> 天<small className="num">/ {CHALLENGE_DAYS}</small>
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                {elder
                  ? isToday ? '今天的活動' : date
                  : n > CHALLENGE_DAYS ? '66 天挑戰已完成，繼續升級吧！' : isToday ? '今日任務已發布' : date}
              </div>
            </div>
            <div className="row">
              <button className="icon-btn" disabled={date <= profile.challengeStart} onClick={() => setDate(addDays(date, -1))} aria-label="前一天">‹</button>
              <button className="icon-btn" disabled={isToday} onClick={() => setDate(addDays(date, 1))} aria-label="後一天">›</button>
            </div>
          </div>

          {elder ? (
            <ElderStatus profile={profile} done={groups.done.length} total={shown.length} streak={streak} onEditAvatar={() => setSettings(true)} />
          ) : (
            <StatusCard profile={profile} onEditAvatar={() => setSettings(true)} />
          )}

          <div className="tabs">
            <button className={`tab ${tab === 'todo' ? 'on' : ''}`} onClick={() => setTab('todo')}>{elder ? '還沒做' : '待辦'}<em>{groups.todo.length}</em></button>
            <button className={`tab ${tab === 'done' ? 'on' : ''}`} onClick={() => setTab('done')}>{elder ? '做完了' : '完成'}<em>{groups.done.length}</em></button>
            <button className={`tab ${tab === 'skipped' ? 'on' : ''}`} onClick={() => setTab('skipped')}>{elder ? '休息' : '已跳過'}<em>{groups.skipped.length}</em></button>
            <span className="grow" />
            <button className="icon-btn" onClick={() => setEditing('new')} aria-label={elder ? '新增活動' : '新增任務'}>＋</button>
          </div>

          {day?.settled && (
            <div className="sys small" style={{ marginBottom: 12, padding: 12 }}>
              {elder ? '這一天完成了：' : '這一天已結算：'}獲得 <b className="num glow-text">+{day.xpGained ?? 0} {elder ? '活力值' : 'XP'}</b>
              {day.allClear ? '（全數完成）' : ''}
            </div>
          )}
          {day && !day.settled && !editable && (
            <div className="sys small muted" style={{ marginBottom: 12, padding: 12 }}>{elder ? '這一天沒有按「今天完成了」，只能查看。' : '這一天沒有結算，只能查看。'}</div>
          )}
          {error && <div className="error" style={{ marginBottom: 10 }}>{error}</div>}

          {isToday && !elder && profile.penalty && profile.penalty.date === today && !profile.penaltyOff && (
            <div className="sys penalty">
              <div className="sys-title">{profile.penalty.done ? '懲罰已解除' : '懲罰任務'}</div>
              {profile.penalty.done ? (
                <div className="small muted">做得好。今天結算時不會扣 XP。</div>
              ) : (
                <>
                  <div className="small muted">昨天的任務完成度太低，系統發布了懲罰任務。</div>
                  <div style={{ fontSize: 20, fontWeight: 800, margin: '8px 0' }}>{profile.penalty.task}</div>
                  <div className="row between">
                    <span className="small" style={{ color: '#fca5a5' }}>今天結算前沒完成：−30 XP</span>
                    <button className="btn danger sm" onClick={() => act(() => completePenalty(uid))}>完成</button>
                  </div>
                </>
              )}
            </div>
          )}

          {!day ? (
            <div className="empty">讀取中…</div>
          ) : groups[tab].length === 0 ? (
            <div className="empty">
              {tab === 'todo'
                ? quests.length === 0
                  ? elder ? '還沒有活動，按右邊的＋加一個。' : '還沒有任務，按右上角＋新增第一個任務。'
                  : elder ? '今天的活動都做完了，真厲害！' : '待辦全部清空了！'
                : tab === 'done'
                  ? elder ? '還沒有做完的活動，慢慢來。' : '還沒有完成的任務。'
                  : elder ? '今天沒有休息的活動。' : '沒有跳過的任務。'}
            </div>
          ) : (
            groups[tab].map((q) => (
              <QuestCard
                key={q.id}
                quest={q}
                entry={entries[q.id]}
                date={date}
                locked={!editable}
                onCheck={() => (q.target ? setCounting(q) : act(() => setEntry(uid, date, q.id, { status: 'done' })))}
                onPartial={() => act(() => setEntry(uid, date, q.id, { status: 'partial' }))}
                onSkip={() => act(() => setEntry(uid, date, q.id, { status: 'skipped' }))}
                onUndo={() => act(() => setEntry(uid, date, q.id, null))}
                onEdit={() => setEditing(q)}
              />
            ))
          )}

          {editable && quests.length > 0 && (
            <div className="settle-bar">
              <div className="row between">
                <div className="small">
                  <span className="chip" style={{ padding: '2px 8px', marginRight: 8 }}>第 {n} 天</span>
                  {elder
                    ? groups.todo.length > 0 ? `還有 ${groups.todo.length} 項` : '都做完了！'
                    : groups.todo.length > 0 ? `還有 ${groups.todo.length} 個待辦` : '可以結算了'}
                </div>
                <button className="btn primary sm" disabled={busy || groups.todo.length > 0} onClick={() => doSettle(false)}>
                  {elder ? '今天完成了' : '結算今日'}
                </button>
              </div>
              {groups.todo.length > 0 && (
                <button className="btn ghost sm" style={{ marginTop: 8, color: '#fdba74', borderColor: 'transparent', padding: 0 }} disabled={busy} onClick={() => doSettle(true)}>
                  {elder ? '今天先到這裡，其他明天再做 →' : '跳過剩餘任務並結算 →'}
                </button>
              )}
            </div>
          )}
        </>
      )}

      <BottomNav value={nav} onChange={setNav} />

      {editing && (
        <QuestEditor
          quest={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(d) => (editing === 'new' ? addQuest(uid, d, quests.length) : updateQuest(uid, editing.id, d))}
          onArchive={editing === 'new' ? undefined : () => archiveQuest(uid, editing.id)}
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
            act(() => setEntry(uid, date, q.id, { status, progress: total }));
          }}
        />
      )}

      {result && (
        <SettlePopup
          result={result}
          date={date}
          onClose={() => setResult(null)}
          onShare={() => {
            const lv = levelInfo(result.xpAfter).level;
            const text = elder
              ? `第 ${n} 天${result.allClear ? '活動全部完成' : '完成'}！+${result.xp} 活力值，等級 ${lv}，連續 ${result.dayStreak} 天`
              : `第 ${n} 天${result.allClear ? '全數完成' : '結算'}！+${result.xp} XP，Lv.${lv}，連續 ${result.dayStreak} 天 🔥`;
            return createPost(uid, profile, text, 'settle');
          }}
        />
      )}

      {inbox && <Inbox uid={uid} profile={profile} items={inboxItems} onClose={() => setInbox(false)} />}

      {tour && !result && <Tour onDone={finishTour} steps={elder ? ELDER_TOUR : undefined} />}

      {(feedback || (!tour && !result && !unlocked && !profile.feedbackAt && (profile.counters?.settled ?? 0) >= 3)) && (
        <Feedback uid={uid} onClose={() => setFeedback(false)} />
      )}

      {!tour && !result && unlocked && (
        <Modal onClose={() => setUnlocked(null)} title={elder ? '得到新獎章' : '成就解鎖'}>
          <div className="stack achieve-pop">
            {unlocked.list.map((a) => (
              <AchievementCard key={a.id} a={a} unlockedAt={Date.now()} />
            ))}
            <div className="big-xp glow-text" style={{ textAlign: 'center' }}>+{unlocked.reward.xp} {elder ? '活力值' : 'XP'}</div>
            <button className="btn primary block" onClick={() => setUnlocked(null)}>確認</button>
            <button className="btn ghost block" onClick={() => { setUnlocked(null); setNav('season'); }}>{elder ? '看我的獎章' : '查看成就圖鑑'}</button>
          </div>
        </Modal>
      )}

      {settings && (
        <Modal onClose={() => setSettings(false)} title="設定">
          <div className="stack">
            <div className="small muted">
              {elder ? '名字' : '玩家'}：{profile.name}<br />
              挑戰開始：{profile.challengeStart}<br />
              最長連續：{profile.bestDayStreak} 天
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
            <ReminderSettings uid={uid} profile={profile} />
            <button className="btn ghost block" onClick={() => { setSettings(false); setFeedback(true); }}>意見回饋</button>
            <button className="btn ghost block" onClick={() => { setSettings(false); setTour(true); }}>重看新手導覽</button>
            <button className="btn danger block" onClick={() => signOut(auth)}>登出</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
