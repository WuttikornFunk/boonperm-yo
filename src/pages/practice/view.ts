import type { World } from '@/content/schema';
import { calcStars, isPassed, wordColor } from '@/game/stars';
import type { Stars } from '@/game/stars';
import type { LocalAssessment } from '@/services/scoring/local/assess';
import type { ScoredWord } from '@/services/scoring/local/score';

/** ตรรกะล้วนของหน้า /practice (ไม่แตะ React/เบราว์เซอร์) เพื่อทดสอบอัตโนมัติได้ */

/** คำที่มีหน่วยเสียงอ้างอิงจริง = คำที่ให้คะแนนได้ (คำที่ไม่รู้จักไม่นับเป็นความผิดของผู้พูด) */
const isScorable = (w: ScoredWord): boolean => (w.phonemes?.length ?? 0) > 0;

/** ข้อความที่ให้คะแนนได้ต้องมีตัวอักษรอังกฤษหรือตัวเลขอย่างน้อยหนึ่งตัว (ไทย/เครื่องหมายล้วนไม่มีคำให้เทียบ) */
export const hasSpeakableText = (text: string): boolean => /[a-z0-9]/i.test(text);

export type EmptyReason = 'empty-text' | 'no-known-words' | 'no-speech' | 'not-spoken';

/**
 * ผลที่ "ให้คะแนนไม่ได้/ไม่มีความหมาย" ต้องบอกผู้ใช้ให้ตรงสาเหตุ ไม่ใช่ขึ้นคะแนน 0 เฉยๆ
 * - empty-text: ยังไม่มีประโยค  - no-known-words: ไม่มีคำไหนอยู่ในพจนานุกรม (ไม่ใช่ความผิดผู้พูด)
 * - no-speech: VAD ไม่พบเสียงพูดในคลิป จึงไม่ได้ส่งโมเดล (trim.speechFound = false)
 * - not-spoken: ส่งโมเดลแล้วแต่ไม่มีคำไหนถูกพูดเลย (เสียงเบา/ไมค์ไม่ติด)
 * ลำดับ: ถ้าประโยคเองให้คะแนนไม่ได้ ต้องแก้ประโยคก่อน (ไม่ว่าจะพูดหรือไม่) จึงมาก่อน no-speech
 */
export function emptyReason(
  a: Pick<LocalAssessment, 'words' | 'unknownWords'> & { trim?: { speechFound: boolean } },
): EmptyReason | null {
  const scorable = a.words.filter(isScorable);
  if (scorable.length === 0) return a.unknownWords.length > 0 ? 'no-known-words' : 'empty-text';
  if (a.trim?.speechFound === false) return 'no-speech';
  if (scorable.every((w) => !w.spoken)) return 'not-spoken';
  return null;
}

export function emptyReasonMessage(reason: EmptyReason, unknownWords: readonly string[]): string {
  switch (reason) {
    case 'empty-text':
      return 'ไม่พบคำภาษาอังกฤษให้ให้คะแนน พิมพ์หรือเลือกประโยคภาษาอังกฤษก่อน';
    case 'no-known-words':
      return `ไม่พบคำเหล่านี้ในพจนานุกรม จึงให้คะแนนไม่ได้: ${unknownWords.join(', ')}`;
    case 'no-speech':
      return 'ไม่ได้ยินเสียงพูด ลองพูดให้ดังขึ้นหรือเข้าใกล้ไมค์';
    case 'not-spoken':
      return 'ไม่ได้ยินเสียงพูด ลองอัดใหม่ให้ใกล้ไมค์ขึ้นหรือพูดให้ดังขึ้น';
  }
}

/**
 * ข้อความอธิบายตอนแตะคำที่ไม่มี tip (tip มีเฉพาะเสียงผิด/หาย) ต้องไม่ขัดกับสีของคำ
 * - เขียว: ได้ดี  - ทุกหน่วยเสียงถูกแต่คะแนนตก: มีเสียงเกิน (พูดซ้ำ/เสียงรบกวน)  - อื่นๆ: เสียงใกล้เคียงแต่ยังไม่ชัด
 */
export function noTipExplanation(w: ScoredWord): string {
  if (!isScorable(w)) return 'ไม่อยู่ในพจนานุกรม จึงไม่ได้ให้คะแนนคำนี้';
  if (wordColor(w.score) === 'green') return 'ออกเสียงได้ดี ไม่มีข้อแนะนำ';
  if ((w.phonemes ?? []).every((p) => p.score === 100)) {
    return 'ได้ยินเสียงเกินจากที่ควรมี (พูดซ้ำหรือมีเสียงรบกวน) ลองพูดทีเดียวแล้วหยุด และอยู่ในที่เงียบ';
  }
  return 'ออกเสียงใกล้เคียงแล้ว แต่ยังไม่ชัด ลองฟังต้นแบบแล้วเลียนแบบอีกครั้ง';
}

export interface Summary {
  stars: Stars;
  hasRedWord: boolean;
  passed: boolean;
}

/** ดาวของผลหนึ่งครั้ง (เกณฑ์อยู่ใน GAME ที่ src/game/config.ts) */
export function summarize(a: Pick<LocalAssessment, 'overall' | 'words'>): Summary {
  const hasRedWord = a.words.some((w) => isScorable(w) && wordColor(w.score) === 'red');
  const stars = calcStars(a.overall, hasRedWord);
  return { stars, hasRedWord, passed: isPassed(stars) };
}

/**
 * คีย์จุดอ่อนที่จะบวก misses (ใช้กับตาราง weakSpots): เฉพาะ "คำสีแดง"
 * - word:<คำตัวพิมพ์เล็ก>
 * - phoneme:<เสียงที่ควรเป็น> เฉพาะเสียงที่ผิดจริง (คะแนน 0 คือ sub/del; near ที่ได้ครึ่งไม่นับ)
 *   และเฉพาะคำที่พูดแล้ว — คำที่ไม่ได้พูดเลยจะผิดทุกเสียง ไม่บอกอะไรเรื่องเสียงเฉพาะ
 * คำ/เสียงซ้ำกันในประโยคเดียวนับครั้งเดียวต่อการอัด
 */
export function weakSpotKeys(words: readonly ScoredWord[]): string[] {
  const keys = new Set<string>();
  for (const w of words) {
    if (!isScorable(w) || wordColor(w.score) !== 'red') continue;
    keys.add(`word:${w.word.toLowerCase()}`);
    if (!w.spoken) continue;
    for (const p of w.phonemes ?? []) if (p.score === 0) keys.add(`phoneme:${p.expected}`);
  }
  return [...keys];
}

export interface PracticeItem {
  /** `${stageId}:${itemId}` */
  id: string;
  text: string;
  th?: string;
  kind: 'word' | 'sentence';
  stageTitle: string;
}

/** รายการให้ฝึกจากเนื้อหา: คำจาก word-drill และประโยคจาก shadow ที่มีข้อความ */
export function collectPracticeItems(worlds: readonly World[]): PracticeItem[] {
  const out: PracticeItem[] = [];
  for (const world of worlds) {
    for (const stage of world.stages) {
      for (const step of stage.steps) {
        if (step.type !== 'word-drill' && step.type !== 'shadow') continue;
        for (const it of step.items) {
          if (!it.text) continue;
          out.push({
            id: `${stage.id}:${it.id}`,
            text: it.text,
            ...(it.th !== undefined && { th: it.th }),
            kind: step.type === 'shadow' ? 'sentence' : 'word',
            stageTitle: stage.title,
          });
        }
      }
    }
  }
  return out;
}
