import { describe, expect, it } from 'vitest';
import { peakLevel, resampledLength } from './resample';

describe('resampledLength', () => {
  it('ความถี่ที่พบบ่อย → 16 kHz ได้ 16000 sample ต่อวินาที', () => {
    expect(resampledLength(48_000, 48_000)).toBe(16_000);
    expect(resampledLength(44_100, 44_100)).toBe(16_000);
    expect(resampledLength(16_000, 16_000)).toBe(16_000);
  });

  it('ตัวหารไม่ลงตัวปัดขึ้น', () => {
    expect(resampledLength(1_000, 48_000)).toBe(334); // 333.33…
    expect(resampledLength(441, 44_100)).toBe(160);
  });

  it('ไม่เกินหนึ่ง sample จากความคลาดเคลื่อนทศนิยม (0.1 วินาที)', () => {
    expect(resampledLength(4_410, 44_100)).toBe(1_600);
    expect(resampledLength(4_800, 48_000)).toBe(1_600);
  });

  it('เสียงยาวสุด 15 วินาที', () => {
    expect(resampledLength(48_000 * 15, 48_000)).toBe(240_000);
    expect(resampledLength(44_100 * 15, 44_100)).toBe(240_000);
  });

  it('รองรับ targetRate อื่น และอินพุตว่าง', () => {
    expect(resampledLength(48_000, 48_000, 24_000)).toBe(24_000);
    expect(resampledLength(0, 48_000)).toBe(0);
    expect(resampledLength(100, 0)).toBe(0);
  });
});

describe('peakLevel', () => {
  it('คืนค่าแอมพลิจูดสูงสุดแบบสัมบูรณ์', () => {
    expect(peakLevel(new Float32Array([0, 0.25, -0.5, 0.1]))).toBeCloseTo(0.5);
  });
  it('เงียบสนิท = 0', () => {
    expect(peakLevel(new Float32Array(100))).toBe(0);
    expect(peakLevel(new Float32Array(0))).toBe(0);
  });
});
