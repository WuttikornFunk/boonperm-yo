import { GAME } from './config';

export type Stars = 0 | 1 | 2 | 3;

/** คะแนนเฉลี่ยของ step ที่ใช้การพูด + มีคำสีแดงหรือไม่ → จำนวนดาว */
export function calcStars(avgScore: number, hasRedWord: boolean): Stars {
  if (avgScore >= GAME.star3 && !hasRedWord) return 3;
  if (avgScore >= GAME.star2) return 2;
  if (avgScore >= GAME.star1) return 1;
  return 0;
}

export const isPassed = (stars: number): boolean => stars >= GAME.passStars;

export type WordColor = 'green' | 'yellow' | 'red';

export function wordColor(score: number): WordColor {
  if (score >= GAME.wordGreen) return 'green';
  if (score >= GAME.wordYellow) return 'yellow';
  return 'red';
}
