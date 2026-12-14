// 每月運動・伸展排行榜的獎品（KJ 提供照片後放到 public/img/prizes/，在這裡填上）
// 例：'2026-12': [{ place: 1, name: '保溫杯', img: '/img/prizes/2026-12-1.jpg' }, ...]
export interface Prize { place: 1 | 2 | 3; name: string; img?: string }

export const PRIZES: Record<string, Prize[]> = {};

export function prizesFor(month: string): Prize[] {
  return PRIZES[month] ?? [];
}
