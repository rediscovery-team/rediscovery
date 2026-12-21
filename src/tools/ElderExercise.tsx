// 長輩版「運動」（KJ 2026-12-21）：只放「放鬆影片」和「本週挑戰」（一週一支，26 週一輪）
import { useState } from 'react';
import { addDays, todayKey, weekKey } from '../game';
import { Modal } from '../components/ui';
import { BUILTIN_VIDEOS, SAFETY, type Video } from './elderMoves';
import { CHALLENGE_WEEKS, challengeOf, challengeWeek } from '../challenges';

function VideoCard({ v, onPlay }: { v: Video; onPlay: () => void }) {
  return (
    <div className="video-card">
      <button className="video-thumb" onClick={onPlay} aria-label={`播放 ${v.title}`}>
        <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" loading="lazy" />
        <span className="video-play" aria-hidden="true">▶</span>
      </button>
      <div className="grow" style={{ minWidth: 0 }}>
        <b style={{ display: 'block' }}>{v.title}</b>
        <span className="small muted">{[v.minutes ? `約 ${v.minutes} 分鐘` : '', v.note ?? ''].filter(Boolean).join('・')}</span>
      </div>
    </div>
  );
}

export default function ElderExercise({ onBack }: { uid?: string; quests?: unknown; onBack: () => void }) {
  const [playing, setPlaying] = useState<Video | null>(null);
  const today = todayKey();
  const relax = BUILTIN_VIDEOS.filter((v) => v.kind === 'relax');
  const challenge = challengeOf(today);
  const week = challengeWeek(today);
  const next = addDays(weekKey(today), 7);

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回教練">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>運動</div>
      </div>

      <section className="sys stack">
        <div className="sys-title">放鬆影片</div>
        {relax.map((v) => (
          <VideoCard key={v.youtubeId} v={v} onPlay={() => setPlaying(v)} />
        ))}
      </section>

      <section className="sys stack" id="challenge" style={{ scrollMarginTop: 12 }}>
        <div className="sys-title">本週挑戰</div>
        <div className="small muted">第 {week} 週／共 {CHALLENGE_WEEKS} 週・{Number(next.slice(5, 7))} 月 {Number(next.slice(8, 10))} 日（週一）換新的影片</div>
        <VideoCard v={challenge} onPlay={() => setPlaying(challenge)} />
        <div className="small" style={{ fontWeight: 700 }}>跟著做完，回到「今天」把「本週挑戰」打勾，運動排行榜加 1 分（一天最多 1 分）</div>
        <div className="small muted">{SAFETY}</div>
      </section>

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
    </div>
  );
}
