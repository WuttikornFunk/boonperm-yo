import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { arpabetToModel } from '../src/services/scoring/arpabet.ts';
import { parseCmudict } from '../src/services/scoring/cmudict.ts';

const SRC = 'scripts/data/cmudict.dict';
const OUT = 'public/data/cmudict.json';

const lexicon = parseCmudict(readFileSync(SRC, 'utf8'));

// ทุกรหัสในพจนานุกรมต้องมีในตาราง ARPAbet→โมเดล ไม่งั้น build ล้มเลย (ดีกว่าให้คะแนนผิดเงียบๆ)
const badCodes = new Map<string, string>();
for (const [word, prons] of Object.entries(lexicon)) {
  for (const pron of prons) {
    for (const code of pron.split(' ')) {
      try {
        arpabetToModel(code);
      } catch {
        if (!badCodes.has(code)) badCodes.set(code, word);
      }
    }
  }
}
if (badCodes.size > 0) {
  for (const [code, word] of badCodes) console.error(`✗ รหัสที่ไม่รู้จัก "${code}" (เช่นในคำ "${word}")`);
  process.exit(1);
}

// เรียงคำเพื่อให้ผลลัพธ์เหมือนเดิมทุกครั้ง (diff อ่านง่าย)
const sorted = Object.fromEntries(Object.entries(lexicon).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(sorted), 'utf8');

const words = Object.keys(sorted).length;
const prons = Object.values(sorted).reduce((n, p) => n + p.length, 0);
console.log(`✓ ${OUT}: ${words} คำ, ${prons} คำอ่าน, ${(statSync(OUT).size / 1024 / 1024).toFixed(2)} MB`);
