import { describe, expect, it } from 'vitest';
import { normalizeModelOutput } from '../arpabet';
import type { ReferenceWord } from '../g2p';
import { alignPhonemes, groupByWord } from './align';
import { SCORING } from '../../../game/config';
import { scoreAlignment } from './score';
import { DEFAULT_SCORING_CONFIG } from './scoringConfig';
import type { ScoringOptions } from './scoringConfig';

const sym = (s: string) => [...s];

/** pairs = [ชื่อคำ, หน่วยเสียงที่ควรเป็น][], hypRaw = ผลดิบจากโมเดล */
function assess(pairs: [string, string][], hypRaw: string, options?: ScoringOptions) {
  const ref = pairs.flatMap(([, p]) => sym(p));
  let start = 0;
  const words: ReferenceWord[] = pairs.map(([word, p]) => {
    const w = { word, start, end: start + sym(p).length };
    start = w.end;
    return w;
  });
  const hyp = sym(normalizeModelOutput(hypRaw));
  return scoreAlignment(groupByWord(alignPhonemes(ref, hyp), words), options);
}

const NEED_CALL: [string, string][] = [
  ['need', 'nid'],
  ['call', 'kɔl'],
];

describe('scoreAlignment: คะแนนพื้นฐาน', () => {
  it('พูดถูกทุกตัว → 100 ทุกด้าน ไม่มี tip', () => {
    const r = assess(NEED_CALL, 'nidkɔl');
    expect(r.overall).toBe(100);
    expect(r.accuracy).toBe(100);
    expect(r.completeness).toBe(100);
    expect(r.words.map((w) => w.score)).toEqual([100, 100]);
    expect(r.words.flatMap((w) => w.tips)).toEqual([]);
  });

  it('เสียงเทียบเท่า (ɑ แทน ɔ) ได้คะแนนเต็ม', () => {
    expect(assess(NEED_CALL, 'nidkɑl').overall).toBe(100);
  });

  it('เสียงใกล้เคียง (ɪ แทน ə) ได้ครึ่งคะแนนของตัวนั้น → คำ 75', () => {
    const r = assess([['the', 'ðə']], 'ðɪ');
    expect(r.words[0]!.score).toBe(75);
  });

  it('ผิดตัว θ→t ในคำ 4 เสียง → 75 พร้อม tip เรื่อง th', () => {
    const r = assess([['think', 'θɪŋk']], 'tɪŋk');
    expect(r.words[0]!.score).toBe(75);
    expect(r.words[0]!.tips).toHaveLength(1);
    expect(r.words[0]!.tips[0]!.text).toContain('เสียง th');
  });

  it('กลืนเสียงท้าย: need → ni ได้ 2/3 และมี tip final-drop', () => {
    const r = assess(NEED_CALL, 'nikɔl');
    expect(r.words[0]!.score).toBeCloseTo(66.667, 2);
    expect(r.words[0]!.tips.map((t) => t.kind)).toEqual(['final-drop']);
    expect(r.words[1]!.score).toBe(100);
    expect(r.accuracy).toBeCloseTo(83.333, 2); // (2+3)/6 ถ่วงตามจำนวนหน่วยเสียง
    expect(r.completeness).toBe(100);
    expect(r.overall).toBeCloseTo(86.667, 2); // 0.8×83.333 + 0.2×100
  });

  it('เสียงเกิน (ins) หัก 10 คะแนนต่อตัว แต่ไม่มี tip', () => {
    const r = assess([['need', 'nid']], 'nidh');
    expect(r.words[0]!.score).toBe(90);
    expect(r.words[0]!.tips).toEqual([]);
  });

  it('คะแนนคำไม่ติดลบ แม้เสียงเกินมาก', () => {
    const r = assess([['a', 'n']], 'xxxxxxxxxxxxn');
    expect(r.words[0]!.score).toBe(0);
  });
});

describe('scoreAlignment: completeness และคำที่ไม่ได้พูด', () => {
  it('คำที่หายไปทั้งคำ → spoken false, score 0 และ completeness ลด', () => {
    const r = assess(NEED_CALL, 'nid');
    expect(r.words.map((w) => w.spoken)).toEqual([true, false]);
    expect(r.words[1]!.score).toBe(0);
    expect(r.completeness).toBe(50);
    expect(r.accuracy).toBe(50);
    expect(r.overall).toBe(50);
  });

  it('พูดได้พอดี 1 ใน 3 ของหน่วยเสียง ถือว่าพูดแล้ว และปรับเกณฑ์ผ่าน config ได้', () => {
    expect(assess([['need', 'nid']], 'n').words[0]!.spoken).toBe(true);
    expect(assess([['need', 'nid']], 'n', { spokenThreshold: 0.5 }).words[0]!.spoken).toBe(false);
  });
});

describe('scoreAlignment: คำที่ไม่ได้พูดและคำที่ไม่มีหน่วยเสียงอ้างอิง', () => {
  it('คำที่ไม่ได้พูดเลยได้ tip เดียว (not-spoken) ไม่ไล่ทุกหน่วยเสียง', () => {
    const r = assess(NEED_CALL, 'nid');
    expect(r.words[1]!.tips.map((t) => t.kind)).toEqual(['not-spoken']);
    expect(r.words[1]!.tips[0]!.expected).toBeNull();
    expect(r.words[0]!.tips).toEqual([]);
  });

  it('คำที่ไม่มีหน่วยเสียงอ้างอิงไม่ทำให้ completeness ลด', () => {
    const perfect = groupByWord(alignPhonemes(['n'], ['n']), [{ word: 'a', start: 0, end: 1 }]);
    const r = scoreAlignment([...perfect, { word: 'ghost', ops: [] }]);
    expect(r.completeness).toBe(100);
    expect(r.accuracy).toBe(100);
    expect(r.words[1]).toMatchObject({ word: 'ghost', score: 0, spoken: false });
    expect(scoreAlignment([{ word: 'ghost', ops: [] }]).completeness).toBe(0);
  });
});

describe('scoreAlignment: config', () => {
  it('ปรับน้ำหนัก accuracy/completeness ได้', () => {
    const r = assess(NEED_CALL, 'nid', { accuracyWeight: 1, completenessWeight: 0 });
    expect(r.overall).toBe(r.accuracy);
  });
  it('ปรับโทษเสียงเกินได้', () => {
    expect(assess([['need', 'nid']], 'nidh', { insertionPenalty: 0.5 }).words[0]!.score).toBe(50);
  });
  it('ค่า undefined ใน options ไม่ทับค่าเริ่มต้น (ไม่เป็น NaN)', () => {
    const r = assess(NEED_CALL, 'nidkɔl', {
      accuracyWeight: undefined,
      spokenThreshold: undefined,
      phonemeScore: { near: undefined },
    });
    expect(r.overall).toBe(100);
    expect(assess([['the', 'ðə']], 'ðɪ', { phonemeScore: { near: undefined } }).words[0]!.score).toBe(75);
  });
  it('ค่าเริ่มต้นมาจาก SCORING ใน src/game/config.ts', () => {
    expect(DEFAULT_SCORING_CONFIG).toEqual(SCORING);
  });
  it('ปรับคะแนนของ near ได้', () => {
    expect(assess([['the', 'ðə']], 'ðɪ', { phonemeScore: { near: 0 } }).words[0]!.score).toBe(50);
  });
});

describe('scoreAlignment: รายละเอียดหน่วยเสียงและขอบเขต', () => {
  it('phonemes บอก expected/heard/score ต่อหน่วยเสียง (del → heard null)', () => {
    // i/d กับ t ต้นทุนเท่ากันสองทาง กติกา tie-break ของ align เลือก sub ที่ท้ายก่อน
    const r = assess([['need', 'nid']], 'nt');
    expect(r.words[0]!.phonemes).toEqual([
      { expected: 'n', heard: 'n', score: 100 },
      { expected: 'i', heard: null, score: 0 },
      { expected: 'd', heard: 't', score: 0 },
    ]);
  });

  it('ไม่มีคำเลย → ศูนย์ทั้งหมด ไม่เป็น NaN', () => {
    expect(scoreAlignment([])).toEqual({ overall: 0, accuracy: 0, completeness: 0, words: [] });
  });

  it('ผลเข้ากันได้กับ AssessmentResult (words เป็น WordScore ได้)', () => {
    const r = assess(NEED_CALL, 'nidkɔl');
    const words: { word: string; score: number }[] = r.words;
    expect(words).toHaveLength(2);
  });
});

describe('scoreAlignment: เคสจริงจากผลทดสอบ #10', () => {
  it('"Please call Stella." → 100', () => {
    const r = assess(
      [
        ['please', 'pliz'],
        ['call', 'kɔl'],
        ['stella', 'stɛlə'],
      ],
      'p liz kɑl s tɛlə',
    );
    expect(r.overall).toBe(100);
  });

  it('"She thinks the church is nice" → the ได้ 75 ที่เหลือ 100 รวมประมาณ 97.8', () => {
    const r = assess(
      [
        ['she', 'ʃi'],
        ['thinks', 'θɪŋks'],
        ['the', 'ðə'],
        ['church', 'ʧɝʧ'],
        ['is', 'ɪz'],
        ['nice', 'naɪs'],
      ],
      'ʃiθɪŋk sðɪ ʧɝ ʧɪz naɪs',
    );
    expect(r.words.map((w) => w.score)).toEqual([100, 100, 75, 100, 100, 100]);
    // 18 หน่วยเสียง (2+5+2+3+2+4) ได้ 17.5 → accuracy 97.222; overall = 0.8×97.222 + 0.2×100
    expect(r.accuracy).toBeCloseTo(97.222, 2);
    expect(r.overall).toBeCloseTo(97.778, 2);
  });
});
