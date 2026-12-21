// 長輩版鍛煉：不用器材的動作、跟著做的組合、內建示範影片

export interface ElderMove {
  id: string;
  name: string;
  /** 次數或時間，例如「10 下 × 2 組」 */
  amount: string;
  /** 練到哪裡 */
  goal: string;
  steps: string[];
  /** 坐著就能做 */
  seated: boolean;
}

export const ELDER_MOVES: ElderMove[] = [
  { id: 'sit-stand', name: '坐站起立', amount: '10 下 × 2 組', goal: '腿部肌力・起身不吃力', seated: false,
    steps: ['坐在有靠背、不會滑的椅子前半段，雙腳與肩同寬', '雙手交叉放胸前（不穩可以扶椅子）', '身體微微往前，慢慢站直', '再慢慢坐回去，算一下'] },
  { id: 'one-leg', name: '扶椅單腳站', amount: '左右各 30 秒', goal: '平衡・防跌倒', seated: false,
    steps: ['站在椅背後面，雙手扶著椅背', '一隻腳慢慢抬離地面', '站穩 30 秒，再換腳', '熟練後可以改成一隻手扶'] },
  { id: 'tiptoe', name: '扶椅踮腳尖', amount: '15 下', goal: '小腿肌力・走路更穩', seated: false,
    steps: ['雙手扶著椅背站好', '腳跟慢慢抬高，用腳尖站', '停 1 秒，再慢慢放下'] },
  { id: 'wall-push', name: '牆壁伏地挺身', amount: '10 下', goal: '手臂與胸部', seated: false,
    steps: ['面對牆壁站，離牆約一個手臂長', '雙手與肩同高、同寬，貼在牆上', '手肘彎曲，身體慢慢靠近牆', '再慢慢推回來'] },
  { id: 'side-leg', name: '扶椅側抬腿', amount: '左右各 10 下', goal: '臀部肌力・平衡', seated: false,
    steps: ['站在椅子旁邊，一手扶椅背', '外側的腳往旁邊慢慢抬起', '身體保持直立，不要歪', '慢慢放下，做完換邊'] },
  { id: 'march', name: '原地踏步', amount: '1 分鐘', goal: '心肺・暖身', seated: false,
    steps: ['站好，需要的話扶著椅子', '左右腳輪流抬高，像在走路', '手臂跟著前後擺動'] },
  { id: 'heel-toe', name: '腳跟接腳尖走直線', amount: '10 步', goal: '平衡・防跌倒', seated: false,
    steps: ['沿著牆邊或桌邊走，方便隨時扶', '前腳的腳跟貼著後腳的腳尖', '眼睛看前方，慢慢走'] },
  { id: 'seated-leg', name: '坐姿抬腿', amount: '左右各 10 下', goal: '大腿肌力', seated: true,
    steps: ['坐在椅子上，背靠好', '一隻腳慢慢伸直、抬高到與地面平行', '停 3 秒，再慢慢放下', '做完換腳'] },
  { id: 'seated-march', name: '坐姿踏步', amount: '1 分鐘', goal: '心肺・腿部', seated: true,
    steps: ['坐在椅子上，雙腳踩地', '左右膝蓋輪流抬高', '手臂跟著擺動'] },
  { id: 'arm-raise', name: '坐姿舉手', amount: '10 下', goal: '肩膀活動', seated: true,
    steps: ['坐好，雙手放在大腿上', '雙手慢慢往前、往上舉高', '舉到不痛的高度就好，再慢慢放下'] },
  { id: 'twist', name: '坐姿轉身', amount: '左右各 5 下', goal: '腰背伸展', seated: true,
    steps: ['坐好，雙手交叉放胸前', '上半身慢慢轉向右邊，停 3 秒', '回到中間，再轉向左邊'] },
  { id: 'hands', name: '手指握拳張開', amount: '10 下', goal: '手部靈活', seated: true,
    steps: ['雙手往前伸', '用力握拳，停 2 秒', '再把手指張到最開'] },
];

export const moveOf = (id: string) => ELDER_MOVES.find((m) => m.id === id)!;

export const ELDER_ROUTINES: { key: string; title: string; desc: string; moves: string[] }[] = [
  { key: 'strength', title: '肌力平衡 10 分鐘', desc: '站著做，扶著椅子', moves: ['march', 'sit-stand', 'one-leg', 'tiptoe', 'wall-push'] },
  { key: 'seated', title: '坐著做 10 分鐘', desc: '膝蓋不舒服也可以做', moves: ['seated-march', 'seated-leg', 'arm-raise', 'twist', 'hands'] },
  { key: 'balance', title: '防跌倒練習', desc: '練平衡，走路更穩', moves: ['march', 'one-leg', 'side-leg', 'heel-toe', 'tiptoe'] },
];

export const SAFETY = '量力而為，動作放慢。頭暈、胸悶、喘不過氣或關節痛就先停下來休息。有慢性病或剛開過刀，請先問過醫師。';

export interface Video {
  id?: string;
  title: string;
  youtubeId: string;
  /** relax＝放鬆影片（排在最上面）、demo＝示範影片、long＝健康操 */
  kind: 'relax' | 'demo' | 'long';
  minutes: number;
  note?: string;
}

/** 內建影片（YouTube 上公開的長者運動影片）；自己錄的影片由管理員在 App 裡新增 */
export const BUILTIN_VIDEOS: Video[] = [
  { title: '放鬆伸展 跟著做', youtubeId: '1y5jLM23ZYk', kind: 'relax', minutes: 0 },
  { title: '十分鐘拉伸運動', youtubeId: 'O1PuqcGY-ik', kind: 'relax', minutes: 10 },
  { title: '懶人全身伸展 10 分鐘', youtubeId: '-KtXq68gVTA', kind: 'demo', minutes: 10 },
  { title: '椅子動感操（坐著做）', youtubeId: 'dHL_DkfF3p0', kind: 'demo', minutes: 0, note: '繁體中文字幕' },
  { title: '活力健康操（站著做）', youtubeId: 'OB3078nw4og', kind: 'demo', minutes: 0, note: '繁體中文字幕' },
  { title: '活力長者健康操', youtubeId: 'FUEycvXH3GA', kind: 'demo', minutes: 0 },
  { title: '「動動生活」國語版', youtubeId: 'FcFmjEjcy7k', kind: 'long', minutes: 15, note: '國民健康署長者運動' },
  { title: '「動動生活」台語版', youtubeId: 'rM109-zunNM', kind: 'long', minutes: 15, note: '國民健康署長者運動' },
  { title: '老身宅宅健康操（國語）', youtubeId: 'uOMXMRzM3J8', kind: 'long', minutes: 0 },
  { title: '老身宅宅健康操（台語）', youtubeId: '3YuF5Qy94_A', kind: 'long', minutes: 0 },
  { title: '高齡者健康操 台語完整版', youtubeId: '-Otr4BlYm2E', kind: 'long', minutes: 0 },
  { title: '勇骨健身操 30 分鐘（椅子・低衝擊）', youtubeId: '5rO7EoZo2oE', kind: 'long', minutes: 30 },
];

/** 從各種 YouTube 網址取出 11 碼影片 id；認不出來回傳 null */
export function youtubeIdOf(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      id = u.searchParams.get('v');
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
      if (!id && m) id = m[1];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
