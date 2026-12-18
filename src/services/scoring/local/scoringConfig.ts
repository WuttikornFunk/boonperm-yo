import type { AlignOpType } from './align';

/** คะแนน (0–1) ของหน่วยเสียงตามชนิดผลเทียบ — ins ไม่มีหน่วยเสียงที่ควรเป็นจึงไม่อยู่ในตารางนี้ */
export type PhonemeScoreTable = Record<Exclude<AlignOpType, 'ins'>, number>;

export interface ScoringConfig {
  phonemeScore: PhonemeScoreTable;
  /** หักจากคะแนนคำ (สัดส่วน 0–1) ต่อเสียงเกิน 1 ตัว — 0.1 = หัก 10 คะแนนจาก 100 */
  insertionPenalty: number;
  /** คำนับว่า "พูดแล้ว" เมื่อสัดส่วนหน่วยเสียงที่ไม่ใช่ del ≥ ค่านี้ */
  spokenThreshold: number;
  /** overall = accuracyWeight·accuracy + completenessWeight·completeness */
  accuracyWeight: number;
  completenessWeight: number;
}

/** ระบุเฉพาะที่ต้องการเปลี่ยน — ที่เหลือใช้ค่าเริ่มต้น */
export type ScoringOptions = Partial<Omit<ScoringConfig, 'phonemeScore'>> & {
  phonemeScore?: Partial<PhonemeScoreTable>;
};

/** ค่าเริ่มต้นตาม docs/05 §2.7 — ต้องปรับเทียบกับเสียงจริงใน #14 */
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  phonemeScore: { match: 1, equiv: 1, near: 0.5, sub: 0, del: 0 },
  insertionPenalty: 0.1,
  spokenThreshold: 1 / 3,
  accuracyWeight: 0.8,
  completenessWeight: 0.2,
};

export function resolveConfig(options: ScoringOptions = {}): ScoringConfig {
  return {
    ...DEFAULT_SCORING_CONFIG,
    ...options,
    phonemeScore: { ...DEFAULT_SCORING_CONFIG.phonemeScore, ...options.phonemeScore },
  };
}
