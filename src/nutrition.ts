// 卡路里目標與餐點（純函式＋常見食物資料）
import type { NutritionGoal } from './game.ts';

export const ACTIVITY = [
  { v: 1.2, name: '久坐', desc: '幾乎不運動' },
  { v: 1.375, name: '輕度', desc: '每週運動 1–3 天' },
  { v: 1.55, name: '中度', desc: '每週運動 3–5 天' },
  { v: 1.725, name: '高度', desc: '每週運動 6–7 天' },
  { v: 1.9, name: '極高', desc: '體力勞動或一天練兩次' },
] as const;

export const GOALS = [
  { v: 'lose', name: '減脂', delta: -400 },
  { v: 'keep', name: '維持', delta: 0 },
  { v: 'gain', name: '增肌', delta: 300 },
] as const;

/** 基礎代謝率（Mifflin-St Jeor 公式） */
export function bmr(sex: 'm' | 'f', age: number, height: number, weight: number): number {
  return Math.round(10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161));
}

/**
 * 每日熱量與三大營養素目標：
 * 熱量 = BMR × 活動係數 ± 目標調整（最低 1200）
 * 蛋白質：減脂／增肌每公斤 2 g、維持 1.6 g；脂肪 25% 熱量；其餘給碳水
 */
export function dailyGoal(input: Omit<NutritionGoal, 'kcal' | 'protein' | 'carbs' | 'fat'>): NutritionGoal {
  const tdee = bmr(input.sex, input.age, input.height, input.weight) * input.activity;
  const delta = GOALS.find((g) => g.v === input.goal)?.delta ?? 0;
  const kcal = Math.max(1200, Math.round((tdee + delta) / 10) * 10);
  const protein = Math.round(input.weight * (input.goal === 'keep' ? 1.6 : 2));
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { ...input, kcal, protein, carbs, fat };
}

export interface Meal {
  date: string;
  type: MealType;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  at: number;
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export const MEAL_TYPES: { v: MealType; name: string }[] = [
  { v: 'breakfast', name: '早餐' },
  { v: 'lunch', name: '午餐' },
  { v: 'dinner', name: '晚餐' },
  { v: 'snack', name: '點心' },
];

/** 常見食物（每份的估計值，僅供參考） */
export const FOODS: { name: string; kcal: number; protein: number; carbs: number; fat: number }[] = [
  { name: '白飯（1 碗）', kcal: 280, protein: 5, carbs: 62, fat: 0.5 },
  { name: '糙米飯（1 碗）', kcal: 260, protein: 6, carbs: 54, fat: 2 },
  { name: '水煮蛋（1 顆）', kcal: 75, protein: 7, carbs: 0.5, fat: 5 },
  { name: '雞胸肉（100 g）', kcal: 165, protein: 31, carbs: 0, fat: 3.6 },
  { name: '鮭魚（100 g）', kcal: 208, protein: 20, carbs: 0, fat: 13 },
  { name: '豆漿（無糖 400 ml）', kcal: 140, protein: 14, carbs: 6, fat: 7 },
  { name: '鮮奶（240 ml）', kcal: 150, protein: 8, carbs: 12, fat: 8 },
  { name: '燕麥（40 g）', kcal: 150, protein: 5, carbs: 27, fat: 3 },
  { name: '香蕉（1 根）', kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 },
  { name: '蘋果（1 顆）', kcal: 95, protein: 0.5, carbs: 25, fat: 0.3 },
  { name: '燙青菜（1 份）', kcal: 50, protein: 2, carbs: 5, fat: 2.5 },
  { name: '御飯糰（1 個）', kcal: 200, protein: 5, carbs: 38, fat: 3 },
  { name: '三明治（超商）', kcal: 300, protein: 12, carbs: 30, fat: 14 },
  { name: '雞腿便當', kcal: 850, protein: 35, carbs: 95, fat: 35 },
  { name: '排骨便當', kcal: 900, protein: 30, carbs: 100, fat: 40 },
  { name: '滷肉飯（小）', kcal: 400, protein: 10, carbs: 50, fat: 18 },
  { name: '牛肉麵', kcal: 650, protein: 30, carbs: 75, fat: 24 },
  { name: '水餃（10 顆）', kcal: 500, protein: 20, carbs: 55, fat: 22 },
  { name: '蛋餅', kcal: 300, protein: 10, carbs: 30, fat: 15 },
  { name: '珍珠奶茶（全糖 700 ml）', kcal: 650, protein: 4, carbs: 110, fat: 20 },
  { name: '無糖綠茶', kcal: 0, protein: 0, carbs: 0, fat: 0 },
  { name: '乳清蛋白（1 匙）', kcal: 120, protein: 24, carbs: 3, fat: 1.5 },
  { name: '堅果（30 g）', kcal: 180, protein: 5, carbs: 6, fat: 16 },
  { name: '地瓜（1 條 200 g）', kcal: 170, protein: 3, carbs: 40, fat: 0.2 },
];

export function sumMeals(meals: Pick<Meal, 'kcal' | 'protein' | 'carbs' | 'fat'>[]) {
  const r = (n: number) => Math.round(n * 10) / 10;
  return meals.reduce(
    (s, m) => ({ kcal: r(s.kcal + m.kcal), protein: r(s.protein + m.protein), carbs: r(s.carbs + m.carbs), fat: r(s.fat + m.fat) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}
