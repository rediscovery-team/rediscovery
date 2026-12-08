// 健康資訊庫：分類與文章。文章內容待規劃（WBS 8.12），新增文章只要往 ARTICLES 加一筆。

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
}

export const CATEGORIES: Category[] = [
  { id: 'nutrition', name: '營養', icon: '◐', color: '#4ade80', desc: '吃什麼、怎麼吃' },
  { id: 'mind', name: '心理', icon: '❂', color: '#c084fc', desc: '情緒、壓力與睡眠' },
  { id: 'exercise', name: '運動知識', icon: '⚔', color: '#f87171', desc: '訓練原理與動作' },
  { id: 'care', name: '長照知識', icon: '✚', color: '#38bdf8', desc: '照顧家人與自己' },
  { id: 'faith', name: '信仰探索', icon: '✦', color: '#facc15', desc: '意義、價值與信仰' },
];

export interface Article {
  id: string;
  category: string;
  title: string;
  summary: string;
  minutes: number; // 閱讀時間
  /** 段落；以「## 」開頭的是小標 */
  body: string[];
  reviewedBy?: string; // 醫療類文章的審稿者
  updated: string; // YYYY-MM-DD
}

export const ARTICLES: Article[] = [];

export function articlesIn(category: string): Article[] {
  return ARTICLES.filter((a) => a.category === category).sort((a, b) => b.updated.localeCompare(a.updated));
}
