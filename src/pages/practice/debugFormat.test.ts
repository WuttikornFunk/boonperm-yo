import { describe, expect, it } from 'vitest';
import type { TrimReport } from '@/services/scoring/local/scorer';
import {
  describeAudioLength,
  formatRatio,
  formatRms,
  inferenceRatio,
  micSettingsLabel,
  timingsFromAttempt,
  trimmedEdgesMs,
  trimmedSecOf,
  vadStatusLabel,
} from './debugFormat';

/** เสียง 2.5 วินาที (40,000 sample) ตัดเหลือ [14,400, 28,000) = 0.85 วินาที */
const trim = (over: Partial<TrimReport> = {}): TrimReport => ({
  enabled: true,
  speechFound: true,
  originalSamples: 40_000,
  trimmedSamples: 13_600,
  startSample: 14_400,
  endSample: 28_000,
  trimMs: 1.2,
  stats: { frames: 125, noiseFloorRms: 0.00123, peakRms: 0.2121, thresholdRms: 0.005 },
  ...over,
});
const disabled = trim({
  enabled: false,
  trimmedSamples: 40_000,
  startSample: 0,
  endSample: 40_000,
  trimMs: 0,
  stats: { frames: 0, noiseFloorRms: 0, peakRms: 0, thresholdRms: 0 },
});
const noSpeech = trim({ speechFound: false, trimmedSamples: 0, startSample: 0, endSample: 0 });

describe('trimmedSecOf / trimmedEdgesMs', () => {
  it('ความยาวหลังตัดเป็นวินาที (16 kHz)', () => {
    expect(trimmedSecOf(trim())).toBeCloseTo(0.85, 6);
    expect(trimmedSecOf(noSpeech)).toBe(0);
  });

  it('ตัดออกที่หัว/ท้ายกี่ ms จาก startSample/endSample', () => {
    expect(trimmedEdgesMs(trim())).toEqual({ headMs: 900, tailMs: 750 });
  });

  it('ไม่ได้ตัด (VAD ปิด) → 0 ทั้งสองด้าน', () => {
    expect(trimmedEdgesMs(disabled)).toEqual({ headMs: 0, tailMs: 0 });
  });

  it('ไม่พบเสียงพูด → null (ไม่มีขอบให้พูดถึง)', () => {
    expect(trimmedEdgesMs(noSpeech)).toBeNull();
  });
});

describe('inferenceRatio / formatRatio: inference ต่อความยาวเสียงหลังตัด', () => {
  it('3,870.6 ms ต่อเสียง 2.64 วินาที ≈ 1.47 เท่า', () => {
    expect(inferenceRatio(3870.6, 2.64)).toBeCloseTo(1.466, 2);
    expect(formatRatio(inferenceRatio(3870.6, 2.64))).toBe('1.47 เท่า');
  });

  it('ไม่ส่งโมเดล (inference 0 และความยาว 0) → null ไม่ใช่ NaN/Infinity', () => {
    expect(inferenceRatio(0, 0)).toBeNull();
    expect(inferenceRatio(100, 0)).toBeNull();
    expect(inferenceRatio(0, 2)).toBeNull();
    expect(inferenceRatio(Number.NaN, 2)).toBeNull();
    expect(inferenceRatio(100, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('formatRatio: null → ขีด', () => {
    expect(formatRatio(null)).toBe('—');
  });
});

describe('formatRms', () => {
  it('ทศนิยม 4 ตำแหน่ง', () => {
    expect(formatRms(0.0012345)).toBe('0.0012');
    expect(formatRms(0.2121)).toBe('0.2121');
    expect(formatRms(0)).toBe('0.0000');
  });
});

describe('describeAudioLength', () => {
  it('ตัดแล้ว: ดิบ → หลังตัด พร้อมตัดหัว/ท้ายกี่ ms', () => {
    expect(describeAudioLength(2.5, trim())).toBe('2.50 s → 0.85 s (ตัดหัว 900 ms, ท้าย 750 ms)');
  });

  it('ไม่พบเสียงพูด: บอกชัดว่าไม่ส่งโมเดล', () => {
    expect(describeAudioLength(2.5, noSpeech)).toBe('2.50 s → 0.00 s (ไม่พบเสียงพูด ไม่ส่งโมเดล)');
  });

  it('VAD ปิด: ไม่ตัด', () => {
    expect(describeAudioLength(2.5, disabled)).toBe('2.50 s (VAD ปิด ไม่ตัด)');
  });

  it('ยังไม่มีข้อมูล → ขีด', () => {
    expect(describeAudioLength(undefined, undefined)).toBe('—');
    expect(describeAudioLength(2.5, undefined)).toBe('2.50 s');
  });
});

describe('vadStatusLabel', () => {
  it('แต่ละสถานะ', () => {
    expect(vadStatusLabel(undefined)).toBe('—');
    expect(vadStatusLabel(disabled)).toBe('ปิด');
    expect(vadStatusLabel(trim())).toBe('เปิด');
    expect(vadStatusLabel(noSpeech)).toBe('เปิด · ไม่พบเสียงพูด ไม่ส่งโมเดล');
  });
});

describe('micSettingsLabel', () => {
  it('ไม่มีข้อมูล → "ไม่ทราบ"', () => {
    expect(micSettingsLabel(undefined)).toBe('ไม่ทราบ');
    expect(micSettingsLabel({})).toBe('ไม่ทราบ');
  });

  it('ครบทุกค่า', () => {
    expect(micSettingsLabel({ autoGainControl: true, echoCancellation: true, noiseSuppression: false })).toBe(
      'autoGainControl: เปิด · echoCancellation: เปิด · noiseSuppression: ปิด',
    );
  });

  it('บางค่าที่เบราว์เซอร์ไม่รายงานบอกว่าไม่ทราบเฉพาะค่านั้น', () => {
    expect(micSettingsLabel({ autoGainControl: false })).toBe(
      'autoGainControl: ปิด · echoCancellation: ไม่ทราบ · noiseSuppression: ไม่ทราบ',
    );
  });
});

describe('timingsFromAttempt: ตัวเลขของแผงดีบักจากผลหนึ่งครั้ง', () => {
  const mic = { autoGainControl: true, echoCancellation: true, noiseSuppression: true };

  it('audioSec (ที่ใช้คิด inference ต่อความยาว) คือความยาวหลังตัด ส่วนความยาวดิบเก็บไว้เทียบใน rawSec', () => {
    const t = timingsFromAttempt({
      result: { inferenceMs: 3870.6, heard: 'nidkɔl', trim: trim() },
      rec: { durationSec: 2.5, micSettings: mic },
      totalMs: 3900,
    });
    expect(t.rawSec).toBe(2.5);
    expect(t.audioSec).toBeCloseTo(0.85, 6);
    expect(t.inferenceMs).toBe(3870.6);
    expect(t.heard).toBe('nidkɔl');
    expect(t.trim).toEqual(trim());
    expect(t.micSettings).toEqual(mic);
  });

  it('assessMs = เวลารวม − inference − เวลาตัด (ไม่นับเวลาตัดซ้ำสองที่) และไม่ติดลบ', () => {
    const t = timingsFromAttempt({
      result: { inferenceMs: 3870.6, heard: '', trim: trim({ trimMs: 1.2 }) },
      rec: { durationSec: 2.5 },
      totalMs: 3900,
    });
    expect(t.assessMs).toBeCloseTo(3900 - 3870.6 - 1.2, 6);
    const negative = timingsFromAttempt({
      result: { inferenceMs: 3870.6, heard: '', trim: trim({ trimMs: 1.2 }) },
      rec: { durationSec: 2.5 },
      totalMs: 100,
    });
    expect(negative.assessMs).toBe(0);
  });

  it('ไม่ส่งโมเดล (ไม่พบเสียงพูด): audioSec = 0 ทุกตัวเลขจำกัด และอัตราส่วนเป็น null ไม่หารด้วยศูนย์', () => {
    const t = timingsFromAttempt({
      result: { inferenceMs: 0, heard: '', trim: noSpeech },
      rec: { durationSec: 2.5 },
      totalMs: 5,
    });
    expect(t.audioSec).toBe(0);
    expect(t.rawSec).toBe(2.5);
    for (const v of [t.audioSec, t.rawSec, t.inferenceMs, t.assessMs]) expect(Number.isFinite(v)).toBe(true);
    expect(inferenceRatio(t.inferenceMs ?? 0, t.audioSec ?? 0)).toBeNull();
  });

  it('VAD ปิด: audioSec เท่าความยาวดิบ', () => {
    const t = timingsFromAttempt({
      result: { inferenceMs: 3000, heard: 'x', trim: disabled },
      rec: { durationSec: 2.5 },
      totalMs: 3010,
    });
    expect(t.audioSec).toBeCloseTo(2.5, 6);
  });

  it('ไม่มีค่าการตั้งค่าไมค์ → micSettings เป็น undefined (ไม่ค้างค่าจากครั้งก่อน)', () => {
    const t = timingsFromAttempt({
      result: { inferenceMs: 1, heard: '', trim: trim() },
      rec: { durationSec: 1 },
      totalMs: 2,
    });
    expect(t.micSettings).toBeUndefined();
    expect('micSettings' in t).toBe(true);
  });
});
