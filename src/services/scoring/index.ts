import type { PronunciationScorer } from './types';

const scorers = new Map<string, PronunciationScorer>();

export const registerScorer = (s: PronunciationScorer) => scorers.set(s.name, s);

export function getScorer(preferred: string): PronunciationScorer {
  const s = scorers.get(preferred);
  if (!s) throw new Error(`ไม่พบ scorer: ${preferred}`);
  return s;
}
