import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BoonpermDB, recordWeakSpots, saveStageResult } from './db';

describe('saveStageResult', () => {
  it('เก็บเฉพาะค่าที่ดีที่สุด', async () => {
    const d = new BoonpermDB('test-' + Math.random());
    await saveStageResult(d, 's1', 2, 82);
    await saveStageResult(d, 's1', 1, 71);
    const row = await d.stages.get('s1');
    expect(row?.bestStars).toBe(2);
    expect(row?.bestScore).toBe(82);
  });
});

describe('recordWeakSpots', () => {
  it('สร้างแถวใหม่ misses=1 และบวกเพิ่มเมื่อซ้ำ พร้อมอัปเดต lastSeen', async () => {
    const d = new BoonpermDB('test-' + Math.random());
    await recordWeakSpots(d, ['word:think', 'phoneme:θ'], 1000);
    await recordWeakSpots(d, ['word:think'], 2000);
    expect(await d.weakSpots.get('word:think')).toEqual({ key: 'word:think', misses: 2, lastSeen: 2000 });
    expect(await d.weakSpots.get('phoneme:θ')).toEqual({ key: 'phoneme:θ', misses: 1, lastSeen: 1000 });
  });

  it('คีย์ซ้ำในการเรียกเดียวนับครั้งเดียว', async () => {
    const d = new BoonpermDB('test-' + Math.random());
    await recordWeakSpots(d, ['word:need', 'word:need']);
    expect((await d.weakSpots.get('word:need'))?.misses).toBe(1);
  });

  it('ไม่มีคีย์ → ไม่ทำอะไร', async () => {
    const d = new BoonpermDB('test-' + Math.random());
    await recordWeakSpots(d, []);
    expect(await d.weakSpots.count()).toBe(0);
  });
});
