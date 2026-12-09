import { describe, expect, it } from 'vitest';
import { createProgressAggregator } from './progress';
import { audioDurationSec, realTimeFactor } from './metrics';

describe('createProgressAggregator', () => {
  it('เริ่มที่ 0 เมื่อยังไม่รู้ขนาดไฟล์', () => {
    const up = createProgressAggregator();
    expect(up({ status: 'initiate', file: 'model.onnx' }).pct).toBe(0);
  });

  it('รวมความคืบหน้าหลายไฟล์', () => {
    const up = createProgressAggregator();
    up({ status: 'progress', file: 'a', loaded: 50, total: 100 });
    const r = up({ status: 'progress', file: 'b', loaded: 150, total: 300 });
    expect(r.pct).toBe(50); // (50+150)/(100+300)
  });

  it('ไฟล์ที่ done นับเต็ม', () => {
    const up = createProgressAggregator();
    up({ status: 'progress', file: 'a', loaded: 10, total: 100 });
    const r = up({ status: 'done', file: 'a' });
    expect(r.pct).toBe(99); // ยังไม่ ready จึงไม่เกิน 99
  });

  it('ready = 100', () => {
    const up = createProgressAggregator();
    up({ status: 'progress', file: 'a', loaded: 1, total: 100 });
    expect(up({ status: 'ready' }).pct).toBe(100);
  });
});

describe('metrics', () => {
  it('คำนวณความยาวเสียงและ RTF', () => {
    expect(audioDurationSec(24000, 24000)).toBe(1);
    expect(realTimeFactor(0.5, 2)).toBe(0.25);
    expect(realTimeFactor(1, 0)).toBe(Infinity);
  });
});
