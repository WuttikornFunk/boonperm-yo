import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BoonpermDB, saveStageResult } from './db';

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
