/**
 * ตาราง ARPAbet (CMUdict) → สัญลักษณ์ที่โมเดล wav2vec2-timit-phoneme ส่งออกจริง
 * ที่มา: ผลทดสอบใน docs/decisions/002-phoneme-symbols.md
 *  - ทุกสัญลักษณ์เป็น code point เดียว ไม่มีเครื่องหมายสระยาว ː
 *  - สระประสมเขียนเป็นสองสัญลักษณ์ เช่น AY → a + ɪ
 *  - CH → ʧ (U+02A7) และ ER → ɝ (U+025D) เป็นตัวเดี่ยวแบบไม่มาตรฐาน
 */

const BASE: Readonly<Record<string, readonly string[]>> = {
  // สระ
  AA: ['ɑ'],
  AE: ['æ'],
  AH: ['ʌ'], // AH0 (ไม่มี stress) เป็น ə — ดูใน arpabetToModel
  AO: ['ɔ'],
  AW: ['a', 'ʊ'],
  AY: ['a', 'ɪ'],
  EH: ['ɛ'],
  ER: ['ɝ'],
  EY: ['e', 'ɪ'],
  IH: ['ɪ'],
  IY: ['i'],
  OW: ['o', 'ʊ'],
  OY: ['ɔ', 'ɪ'],
  UH: ['ʊ'],
  UW: ['u'],
  // พยัญชนะ
  B: ['b'],
  CH: ['ʧ'],
  D: ['d'],
  DH: ['ð'],
  F: ['f'],
  G: ['g'],
  HH: ['h'],
  JH: ['ʤ'],
  K: ['k'],
  L: ['l'],
  M: ['m'],
  N: ['n'],
  NG: ['ŋ'],
  P: ['p'],
  R: ['ɹ'],
  S: ['s'],
  SH: ['ʃ'],
  T: ['t'],
  TH: ['θ'],
  V: ['v'],
  W: ['w'],
  Y: ['j'],
  Z: ['z'],
  ZH: ['ʒ'],
};

/** รหัส ARPAbet 39 ตัว (ไม่รวมเลข stress) */
export const ARPABET_BASE_CODES: readonly string[] = Object.keys(BASE);

const VOWEL_CODES = ['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW'];

/** สัญลักษณ์ที่เป็นสระ (รวม ə ของ AH0 และส่วนของสระประสม) — ที่เหลือคือพยัญชนะ */
export const VOWEL_SYMBOLS: ReadonlySet<string> = new Set([...VOWEL_CODES.flatMap((c) => BASE[c]!), 'ə']);

/** สัญลักษณ์ที่เคยเห็นจากโมเดลจริงแล้ว (19 ตัว, เอกสาร 002) */
export const VERIFIED_SYMBOLS: ReadonlySet<string> = new Set([
  'l', 's', 'ɪ', 'i', 'k', 'z', 'p', 't', 'ɑ', 'ə', 'ɛ', 'ʧ', 'a', 'n', 'ð', 'ŋ', 'ɝ', 'ʃ', 'θ',
]);

/**
 * สัญลักษณ์ที่ตารางนี้ใช้แต่ยังไม่เคยเห็นโมเดลส่งออก — เป็นการเดาตามชุด TIMIT/IPA
 * ต้องตรวจจากเสียงจริงใน #14 ก่อนเชื่อผล (เช่น ʤ อาจออกมาเป็น dʒ)
 */
export const UNVERIFIED_SYMBOLS: ReadonlySet<string> = new Set(
  Object.values(BASE)
    .flat()
    .filter((s) => !VERIFIED_SYMBOLS.has(s)),
);

/** ตัดเลข stress ท้ายรหัส เช่น IY1 → IY */
export function stripStress(code: string): string {
  return code.replace(/[012]$/u, '');
}

/** แปลงรหัส ARPAbet หนึ่งตัว (มี/ไม่มีเลข stress) เป็นลำดับสัญลักษณ์ของโมเดล */
export function arpabetToModel(code: string): readonly string[] {
  const m = /^([A-Z]+)([012])?$/u.exec(code);
  const base = m?.[1];
  if (m === null || base === undefined || !Object.hasOwn(BASE, base)) {
    throw new Error(`รหัส ARPAbet ที่ไม่รู้จัก: "${code}"`);
  }
  if (base === 'AH' && m[2] === '0') return ['ə'];
  return BASE[base]!;
}

/**
 * กลุ่มเสียงที่ถือว่าเทียบเท่ากันตอนเทียบคำอ่าน — เป็นจุดเริ่มต้น ไม่ใช่คำตอบสุดท้าย
 * ɑ/ɔ: "call" (CMUdict ใช้ AO) ออกมาเป็น kɑl; ʌ/ə: สระไม่เน้น/เน้นแยกกันยากในโมเดลนี้
 * ปรับความเข้มงวดได้ใน #13 โดยไม่ต้องแตะตารางหลักด้านบน
 */
export const EQUIVALENCE_GROUPS: readonly (readonly string[])[] = [
  ['ɑ', 'ɔ'],
  ['ʌ', 'ə'],
];

/** คืนตัวแทนของกลุ่ม (ตัวแรก) หรือตัวมันเองถ้าไม่อยู่ในกลุ่มใด */
export function equivalenceClass(symbol: string): string {
  for (const group of EQUIVALENCE_GROUPS) if (group.includes(symbol)) return group[0]!;
  return symbol;
}

/**
 * ทำผลลัพธ์ของโมเดลให้เป็นรูปแบบเดียวกับตาราง: ตัดช่องว่าง (ไม่ใช่ขอบเขตคำจริง),
 * ตัด ː และรวมรูปเขียนอื่นของสัญลักษณ์เดียวกัน เผื่อโมเดลออกรูปที่ยังไม่เคยเห็น
 * หมายเหตุ: รวม t+ʃ / d+ʒ เป็นตัวเดียวเฉพาะเมื่อมีเส้นเชื่อม U+0361 เท่านั้น
 * เพราะ "tʃ" ที่ติดกันเฉยๆ อาจเป็นสองหน่วยเสียงจริง (เช่น "eat shrimp")
 */
export function normalizeModelOutput(text: string): string {
  return text
    .replace(/\s+/gu, '')
    .replace(/\u02D0/gu, '') // ː
    .replace(/t\u0361ʃ/gu, 'ʧ')
    .replace(/d\u0361ʒ/gu, 'ʤ')
    .replace(/ɚ/gu, 'ɝ')
    .replace(/r/gu, 'ɹ')
    .replace(/\u0261/gu, 'g'); // ɡ (IPA) → g
}
