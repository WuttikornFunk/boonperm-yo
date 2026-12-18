import { arpabetToModel } from './arpabet';
import type { Lexicon } from './cmudict';

export interface ReferenceWord {
  word: string;
  /** ช่วงในอาร์เรย์ phonemes: [start, end) */
  start: number;
  end: number;
}

export interface SentenceReference {
  phonemes: string[];
  words: ReferenceWord[];
  /** คำที่ไม่พบทั้งในพจนานุกรมหลักและเสริม — ถูกข้ามไป */
  unknown: string[];
}

/** แปลงคำอ่าน ARPAbet ทั้งคำ ("N AY1 S") เป็นลำดับสัญลักษณ์ของโมเดล */
export function pronunciationToPhonemes(pron: string): string[] {
  return pron
    .trim()
    .split(/\s+/u)
    .flatMap((code) => arpabetToModel(code));
}

/** ตัวพิมพ์เล็ก, ทำ apostrophe โค้งให้ตรง, ตัดเครื่องหมายรอบคำ (เก็บ ' ไว้ก่อน) */
function cleanWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u2018\u2019]/gu, "'")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/gu, '');
}

function lookup(lex: Lexicon, key: string): string[] | undefined {
  return Object.hasOwn(lex, key) ? lex[key] : undefined;
}

/**
 * คำอ่าน "ที่ควรเป็น" ของคำหนึ่งคำ เป็นลำดับสัญลักษณ์ของโมเดล
 * ใช้ lexicon เสริมก่อน (คำที่เราใส่เอง) แล้วค่อยพจนานุกรมหลัก; ใช้คำอ่านแบบแรก; ไม่พบคืน null
 */
export function wordToPhonemes(raw: string, lexicon: Lexicon, extra: Lexicon = {}): string[] | null {
  const cleaned = cleanWord(raw);
  const candidates = [cleaned, cleaned.replace(/^'+|'+$/gu, '')];
  for (const key of candidates) {
    if (key === '') continue;
    const prons = lookup(extra, key) ?? lookup(lexicon, key);
    const first = prons?.[0];
    if (first !== undefined) return pronunciationToPhonemes(first);
  }
  return null;
}

/** ทั้งประโยค: ลำดับหน่วยเสียงรวม + ช่วงของแต่ละคำ (ใช้เป็นข้อมูลอ้างอิงตอน align ใน #12) */
export function sentenceToReference(text: string, lexicon: Lexicon, extra: Lexicon = {}): SentenceReference {
  const phonemes: string[] = [];
  const words: ReferenceWord[] = [];
  const unknown: string[] = [];
  for (const token of text.split(/[\s\-\u2013\u2014]+/u)) {
    const word = cleanWord(token).replace(/^'+|'+$/gu, '');
    if (word === '') continue;
    const ph = wordToPhonemes(word, lexicon, extra);
    if (ph === null) {
      unknown.push(word);
      continue;
    }
    words.push({ word, start: phonemes.length, end: phonemes.length + ph.length });
    phonemes.push(...ph);
  }
  return { phonemes, words, unknown };
}
