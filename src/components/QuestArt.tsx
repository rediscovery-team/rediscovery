import type { Attr } from '../game';

// 任務卡插圖：原創線條圖示，依任務名稱自動配對，配不到就用屬性的預設圖
type Art = { id: string; words: RegExp; paths: string };

const ARTS: Art[] = [
  { id: 'flag', words: /挑戰/, paths: 'M28 14v72M28 18h44l-10 15l10 15H28' },
  { id: 'stretch', words: /伸展|放鬆|拉筋|體操|瑜珈|太極/, paths: 'M50 14a7 7 0 1 1 0 14a7 7 0 1 1 0-14M50 34v26M50 40L28 22M50 40l22-18M50 60L36 86M50 60l14 26' },
  { id: 'sun', words: /太陽|日光|曬/, paths: 'M50 36a14 14 0 1 1 0 28a14 14 0 1 1 0-28M50 14v10M50 76v10M14 50h10M76 50h10M25 25l7 7M68 68l7 7M75 25l-7 7M32 68l-7 7' },
  { id: 'chat', words: /聊天|電話|朋友|家人|聚會|唱歌/, paths: 'M18 24h64v40H46L30 78V64H18zM34 40h32M34 51h20' },
  { id: 'wake', words: /起床|早起|鬧鐘|晨/, paths: 'M20 44h60M30 44a20 20 0 0 1 40 0M50 14v8M24 24l6 6M76 24l-6 6M14 44h-4M90 44h-4M34 58h32M42 70h16' },
  { id: 'run', words: /跑|慢跑|步行|走路|散步|公里/, paths: 'M58 16a7 7 0 1 1 0 .1M40 38l14-8 10 10 12 4M54 30l-6 22 14 10-4 20M48 52l-14 8-10-4M28 80h44' },
  { id: 'lift', words: /重訓|健身|鍛|伏地|深蹲|訓練|運動|肌/, paths: 'M14 50h72M22 38v24M30 32v36M70 32v36M78 38v24M36 50h28' },
  { id: 'book', words: /讀|閱讀|書|學習|課|頁/, paths: 'M50 26c-10-6-22-8-34-6v52c12-2 24 0 34 6 10-6 22-8 34-6V20c-12-2-24 0-34 6zM50 26v52' },
  { id: 'pen', words: /日記|寫|日誌|感謝|反思|筆記/, paths: 'M24 76l6-20 38-38 14 14-38 38zM62 24l14 14M24 76h52' },
  { id: 'mind', words: /冥想|呼吸|靜心|正念|禱告|靈修/, paths: 'M50 22a8 8 0 1 1 0 .1M50 36v20M30 74c4-10 12-16 20-18 8 2 16 8 20 18M24 60l14-6M76 60l-14-6M22 78h56' },
  { id: 'sleep', words: /睡|早睡|休息|午睡/, paths: 'M62 20a30 30 0 1 0 18 46 24 24 0 0 1-18-46zM70 22h10l-10 12h10' },
  { id: 'phone', words: /手機|社群|螢幕|滑|網路/, paths: 'M34 14h32v72H34zM44 76h12M20 30l60 40' },
  { id: 'heart', words: /藥|血壓|血糖|量體/, paths: 'M50 80C22 62 14 46 20 33c6-12 23-11 30 3c7-14 24-15 30-3c6 13-2 29-30 47z' },
  // 「水果」有「水」字，所以吃的要排在喝水前面
  { id: 'food', words: /吃|飲食|蔬菜|青菜|水果|早餐|午餐|晚餐|蛋|豆|魚|肉|營養|戒糖/, paths: 'M30 14v30a8 8 0 0 0 16 0V14M38 14v72M66 14c-8 8-8 26 0 30v42' },
  { id: 'water', words: /喝水|水|補水/, paths: 'M50 12C38 30 28 42 28 56a22 22 0 0 0 44 0c0-14-10-26-22-44zM40 58a10 10 0 0 0 10 10' },
  { id: 'clean', words: /整理|打掃|家務|房間|洗/, paths: 'M60 14L44 54M30 54h28l6 32H24zM34 64l-2 16M46 64v16M56 64l2 16' },
  { id: 'focus', words: /專注|番茄|工作|心流/, paths: 'M50 50m-32 0a32 32 0 1 0 64 0a32 32 0 1 0-64 0M50 50m-18 0a18 18 0 1 0 36 0a18 18 0 1 0-36 0M50 50m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0' },
  { id: 'smile', words: /心情|開心|笑/, paths: 'M50 16a34 34 0 1 1 0 68a34 34 0 1 1 0-68M38 40v5M62 40v5M34 58c6 12 26 12 32 0' },
  { id: 'clock', words: /作息|時間|準時/, paths: 'M50 16a34 34 0 1 1 0 68a34 34 0 1 1 0-68M50 30v20l14 10' },
];

// 配不到名稱時用屬性的圖。長輩五力：心情＝笑臉、交流＝對話、作息＝時鐘、行動、動腦＝書
const BY_ATTR: Record<Attr, string> = { con: 'smile', foc: 'chat', dis: 'clock', str: 'lift', int: 'book' };

export function artFor(title: string, attr: Attr): Art {
  return ARTS.find((a) => a.words.test(title)) ?? ARTS.find((a) => a.id === BY_ATTR[attr])!;
}

export default function QuestArt({ title, attr, color }: { title: string; attr: Attr; color: string }) {
  const art = artFor(title, attr);
  return (
    <svg className="quest-art" viewBox="0 0 100 100" aria-hidden="true">
      <path d={art.paths} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
