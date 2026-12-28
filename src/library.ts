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
