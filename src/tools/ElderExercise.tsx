// 長輩版「運動」：不用器材的動作、跟著做、示範影片與長時間健康操；管理員可以新增自己錄的影片
import { useState } from 'react';
import { todayKey, type Quest } from '../game';
import { autoCompleteQuests, recordWithReward, type Reward } from '../store';
import RewardPopup from '../components/RewardPopup';
import { Modal } from '../components/ui';
import { workoutReward } from './exercises';
import { BUILTIN_VIDEOS, ELDER_MOVES, ELDER_ROUTINES, SAFETY, moveOf, youtubeIdOf, type ElderMove, type Video } from './elderMoves';
import { addVideo, removeVideo, useIsAdmin, useVideos } from '../videos';

const WORDS = /鍛鍊|鍛煉|運動|健身|肌力|伸展|健康操|坐站|踏步/;

function MoveSteps({ m }: { m: ElderMove }) {
  return (
    <ol style={{ margin: '6px 0 0', paddingLeft: 24, lineHeight: 1.7 }}>
      {m.steps.map((s) => <li key={s}>{s}</li>)}
    </ol>
  );
}

function VideoCard({ v, onPlay, onRemove }: { v: Video; onPlay: () => void; onRemove?: () => void }) {
  return (
    <div className="video-card">
      <button className="video-thumb" onClick={onPlay} aria-label={`播放 ${v.title}`}>
        <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
        <span className="video-play" aria-hidden="true">▶</span>
      </button>
      <div className="grow" style={{ minWidth: 0 }}>
        <b style={{ display: 'block' }}>{v.title}</b>
        <span className="small muted">{[v.minutes ? `約 ${v.minutes} 分鐘` : '', v.note ?? ''].filter(Boolean).join('・')}</span>
        {onRemove && (
          <div><button className="btn ghost sm" style={{ marginTop: 6 }} onClick={onRemove}>刪除</button></div>
        )}
      </div>
    </div>
  );
}

export default function ElderExercise({ uid, quests, onBack }: { uid: string; quests: Quest[]; onBack: () => void }) {
  const [routine, setRoutine] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [detail, setDetail] = useState<ElderMove | null>(null);
  const [playing, setPlaying] = useState<Video | null>(null);
  const [admin, setAdmin] = useState(false);
  const [reward, setReward] = useState<{ r: Reward; note?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const isAdmin = useIsAdmin(uid);
  const mine = useVideos();
  const videos = [...mine, ...BUILTIN_VIDEOS];

  const r = ELDER_ROUTINES.find((x) => x.key === routine);

  async function finish() {
    if (!r) return;
    if (done.length === 0 && !confirm('還沒有做任何一個動作，確定要結束嗎？')) return;
    setBusy(true);
    try {
      const { xp, str } = workoutReward(done.length);
      const exercises = r.moves.map((id) => ({ name: moveOf(id).name, kind: 'body' as const, sets: [{ reps: 0, weight: 0, done: done.includes(id) }] }));
      const res = await recordWithReward(
        uid, ['workouts', `e${Date.now()}`],
        { title: r.title, endedAt: Date.now(), durationSec: 0, sets: done.length, volume: 0, exercises, date: todayKey() },
        xp, { str },
      );
      const auto = done.length ? await autoCompleteQuests(uid, quests, WORDS) : [];
      setRoutine(null);
      setDone([]);
      setReward({ r: res, note: auto.length ? `今天的活動也一起完成了：${auto.join('、')}` : undefined });
    } catch {
      alert('儲存失敗，請檢查網路後再試一次');
    } finally {
      setBusy(false);
    }
  }

  // 跟著做
  if (r) {
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => { setRoutine(null); setDone([]); }} aria-label="返回">‹</button>
          <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>{r.title}</div>
        </div>
        <div className="small muted">{SAFETY}</div>
        {r.moves.map((id, i) => {
          const m = moveOf(id);
          const ok = done.includes(id);
          return (
            <section key={id} className="sys stack" style={{ gap: 8 }}>
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="muted small">第 {i + 1} 個</div>
                  <div style={{ fontSize: 22, fontWeight: 800 }}>{m.name}</div>
                  <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{m.amount}</div>
                </div>
                <span className="small muted" style={{ textAlign: 'right' }}>{m.goal}</span>
              </div>
              <MoveSteps m={m} />
              <button className={`btn block ${ok ? '' : 'primary'}`} onClick={() => setDone((d) => (ok ? d.filter((x) => x !== id) : [...d, id]))}>
                {ok ? '✓ 做完了（按一下取消）' : '做完了'}
              </button>
            </section>
          );
        })}
        <button className="btn primary block" disabled={busy} onClick={finish}>
          結束運動（做完 {done.length} / {r.moves.length} 個）
        </button>
        {reward && <RewardPopup title="運動完成，辛苦了！" reward={reward.r} note={reward.note} onClose={() => setReward(null)} />}
      </div>
    );
  }

  const relax = videos.filter((v) => v.kind === 'relax');
  const demo = videos.filter((v) => v.kind === 'demo');
  const long = videos.filter((v) => v.kind === 'long');

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回教練">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>運動</div>
      </div>

      <section className="sys stack">
        <div className="sys-title">放鬆影片</div>
        {relax.map((v) => (
          <VideoCard key={v.id ?? v.youtubeId} v={v} onPlay={() => setPlaying(v)} />
        ))}
      </section>

      <section className="sys stack">
        <div className="sys-title">跟著做（不用器材）</div>
        {ELDER_ROUTINES.map((x) => (
          <button key={x.key} className="choice" onClick={() => { setRoutine(x.key); setDone([]); }}>
            <b style={{ display: 'block' }}>{x.title}</b>
            <span className="small muted">{x.desc}・{x.moves.length} 個動作</span>
          </button>
        ))}
        <div className="small muted">{SAFETY}</div>
      </section>

      <section className="sys stack">
        <div className="sys-title">示範影片</div>
        {demo.map((v) => (
          <VideoCard key={v.id ?? v.youtubeId} v={v} onPlay={() => setPlaying(v)} onRemove={isAdmin && v.id ? () => confirm(`刪除「${v.title}」？`) && removeVideo(v.id!) : undefined} />
        ))}
      </section>

      <section className="sys stack">
        <div className="sys-title">健康操（長一點的）</div>
        {long.map((v) => (
          <VideoCard key={v.id ?? v.youtubeId} v={v} onPlay={() => setPlaying(v)} onRemove={isAdmin && v.id ? () => confirm(`刪除「${v.title}」？`) && removeVideo(v.id!) : undefined} />
        ))}
      </section>

      <section className="sys stack">
        <div className="sys-title">動作說明</div>
        {ELDER_MOVES.map((m) => (
          <button key={m.id} className="choice" onClick={() => setDetail(m)}>
            <b style={{ display: 'block' }}>{m.name}</b>
            <span className="small muted">{m.seated ? '坐著做' : '站著做'}・{m.amount}・{m.goal}</span>
          </button>
        ))}
      </section>

      {isAdmin && <button className="btn block" onClick={() => setAdmin(true)}>＋ 新增影片（管理員）</button>}

      {detail && (
        <Modal onClose={() => setDetail(null)} title={detail.name}>
          <div className="stack">
            <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{detail.amount}・{detail.goal}</div>
            <MoveSteps m={detail} />
            <div className="small muted">{SAFETY}</div>
            <button className="btn primary block" onClick={() => setDetail(null)}>知道了</button>
          </div>
        </Modal>
      )}

      {playing && (
        <Modal onClose={() => setPlaying(null)} title={playing.title}>
          <div className="stack">
            <div className="video-frame">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${playing.youtubeId}?rel=0&playsinline=1`}
                title={playing.title}
                allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
            <a className="btn block" href={`https://www.youtube.com/watch?v=${playing.youtubeId}`} target="_blank" rel="noreferrer" style={{ textAlign: 'center', textDecoration: 'none' }}>
              播不出來？到 YouTube 看
            </a>
            <button className="btn primary block" onClick={() => setPlaying(null)}>關閉</button>
          </div>
        </Modal>
      )}

      {admin && <VideoAdmin uid={uid} onClose={() => setAdmin(false)} />}
    </div>
  );
}

function VideoAdmin({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'demo' | 'long'>('demo');
  const [minutes, setMinutes] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const id = youtubeIdOf(url);

  async function save() {
    if (!id || !title.trim()) return;
    setBusy(true);
    setMsg('');
    try {
      await addVideo(uid, { title: title.trim().slice(0, 60), youtubeId: id, kind, minutes: Math.max(0, Math.min(300, parseInt(minutes, 10) || 0)), note: note.trim().slice(0, 60) });
      setMsg(`已新增「${title.trim()}」`);
      setUrl(''); setTitle(''); setMinutes(''); setNote('');
    } catch {
      setMsg('新增失敗：請確認你是管理員，而且網路正常');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} title="新增影片（管理員）">
      <div className="stack">
        <div className="small muted">影片先上傳到 YouTube，設成「不公開」，再把連結貼在這裡。所有長輩都會在「教練 → 運動」看到。</div>
        <div className="field">
          <label htmlFor="v-url">YouTube 連結</label>
          <input id="v-url" className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/…" />
          {url && !id && <span className="error">認不出這個連結，請貼 YouTube 影片網址</span>}
        </div>
        {id && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="影片預覽" style={{ width: '100%', borderRadius: 12 }} />}
        <div className="field">
          <label htmlFor="v-title">標題</label>
          <input id="v-title" className="input" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：椅子坐站練習示範" />
        </div>
        <div className="field">
          <label>放在哪一區</label>
          <div className="seg">
            <button type="button" className={kind === 'demo' ? 'on' : ''} onClick={() => setKind('demo')}>示範影片</button>
            <button type="button" className={kind === 'long' ? 'on' : ''} onClick={() => setKind('long')}>健康操（長）</button>
          </div>
        </div>
        <div className="field">
          <label htmlFor="v-min">長度（分鐘，可不填）</label>
          <input id="v-min" className="input" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} />
        </div>
        <div className="field">
          <label htmlFor="v-note">備註（可不填）</label>
          <input id="v-note" className="input" maxLength={60} value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：健運動教練示範" />
        </div>
        {msg && <div className="small">{msg}</div>}
        <button className="btn primary block" disabled={busy || !id || !title.trim()} onClick={save}>新增</button>
        <button className="btn ghost block" onClick={onClose}>關閉</button>
      </div>
    </Modal>
  );
}
