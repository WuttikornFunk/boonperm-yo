import { normalizeModelOutput } from '../arpabet';
import type { Lexicon } from '../cmudict';
import { sentenceToReference } from '../g2p';
import type { AssessmentResult } from '../types';
import { alignPhonemes, groupByWord } from './align';
import { scoreAlignment } from './score';
import type { ScoredWord } from './score';
import type { ScoringOptions } from './scoringConfig';

/** AssessmentResult ของ engine local + ข้อมูลเสริมสำหรับ UI/การปรับเทียบ (ยังใช้เป็น AssessmentResult ได้) */
export interface LocalAssessment extends Omit<AssessmentResult, 'words' | 'engine'> {
  engine: 'local';
  words: ScoredWord[];
  /** คำในข้อความอ้างอิงที่ไม่พบในพจนานุกรม — ไม่ถูกให้คะแนนและไม่ถือเป็นความผิดของผู้พูด */
  unknownWords: string[];
  /** หน่วยเสียงที่โมเดลได้ยิน หลัง normalize (ไม่มีช่องว่าง) */
  heard: string;
}

/**
 * ท่อให้คะแนนส่วนที่ไม่ต้องใช้โมเดล: ข้อความอ้างอิง + ข้อความหน่วยเสียงดิบจากโมเดล → คะแนน
 * (g2p → normalize → จัดแนว → แยกตามคำ → คิดคะแนน) ทดสอบได้โดยไม่ต้องมีเสียงจริง
 */
export function assessFromPhonemeText(
  referenceText: string,
  modelText: string,
  lexicon: Lexicon,
  extra: Lexicon = {},
  options: ScoringOptions = {},
): LocalAssessment {
  const ref = sentenceToReference(referenceText, lexicon, extra);
  const heard = normalizeModelOutput(modelText);
  const groups = groupByWord(alignPhonemes(ref.phonemes, [...heard]), ref.words);
  return { engine: 'local', ...scoreAlignment(groups, options), unknownWords: ref.unknown, heard };
}
