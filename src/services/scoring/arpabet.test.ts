import { describe, expect, it } from 'vitest';
import {
  ARPABET_BASE_CODES,
  UNVERIFIED_SYMBOLS,
  VERIFIED_SYMBOLS,
  VOWEL_SYMBOLS,
  arpabetToModel,
  equivalenceClass,
  normalizeModelOutput,
  stripStress,
} from './arpabet';

describe('stripStress', () => {
  it('ตัดเลข stress ท้ายรหัส', () => {
    expect(stripStress('IY1')).toBe('IY');
    expect(stripStress('AH0')).toBe('AH');
    expect(stripStress('CH')).toBe('CH');
  });
});

describe('arpabetToModel', () => {
  it('แปลงพยัญชนะ/สระเดี่ยวเป็นสัญลักษณ์ที่โมเดลใช้จริง', () => {
    expect(arpabetToModel('CH')).toEqual(['ʧ']);
    expect(arpabetToModel('ER1')).toEqual(['ɝ']);
    expect(arpabetToModel('NG')).toEqual(['ŋ']);
    expect(arpabetToModel('TH')).toEqual(['θ']);
    expect(arpabetToModel('SH')).toEqual(['ʃ']);
  });

  it('สระประสมเป็นสองสัญลักษณ์ (โมเดลไม่มีตัวเดียว)', () => {
    expect(arpabetToModel('AY1')).toEqual(['a', 'ɪ']);
    expect(arpabetToModel('AW2')).toEqual(['a', 'ʊ']);
    expect(arpabetToModel('EY0')).toEqual(['e', 'ɪ']);
    expect(arpabetToModel('OW1')).toEqual(['o', 'ʊ']);
    expect(arpabetToModel('OY1')).toEqual(['ɔ', 'ɪ']);
  });

  it('AH ไม่มี stress เป็น ə แต่มี stress เป็น ʌ', () => {
    expect(arpabetToModel('AH0')).toEqual(['ə']);
    expect(arpabetToModel('AH1')).toEqual(['ʌ']);
    expect(arpabetToModel('AH2')).toEqual(['ʌ']);
  });

  it('ER ทุก stress เป็น ɝ ตัวเดียวกับที่โมเดลส่งออก', () => {
    expect(arpabetToModel('ER0')).toEqual(['ɝ']);
    expect(arpabetToModel('ER2')).toEqual(['ɝ']);
  });

  it('รหัสที่ไม่รู้จักต้องโยน error (ไม่เงียบ)', () => {
    expect(() => arpabetToModel('XX')).toThrow(/XX/);
    expect(() => arpabetToModel('')).toThrow();
    expect(() => arpabetToModel('iy1')).toThrow();
  });

  it('ครบทั้ง 39 หน่วยเสียงและทุกสัญลักษณ์เป็น code point เดียว', () => {
    expect(ARPABET_BASE_CODES).toHaveLength(39);
    for (const code of ARPABET_BASE_CODES) {
      const out = arpabetToModel(code);
      expect(out.length).toBeGreaterThan(0);
      for (const s of out) expect([...s]).toHaveLength(1);
    }
  });
});

describe('สัญลักษณ์ที่ยืนยันแล้ว / ยังไม่ยืนยัน', () => {
  it('19 ตัวที่เห็นจากโมเดลจริง (เอกสาร 002) อยู่ในชุดที่ยืนยัน', () => {
    for (const s of ['l', 's', 'ɪ', 'i', 'k', 'z', 'p', 't', 'ɑ', 'ə', 'ɛ', 'ʧ', 'a', 'n', 'ð', 'ŋ', 'ɝ', 'ʃ', 'θ']) {
      expect(VERIFIED_SYMBOLS.has(s)).toBe(true);
    }
    expect(VERIFIED_SYMBOLS.size).toBe(19);
  });

  it('สองชุดไม่ซ้อนกัน และรวมกันครอบคลุมทุกสัญลักษณ์ที่ตารางแปลงออกมา', () => {
    const produced = new Set(ARPABET_BASE_CODES.flatMap((c) => [...arpabetToModel(c), ...arpabetToModel(`${c}0`)]));
    for (const s of UNVERIFIED_SYMBOLS) expect(VERIFIED_SYMBOLS.has(s)).toBe(false);
    for (const s of produced) expect(VERIFIED_SYMBOLS.has(s) || UNVERIFIED_SYMBOLS.has(s)).toBe(true);
    for (const s of VERIFIED_SYMBOLS) expect(produced.has(s)).toBe(true);
  });
});

describe('VOWEL_SYMBOLS', () => {
  it('สระ (รวม ə และส่วนของสระประสม) อยู่ในชุด พยัญชนะไม่อยู่', () => {
    for (const v of ['i', 'ɪ', 'ɛ', 'æ', 'ɑ', 'ɔ', 'ʌ', 'ə', 'ɝ', 'u', 'ʊ', 'a', 'e', 'o']) expect(VOWEL_SYMBOLS.has(v)).toBe(true);
    for (const c of ['p', 's', 'ŋ', 'ʧ', 'ʤ', 'ð', 'ɹ', 'j', 'w', 'h']) expect(VOWEL_SYMBOLS.has(c)).toBe(false);
  });
  it('รหัส ARPAbet ที่เป็นสระทั้งหมดให้สัญลักษณ์สระล้วน และพยัญชนะให้พยัญชนะล้วน', () => {
    const vowelCodes = new Set(['AA', 'AE', 'AH', 'AO', 'AW', 'AY', 'EH', 'ER', 'EY', 'IH', 'IY', 'OW', 'OY', 'UH', 'UW']);
    for (const c of ARPABET_BASE_CODES) {
      const allVowel = arpabetToModel(c).every((s) => VOWEL_SYMBOLS.has(s));
      expect(allVowel).toBe(vowelCodes.has(c));
    }
  });
});

describe('equivalenceClass', () => {
  it('ɑ กับ ɔ เป็นกลุ่มเดียวกัน (call ออกมาเป็น kɑl ทั้งที่ CMUdict ใช้ AO)', () => {
    expect(equivalenceClass('ɔ')).toBe(equivalenceClass('ɑ'));
  });
  it('ʌ กับ ə เป็นกลุ่มเดียวกัน', () => {
    expect(equivalenceClass('ʌ')).toBe(equivalenceClass('ə'));
  });
  it('ตัวที่ไม่อยู่ในกลุ่มใดคืนตัวเอง และคนละกลุ่มไม่เท่ากัน', () => {
    expect(equivalenceClass('s')).toBe('s');
    expect(equivalenceClass('ɪ')).not.toBe(equivalenceClass('ɛ'));
  });
});

describe('normalizeModelOutput', () => {
  it('ตัดช่องว่างทั้งหมด (ช่องว่างของโมเดลไม่ใช่ขอบเขตคำจริง)', () => {
    expect(normalizeModelOutput('ʃiθɪŋk sðɪ ʧɝ ʧɪz naɪs')).toBe('ʃiθɪŋksðɪʧɝʧɪznaɪs');
  });
  it('รวมรูปเขียนอื่นของสัญลักษณ์เดียวกัน', () => {
    expect(normalizeModelOutput('t\u0361ʃ')).toBe('ʧ');
    expect(normalizeModelOutput('d\u0361ʒ')).toBe('ʤ');
    expect(normalizeModelOutput('ɚ')).toBe('ɝ');
    expect(normalizeModelOutput('r')).toBe('ɹ');
    expect(normalizeModelOutput('\u0261')).toBe('g'); // ɡ (IPA) → g
  });
  it('t กับ ʃ ที่ติดกันโดยไม่มีเส้นเชื่อมคือสองหน่วยเสียง ห้ามรวม (eat shrimp)', () => {
    expect(normalizeModelOutput('it ʃrɪmp')).toBe('itʃɹɪmp');
  });
  it('ตัดเครื่องหมายสระยาว ː', () => {
    expect(normalizeModelOutput('iː')).toBe('i');
  });
});
