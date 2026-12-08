import { z } from 'zod';

const Item = z.object({ id: z.string(), text: z.string().optional(), th: z.string().optional() }).passthrough();

export const Step = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('listen-match'),
    items: z.array(z.object({ id: z.string(), pair: z.tuple([z.string(), z.string()]), answer: z.string() })),
  }),
  z.object({ type: z.literal('word-drill'), passScore: z.number(), items: z.array(Item) }),
  z.object({ type: z.literal('shadow'), passScore: z.number(), voice: z.string().optional(), items: z.array(Item) }),
  z.object({ type: z.literal('dub-boss'), engine: z.enum(['local', 'azure']), passScore: z.number(), scene: z.any() }),
  z.object({ type: z.literal('quiz'), items: z.array(z.any()) }),
  z.object({ type: z.literal('roleplay'), scenario: z.any() }),
]);

export const Stage = z.object({
  id: z.string(),
  title: z.string(),
  isBoss: z.boolean().optional(),
  focusPhonemes: z.array(z.string()).optional(),
  tip: z.string().optional(),
  steps: z.array(Step),
});

export const World = z.object({
  id: z.string(),
  track: z.string(),
  title: z.string(),
  titleEn: z.string().optional(),
  order: z.number(),
  unlock: z.object({ requires: z.array(z.string()) }),
  rewardRank: z.string().optional(),
  stages: z.array(Stage),
});

export type World = z.infer<typeof World>;
export type Stage = z.infer<typeof Stage>;
export type Step = z.infer<typeof Step>;

/** ตรวจว่า id ของ stage/step item ไม่ซ้ำกันทั้งโลก (ใช้ใน validate-content) */
export function findDuplicateIds(world: World): string[] {
  const seen = new Set<string>();
  const dup: string[] = [];
  const add = (id: string) => (seen.has(id) ? dup.push(id) : seen.add(id));
  for (const stage of world.stages) {
    add(stage.id);
    for (const step of stage.steps) {
      if ('items' in step) for (const it of step.items as { id?: string }[]) if (it.id) add(`${stage.id}:${it.id}`);
    }
  }
  return dup;
}
