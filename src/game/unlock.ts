import type { World } from '@/content/schema';

/** stage ไหนผ่านแล้วบ้าง: stageId → ดาวที่ดีที่สุด */
export type Progress = Record<string, number>;

import { isPassed } from './stars';

/** ด่านแรกของโลกเปิดเสมอ ด่านถัดไปเปิดเมื่อด่านก่อนหน้าผ่าน */
export function isStageUnlocked(world: World, stageIndex: number, progress: Progress): boolean {
  if (stageIndex === 0) return true;
  const prev = world.stages[stageIndex - 1];
  return isPassed(progress[prev.id] ?? 0);
}

/** โลกเปิดเมื่อโลกที่ต้องผ่านก่อน (requires) ผ่านครบทุกด่าน */
export function isWorldUnlocked(world: World, all: World[], progress: Progress): boolean {
  return world.unlock.requires.every((id) => {
    const req = all.find((w) => w.id === id);
    return !!req && req.stages.every((s) => isPassed(progress[s.id] ?? 0));
  });
}
