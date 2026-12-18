import { describe, expect, it } from 'vitest';
import type { AlignOp } from './align';
import { feedbackForOp } from './feedback-th';

const sub = (ref: string, hyp: string): AlignOp => ({ type: 'sub', ref, hyp, refIndex: 0, hypIndex: 0, cost: 1 });
const del = (ref: string): AlignOp => ({ type: 'del', ref, refIndex: 0, cost: 1 });
const mid = { word: 'think', isFinal: false };
const end = { word: 'need', isFinal: true };

describe('feedbackForOp: เสียงที่คนไทยพลาดบ่อย', () => {
  it('θ (th ไม่ก้อง) พูดเป็น t → คำแนะนำเรื่องลิ้นแตะฟันบน', () => {
    const tip = feedbackForOp(sub('θ', 't'), mid)!;
    expect(tip.kind).toBe('sound');
    expect(tip.text).toContain('ได้ยินเป็น /t/ ควรเป็น /θ/');
    expect(tip.text).toContain('เสียง th');
    expect(tip.text).toContain('ลิ้นแตะฟันบน');
  });
  it('ð (th ก้อง) พูดเป็น d', () => {
    expect(feedbackForOp(sub('ð', 'd'), mid)!.text).toContain('th แบบก้อง');
  });
  it('v พูดเป็น w', () => {
    expect(feedbackForOp(sub('v', 'w'), mid)!.text).toContain('ฟันบนแตะริมฝีปากล่าง');
  });
  it('ɹ พูดเป็น l', () => {
    expect(feedbackForOp(sub('ɹ', 'l'), mid)!.text).toContain('ม้วนลิ้นขึ้น');
  });
  it('ʃ พูดเป็น ʧ', () => {
    expect(feedbackForOp(sub('ʃ', 'ʧ'), mid)!.text).toContain('ลมยาวต่อเนื่อง');
  });
  it('เสียงพิเศษกลางคำที่ขาดหาย (del) ก็ได้คำแนะนำของเสียงนั้น', () => {
    const tip = feedbackForOp(del('θ'), mid)!;
    expect(tip.kind).toBe('sound');
    expect(tip.heard).toBeNull();
    expect(tip.text).toContain('ไม่ได้ยินเสียง /θ/');
    expect(tip.text).toContain('ลิ้นแตะฟันบน');
  });
});

describe('feedbackForOp: กลืนเสียงท้ายคำ', () => {
  it('พยัญชนะท้ายคำหาย → อย่ากลืนเสียงท้าย', () => {
    const tip = feedbackForOp(del('d'), end)!;
    expect(tip.kind).toBe('final-drop');
    expect(tip.text).toContain('อย่ากลืนเสียงท้าย');
    expect(tip.text).toContain('/d/');
  });
  it('เสียงพิเศษท้ายคำหาย (เช่น v) ใช้คำแนะนำเรื่องเสียงท้ายก่อน', () => {
    expect(feedbackForOp(del('v'), end)!.kind).toBe('final-drop');
  });
  it('สระ ɝ ท้ายคำหายก็ไม่ใช่เรื่องกลืนเสียงท้าย (ใช้ชุดสระจากตาราง arpabet)', () => {
    expect(feedbackForOp(del('ɝ'), end)!.kind).toBe('generic');
  });
  it('สระท้ายคำหาย ไม่ใช่เรื่องกลืนเสียงท้าย → ข้อความกลางๆ', () => {
    const tip = feedbackForOp(del('i'), end)!;
    expect(tip.kind).toBe('generic');
    expect(tip.text).toContain('ไม่ได้ยินเสียง /i/');
  });
});

describe('feedbackForOp: กรณีอื่นและ op ที่ไม่ใช่ข้อผิดพลาด', () => {
  it('ผิดตัวทั่วไป → ข้อความกลางๆ', () => {
    const tip = feedbackForOp(sub('k', 't'), mid)!;
    expect(tip.kind).toBe('generic');
    expect(tip.text).toContain('ได้ยินเป็น /t/ ควรเป็น /k/');
  });
  it('ขาดกลางคำที่ไม่ใช่เสียงพิเศษ → ข้อความกลางๆ', () => {
    expect(feedbackForOp(del('k'), mid)!.kind).toBe('generic');
  });
  it('คืนข้อมูลคำ/เสียงที่ควรเป็น/ที่ได้ยินครบ', () => {
    expect(feedbackForOp(sub('v', 'w'), { word: 'very', isFinal: false })).toMatchObject({
      word: 'very',
      expected: 'v',
      heard: 'w',
    });
  });
  it('match / equiv / near / ins ไม่ต้องมีคำแนะนำ', () => {
    expect(feedbackForOp({ type: 'match', ref: 'n', hyp: 'n', refIndex: 0, hypIndex: 0, cost: 0 }, mid)).toBeNull();
    expect(feedbackForOp({ type: 'equiv', ref: 'ɔ', hyp: 'ɑ', refIndex: 0, hypIndex: 0, cost: 0 }, mid)).toBeNull();
    expect(feedbackForOp({ type: 'near', ref: 'ɪ', hyp: 'i', refIndex: 0, hypIndex: 0, cost: 0.5 }, mid)).toBeNull();
    expect(feedbackForOp({ type: 'ins', hyp: 'h', hypIndex: 0, cost: 1 }, mid)).toBeNull();
  });
});
