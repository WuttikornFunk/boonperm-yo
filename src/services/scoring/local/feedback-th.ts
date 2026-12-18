import { VOWEL_SYMBOLS } from '../arpabet';
import type { AlignOp } from './align';

export type FeedbackKind = 'sound' | 'final-drop' | 'generic' | 'not-spoken';

export interface FeedbackTip {
  word: string;
  /** หน่วยเสียงที่ควรเป็น (null = คำทั้งคำไม่ได้พูด) */
  expected: string | null;
  /** หน่วยเสียงที่ได้ยิน (null = ไม่ได้ยินเลย) */
  heard: string | null;
  kind: FeedbackKind;
  /** ข้อความภาษาไทยพร้อมแสดง */
  text: string;
}

/** คำแนะนำเฉพาะเสียง ตามตารางใน docs/05 §2.6 (ผูกกับหน่วยเสียงที่ควรเป็น) */
const SOUND_HINTS: Readonly<Record<string, string>> = {
  θ: 'เสียง th: เอาปลายลิ้นแตะฟันบนแล้วเป่าลม',
  ð: 'th แบบก้อง: ลิ้นแตะฟันบน แล้วเปล่งเสียงออกมา',
  v: 'v: ฟันบนแตะริมฝีปากล่าง',
  ɹ: 'r: ม้วนลิ้นขึ้น ไม่แตะเพดาน',
  ʃ: 'sh: ลมยาวต่อเนื่อง ไม่ระเบิด',
};

const FINAL_DROP_HINT = 'อย่ากลืนเสียงท้าย';

export interface FeedbackContext {
  word: string;
  /** op นี้เป็นหน่วยเสียงสุดท้ายของคำหรือไม่ */
  isFinal: boolean;
}

/**
 * คำแนะนำภาษาไทยของผลเทียบหนึ่งตำแหน่ง — มีเฉพาะ sub/del (ข้อผิดพลาดของหน่วยเสียงที่ควรมี)
 * ลำดับความสำคัญ: พยัญชนะท้ายคำหาย > คำแนะนำเฉพาะเสียง (θ ð v ɹ ʃ) > ข้อความกลางๆ
 */
export function feedbackForOp(op: AlignOp, ctx: FeedbackContext): FeedbackTip | null {
  if ((op.type !== 'sub' && op.type !== 'del') || op.ref === undefined) return null;
  const expected = op.ref;
  const heard = op.type === 'sub' ? (op.hyp ?? null) : null;
  const what = heard === null ? `ไม่ได้ยินเสียง /${expected}/` : `ได้ยินเป็น /${heard}/ ควรเป็น /${expected}/`;
  const make = (kind: FeedbackKind, hint?: string): FeedbackTip => ({
    word: ctx.word,
    expected,
    heard,
    kind,
    text: hint === undefined ? `${ctx.word}: ${what}` : `${ctx.word}: ${what} — ${hint}`,
  });

  if (op.type === 'del' && ctx.isFinal && !VOWEL_SYMBOLS.has(expected)) return make('final-drop', FINAL_DROP_HINT);
  const hint = Object.hasOwn(SOUND_HINTS, expected) ? SOUND_HINTS[expected] : undefined;
  if (hint !== undefined) return make('sound', hint);
  return make('generic');
}

/** คำที่ไม่ได้พูดเลย: tip เดียวแทนที่จะไล่ทุกหน่วยเสียง */
export function notSpokenTip(word: string): FeedbackTip {
  return { word, expected: null, heard: null, kind: 'not-spoken', text: `${word}: ไม่ได้ยินคำนี้ ลองพูดอีกครั้ง` };
}
