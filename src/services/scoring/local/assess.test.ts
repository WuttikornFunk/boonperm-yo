import { describe, expect, it } from 'vitest';
import type { Lexicon } from '../cmudict';
import type { AssessmentResult } from '../types';
import { assessFromPhonemeText } from './assess';

const lex: Lexicon = {
  please: ['P L IY1 Z'],
  call: ['K AO1 L'],
  stella: ['S T EH1 L AH0'],
  she: ['SH IY1'],
  thinks: ['TH IH1 NG K S'],
  the: ['DH AH0', 'DH AH1', 'DH IY0'],
  church: ['CH ER1 CH'],
  is: ['IH1 Z'],
  nice: ['N AY1 S'],
  need: ['N IY1 D'],
};

describe('assessFromPhonemeText: เคสจริงจากผลทดสอบ #10', () => {
  it('"Please call Stella." → 100 ทุกคำ', () => {
    const r = assessFromPhonemeText('Please call Stella.', 'p liz kɑl s tɛlə', lex);
    expect(r.engine).toBe('local');
    expect(r.overall).toBe(100);
    expect(r.completeness).toBe(100);
    expect(r.words.map((w) => w.word)).toEqual(['please', 'call', 'stella']);
    expect(r.heard).toBe('plizkɑlstɛlə');
    expect(r.unknownWords).toEqual([]);
  });

  it('"She thinks the church is nice" → the ได้ 75 รวมประมาณ 97.8', () => {
    const r = assessFromPhonemeText('She thinks the church is nice', 'ʃiθɪŋk sðɪ ʧɝ ʧɪz naɪs', lex);
    expect(r.words.map((w) => w.score)).toEqual([100, 100, 75, 100, 100, 100]);
    expect(r.overall).toBeCloseTo(97.778, 2);
  });

  it('ตัวพิมพ์ใหญ่และเครื่องหมายวรรคตอนในข้อความอ้างอิงไม่มีผล', () => {
    const a = assessFromPhonemeText('Please, call Stella!', 'p liz kɑl s tɛlə', lex);
    expect(a.words.map((w) => w.word)).toEqual(['please', 'call', 'stella']);
    expect(a.overall).toBe(100);
  });
});

describe('assessFromPhonemeText: คำที่ขาด/ไม่รู้จัก', () => {
  it('คำที่ไม่ได้พูด → completeness ลดและมี tip not-spoken', () => {
    const r = assessFromPhonemeText('need call', 'nid', lex);
    expect(r.completeness).toBe(50);
    expect(r.words[1]).toMatchObject({ word: 'call', spoken: false });
    expect(r.words[1]!.tips.map((t) => t.kind)).toEqual(['not-spoken']);
  });

  it('เงียบสนิท (โมเดลไม่คืนอะไร) → 0 ทั้งหมด ไม่เป็น NaN', () => {
    const r = assessFromPhonemeText('need call', '', lex);
    expect(r.overall).toBe(0);
    expect(r.accuracy).toBe(0);
    expect(r.completeness).toBe(0);
    expect(r.words.every((w) => !w.spoken)).toBe(true);
  });

  it('คำที่ไม่มีในพจนานุกรมถูกรายงานใน unknownWords และไม่ถูกนับเป็นความผิดของผู้พูด', () => {
    const r = assessFromPhonemeText('need foo', 'nid', lex);
    expect(r.unknownWords).toEqual(['foo']);
    expect(r.words.map((w) => w.word)).toEqual(['need']);
    expect(r.completeness).toBe(100);
    expect(r.overall).toBe(100);
  });

  it('ไม่มีคำที่ให้คะแนนได้เลย (ว่าง/ไม่รู้จักทั้งหมด) → ศูนย์ ไม่ throw', () => {
    const r = assessFromPhonemeText('foo bar', 'nid', lex);
    expect(r).toMatchObject({ overall: 0, accuracy: 0, completeness: 0, words: [], unknownWords: ['foo', 'bar'] });
    expect(assessFromPhonemeText('', 'nid', lex).words).toEqual([]);
  });

  it('ใช้ lexicon เสริมสำหรับคำนอกพจนานุกรม', () => {
    const extra: Lexicon = { kubernetes: ['K UW2 B ER0 N EH1 T IY0 Z'] };
    const r = assessFromPhonemeText('kubernetes', 'kubɝnɛtiz', lex, extra);
    expect(r.overall).toBe(100);
    expect(r.unknownWords).toEqual([]);
  });
});

describe('assessFromPhonemeText: options และรูปแบบผลลัพธ์', () => {
  it('ส่ง options ของการให้คะแนนต่อไปได้', () => {
    const r = assessFromPhonemeText('need call', 'nid', lex, {}, { accuracyWeight: 1, completenessWeight: 0 });
    expect(r.overall).toBe(r.accuracy);
  });

  it('เข้ากันได้กับ AssessmentResult (UI ใช้ interface เดิมได้)', () => {
    const r: AssessmentResult = assessFromPhonemeText('need', 'nid', lex);
    expect(r.words).toHaveLength(1);
  });
});
