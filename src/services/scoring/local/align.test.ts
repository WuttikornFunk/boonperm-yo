import { describe, expect, it } from 'vitest';
import { normalizeModelOutput } from '../arpabet';
import type { ReferenceWord } from '../g2p';
import { alignPhonemes, groupByWord } from './align';
import type { Alignment } from './align';

const types = (r: Alignment) => r.ops.map((o) => o.type);
const sym = (s: string) => [...s];

describe('alignPhonemes: กรณีพื้นฐาน', () => {
  it('ตรงทุกตัว → cost 0 และทุก op เป็น match พร้อม index', () => {
    const r = alignPhonemes(['n', 'i', 'd'], ['n', 'i', 'd']);
    expect(r.totalCost).toBe(0);
    expect(types(r)).toEqual(['match', 'match', 'match']);
    expect(r.ops.map((o) => o.refIndex)).toEqual([0, 1, 2]);
    expect(r.ops.map((o) => o.hypIndex)).toEqual([0, 1, 2]);
  });

  it('ขาดตัวท้าย (กลืนเสียงท้ายคำ) → del 1 ตัว', () => {
    const r = alignPhonemes(['n', 'i', 'd'], ['n', 'i']);
    expect(types(r)).toEqual(['match', 'match', 'del']);
    expect(r.ops[2]).toEqual({ type: 'del', ref: 'd', refIndex: 2, cost: 1 });
    expect(r.totalCost).toBe(1);
  });

  it('สลับตัว d → t → sub 1 ตัว', () => {
    const r = alignPhonemes(['n', 'i', 'd'], ['n', 'i', 't']);
    expect(types(r)).toEqual(['match', 'match', 'sub']);
    expect(r.ops[2]).toEqual({ type: 'sub', ref: 'd', hyp: 't', refIndex: 2, hypIndex: 2, cost: 1 });
    expect(r.totalCost).toBe(1);
  });

  it('มีตัวเกินแทรกกลาง → ins 1 ตัว', () => {
    const r = alignPhonemes(['n', 'i', 'd'], ['n', 'i', 'k', 'd']);
    expect(types(r)).toEqual(['match', 'match', 'ins', 'match']);
    expect(r.ops[2]).toEqual({ type: 'ins', hyp: 'k', hypIndex: 2, cost: 1 });
    expect(r.totalCost).toBe(1);
  });

  it('th พูดเป็น t (คนไทยพลาดบ่อย) ไม่ลดโทษ → sub cost 1', () => {
    const r = alignPhonemes(sym('θɪŋk'), sym('tɪŋk'));
    expect(types(r)).toEqual(['sub', 'match', 'match', 'match']);
    expect(r.totalCost).toBe(1);
  });

  it('voiced/unvoiced เช่น d/t, s/z ไม่ถือว่าใกล้เคียง', () => {
    expect(alignPhonemes(['s'], ['z']).totalCost).toBe(1);
    expect(alignPhonemes(['d'], ['t']).totalCost).toBe(1);
  });
});

describe('alignPhonemes: เสียงเทียบเท่าและใกล้เคียง', () => {
  it('ɑ/ɔ เป็น equiv (cost 0)', () => {
    const r = alignPhonemes(sym('kɔl'), sym('kɑl'));
    expect(types(r)).toEqual(['match', 'equiv', 'match']);
    expect(r.totalCost).toBe(0);
    expect(r.ops[1]).toMatchObject({ ref: 'ɔ', hyp: 'ɑ', cost: 0 });
  });

  it('ɪ/i เป็น near (cost 0.5) ไม่ว่าสลับฝั่งใด', () => {
    expect(alignPhonemes(['ɪ'], ['i'])).toEqual({
      ops: [{ type: 'near', ref: 'ɪ', hyp: 'i', refIndex: 0, hypIndex: 0, cost: 0.5 }],
      totalCost: 0.5,
    });
    expect(alignPhonemes(['i'], ['ɪ']).totalCost).toBe(0.5);
  });

  it('ปรับ nearCost และ nearPairs ได้ผ่าน options', () => {
    expect(alignPhonemes(['ɪ'], ['i'], { nearCost: 0.25 }).totalCost).toBe(0.25);
    const r = alignPhonemes(['s'], ['z'], { nearPairs: [['s', 'z']] });
    expect(types(r)).toEqual(['near']);
    // ตั้ง nearPairs ใหม่แล้ว คู่เดิม (ɪ/i) ไม่ใกล้เคียงอีก
    expect(alignPhonemes(['ɪ'], ['i'], { nearPairs: [['s', 'z']] }).totalCost).toBe(1);
  });

  it('ปรับ subCost / indelCost ได้', () => {
    expect(alignPhonemes(['d'], ['t'], { subCost: 2 }).totalCost).toBe(2);
    expect(alignPhonemes(['n', 'd'], ['n'], { indelCost: 3 }).totalCost).toBe(3);
  });
});

describe('alignPhonemes: ขอบเขตและความแน่นอนของผล', () => {
  it('ว่างทั้งคู่', () => {
    expect(alignPhonemes([], [])).toEqual({ ops: [], totalCost: 0 });
  });
  it('ref ว่าง → ins ทุกตัว', () => {
    const r = alignPhonemes([], ['a', 'b']);
    expect(types(r)).toEqual(['ins', 'ins']);
    expect(r.totalCost).toBe(2);
  });
  it('hyp ว่าง (ไม่ได้พูด) → del ทุกตัว', () => {
    const r = alignPhonemes(['a', 'b'], []);
    expect(types(r)).toEqual(['del', 'del']);
    expect(r.ops.map((o) => o.refIndex)).toEqual([0, 1]);
    expect(r.totalCost).toBe(2);
  });
  it('ต้นทุนเท่ากันหลายทาง → เลือก sub ก่อน del/ins เสมอ (ผลไม่สุ่ม)', () => {
    const r = alignPhonemes(['a', 'b'], ['b', 'a']);
    expect(types(r)).toEqual(['sub', 'sub']);
    expect(r.totalCost).toBe(2);
  });
  it('totalCost = ผลรวม cost ของ op และ index ครบทั้งสองฝั่ง', () => {
    const cases: [string, string][] = [
      ['needtocheck', 'nitətʃɛk'],
      ['ʃiθɪŋks', 'siθɪŋ'],
      ['abc', 'cba'],
      ['', 'abc'],
    ];
    for (const [a, b] of cases) {
      const r = alignPhonemes(sym(a), sym(b));
      expect(r.ops.reduce((s, o) => s + o.cost, 0)).toBe(r.totalCost);
      expect(r.ops.filter((o) => o.refIndex !== undefined).map((o) => o.refIndex)).toEqual(sym(a).map((_, i) => i));
      expect(r.ops.filter((o) => o.hypIndex !== undefined).map((o) => o.hypIndex)).toEqual(sym(b).map((_, i) => i));
    }
  });
});

describe('alignPhonemes: เคสจริงจากผลทดสอบ #10', () => {
  it('"Please call Stella." → cost 0 (มี equiv หนึ่งจุดที่ call)', () => {
    const hyp = sym(normalizeModelOutput('p liz kɑl s tɛlə'));
    const r = alignPhonemes(sym('plizkɔlstɛlə'), hyp);
    expect(r.totalCost).toBe(0);
    expect(r.ops.filter((o) => o.type === 'equiv')).toHaveLength(1);
  });

  it('"She thinks the church is nice" → cost 0.5 จุดเดียวที่ the (ə→ɪ)', () => {
    const hyp = sym(normalizeModelOutput('ʃiθɪŋk sðɪ ʧɝ ʧɪz naɪs'));
    const r = alignPhonemes(sym('ʃiθɪŋksðəʧɝʧɪznaɪs'), hyp);
    expect(r.totalCost).toBe(0.5);
    const odd = r.ops.filter((o) => o.type !== 'match');
    expect(odd).toHaveLength(1);
    expect(odd[0]).toMatchObject({ type: 'near', ref: 'ə', hyp: 'ɪ' });
  });
});

describe('groupByWord', () => {
  const words: ReferenceWord[] = [
    { word: 'need', start: 0, end: 3 },
    { word: 'call', start: 3, end: 6 },
  ];
  const ref = sym('nidkɔl');

  it('จัดแต่ละ op เข้าคำตามช่วงของ ref', () => {
    const g = groupByWord(alignPhonemes(ref, sym('nitkɑl')), words);
    expect(g.map((w) => w.word)).toEqual(['need', 'call']);
    expect(g[0]!.ops.map((o) => o.type)).toEqual(['match', 'match', 'sub']);
    expect(g[1]!.ops.map((o) => o.type)).toEqual(['match', 'equiv', 'match']);
  });

  it('ตัวที่ขาด (del) อยู่ในคำของมัน', () => {
    const g = groupByWord(alignPhonemes(ref, sym('nikɔl')), words);
    expect(g[0]!.ops.map((o) => o.type)).toEqual(['match', 'match', 'del']);
    expect(g[1]!.ops.map((o) => o.type)).toEqual(['match', 'match', 'match']);
  });

  it('ตัวเกิน (ins) กลางประโยคไปอยู่กับคำก่อนหน้า', () => {
    const g = groupByWord(alignPhonemes(ref, sym('nidhkɔl')), words);
    expect(g[0]!.ops.map((o) => o.type)).toEqual(['match', 'match', 'match', 'ins']);
    expect(g[1]!.ops).toHaveLength(3);
  });

  it('ตัวเกินก่อนคำแรกไปอยู่กับคำแรก, หลังคำสุดท้ายอยู่กับคำสุดท้าย', () => {
    const lead = groupByWord(alignPhonemes(ref, sym('hnidkɔl')), words);
    expect(lead[0]!.ops[0]!.type).toBe('ins');
    const tail = groupByWord(alignPhonemes(ref, sym('nidkɔlh')), words);
    expect(tail[1]!.ops.at(-1)!.type).toBe('ins');
  });

  it('ไม่มีคำ → ได้ผลว่าง', () => {
    expect(groupByWord(alignPhonemes([], []), [])).toEqual([]);
  });

  it('op ฝั่ง ref ทั้งหมดถูกแจกครบ ไม่ซ้ำไม่หาย', () => {
    const a = alignPhonemes(ref, sym('ntkɔ'));
    const g = groupByWord(a, words);
    expect(g.flatMap((w) => w.ops)).toEqual(a.ops);
  });
});
