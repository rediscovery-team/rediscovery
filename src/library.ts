// 健康資訊庫：分類與文章（WBS 8.12）。新增文章只要往 ARTICLES 加一筆；長篇文章放在 src/articles/。
import { CARE_ARTICLES } from './articles/care.ts';
import { EXERCISE_ARTICLES } from './articles/exercise.ts';
import { FAITH_ARTICLES } from './articles/faith.ts';
import { MIND_ARTICLES } from './articles/mind.ts';
import { NUTRITION_ARTICLES } from './articles/nutrition.ts';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  /** 長輩版的圖示與深一點的顏色（淺色底看得清楚） */
  elderIcon: string;
  elderColor: string;
  /** 分類頁和文章下方的提醒 */
  note?: string;
  /** 可以直接打的專線 */
  phone?: { number: string; label: string };
  /** 還沒有文章時先不顯示這個分類 */
  hideWhenEmpty?: boolean;
}

// 順序＝App 裡的順序（WBS 8.16）：先放每天用得到的
export const CATEGORIES: Category[] = [
  {
    id: 'exercise', name: '運動知識', icon: '⚔', color: '#f87171', elderIcon: '🏃', elderColor: '#b91c1c',
    desc: '肌力、平衡、防跌倒',
    note: '動作放慢，不痛為原則。胸悶、頭暈或關節很痛時請先停下來，需要時就醫。',
  },
  {
    id: 'nutrition', name: '營養', icon: '◐', color: '#4ade80', elderIcon: '🥚', elderColor: '#15803d',
    desc: '蛋白質、喝水、怎麼吃',
    note: '有慢性病、腎臟病，或正在吃藥的人，改變飲食或吃保健品前，請先問醫師或營養師。',
  },
  {
    id: 'mind', name: '心理', icon: '❂', color: '#c084fc', elderIcon: '💛', elderColor: '#7e22ce',
    desc: '心情、睡眠、不孤單',
    note: '心裡很悶、睡不好超過兩個星期，請跟家人說，或找醫師談談。',
    phone: { number: '1925', label: '安心專線（24 小時）' },
  },
  {
    id: 'care', name: '長照知識', icon: '✚', color: '#38bdf8', elderIcon: '🤝', elderColor: '#1d4ed8',
    desc: '照顧家人、申請資源',
    phone: { number: '1966', label: '長照專線' },
  },
  { id: 'faith', name: '信仰探索', icon: '✦', color: '#facc15', elderIcon: '✨', elderColor: '#a16207', desc: '意義、價值與信仰', hideWhenEmpty: true },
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
  /** 故事下方的延伸閱讀（官方或研究資料） */
  sources?: Source[];
  /** 短影片（YouTube） */
  videos?: ArticleVideo[];
  /** 故事朗讀音檔：放在 public/audio/，src 寫 '/audio/檔名.mp3' */
  audio?: { src: string; voice?: string };
  /** true＝還在審稿，不會出現在 App 裡 */
  draft?: boolean;
}

export interface Source {
  title: string;
  url: string;
}

export interface ArticleVideo {
  title: string;
  youtubeId: string;
  note?: string; // 例如「英文，可開自動字幕」
}

export const ALL_ARTICLES: Article[] = [
  ...NUTRITION_ARTICLES, ...MIND_ARTICLES, ...EXERCISE_ARTICLES, ...CARE_ARTICLES, ...FAITH_ARTICLES,
];
/** App 裡看得到的文章（不含 draft） */
export const ARTICLES: Article[] = ALL_ARTICLES.filter((a) => !a.draft);

export function articlesIn(category: string): Article[] {
  return ARTICLES.filter((a) => a.category === category).sort((a, b) => b.updated.localeCompare(a.updated));
}

/** App 裡要顯示的分類 */
export function visibleCategories(): Category[] {
  return CATEGORIES.filter((c) => !c.hideWhenEmpty || articlesIn(c.id).length > 0);
}

/** 最新上架的文章（同一天的照清單順序） */
export function latestArticles(n: number): Article[] {
  return [...ARTICLES].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, n);
}
