import Dexie, { type Table } from 'dexie';

export interface Attempt {
  id?: number;
  itemId: string;
  stageId: string;
  text: string;
  engine: 'local' | 'azure' | 'webspeech';
  overall: number;
  createdAt: number;
}

export interface StageProgress {
  stageId: string;
  bestStars: number;
  bestScore: number;
  updatedAt: number;
}

export interface WeakSpot {
  key: string; // เช่น "word:think" หรือ "phoneme:θ"
  misses: number;
  lastSeen: number;
}

export interface Meta {
  key: string;
  value: unknown;
}

export class BoonpermDB extends Dexie {
  attempts!: Table<Attempt, number>;
  stages!: Table<StageProgress, string>;
  weakSpots!: Table<WeakSpot, string>;
  meta!: Table<Meta, string>;

  constructor(name = 'boonpermyo') {
    super(name);
    this.version(1).stores({
      attempts: '++id, itemId, stageId, createdAt',
      stages: 'stageId',
      weakSpots: 'key',
      meta: 'key',
    });
  }
}

export const db = new BoonpermDB();

/** บันทึกผลด่าน เก็บเฉพาะค่าที่ดีที่สุด */
export async function saveStageResult(d: BoonpermDB, stageId: string, stars: number, score: number) {
  const prev = await d.stages.get(stageId);
  await d.stages.put({
    stageId,
    bestStars: Math.max(prev?.bestStars ?? 0, stars),
    bestScore: Math.max(prev?.bestScore ?? 0, score),
    updatedAt: Date.now(),
  });
}

/** บวก misses ของจุดอ่อน (คีย์ เช่น "word:think", "phoneme:θ") คีย์ซ้ำในการเรียกเดียวนับครั้งเดียว */
export async function recordWeakSpots(d: BoonpermDB, keys: Iterable<string>, now = Date.now()) {
  const unique = [...new Set(keys)];
  if (unique.length === 0) return;
  await d.transaction('rw', d.weakSpots, async () => {
    const prev = await d.weakSpots.bulkGet(unique);
    await d.weakSpots.bulkPut(unique.map((key, i) => ({ key, misses: (prev[i]?.misses ?? 0) + 1, lastSeen: now })));
  });
}
