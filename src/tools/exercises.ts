// 鍛煉追蹤：動作庫與快速開始模板

export type Kind = 'weight' | 'body' | 'time'; // 負重（次數＋公斤）、徒手（次數）、計時（秒）

export interface Exercise { name: string; group: string; kind: Kind }

export const GROUPS = ['胸部', '背部', '腿部', '肩部', '手臂', '核心'] as const;

const E = (group: string, kind: Kind, ...names: string[]): Exercise[] => names.map((name) => ({ name, group, kind }));

export const EXERCISES: Exercise[] = [
  ...E('胸部', 'body', '伏地挺身', '跪姿伏地挺身', '下斜伏地挺身', '雙槓撐體'),
  ...E('胸部', 'weight', '臥推', '上斜臥推', '啞鈴臥推', '啞鈴飛鳥', '繩索飛鳥'),
  ...E('背部', 'body', '引體向上', '俯臥超人'),
  ...E('背部', 'weight', '硬舉', '俯身划船', '高位下拉', '坐姿划船', '啞鈴划船', 'T 槓划船'),
  ...E('腿部', 'body', '徒手深蹲', '行走弓步', '保加利亞分腿蹲', '臀橋'),
  ...E('腿部', 'weight', '槓鈴深蹲', '前蹲', '腿部推蹬', '羅馬尼亞硬拉', '臀推', '提踵', '高腳杯深蹲'),
  ...E('肩部', 'weight', '肩推', '啞鈴肩推', '側平舉', '面拉', '前平舉'),
  ...E('手臂', 'weight', '二頭彎舉', '錘式彎舉', '三頭下壓', '過頭三頭伸展'),
  ...E('手臂', 'body', '窄距伏地挺身'),
  ...E('核心', 'time', '棒式', '側棒式'),
  ...E('核心', 'body', '捲腹', '懸垂舉腿', '登山者', '俄羅斯轉體'),
];

export function exerciseOf(name: string): Exercise {
  return EXERCISES.find((e) => e.name === name) ?? { name, group: '其他', kind: 'body' };
}

export interface SetRow { reps: number; weight: number; done: boolean }
export interface WorkoutExercise { name: string; kind: Kind; sets: SetRow[] }

const plan = (name: string, sets: number, reps: number, weight = 0): WorkoutExercise => ({
  name,
  kind: exerciseOf(name).kind,
  sets: Array.from({ length: sets }, () => ({ reps, weight, done: false })),
});

export const TEMPLATES: { key: string; title: string; color: string; build: () => WorkoutExercise[] }[] = [
  { key: 'push', title: '推', color: '#f87171', build: () => [plan('臥推', 4, 8, 40), plan('肩推', 4, 6, 25), plan('伏地挺身', 3, 12), plan('雙槓撐體', 3, 8)] },
  { key: 'pull', title: '拉', color: '#818cf8', build: () => [plan('引體向上', 4, 6), plan('俯身划船', 4, 8, 40), plan('面拉', 3, 12, 15), plan('二頭彎舉', 3, 10, 10)] },
  { key: 'legs', title: '腿部', color: '#22d3ee', build: () => [plan('槓鈴深蹲', 4, 8, 50), plan('羅馬尼亞硬拉', 3, 8, 50), plan('行走弓步', 3, 10), plan('提踵', 3, 15)] },
];

export function newExercise(name: string): WorkoutExercise {
  const e = exerciseOf(name);
  return plan(name, 3, e.kind === 'time' ? 30 : 10, e.kind === 'weight' ? 20 : 0);
}

/** 總訓練量（公斤）＝ 完成組的 次數 × 重量 */
export function volumeOf(list: WorkoutExercise[]): number {
  return Math.round(list.reduce((s, e) => s + e.sets.filter((x) => x.done).reduce((a, x) => a + (e.kind === 'weight' ? x.reps * x.weight : 0), 0), 0));
}

export function doneSets(list: WorkoutExercise[]): number {
  return list.reduce((s, e) => s + e.sets.filter((x) => x.done).length, 0);
}

/** 鍛煉獎勵：基本 30 XP，每完成一組 +8，上限 200；力量 +1，每 6 組再 +1 */
export function workoutReward(sets: number) {
  if (sets <= 0) return { xp: 0, str: 0 };
  return { xp: Math.min(200, 30 + sets * 8), str: 1 + Math.floor(sets / 6) };
}
