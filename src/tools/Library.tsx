import { useState } from 'react';
import { ARTICLES, CATEGORIES, articlesIn, type Article, type Category } from '../library';

export default function Library({ onBack }: { onBack: () => void }) {
  const [cat, setCat] = useState<Category | null>(null);
  const [art, setArt] = useState<Article | null>(null);

  if (art) {
    return (
      <div className="stack article" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => setArt(null)} aria-label="返回">‹</button>
          <span className="small muted" style={{ marginLeft: 6 }}>{CATEGORIES.find((c) => c.id === art.category)?.name}</span>
        </div>
        <h1 style={{ fontSize: 26, margin: '4px 0' }}>{art.title}</h1>
        <div className="small muted">約 {art.minutes} 分鐘・更新於 {art.updated}{art.reviewedBy ? `・審稿：${art.reviewedBy}` : ''}</div>
        <div className="sys">
          {art.body.map((p, i) => (p.startsWith('## ') ? <h3 key={i}>{p.slice(3)}</h3> : <p key={i}>{p}</p>))}
        </div>
        <div className="small muted">內容僅供一般知識參考，不能取代醫療專業人員的診斷與建議。</div>
      </div>
    );
  }

  if (cat) {
    const list = articlesIn(cat.id);
    return (
      <div className="stack" style={{ marginTop: 12 }}>
        <div className="row">
          <button className="icon-btn" onClick={() => setCat(null)} aria-label="返回">‹</button>
          <div style={{ fontSize: 24, fontWeight: 900, marginLeft: 6, color: cat.color }}>{cat.icon} {cat.name}</div>
        </div>
        {list.length === 0 ? (
          <div className="empty">這個分類的文章正在準備中，敬請期待。</div>
        ) : (
          list.map((a) => (
            <button key={a.id} className="choice" onClick={() => setArt(a)}>
              <b>{a.title}</b>
              <div className="small muted">{a.summary}</div>
              <div className="small muted">約 {a.minutes} 分鐘</div>
            </button>
          ))
        )}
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
        {CATEGORIES.map((c) => (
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
