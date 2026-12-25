import { useState } from 'react';
import { ARTICLES, CATEGORIES, articlesIn, latestArticles, visibleCategories, type Article, type Category } from '../library';
import { isElder } from '../elder';

/** 分類提醒與專線（分類頁、文章最下面都會出現） */
function CategoryNote({ c }: { c: Category }) {
  if (!c.note && !c.phone) return null;
  return (
    <div className="lib-note">
      {c.note && <div>{c.note}</div>}
      {c.phone && <a className="btn block" href={`tel:${c.phone.number}`}>📞 打 {c.phone.number} {c.phone.label}</a>}
    </div>
  );
}

export default function Library({ onBack, onExercise }: { onBack: () => void; onExercise?: () => void }) {
  const elder = isElder();
  const [cat, setCat] = useState<Category | null>(null);
  const [art, setArt] = useState<Article | null>(null);

  const go = (fn: () => void) => { fn(); window.scrollTo(0, 0); };
  const iconOf = (c: Category) => (elder ? c.elderIcon : c.icon);
  const colorOf = (c: Category) => (elder ? c.elderColor : c.color);

  if (art) {
    const artCat = CATEGORIES.find((c) => c.id === art.category);
    return (
      <div className="stack article" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => go(() => setArt(null))} aria-label="返回">‹</button>
          <span className="small muted" style={{ marginLeft: 6 }}>{artCat?.name}</span>
        </div>
        <h1 style={{ fontSize: 26, margin: '4px 0' }}>{art.title}</h1>
        <div className="small muted">約 {art.minutes} 分鐘・更新於 {art.updated}{art.reviewedBy ? `・審稿：${art.reviewedBy}` : ''}</div>
        {art.audio && (
          <div className="stack" style={{ gap: 4 }}>
            <div className="small"><b>🎧 聽故事</b>{art.audio.voice ? <span className="muted">・{art.audio.voice}</span> : null}</div>
            <audio controls preload="none" src={art.audio.src} style={{ width: '100%' }} />
          </div>
        )}
        <div className="sys">
          {art.body.map((p, i) => (p.startsWith('## ') ? <h3 key={i}>{p.slice(3)}</h3> : <p key={i}>{p}</p>))}
        </div>
        {art.videos && art.videos.length > 0 && (
          <div className="stack">
            <h3 style={{ margin: 0 }}>看影片快速了解</h3>
            {art.videos.map((v) => (
              <div key={v.youtubeId} className="stack" style={{ gap: 4 }}>
                <div style={{ position: 'relative', paddingTop: '56.25%', borderRadius: 12, overflow: 'hidden', background: '#000' }}>
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?rel=0&playsinline=1`}
                    title={v.title}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                  />
                </div>
                <div className="small">
                  {v.title}
                  {v.note ? <span className="muted">（{v.note}）</span> : null}
                  {' '}
                  <a href={`https://www.youtube.com/watch?v=${v.youtubeId}`} target="_blank" rel="noreferrer">在 YouTube 開啟</a>
                </div>
              </div>
            ))}
          </div>
        )}
        {art.sources && art.sources.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <h3 style={{ margin: 0 }}>想知道更多</h3>
            {art.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="small">
                {s.title} ↗
              </a>
            ))}
          </div>
        )}
        {art.category === 'exercise' && onExercise && (
          <button className="btn primary block" onClick={onExercise}>🏃 看影片，跟著動一動</button>
        )}
        {artCat && <CategoryNote c={artCat} />}
        <div className="small muted">內容僅供一般知識參考，不能取代醫療專業人員的診斷與建議。</div>
      </div>
    );
  }

  if (cat) {
    const list = articlesIn(cat.id);
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => go(() => setCat(null))} aria-label="返回">‹</button>
          <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6, color: colorOf(cat) }}>{iconOf(cat)} {cat.name}</div>
        </div>
        {list.length === 0 ? (
          <div className="empty">{elder ? '文章正在準備，很快就會上架。' : '這個分類的文章正在準備中，敬請期待。'}</div>
        ) : (
          list.map((a) => (
            <ArticleButton key={a.id} a={a} onClick={() => go(() => setArt(a))} />
          ))
        )}
        {cat.id === 'exercise' && onExercise && (
          <button className="btn primary block" onClick={onExercise}>🏃 看影片，跟著動一動</button>
        )}
        <CategoryNote c={cat} />
      </div>
    );
  }

  if (elder) {
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={onBack} aria-label="返回教練">‹</button>
          <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>健康資訊</div>
        </div>
        {visibleCategories().map((c) => {
          const count = articlesIn(c.id).length;
          return (
            <button key={c.id} className="lib-cat" onClick={() => go(() => setCat(c))}>
              <span className="lib-cat-icon" aria-hidden="true">{c.elderIcon}</span>
              <span className="grow">
                <b style={{ color: c.elderColor }}>{c.name}</b>
                <span className="small muted">{c.desc}</span>
              </span>
              <span className="small muted">{count ? `${count} 篇 ›` : '準備中'}</span>
            </button>
          );
        })}
        {ARTICLES.length > 0 && <h2 className="list-head">最新文章</h2>}
        {latestArticles(2).map((a) => <ArticleButton key={a.id} a={a} onClick={() => go(() => setArt(a))} />)}
      </div>
    );
  }

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="row">
        <button className="icon-btn" onClick={onBack} aria-label="返回工具">‹</button>
        <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6 }}>健康資訊庫</div>
      </div>
      <div className="tool-grid">
        {visibleCategories().map((c) => (
          <button key={c.id} className="tool-card" onClick={() => setCat(c)}>
            <span className="tool-icon" style={{ color: c.color, borderColor: c.color, boxShadow: `0 0 14px ${c.color}66` }}>{c.icon}</span>
            <b>{c.name}</b>
            <span className="small muted">{c.desc}・{articlesIn(c.id).length} 篇</span>
          </button>
        ))}
      </div>
      {ARTICLES.length === 0 && <div className="small muted">文章內容正在規劃中，之後會陸續上架。</div>}
    </div>
  );
}

function ArticleButton({ a, onClick }: { a: Article; onClick: () => void }) {
  return (
    <button className="choice" onClick={onClick}>
      <b>{a.title}</b>
      <div className="small muted">{a.summary}</div>
      <div className="small muted">約 {a.minutes} 分鐘{a.audio ? '・🎧 可以用聽的' : ''}</div>
    </button>
  );
}
