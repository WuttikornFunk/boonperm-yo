import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { World, findDuplicateIds } from '../src/content/schema.ts';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.json') && name.startsWith('w') ? [p] : [];
  });
}

const files = walk('content');
const ids = new Set<string>();
let errors = 0;

for (const f of files) {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) {
    console.error(`✗ ${f}: JSON ไม่ถูกต้อง (${(e as Error).message})`);
    errors++;
    continue;
  }
  const parsed = World.safeParse(raw);
  if (!parsed.success) {
    console.error(`✗ ${f}`);
    for (const i of parsed.error.issues) console.error(`   - ${i.path.join('.')}: ${i.message}`);
    errors++;
    continue;
  }
  const w = parsed.data;
  if (ids.has(w.id)) { console.error(`✗ ${f}: world id ซ้ำ ${w.id}`); errors++; }
  ids.add(w.id);
  for (const d of findDuplicateIds(w)) { console.error(`✗ ${f}: id ซ้ำ ${d}`); errors++; }
  console.log(`✓ ${f}`);
}

for (const f of files) {
  const w = World.safeParse(JSON.parse(readFileSync(f, 'utf8')));
  if (w.success) for (const r of w.data.unlock.requires) if (!ids.has(r)) { console.error(`✗ ${f}: requires ไม่พบโลก ${r}`); errors++; }
}

if (errors) { console.error(`\nพบ ${errors} ปัญหา`); process.exit(1); }
console.log(`\nผ่านทั้งหมด ${files.length} ไฟล์`);
