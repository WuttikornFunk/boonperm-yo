import type { AssessmentResult, WordScore } from '../types';
import type { WordAlignment } from './align';
import { feedbackForOp, notSpokenTip } from './feedback-th';
import type { FeedbackTip } from './feedback-th';
import { resolveConfig } from './scoringConfig';
import type { PhonemeScoreTable, ScoringOptions } from './scoringConfig';

/** คะแนนคำ + ข้อมูลเสริมสำหรับ UI (เข้ากันได้กับ WordScore) */
export interface ScoredWord extends WordScore {
  /** พูดแล้วหรือไม่ (ใช้คิด completeness) */
  spoken: boolean;
  tips: FeedbackTip[];
}

/** ผลคะแนนของ engine local — engine/fluency เติมตอนต่อท่อใน #14 */
export type LocalScore = Pick<AssessmentResult, 'overall' | 'accuracy' | 'completeness'> & { words: ScoredWord[] };

/**
 * คิดคะแนนจากผลจัดแนวที่แยกตามคำแล้ว (groupByWord)
 * - คะแนนหน่วยเสียงตาม config (match/equiv 1, near 0.5, sub/del 0)
 * - คะแนนคำ = 100 × (ค่าเฉลี่ยหน่วยเสียง − insertionPenalty × จำนวนเสียงเกิน) ไม่ต่ำกว่า 0
 * - accuracy = เฉลี่ยคะแนนคำถ่วงตามจำนวนหน่วยเสียง; completeness = % คำที่พูดแล้ว
 * - overall = accuracyWeight·accuracy + completenessWeight·completeness
 */
export function scoreAlignment(groups: readonly WordAlignment[], options: ScoringOptions = {}): LocalScore {
  const cfg = resolveConfig(options);
  const words: ScoredWord[] = [];
  let weighted = 0;
  let totalPhonemes = 0;
  let scorable = 0; // คำที่มีหน่วยเสียงอ้างอิง (คำที่ไม่มีให้เทียบไม่นับเป็นความผิดของผู้พูด)

  for (const g of groups) {
    const refOps = g.ops.filter((o) => o.refIndex !== undefined);
    const n = refOps.length;
    if (n === 0) {
      words.push({ word: g.word, score: 0, phonemes: [], spoken: false, tips: [] });
      continue;
    }
    const opScore = (type: string): number => cfg.phonemeScore[type as keyof PhonemeScoreTable];
    const insertions = g.ops.length - n;
    const base = refOps.reduce((sum, o) => sum + opScore(o.type), 0) / n;
    const score = 100 * Math.max(0, base - insertions * cfg.insertionPenalty);
    const lastRefIndex = refOps[n - 1]!.refIndex;
    const spoken = refOps.filter((o) => o.type !== 'del').length / n >= cfg.spokenThreshold;
    const tips = spoken
      ? refOps.flatMap((o) => {
          const tip = feedbackForOp(o, { word: g.word, isFinal: o.refIndex === lastRefIndex });
          return tip === null ? [] : [tip];
        })
      : [notSpokenTip(g.word)];
    words.push({
      word: g.word,
      score,
      phonemes: refOps.map((o) => ({ expected: o.ref!, heard: o.hyp ?? null, score: 100 * opScore(o.type) })),
      spoken,
      tips,
    });
    weighted += score * n;
    totalPhonemes += n;
    scorable++;
  }

  const accuracy = totalPhonemes === 0 ? 0 : weighted / totalPhonemes;
  const completeness = scorable === 0 ? 0 : (100 * words.filter((w) => w.spoken).length) / scorable;
  const overall = cfg.accuracyWeight * accuracy + cfg.completenessWeight * completeness;
  return { overall, accuracy, completeness, words };
}
