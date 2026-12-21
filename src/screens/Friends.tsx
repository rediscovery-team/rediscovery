import { isElder } from '../elder';
import { SITE_URL } from '../site';
import { useEffect, useMemo, useState } from 'react';
import { todayKey, type Profile } from '../game';
import { DIVISIONS } from '../season';
import { REACTIONS, normalizeCode, pairStreak, timeAgo, waitingOn } from '../social';
import {
  addComment, addFriend, block, createPost, deleteComment, deletePost, poke, pokedToday, react, removeFriend, report,
  unblock, useComments, useFriendIds, usePosts, usePublicMany, type Post, type PublicProfile,
} from '../socialStore';
import { Avatar, Modal } from '../components/ui';

const INVITE_KEY = 'inviteCode';

/** 從邀請連結 ?invite=XXXXXX 帶進來的代碼 */
export function pendingInvite(): string | null {
  try {
    const url = new URL(location.href);
    const c = url.searchParams.get('invite');
    if (c) {
      sessionStorage.setItem(INVITE_KEY, normalizeCode(c));
      url.searchParams.delete('invite');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    return sessionStorage.getItem(INVITE_KEY);
  } catch {
    return null;
  }
}

export default function Friends({ uid, profile }: { uid: string; profile: Profile }) {
  const [tab, setTab] = useState<'friends' | 'feed'>('friends');
  return (
    <div className="stack" style={{ marginTop: 18, gap: 14 }}>
      <div className="seg">
        <button className={tab === 'friends' ? 'on' : ''} onClick={() => setTab('friends')}>好友</button>
        <button className={tab === 'feed' ? 'on' : ''} onClick={() => setTab('feed')}>動態牆</button>
      </div>
      {tab === 'friends' ? <FriendList uid={uid} profile={profile} /> : <Feed uid={uid} profile={profile} />}
    </div>
  );
}

function FriendList({ uid, profile }: { uid: string; profile: Profile }) {
  const today = todayKey();
  const ids = useFriendIds(uid);
  const friends = usePublicMany(ids ?? []);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<PublicProfile | null>(null);
  const [, force] = useState(0);
  const link = profile.friendCode ? `${SITE_URL}/?invite=${profile.friendCode}` : '';

  useEffect(() => {
    const inv = pendingInvite();
    if (inv && inv !== profile.friendCode) setCode(inv);
  }, [profile.friendCode]);

  async function add() {
    const c = normalizeCode(code);
    if (c.length !== 6) return setMsg('好友代碼是 6 碼');
    setBusy(true);
    setMsg('');
    try {
      if (ids?.length && friends.some((f) => f.friendCode === c)) throw new Error('你們已經是好友了');
      const f = await addFriend(uid, profile, c);
      setMsg(`已加 ${f.name} 為好友！`);
      setCode('');
      try { sessionStorage.removeItem(INVITE_KEY); } catch { /* ignore */ }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '加好友失敗');
    }
    setBusy(false);
  }

  async function share() {
    const text = `一起在健運動升級人生！我的好友代碼：${profile.friendCode}`;
    try {
      if (navigator.share) await navigator.share({ title: '健運動', text, url: link });
      else {
        await navigator.clipboard.writeText(`${text}\n${link}`);
        setMsg('已複製邀請連結');
      }
    } catch { /* 使用者取消 */ }
  }

  const sorted = useMemo(
    () => [...friends].sort((a, b) => pairStreak(profile.activeDates, b.activeDates ?? [], today) - pairStreak(profile.activeDates, a.activeDates ?? [], today)),
    [friends, profile.activeDates, today],
  );

  return (
    <>
      <section className="sys stack" style={{ textAlign: 'center' }}>
        <div className="sys-title" style={{ alignSelf: 'center' }}>我的好友代碼</div>
        <div className="code-box">{profile.friendCode ?? '······'}</div>
        <button className="btn primary block" disabled={!profile.friendCode} onClick={share}>邀請朋友</button>
        <div className="row">
          <input className="input grow" placeholder="輸入朋友的 6 碼代碼" value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn" disabled={busy || !code.trim()} onClick={add}>加好友</button>
        </div>
        {msg && <div className="small" style={{ color: msg.startsWith('已') ? 'var(--ok)' : 'var(--danger)' }}>{msg}</div>}
      </section>

      <section className="sys">
        <div className="sys-title">好友 {friends.length > 0 && <span className="num">{friends.length}</span>}</div>
        {ids === null ? (
          <div className="empty">讀取中…</div>
        ) : sorted.length === 0 ? (
          <div className="empty">還沒有好友。把代碼傳給朋友，一起維持雙人連續打卡！</div>
        ) : (
          sorted.map((f) => {
            const ps = pairStreak(profile.activeDates, f.activeDates ?? [], today);
            const wait = waitingOn(profile.activeDates, f.activeDates ?? [], today);
            const poked = pokedToday(f.uid, today);
            return (
              <div key={f.uid} className="list-row">
                <button className="avatar-btn" onClick={() => setOpen(f)} aria-label={`${f.name} 的個人頁`}>
                  <Avatar id={f.avatar} size="xs" frame={f.frame} />
                </button>
                <div className="grow" onClick={() => setOpen(f)} style={{ cursor: 'pointer' }}>
                  <div className="ellipsis" style={{ fontWeight: 700 }}>{f.name}</div>
                  <div className="small muted">
                    Lv.{f.level}・{f.job}・{f.activeDates?.includes(today) ? <span style={{ color: 'var(--ok)' }}>今天已完成</span> : '今天還沒完成'}
                  </div>
                </div>
                <div style={{ textAlign: 'center', minWidth: 48 }} title="雙人連續天數">
                  <div className={`num ${ps > 0 ? '' : 'muted'}`} style={{ fontWeight: 800, color: ps > 0 ? '#fdba74' : undefined }}>🔥{ps}</div>
                  <div className="small muted">雙人</div>
                </div>
                {(wait === 'friend' || wait === 'both') && (
                  <button className="btn sm" disabled={poked} onClick={() => poke(uid, profile, f.uid, today).then(() => force((n) => n + 1)).catch(() => setMsg('戳一下失敗'))}>
                    {poked ? '已戳' : '戳一下'}
                  </button>
                )}
              </div>
            );
          })
        )}
        <div className="small muted" style={{ marginTop: 8 }}>雙人連續：你和好友同一天都完成任務的連續天數。</div>
      </section>

      {open && (
        <Modal title="玩家資料" onClose={() => setOpen(null)}>
          <div className="stack" style={{ alignItems: 'center', textAlign: 'center' }}>
            <Avatar id={open.avatar} frame={open.frame} />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{open.name}</div>
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="pill">Lv.{open.level}</span>
              <span className="pill">{open.rank} 級</span>
              <span className="pill">{open.job}</span>
              <span className="pill" style={{ color: DIVISIONS[open.division ?? 0].color }}>{DIVISIONS[open.division ?? 0].name}組</span>
            </div>
            <div className="tiles" style={{ width: '100%' }}>
              <div className="tile"><div className="k">{isElder() ? "總活力值" : "總 XP"}</div><div className="v num" style={{ fontSize: 18 }}>{open.xp.toLocaleString()}</div></div>
              <div className="tile"><div className="k">連續天數</div><div className="v num" style={{ fontSize: 18 }}>{open.dayStreak}</div></div>
              <div className="tile"><div className="k">雙人連續</div><div className="v num" style={{ fontSize: 18 }}>{pairStreak(profile.activeDates, open.activeDates ?? [], today)}</div></div>
            </div>
            <button className="btn danger block" onClick={async () => {
              if (!confirm(`確定要解除和 ${open.name} 的好友關係？`)) return;
              await removeFriend(uid, open.uid);
              setOpen(null);
            }}>解除好友</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Feed({ uid, profile }: { uid: string; profile: Profile }) {
  const posts = usePosts();
  const ids = useFriendIds(uid) ?? [];
  const [scope, setScope] = useState<'friends' | 'all'>('all');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const blocked = new Set(profile.blocked ?? []);
  const friendSet = new Set([...ids, uid]);
  const shown = (posts ?? []).filter((p) => !blocked.has(p.uid) && (scope === 'all' || friendSet.has(p.uid)));

  async function post() {
    setBusy(true);
    setErr('');
    try {
      await createPost(uid, profile, text);
      setText('');
    } catch {
      setErr('發佈失敗，請再試一次');
    }
    setBusy(false);
  }

  return (
    <>
      <section className="sys stack">
        <textarea className="input" placeholder="分享今天的進度或心得…" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row between">
          <span className="small muted num">{text.length}/300</span>
          <button className="btn primary sm" disabled={busy || !text.trim()} onClick={post}>發佈</button>
        </div>
        {err && <div className="error">{err}</div>}
      </section>
      <div className="seg">
        <button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>全部玩家</button>
        <button className={scope === 'friends' ? 'on' : ''} onClick={() => setScope('friends')}>只看好友</button>
      </div>
      {!posts ? (
        <div className="empty">讀取中…</div>
      ) : shown.length === 0 ? (
        <div className="empty">還沒有動態。每天的結算通知裡可以按「分享到動態」。</div>
      ) : (
        shown.map((p) => <PostCard key={p.id} post={p} uid={uid} profile={profile} />)
      )}
      {(profile.blocked ?? []).length > 0 && (
        <div className="small muted">
          已封鎖 {(profile.blocked ?? []).length} 位玩家・
          <button className="btn ghost sm" onClick={() => (profile.blocked ?? []).forEach((b) => unblock(uid, profile, b))}>全部解除封鎖</button>
        </div>
      )}
    </>
  );
}

function PostCard({ post, uid, profile }: { post: Post; uid: string; profile: Profile }) {
  const [showComments, setShowComments] = useState(false);
  const [menu, setMenu] = useState(false);
  const mine = post.uid === uid;
  return (
    <article className="post">
      <div className="row">
        <Avatar id={post.avatar} size="xs" frame={post.frame} />
        <div className="grow">
          <b>{post.name}</b>
          <div className="small muted">{timeAgo(post.createdAt)}</div>
        </div>
        <button className="icon-btn" style={{ width: 34, height: 34, fontSize: 16 }} onClick={() => setMenu(true)} aria-label="更多">⋯</button>
      </div>
      <div className="post-text">{post.text}</div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        {REACTIONS.map((e) => {
          const who = post.reactions?.[e] ?? [];
          const on = who.includes(uid);
          return (
            <button key={e} className={`react-btn ${on ? 'on' : ''}`} onClick={() => react(post.id, uid, e, !on).catch(() => {})}>
              {e} {who.length > 0 && <span className="num">{who.length}</span>}
            </button>
          );
        })}
        <span className="grow" />
        <button className="btn ghost sm" onClick={() => setShowComments((v) => !v)}>{showComments ? '收起留言' : '留言'}</button>
      </div>
      {showComments && <Comments post={post} uid={uid} profile={profile} />}
      {menu && (
        <Modal title="動態" onClose={() => setMenu(false)}>
          <div className="stack">
            {mine ? (
              <button className="btn danger block" onClick={() => { if (confirm('刪除這則動態？')) deletePost(post.id); setMenu(false); }}>刪除動態</button>
            ) : (
              <>
                <button className="btn block" onClick={async () => {
                  const reason = prompt('檢舉原因（例如：廣告、騷擾、不當內容）') ?? '';
                  if (reason.trim()) { await report(uid, { postId: post.id }, reason); alert('已收到檢舉，謝謝你。'); }
                  setMenu(false);
                }}>檢舉這則動態</button>
                <button className="btn danger block" onClick={async () => {
                  if (confirm(`封鎖 ${post.name}？你將不會再看到他的動態與排名。`)) await block(uid, profile, post.uid);
                  setMenu(false);
                }}>封鎖 {post.name}</button>
              </>
            )}
          </div>
        </Modal>
      )}
    </article>
  );
}

function Comments({ post, uid, profile }: { post: Post; uid: string; profile: Profile }) {
  const list = useComments(post.id);
  const [text, setText] = useState('');
  const blocked = new Set(profile.blocked ?? []);
  return (
    <div className="stack" style={{ gap: 6, marginTop: 10 }}>
      {list.filter((c) => !blocked.has(c.uid)).map((c) => (
        <div key={c.id} className="small row" style={{ alignItems: 'flex-start' }}>
          <div className="grow"><b>{c.name}</b>　{c.text}<span className="muted">・{timeAgo(c.createdAt)}</span></div>
          {(c.uid === uid || post.uid === uid) && (
            <button className="btn ghost sm" style={{ padding: '0 6px' }} onClick={() => deleteComment(post.id, c.id)} aria-label="刪除留言">✕</button>
          )}
        </div>
      ))}
      <div className="row">
        <input className="input grow" placeholder="寫下留言…" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn sm" disabled={!text.trim()} onClick={() => { addComment(post, uid, profile, text); setText(''); }}>送出</button>
      </div>
    </div>
  );
}
