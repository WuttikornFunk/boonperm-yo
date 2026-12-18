import { equivalenceClass } from '../arpabet';
import type { ReferenceWord } from '../g2p';

/**
 * ผลของการเทียบหน่วยเสียงหนึ่งตำแหน่ง
 * - match: ตรงกัน  - equiv: คนละตัวแต่อยู่กลุ่มเทียบเท่า (cost 0)  - near: ใกล้เคียง (cost nearCost)
 * - sub: ผิดตัว  - del: ควรมีแต่ไม่ได้ยิน  - ins: ได้ยินเกินที่ควร
 */
export type AlignOpType = 'match' | 'equiv' | 'near' | 'sub' | 'del' | 'ins';

export interface AlignOp {
  type: AlignOpType;
  /** หน่วยเสียงที่ควรเป็น (ไม่มีเมื่อ ins) */
  ref?: string;
  /** หน่วยเสียงที่ได้ยิน (ไม่มีเมื่อ del) */
  hyp?: string;
  refIndex?: number;
  hypIndex?: number;
  cost: number;
}

export interface Alignment {
  ops: AlignOp[];
  totalCost: number;
}

export interface AlignOptions {
  /** ต้นทุนแทนที่ผิดตัว (ค่าเริ่มต้น 1) */
  subCost?: number;
  /** ต้นทุนขาด/เกิน (ค่าเริ่มต้น 1) */
  indelCost?: number;
  /** ต้นทุนคู่ใกล้เคียง (ค่าเริ่มต้น 0.5) */
  nearCost?: number;
  /** คู่ใกล้เคียง (ไม่สนลำดับ) — ถ้าระบุจะแทนที่ค่าเริ่มต้นทั้งชุด */
  nearPairs?: readonly (readonly [string, string])[];
}

/**
 * คู่เสียงที่ถือว่าใกล้เคียง (ลดโทษเหลือ nearCost)
 * ตั้งใจ "ไม่ใส่" คู่ที่คนไทยพลาดจริง เช่น θ→t/s, v→w, ɹ→l, voiced/unvoiced (s/z, t/d)
 * เพราะเป็นสิ่งที่แอปต้องจับให้ได้ ปรับชุดนี้ได้ใน #13 เมื่อมีข้อมูลเสียงจริง
 */
export const DEFAULT_NEAR_PAIRS: readonly (readonly [string, string])[] = [
  ['ɪ', 'i'],
  ['ʊ', 'u'],
  ['ɛ', 'æ'],
  ['ə', 'ɪ'], // "the" → โมเดลได้ ɪ แทน ə (docs/decisions/002)
];

const EPS = 1e-9;

/**
 * จัดแนวลำดับหน่วยเสียงที่ควรเป็น (ref) กับที่ได้ยิน (hyp) ด้วย Needleman–Wunsch
 *
 * d[i][j] = ต้นทุนต่ำสุดในการจัดแนว ref ตัวที่ 1..i กับ hyp ตัวที่ 1..j
 * แต่ละช่องมาจาก 3 ทาง: เฉียง (เทียบกันสองตัว), ลง (ref ตัวนี้ขาด), ขวา (hyp ตัวนี้เกิน)
 * แล้วไล่ย้อนจากมุมล่างขวาเพื่อสร้างรายการ op
 * ต้นทุนเท่ากันหลายทาง: เลือกเฉียง (sub/match) ก่อน แล้ว del แล้ว ins — ผลจึงเหมือนเดิมทุกครั้ง
 */
export function alignPhonemes(ref: readonly string[], hyp: readonly string[], options: AlignOptions = {}): Alignment {
  const subCost = options.subCost ?? 1;
  const indelCost = options.indelCost ?? 1;
  const nearCost = options.nearCost ?? 0.5;
  const near = new Set((options.nearPairs ?? DEFAULT_NEAR_PAIRS).flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));

  const compare = (r: string, h: string): { type: AlignOpType; cost: number } => {
    if (r === h) return { type: 'match', cost: 0 };
    if (equivalenceClass(r) === equivalenceClass(h)) return { type: 'equiv', cost: 0 };
    if (near.has(`${r}|${h}`)) return { type: 'near', cost: nearCost };
    return { type: 'sub', cost: subCost };
  };

  const n = ref.length;
  const m = hyp.length;
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i++) d[i]![0] = i * indelCost;
  for (let j = 1; j <= m; j++) d[0]![j] = j * indelCost;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i]![j] = Math.min(
        d[i - 1]![j - 1]! + compare(ref[i - 1]!, hyp[j - 1]!).cost,
        d[i - 1]![j]! + indelCost,
        d[i]![j - 1]! + indelCost,
      );
    }
  }

  const ops: AlignOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0) {
      const c = compare(ref[i - 1]!, hyp[j - 1]!);
      if (Math.abs(d[i]![j]! - (d[i - 1]![j - 1]! + c.cost)) < EPS) {
        ops.push({ type: c.type, ref: ref[i - 1]!, hyp: hyp[j - 1]!, refIndex: i - 1, hypIndex: j - 1, cost: c.cost });
        i--;
        j--;
        continue;
      }
    }
    if (i > 0 && Math.abs(d[i]![j]! - (d[i - 1]![j]! + indelCost)) < EPS) {
      ops.push({ type: 'del', ref: ref[i - 1]!, refIndex: i - 1, cost: indelCost });
      i--;
      continue;
    }
    ops.push({ type: 'ins', hyp: hyp[j - 1]!, hypIndex: j - 1, cost: indelCost });
    j--;
  }
  ops.reverse();
  return { ops, totalCost: d[n]![m]! };
}

export interface WordAlignment {
  word: string;
  ops: AlignOp[];
}

/**
 * แจก op เข้าแต่ละคำตามช่วงของ ref ([start, end) จาก sentenceToReference)
 * op ที่มี refIndex อยู่ในคำที่ช่วงครอบมัน; ins (ไม่มี refIndex) ไปอยู่กับคำของ op ก่อนหน้า
 * ถ้าอยู่ต้นประโยคไปอยู่กับคำแรก — ลำดับ op เดิมไม่เปลี่ยน
 */
export function groupByWord(alignment: Alignment, words: readonly ReferenceWord[]): WordAlignment[] {
  const groups: WordAlignment[] = words.map((w) => ({ word: w.word, ops: [] }));
  if (groups.length === 0) return groups;
  let current = 0;
  for (const op of alignment.ops) {
    if (op.refIndex !== undefined) {
      const idx = words.findIndex((w) => op.refIndex! >= w.start && op.refIndex! < w.end);
      if (idx >= 0) current = idx;
    }
    groups[current]!.ops.push(op);
  }
  return groups;
}
