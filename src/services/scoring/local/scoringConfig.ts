import { SCORING } from '../../../game/config';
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

/** ค่าเริ่มต้นตาม docs/05 §2.7 — ตัวเลขอยู่ที่ src/game/config.ts (SCORING) ตามกฎ CLAUDE.md ข้อ 4 */
export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  ...SCORING,
  phonemeScore: { ...SCORING.phonemeScore },
};

/** ตัดคีย์ที่เป็น undefined ออก เพื่อไม่ให้ทับค่าเริ่มต้นจนกลายเป็น NaN */
function defined<T extends object>(o: T | undefined): Partial<T> {
  return Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export function resolveConfig(options: ScoringOptions = {}): ScoringConfig {
  const { phonemeScore, ...rest } = options;
  return {
    ...DEFAULT_SCORING_CONFIG,
    ...defined(rest),
    phonemeScore: { ...DEFAULT_SCORING_CONFIG.phonemeScore, ...defined(phonemeScore) },
  };
}
