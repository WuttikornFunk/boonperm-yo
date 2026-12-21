import { describe, expect, it } from 'vitest';
import { VAD } from '@/game/config';
import { trimSilence } from './vad';
import type { VadOptions } from './vad';

/** เสียงสังเคราะห์ล้วน (ไม่มีไฟล์เสียงจริงใน repo) ที่ 16 kHz */
const SR = 16_000;
const FRAME = 320; // 20 ms
const sec = (s: number) => Math.round(s * SR);

/** ค่าที่ใช้ในเทสต์ระบุไว้ตรงนี้ เพื่อไม่ให้เทสต์พังเมื่อปรับค่าเริ่มต้นใน config */
const O: VadOptions = {
  frameMs: 20,
  noiseFloorPercentile: 0.1,
  thresholdRatio: 3,
  thresholdPeakCap: 0.3,
  minRms: 0.005,
  releaseRatio: 0.5,
  minSpeechFrames: 3,
  padHeadMs: 100,
  padTailMs: 250,
  minOutputMs: 300,
};

const zeros = (s: number) => new Float32Array(sec(s));

/** โทนไซน์ แอมพลิจูด amp (RMS = amp/√2) */
function tone(s: number, amp: number, hz = 440): Float32Array {
  const out = new Float32Array(sec(s));
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * hz * i) / SR);
  return out;
}

/** โทนที่แอมพลิจูดลดเชิงเส้นจาก amp ลงเหลือ 0 (เลียนท้ายคำที่เบาลงเรื่อยๆ) */
function fadeOut(s: number, amp: number, hz = 440): Float32Array {
  const out = new Float32Array(sec(s));
  for (let i = 0; i < out.length; i++) out[i] = amp * (1 - i / out.length) * Math.sin((2 * Math.PI * hz * i) / SR);
  return out;
}

/** เสียงรบกวนสุ่มแบบกำหนดผลได้ (LCG) ค่าอยู่ใน [-amp, amp] (RMS = amp/√3) */
function noise(s: number, amp: number, seed = 1): Float32Array {
  const out = new Float32Array(sec(s));
  let x = seed;
  for (let i = 0; i < out.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    out[i] = amp * (2 * (x / 2 ** 32) - 1);
  }
  return out;
}

function concat(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

describe('trimSilence: ไม่พบเสียงพูด', () => {
  it('เงียบสนิท → speechFound = false และไม่คืนเสียงเลย', () => {
    const r = trimSilence(zeros(1.5), O);
    expect(r.speechFound).toBe(false);
    expect(r.audio).toHaveLength(0);
    expect(r.startSample).toBe(0);
    expect(r.endSample).toBe(0);
    expect(r.originalSamples).toBe(sec(1.5));
  });

  it('เสียงรบกวนเบากว่า minRms ตลอดคลิป → ไม่ใช่เสียงพูด', () => {
    const r = trimSilence(noise(1.5, 0.004), O);
    expect(r.speechFound).toBe(false);
  });

  it('โทนที่เบากว่า minRms → ไม่ใช่เสียงพูด', () => {
    const r = trimSilence(concat(zeros(0.5), tone(0.6, 0.005), zeros(0.5)), O);
    expect(r.speechFound).toBe(false);
  });

  it('เสียงคลิกสั้นกว่า minSpeechFrames ไม่ถูกนับเป็นเสียงพูด', () => {
    const click = new Float32Array(FRAME).fill(0.9);
    const r = trimSilence(concat(zeros(0.3), click, zeros(1)), O);
    expect(r.speechFound).toBe(false);
  });

  it('คลิปว่าง (0 sample) → ไม่ error และไม่พบเสียงพูด', () => {
    const r = trimSilence(new Float32Array(0), O);
    expect(r.speechFound).toBe(false);
    expect(r.audio).toHaveLength(0);
  });
});

describe('trimSilence: ตัดหัวท้าย', () => {
  it('พูดสั้นกลางคลิป: เหลือช่วงที่พูดพร้อม padding (หัว 100 ms ท้าย 250 ms)', () => {
    const clip = concat(zeros(1), tone(0.5, 0.3), zeros(1));
    const r = trimSilence(clip, O);
    expect(r.speechFound).toBe(true);
    expect(r.startSample).toBe(sec(1) - sec(0.1)); // 14,400
    expect(r.endSample).toBe(sec(1.5) + sec(0.25)); // 28,000
    expect(r.audio).toHaveLength(r.endSample - r.startSample);
  });

  it('padding ปรับได้ผ่าน options (ตั้งเป็น 0 ได้ขอบตรงกับเฟรมที่พูด)', () => {
    const clip = concat(zeros(1), tone(0.5, 0.3), zeros(1));
    const r = trimSilence(clip, { ...O, padHeadMs: 0, padTailMs: 0 });
    expect(r.startSample).toBe(sec(1));
    expect(r.endSample).toBe(sec(1.5));
  });

  it('ผลลัพธ์คือช่วงเดียวกับเสียงเดิม ค่า sample ตรงกัน', () => {
    const clip = concat(zeros(0.8), tone(0.6, 0.3), zeros(0.8));
    const r = trimSilence(clip, O);
    for (const i of [0, 100, r.audio.length - 1]) expect(r.audio[i]).toBe(clip[r.startSample + i]);
  });

  it('มีเสียงรบกวนเบาเป็นพื้นหลัง: ยังตัดที่ขอบเสียงพูด ไม่ใช่ที่เสียงรบกวน', () => {
    const bed = (s: number, seed: number) => noise(s, 0.02, seed);
    const clip = concat(bed(1, 1), tone(0.5, 0.3), bed(1, 2));
    const r = trimSilence(clip, O);
    expect(r.speechFound).toBe(true);
    expect(Math.abs(r.startSample - (sec(1) - sec(0.1)))).toBeLessThanOrEqual(FRAME);
    expect(Math.abs(r.endSample - (sec(1.5) + sec(0.25)))).toBeLessThanOrEqual(FRAME);
    expect(r.stats.noiseFloorRms).toBeLessThan(r.stats.thresholdRms);
    expect(r.stats.thresholdRms).toBeLessThan(r.stats.peakRms);
  });

  it('ช่วงเงียบกลางประโยคไม่ถูกตัด (ตัดเฉพาะหัวท้าย)', () => {
    const clip = concat(zeros(0.5), tone(0.4, 0.3), zeros(0.6), tone(0.4, 0.3), zeros(0.5));
    const r = trimSilence(clip, { ...O, padHeadMs: 0, padTailMs: 0 });
    expect(r.startSample).toBe(sec(0.5));
    expect(r.endSample).toBe(sec(0.5 + 0.4 + 0.6 + 0.4));
  });

  it('ค่าเริ่มต้นจาก config ใช้กับคลิปทั่วไปได้ (ตัดสั้นลงแต่ยังครอบเสียงที่พูดครบ)', () => {
    const clip = concat(zeros(1), tone(0.6, 0.3), zeros(1));
    const r = trimSilence(clip);
    expect(r.speechFound).toBe(true);
    expect(r.audio.length).toBeLessThan(clip.length);
    expect(r.startSample).toBeLessThanOrEqual(sec(1));
    expect(r.endSample).toBeGreaterThanOrEqual(sec(1.6));
    expect(VAD.padTailMs).toBeGreaterThan(VAD.padHeadMs); // ท้ายคำเบากว่าหัวคำ จึงเผื่อท้ายมากกว่า
  });
});

describe('trimSilence: ไม่ตัดเสียงที่ควรเก็บ', () => {
  it('เริ่มพูดทันที (ไม่มีความเงียบหัว): ไม่ตัดหัว', () => {
    const clip = concat(tone(0.6, 0.3), zeros(1));
    const r = trimSilence(clip, O);
    expect(r.speechFound).toBe(true);
    expect(r.startSample).toBe(0);
    expect(r.audio[1]).toBe(clip[1]);
  });

  it('พูดจนจบคลิป (ไม่มีความเงียบท้าย): ไม่ตัดท้าย', () => {
    const clip = concat(zeros(0.5), tone(0.6, 0.3));
    const r = trimSilence(clip, O);
    expect(r.endSample).toBe(clip.length);
  });

  it('padding ไม่ล้นขอบคลิป (พูดเริ่มก่อน padHead / จบก่อน padTail จะหมด)', () => {
    const clip = concat(zeros(0.05), tone(0.5, 0.3), zeros(0.1));
    const r = trimSilence(clip, O);
    expect(r.startSample).toBe(0);
    expect(r.endSample).toBe(clip.length);
  });

  it('ไม่มีความเงียบเลย (เสียงต่อเนื่องทั้งคลิป): ไม่ตัด และไม่ถูกตีว่าเงียบ', () => {
    const clip = tone(1, 0.3);
    const r = trimSilence(clip, O);
    expect(r.speechFound).toBe(true);
    expect(r.audio).toBe(clip);
  });

  it('คลิปสั้นมาก (สั้นกว่า minOutputMs): คืนเสียงเดิมตัวเดิม ไม่ error', () => {
    const tiny = new Float32Array([0.1, 0.2]);
    const r = trimSilence(tiny, O);
    expect(r.speechFound).toBe(true);
    expect(r.audio).toBe(tiny);
    const short = tone(0.2, 0.3);
    expect(trimSilence(short, O).audio).toBe(short);
  });

  it('ท้ายคำเบาลงเรื่อยๆ ต้องไม่ถูกตัด แม้ไม่มี padding (เพราะเกณฑ์ปล่อยต่ำกว่าเกณฑ์เริ่ม)', () => {
    const bed = (s: number, seed: number) => noise(s, 0.01, seed);
    const clip = concat(bed(0.5, 1), tone(0.5, 0.3), fadeOut(1, 0.3), bed(0.8, 2));
    const fadeStart = sec(1);
    const r = trimSilence(clip, { ...O, padHeadMs: 0, padTailMs: 0 });

    // ตำแหน่งสุดท้ายที่แอมพลิจูดของท้ายคำยังสูงกว่าเกณฑ์ปล่อย (RMS ของโทน = แอมพลิจูด/√2)
    const releaseAmp = r.stats.thresholdRms * O.releaseRatio * Math.SQRT2;
    const lastAudible = fadeStart + sec(1) * (1 - releaseAmp / 0.3);
    expect(r.endSample).toBeGreaterThanOrEqual(lastAudible - FRAME);
    expect(r.endSample).toBeLessThan(clip.length); // แต่ยังตัดความเงียบท้ายจริงทิ้ง

    // ถ้าไม่มีเกณฑ์ปล่อย (releaseRatio = 1) จะตัดท้ายคำทิ้งเร็วกว่า แสดงว่าเกณฑ์ปล่อยคือสิ่งที่ช่วยไว้
    const strict = trimSilence(clip, { ...O, padHeadMs: 0, padTailMs: 0, releaseRatio: 1 });
    expect(r.endSample).toBeGreaterThan(strict.endSample);
  });

  it('ท้ายคำเบาลงเรื่อยๆ ด้วยค่าเริ่มต้นจาก config ก็ยังไม่ถูกตัด', () => {
    const bed = (s: number, seed: number) => noise(s, 0.01, seed);
    const clip = concat(bed(0.5, 1), tone(0.5, 0.3), fadeOut(1, 0.3), bed(0.8, 2));
    const r = trimSilence(clip);
    const releaseAmp = r.stats.thresholdRms * VAD.releaseRatio * Math.SQRT2;
    const lastAudible = sec(1) + sec(1) * (1 - releaseAmp / 0.3);
    expect(r.endSample).toBeGreaterThanOrEqual(lastAudible - FRAME);
  });
});
