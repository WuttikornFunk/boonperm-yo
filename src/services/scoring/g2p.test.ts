import { describe, expect, it } from 'vitest';
import type { Lexicon } from './cmudict';
import { pronunciationToPhonemes, sentenceToReference, wordToPhonemes } from './g2p';

const lex: Lexicon = {
  she: ['SH IY1'],
  need: ['N IY1 D'],
  church: ['CH ER1 CH'],
  thinks: ['TH IH1 NG K S'],
  the: ['DH AH0', 'DH AH1', 'DH IY0'],
  read: ['R IY1 D', 'R EH1 D'],
  "don't": ['D OW1 N T'],
  well: ['W EH1 L'],
  known: ['N OW1 N'],
};

describe('pronunciationToPhonemes', () => {
  it('แปลงสตริง ARPAbet ทั้งคำ รวมสระประสมเป็นสองตัว', () => {
    expect(pronunciationToPhonemes('N AY1 S')).toEqual(['n', 'a', 'ɪ', 's']);
  });
});

describe('wordToPhonemes', () => {
  it('คำปกติ', () => {
    expect(wordToPhonemes('need', lex)).toEqual(['n', 'i', 'd']);
  });
  it('ไม่สนตัวพิมพ์ใหญ่และเครื่องหมายวรรคตอนรอบคำ', () => {
    expect(wordToPhonemes('Church,', lex)).toEqual(['ʧ', 'ɝ', 'ʧ']);
    expect(wordToPhonemes('"Need?"', lex)).toEqual(['n', 'i', 'd']);
  });
  it('ใช้คำอ่านแรกเมื่อมีหลายแบบ', () => {
    expect(wordToPhonemes('the', lex)).toEqual(['ð', 'ə']);
    expect(wordToPhonemes('read', lex)).toEqual(['ɹ', 'i', 'd']);
  });
  it("รองรับ apostrophe กลางคำ รวมถึงแบบโค้ง ’", () => {
    expect(wordToPhonemes("don't", lex)).toEqual(['d', 'o', 'ʊ', 'n', 't']);
    expect(wordToPhonemes('don\u2019t', lex)).toEqual(['d', 'o', 'ʊ', 'n', 't']);
  });
  it("ตัด apostrophe ที่เป็นเครื่องหมายคำพูดรอบคำ", () => {
    expect(wordToPhonemes("'need'", lex)).toEqual(['n', 'i', 'd']);
  });
  it('คำที่ไม่มีในพจนานุกรมคืน null', () => {
    expect(wordToPhonemes('kubernetes', lex)).toBeNull();
    expect(wordToPhonemes('', lex)).toBeNull();
    expect(wordToPhonemes('???', lex)).toBeNull();
  });
  it('ไม่ค้นเจอ property ของ Object (toString ฯลฯ)', () => {
    expect(wordToPhonemes('toString', lex)).toBeNull();
    expect(wordToPhonemes('constructor', lex)).toBeNull();
  });
  it('lexicon เสริมมาก่อนพจนานุกรมหลัก และใช้กับคำที่ไม่มีในหลักได้', () => {
    const extra: Lexicon = { kubernetes: ['K UW2 B ER0 N EH1 T IY0 Z'], need: ['N IH1 D'] };
    expect(wordToPhonemes('kubernetes', lex, extra)?.[0]).toBe('k');
    expect(wordToPhonemes('need', lex, extra)).toEqual(['n', 'ɪ', 'd']);
  });
  it('รหัส ARPAbet ผิดใน lexicon เสริมต้องโยน error', () => {
    expect(() => wordToPhonemes('foo', lex, { foo: ['F QQ1'] })).toThrow(/QQ/);
  });
});

describe('sentenceToReference', () => {
  it('ต่อหน่วยเสียงทั้งประโยคและบอกช่วงของแต่ละคำ', () => {
    const r = sentenceToReference('She thinks the church.', lex);
    expect(r.phonemes.join('')).toBe('ʃiθɪŋksðəʧɝʧ');
    expect(r.words).toEqual([
      { word: 'she', start: 0, end: 2 },
      { word: 'thinks', start: 2, end: 7 },
      { word: 'the', start: 7, end: 9 },
      { word: 'church', start: 9, end: 12 },
    ]);
    expect(r.unknown).toEqual([]);
  });
  it('คำที่ไม่รู้จักถูกข้ามและรายงานใน unknown', () => {
    const r = sentenceToReference('need foo', lex);
    expect(r.phonemes).toEqual(['n', 'i', 'd']);
    expect(r.words).toEqual([{ word: 'need', start: 0, end: 3 }]);
    expect(r.unknown).toEqual(['foo']);
  });
  it('แยกคำที่คั่นด้วยขีดกลาง', () => {
    const r = sentenceToReference('well-known', lex);
    expect(r.words.map((w) => w.word)).toEqual(['well', 'known']);
  });
  it('ประโยคว่างได้ผลว่าง', () => {
    expect(sentenceToReference('  ', lex)).toEqual({ phonemes: [], words: [], unknown: [] });
  });
});
