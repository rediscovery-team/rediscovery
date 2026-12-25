import { useEffect, useMemo, useRef, useState } from 'react';
import { signOut } from 'firebase/auth';
import { IS_DAILYTEN } from '../site';
import { lineSignOut, linkOaIfPending } from '../line';
import { auth } from '../firebase';
import {
  CHALLENGE_DAYS, addDays, dayNumber, liveDayStreak, todayKey, type DayEntry, type Profile, type Quest,
} from '../game';
import { addQuest, archiveQuest, ensureFixedQuests, closePastDays, instantMode, setEntry, setEntryInstant, settle, updateProfile, updateQuest, useDay, useQuests, type SettleOutcome } from '../store';
import HomeIconPicker from '../components/HomeIconPicker';
import ReminderSettings from '../components/ReminderSettings';
import PersonalSettings from '../components/PersonalSettings';
import Tour from '../components/Tour';
import Feedback from '../components/Feedback';
import { THEMES, applyTheme, currentTheme, takeStylePicked, type ThemeId } from '../theme';
import { enablePush, pushState, type PushState } from '../push';
import { AchievementCard } from './Achievements';
import { factsOf, newlyUnlocked, type Achievement } from '../achievements';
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
import QuestCard from '../components/QuestCard';
import QuestEditor from '../components/QuestEditor';
import QuantitySheet from '../components/QuantitySheet';
import SettlePopup from '../components/SettlePopup';
import NotifyGate, { needsNotifyGate } from '../components/NotifyGate';
import { BottomNav, Modal, type NavKey } from '../components/ui';
import Season from './Season';
import Friends, { pendingInvite } from './Friends';
import Shop from './Shop';
import Inbox, { unreadCount } from '../components/Inbox';
import { syncSeason, useInbox } from '../store';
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
  // 「伸展（放鬆）」卡上的「相關影片可參考這裡」→ 切到教練頁（Tools 會直接打開運動頁的放鬆影片）
  useEffect(() => {
    const go = () => setNav('tools');
    window.addEventListener('open-relax', go);
    return () => window.removeEventListener('open-relax', go);
  }, []);
  const inboxItems = useInbox(uid);
  const unread = unreadCount(inboxItems, profile);

  // 賽季：建立本季或結算上一季；好友代碼：讓自己出現在排行榜
  useEffect(() => {
    syncSeason(uid).catch(() => {});
    // 運動、伸展（放鬆）是每個人固定要有的活動（每月運動排行榜就是算這兩項）
    ensureFixedQuests(uid, ELDER_FIXED).catch(() => {});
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
  const [resultDate, setResultDate] = useState('');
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
  // 長輩版：還沒開通知就先擋住畫面，一步一步引導（iPhone 加到桌面／安卓用 Chrome）
  const [notify, setNotify] = useState<PushState | null>(null);
  useEffect(() => {
    pushState().then(setNotify);
  }, []);
  const gate = isElder() && needsNotifyGate(profile, notify);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

  // 打勾就算；之前沒結算的日子在打開 App 時自動補結算（每天 24:00 為界），並顯示最近一天的結果
  const instant = instantMode();
  const closing = useRef(false);
  useEffect(() => {
    if (!instant || closing.current || quests.length === 0) return;
    closing.current = true;
    closePastDays(uid, quests)
      .then((r) => {
        if (r && r.date === addDays(today, -1)) {
          setResultDate(r.date);
          setResult(r.outcome);
        }
      })
      .catch(() => {});
  }, [uid, instant, quests.length]);
  const [toast, setToast] = useState('');
  // 從官方帳號的綁定連結進來：配對帳號，之後在 LINE 按「運動紀錄」「拉伸紀錄」就會記分
  useEffect(() => {
    if (!IS_DAILYTEN) return;
    linkOaIfPending()
      .then((r) => { if (r) setToast(r.ok ? (r.recorded ? '綁定好了，今天的分數也記上了！' : '綁定好了！') : '綁定連結已經用過或過期了'); })
      .catch(() => setToast('綁定失敗，請再按一次官方帳號的按鈕'));
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  function mark(questId: string, entry: DayEntry | null) {
    if (!instant) return act(() => setEntry(uid, date, questId, entry));
    return act(async () => {
      const gained = await setEntryInstant(uid, date, quests, (e) => {
        if (entry === null) delete e[questId];
        else e[questId] = entry;
        return e;
      });
      const unit = isElder() ? '活力值' : 'XP';
      if (gained > 0) setToast(`+${gained} ${unit}`);
      else if (gained < 0) setToast(`已收回 ${-gained} ${unit}`);
    });
  }

  const n = dayNumber(profile.challengeStart, date);
  const isToday = date === today;
  const editable = !!day && !day.settled && (isToday || (!instant && date === addDays(today, -1))) && date >= profile.challengeStart;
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

  const streak = liveDayStreak(profile, today);
  const elder = isElder();
  // 長輩模式沒有商店
  const view: NavKey = elder && (nav === 'shop' || nav === 'friends') ? 'quests' : nav;

  const card = (q: Quest) => (
    <QuestCard
      key={q.id}
      quest={q}
      entry={entries[q.id]}
      date={date}
      locked={!editable}
      onCheck={() => (q.target ? setCounting(q) : mark(q.id, { status: 'done' }))}
      onPartial={() => mark(q.id, { status: 'partial' })}
      onSkip={() => mark(q.id, { status: 'skipped' })}
      onUndo={() => mark(q.id, null)}
      onEdit={() => setEditing(q)}
    />
  );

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
          {elder ? (!isToday && (
            <div className="stack" style={{ margin: '18px 0 14px', gap: 10 }}>
              <div style={{ fontSize: 28, fontWeight: 900 }}>{dateLabel(date)}</div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn ghost grow" disabled={date <= profile.challengeStart} onClick={() => setDate(addDays(date, -1))}>‹ 前一天</button>
                <button className="btn primary grow" onClick={() => setDate(today)}>回到今天</button>
              </div>
            </div>
          )) : (
          <div className="day-head">
            <div>
              <div className="day-big">
                第 <span className="num">{n}</span> 天<small className="num">/ {CHALLENGE_DAYS}</small>
              </div>
              <div className="small muted" style={{ marginTop: 6 }}>
                {n > CHALLENGE_DAYS ? '66 天挑戰已完成，繼續升級吧！' : isToday ? '今日任務已發布' : date}
              </div>
            </div>
            <div className="row">
              <button className="icon-btn" disabled={date <= profile.challengeStart} onClick={() => setDate(addDays(date, -1))} aria-label="前一天">‹</button>
              <button className="icon-btn" disabled={isToday} onClick={() => setDate(addDays(date, 1))} aria-label="後一天">›</button>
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
              {day.allClear ? '（全數完成）' : ''}
            </div>
          )}
          {!elder && editable && day && (day.xpApplied ?? 0) > 0 && (
            <div className="sys small" style={{ marginBottom: 12, padding: 12 }}>
              今天已經得到 <b className="num glow-text">+{day.xpApplied} XP</b>，每天 24:00 自動結算。
            </div>
          )}
          {day && !day.settled && !editable && !(elder && shown.length === 0) && (
            <div className="sys small muted" style={{ marginBottom: 12, padding: 12 }}>{elder ? '這一天的紀錄只能查看。' : '這一天還沒結算，只能查看。'}</div>
          )}
          {error && <div className="error" style={{ marginBottom: 10 }}>{error}</div>}

          {!day ? (
            <div className="empty">讀取中…</div>
          ) : elder ? (
            <>
              <QuestList groups={groups} render={card} />
              {isToday && (
                <div className="stack" style={{ marginTop: 18, gap: 10 }}>
                  <button className="btn ghost block" onClick={() => setEditing('new')}>＋ 新增活動</button>
                  {date > profile.challengeStart && <button className="btn ghost block" onClick={() => { setDate(addDays(today, -1)); window.scrollTo(0, 0); }}>看昨天的紀錄</button>}
                </div>
              )}
            </>
          ) : groups[tab].length === 0 ? (
            <div className="empty">
              {tab === 'todo'
                ? quests.length === 0 ? '還沒有任務，按右上角＋新增第一個任務。' : '待辦全部清空了！'
                : tab === 'done' ? '還沒有完成的任務。' : '沒有跳過的任務。'}
            </div>
          ) : (
            groups[tab].map(card)
          )}
        </>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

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
            mark(q.id, { status, progress: total });
          }}
        />
      )}

      {result && (
        <SettlePopup
          result={result}
          date={resultDate || date}
          onClose={() => { setResult(null); setResultDate(''); }}
          onShare={() => {
            const lv = levelInfo(result.xpAfter).level;
            const text = elder
              ? `第 ${dayNumber(profile.challengeStart, resultDate || date)} 天${result.allClear ? '活動全部完成' : '完成'}！+${result.xp} 活力值，等級 ${lv}，連續 ${result.dayStreak} 天`
              : `第 ${dayNumber(profile.challengeStart, resultDate || date)} 天${result.allClear ? '全數完成' : '結算'}！+${result.xp} XP，Lv.${lv}，連續 ${result.dayStreak} 天 🔥`;
            return createPost(uid, profile, text, 'settle');
          }}
        />
      )}

      {inbox && <Inbox uid={uid} profile={profile} items={inboxItems} onClose={() => setInbox(false)} />}

      {gate && notify && <NotifyGate uid={uid} profile={profile} state={notify} onState={setNotify} />}

      {tour && !gate && !result && <Tour onDone={finishTour} steps={elder ? ELDER_TOUR : undefined} />}

      {(feedback || (!tour && !gate && !result && !unlocked && shouldAskFeedback(profile))) && (
        <Feedback uid={uid} profile={profile} onClose={() => setFeedback(false)} />
      )}

      {!tour && !result && unlocked && (
        <Modal onClose={() => setUnlocked(null)} title={elder ? '達成新成就' : '成就解鎖'}>
          <div className="stack achieve-pop">
            {unlocked.list.map((a) => (
              <AchievementCard key={a.id} a={a} unlockedAt={Date.now()} />
            ))}
            <div className="big-xp glow-text" style={{ textAlign: 'center' }}>+{unlocked.reward.xp} {elder ? '活力值' : 'XP'}</div>
            <button className="btn primary block" onClick={() => setUnlocked(null)}>確認</button>
            <button className="btn ghost block" onClick={() => { setUnlocked(null); setNav('season'); }}>{elder ? '看我的成就' : '查看成就圖鑑'}</button>
          </div>
        </Modal>
      )}

      {settings && (
        <Modal onClose={() => setSettings(false)} title="設定">
          <div className="stack">
            <div className="small muted">
              {elder ? '名字' : '玩家'}：{profile.name}<br />
              {elder ? '開始使用' : '挑戰開始'}：{profile.challengeStart}<br />
              {elder ? '最多連續' : '最長連續'}：{profile.bestDayStreak} 天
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
            <button className="btn ghost block" onClick={() => { setSettings(false); setFeedback(true); }}>{elder ? '跟我們說意見' : '意見回饋'}</button>
            <button className="btn ghost block" onClick={() => { setSettings(false); setTour(true); }}>{elder ? '再看一次使用說明' : '重看新手導覽'}</button>
            <button className="btn danger block" onClick={() => (IS_DAILYTEN ? lineSignOut() : signOut(auth))}>登出</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
