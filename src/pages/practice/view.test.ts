import { describe, expect, it } from 'vitest';
import type { World } from '@/content/schema';
import type { Lexicon } from '@/services/scoring/cmudict';
import { assessFromPhonemeText } from '@/services/scoring/local/assess';
import type { ScoredWord } from '@/services/scoring/local/score';
import { collectPracticeItems, emptyReason, emptyReasonMessage, hasSpeakableText, noTipExplanation, summarize, weakSpotKeys } from './view';

const lex: Lexicon = {
  please: ['P L IY1 Z'],
  call: ['K AO1 L'],
  need: ['N IY1 D'],
};

/** คำที่สร้างมือ (ไม่ผ่านท่อให้คะแนน) ใช้ทดสอบเงื่อนไขของ view โดยตรง */
const word = (text: string, score: number, spoken: boolean, wrong: string[] = []): ScoredWord => ({
  word: text,
  score,
  spoken,
  tips: [],
  phonemes: [
    ...wrong.map((expected) => ({ expected, heard: null, score: 0 })),
    { expected: 'ə', heard: 'ə', score: 100 },
  ],
});

describe('emptyReason: แยก "ให้คะแนนไม่ได้" ออกจาก "พูดผิดหมด"', () => {
  it('พูดครบ → null', () => {
    const a = assessFromPhonemeText('Please call', 'pliz kɑl', lex);
    expect(emptyReason(a)).toBeNull();
  });

  it('ไม่มีข้อความอ้างอิง → empty-text', () => {
    const a = assessFromPhonemeText('', 'abc', lex);
    expect(emptyReason(a)).toBe('empty-text');
  });

  it('ทุกคำไม่อยู่ในพจนานุกรม → no-known-words (ไม่ใช่ความผิดของผู้พูด)', () => {
    const a = assessFromPhonemeText('zzzz qqqq', 'abc', lex);
    expect(a.unknownWords).toEqual(['zzzz', 'qqqq']);
    expect(emptyReason(a)).toBe('no-known-words');
  });

  it('ผู้ใช้ไม่ได้พูดเลย (โมเดลไม่ได้ยินอะไร) → not-spoken', () => {
    const a = assessFromPhonemeText('need', '', lex);
    expect(emptyReason(a)).toBe('not-spoken');
  });

  it('มีคำที่ไม่รู้จักปนกับคำที่พูดแล้ว → ให้คะแนนได้ตามปกติ (null)', () => {
    const a = assessFromPhonemeText('need zzzz', 'nid', lex);
    expect(a.unknownWords).toEqual(['zzzz']);
    expect(emptyReason(a)).toBeNull();
  });
});

describe('emptyReason: ผลของ VAD (no-speech) และลำดับความสำคัญ', () => {
  const noSpeech = { speechFound: false };
  const heardSomething = { speechFound: true };

  it('VAD ไม่พบเสียงพูด → no-speech', () => {
    const a = assessFromPhonemeText('need', '', lex);
    expect(emptyReason({ ...a, trim: noSpeech })).toBe('no-speech');
  });

  it('no-speech ชนะ not-spoken (ผลเดียวกันที่ไม่มีข้อมูล VAD จะเป็น not-spoken)', () => {
    const a = assessFromPhonemeText('need', '', lex);
    expect(emptyReason(a)).toBe('not-spoken');
    expect(emptyReason({ ...a, trim: noSpeech })).toBe('no-speech');
  });

  it('VAD พบเสียงพูดแต่โมเดลไม่ได้ยินสักคำ → ยังเป็น not-spoken', () => {
    const a = assessFromPhonemeText('need', '', lex);
    expect(emptyReason({ ...a, trim: heardSomething })).toBe('not-spoken');
  });

  it('empty-text ชนะ no-speech แม้ VAD ไม่พบเสียงพูด (ประโยคเองให้คะแนนไม่ได้ ต้องแก้ประโยคก่อน)', () => {
    const a = assessFromPhonemeText('', '', lex);
    expect(emptyReason({ ...a, trim: noSpeech })).toBe('empty-text');
  });

  it('no-known-words ชนะ no-speech แม้ VAD ไม่พบเสียงพูด', () => {
    const a = assessFromPhonemeText('zzzz qqqq', '', lex);
    expect(emptyReason({ ...a, trim: noSpeech })).toBe('no-known-words');
  });

  it('พูดครบและ VAD พบเสียงพูด → null', () => {
    const a = assessFromPhonemeText('Please call', 'pliz kɑl', lex);
    expect(emptyReason({ ...a, trim: heardSomething })).toBeNull();
  });
});

describe('emptyReasonMessage', () => {
  it('no-known-words แสดงรายชื่อคำที่ไม่รู้จัก', () => {
    expect(emptyReasonMessage('no-known-words', ['zzzz', 'qqqq'])).toContain('zzzz, qqqq');
  });
  it('no-speech บอกให้พูดดังขึ้นหรือเข้าใกล้ไมค์', () => {
    expect(emptyReasonMessage('no-speech', [])).toBe('ไม่ได้ยินเสียงพูด ลองพูดให้ดังขึ้นหรือเข้าใกล้ไมค์');
  });
  it('แต่ละกรณีมีข้อความภาษาไทยไม่ซ้ำกัน', () => {
    const m = (['empty-text', 'no-known-words', 'no-speech', 'not-spoken'] as const).map((r) => emptyReasonMessage(r, []));
    expect(new Set(m).size).toBe(4);
  });
});

describe('summarize: ดาวจากผลคะแนน', () => {
  it('overall 95 ไม่มีคำแดง → 3 ดาว ผ่าน', () => {
    const r = summarize({ overall: 95, words: [word('a', 100, true), word('b', 90, true)] });
    expect(r).toEqual({ stars: 3, hasRedWord: false, passed: true });
  });
  it('overall 95 แต่มีคำแดง → ได้แค่ 2 ดาว', () => {
    const r = summarize({ overall: 95, words: [word('a', 100, true), word('b', 40, true)] });
    expect(r).toEqual({ stars: 2, hasRedWord: true, passed: true });
  });
  it('คำที่ไม่มีหน่วยเสียงอ้างอิง (คะแนน 0 โดยไม่ใช่ความผิดผู้พูด) ไม่นับเป็นคำแดง', () => {
    const unknown: ScoredWord = { word: 'zzzz', score: 0, spoken: false, tips: [], phonemes: [] };
    expect(summarize({ overall: 95, words: [word('a', 100, true), unknown] }).hasRedWord).toBe(false);
  });
  it('overall 50 → 0 ดาว ไม่ผ่าน', () => {
    expect(summarize({ overall: 50, words: [word('a', 50, true)] })).toEqual({ stars: 0, hasRedWord: true, passed: false });
  });
});

describe('weakSpotKeys: เฉพาะคำสีแดง', () => {
  it('คำเขียว/เหลืองไม่ถูกบันทึก', () => {
    expect(weakSpotKeys([word('please', 100, true), word('call', 75, true, ['θ'])])).toEqual([]);
  });

  it('คำแดงที่พูดแล้ว → word:<คำ> + phoneme:<เสียงที่ผิดจริง>', () => {
    expect(weakSpotKeys([word('Think', 30, true, ['θ', 'k'])]).sort()).toEqual(['phoneme:k', 'phoneme:θ', 'word:think']);
  });

  it('เสียงที่ได้ครึ่งคะแนน (ใกล้เคียง) ไม่ถือว่าผิดจริง', () => {
    const w: ScoredWord = { word: 'need', score: 40, spoken: true, tips: [], phonemes: [{ expected: 'i', heard: 'ɪ', score: 50 }, { expected: 'd', heard: null, score: 0 }] };
    expect(weakSpotKeys([w]).sort()).toEqual(['phoneme:d', 'word:need']);
  });

  it('คำแดงที่ไม่ได้พูดเลย → บันทึกแค่ word: ไม่ไล่ทุกหน่วยเสียง', () => {
    expect(weakSpotKeys([word('call', 0, false, ['k', 'ɔ', 'l'])])).toEqual(['word:call']);
  });

  it('คำเดียวกัน/เสียงเดียวกันซ้ำในประโยค นับครั้งเดียวต่อการอัด', () => {
    const keys = weakSpotKeys([word('need', 30, true, ['d']), word('need', 30, true, ['d'])]);
    expect(keys.sort()).toEqual(['phoneme:d', 'word:need']);
  });

  it('คำที่ไม่มีหน่วยเสียงอ้างอิงไม่ถูกบันทึก', () => {
    const unknown: ScoredWord = { word: 'zzzz', score: 0, spoken: false, tips: [], phonemes: [] };
    expect(weakSpotKeys([unknown])).toEqual([]);
  });

  it('ใช้ผลจริงจากท่อ: need ได้ยินแค่ n → word:need + เสียงที่หาย', () => {
    const a = assessFromPhonemeText('need', 'n', lex);
    expect(weakSpotKeys(a.words).sort()).toEqual(['phoneme:d', 'phoneme:i', 'word:need']);
  });
});

describe('collectPracticeItems', () => {
  const world = {
    id: 'core.w1',
    track: 'core',
    title: 'โลก',
    order: 1,
    unlock: { requires: [] },
    stages: [
      {
        id: 'core.w1.s1',
        title: 'เสียง -t / -d',
        steps: [
          { type: 'listen-match', items: [{ id: 'lm1', pair: ['bet', 'bed'], answer: 'bed' }] },
          { type: 'word-drill', passScore: 75, items: [{ id: 'wd1', text: 'cat', th: 'แมว' }, { id: 'wd2' }] },
          { type: 'shadow', passScore: 70, items: [{ id: 'sh1', text: 'I need to check the code.', th: 'ฉันต้องเช็กโค้ด' }] },
        ],
      },
    ],
  } as unknown as World;

  it('ดึงเฉพาะ word-drill (คำ) และ shadow (ประโยค) ที่มีข้อความ', () => {
    expect(collectPracticeItems([world])).toEqual([
      { id: 'core.w1.s1:wd1', text: 'cat', th: 'แมว', kind: 'word', stageTitle: 'เสียง -t / -d' },
      { id: 'core.w1.s1:sh1', text: 'I need to check the code.', th: 'ฉันต้องเช็กโค้ด', kind: 'sentence', stageTitle: 'เสียง -t / -d' },
    ]);
  });
  it('ไม่มีโลก → รายการว่าง', () => expect(collectPracticeItems([])).toEqual([]));
});

describe('noTipExplanation: คำที่ไม่มี tip ต้องอธิบายให้ตรงกับสี', () => {
  const full = (score: number, phonemeScores: number[]): ScoredWord => ({
    word: 'cat',
    score,
    spoken: true,
    tips: [],
    phonemes: phonemeScores.map((s) => ({ expected: 'k', heard: 'k', score: s })),
  });

  it('คำเขียว → ออกเสียงได้ดี', () => {
    expect(noTipExplanation(full(100, [100, 100, 100]))).toContain('ออกเสียงได้ดี');
  });

  it('คำแดงที่ทุกหน่วยเสียงถูกแต่คะแนนตก (มีเสียงเกิน เช่น cat → kætktkæt) → บอกว่าได้ยินเสียงเกิน ไม่ใช่ "ได้ดี"', () => {
    const t = noTipExplanation(full(50, [100, 100, 100]));
    expect(t).toContain('เสียงเกิน');
    expect(t).not.toContain('ออกเสียงได้ดี');
  });

  it('คำเหลืองที่มีหน่วยเสียงได้ครึ่งคะแนน (ใกล้เคียง) → บอกว่าใกล้เคียงแต่ยังไม่ชัด', () => {
    expect(noTipExplanation(full(75, [100, 50, 100]))).toContain('ใกล้เคียง');
  });

  it('คำที่ไม่อยู่ในพจนานุกรม → บอกว่าไม่ได้ให้คะแนน', () => {
    const unknown: ScoredWord = { word: 'zzzz', score: 0, spoken: false, tips: [], phonemes: [] };
    expect(noTipExplanation(unknown)).toContain('ไม่อยู่ในพจนานุกรม');
  });

  it('ใช้ผลจริงจากท่อ: cat ที่โมเดลได้ยิน kætktkæt → อธิบายเรื่องเสียงเกิน', () => {
    const a = assessFromPhonemeText('cat', 'kætktkæt', { cat: ['K AE1 T'] });
    expect(a.words[0]!.tips).toEqual([]);
    expect(noTipExplanation(a.words[0]!)).toContain('เสียงเกิน');
  });
});

describe('hasSpeakableText: ข้อความที่ให้คะแนนได้ต้องมีตัวอักษรอังกฤษหรือตัวเลข', () => {
  it('ประโยคภาษาอังกฤษ → true', () => expect(hasSpeakableText('Please call Stella.')).toBe(true));
  it('มีตัวเลขอย่างเดียว → true', () => expect(hasSpeakableText('42')).toBe(true));
  it('ว่างหรือเว้นวรรค → false', () => {
    expect(hasSpeakableText('')).toBe(false);
    expect(hasSpeakableText('   ')).toBe(false);
  });
  it('ภาษาไทยหรือเครื่องหมายล้วน → false (ไม่ปล่อยให้อัดแล้วเพิ่งมาบอกว่าให้คะแนนไม่ได้)', () => {
    expect(hasSpeakableText('สวัสดี')).toBe(false);
    expect(hasSpeakableText('...')).toBe(false);
  });
  it('ข้อความ empty-text บอกว่าไม่พบคำภาษาอังกฤษ', () => {
    expect(emptyReasonMessage('empty-text', [])).toContain('ภาษาอังกฤษ');
  });
});
