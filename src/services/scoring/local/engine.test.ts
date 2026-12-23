import { afterEach, describe, expect, it } from 'vitest';
import type { PhonemeRecognizer, PhonemeResult } from '../phonemeTypes';
import { getScoringEngine, resetScoringEngineForTests } from './engine';
import type { ScoringEngineDeps } from './engine';

class FakeRecognizer implements PhonemeRecognizer {
  readonly name = 'fake';
  ready = false;
  loads = 0;
  failLoad = false;
  gate: Promise<void> | null = null;
  isReady(): boolean {
    return this.ready;
  }
  async load(opts?: { onProgress?: (p: { pct: number; label: string }) => void }): Promise<void> {
    this.loads++;
    opts?.onProgress?.({ pct: 50, label: 'ครึ่งทาง' });
    if (this.gate) await this.gate;
    if (this.failLoad) {
      this.failLoad = false;
      throw new Error('model download failed');
    }
    opts?.onProgress?.({ pct: 100, label: 'โหลดโมเดลแล้ว' });
    this.ready = true;
  }
  async recognize(): Promise<PhonemeResult> {
    return { text: 'nid', inferenceMs: 1 };
  }
}

/** dependency ปลอมทั้งหมด: นับจำนวนครั้งที่สร้าง recognizer และดึงพจนานุกรม */
function fakeDeps() {
  const rec = new FakeRecognizer();
  const counts = { created: 0, fetches: 0 };
  let clock = 0;
  const deps: ScoringEngineDeps = {
    createRecognizer: () => {
      counts.created++;
      return rec;
    },
    fetch: async () => {
      counts.fetches++;
      return new Response(JSON.stringify({ need: ['N IY1 D'] }));
    },
    now: () => (clock += 1000),
  };
  return { rec, counts, deps };
}

function gated(rec: FakeRecognizer): () => void {
  let release: () => void = () => {};
  rec.gate = new Promise<void>((r) => {
    release = r;
  });
  return release;
}

afterEach(() => {
  resetScoringEngineForTests();
});

describe('getScoringEngine', () => {
  it('เรียกซ้ำได้ตัวเดิม (หนึ่งตัวต่อแท็บ) และสร้าง recognizer ครั้งเดียว', () => {
    const { deps, counts } = fakeDeps();
    const a = getScoringEngine(deps);
    const b = getScoringEngine();
    expect(b).toBe(a);
    expect(b.scorer).toBe(a.scorer);
    expect(counts.created).toBe(1);
  });

  it('ยังไม่กดโหลด → ไม่เรียก load และไม่ดึงพจนานุกรม', () => {
    const { deps, rec, counts } = fakeDeps();
    const e = getScoringEngine(deps);
    expect(rec.loads).toBe(0);
    expect(counts.fetches).toBe(0);
    expect(e.isReady()).toBe(false);
    expect(e.isLoading()).toBe(false);
  });

  it('โหลดพร้อมกันสองครั้ง → ดาวน์โหลดโมเดลและพจนานุกรมครั้งเดียว', async () => {
    const { deps, rec, counts } = fakeDeps();
    const e = getScoringEngine(deps);
    await Promise.all([e.load(), e.load()]);
    await e.load();
    expect(rec.loads).toBe(1);
    expect(counts.fetches).toBe(1);
    expect(e.isReady()).toBe(true);
  });

  it('สถานะ isLoading เป็นจริงระหว่างโหลด และเป็นเท็จเมื่อเสร็จ', async () => {
    const { deps, rec } = fakeDeps();
    const release = gated(rec);
    const e = getScoringEngine(deps);
    const p = e.load();
    expect(e.isLoading()).toBe(true);
    release();
    await p;
    expect(e.isLoading()).toBe(false);
    expect(e.isReady()).toBe(true);
  });

  it('ผู้ฟังที่เข้ามากลางทาง (เช่น กลับเข้าหน้าฝึกระหว่างโหลด) ได้ความคืบหน้า รวมที่เกิดไปแล้ว', async () => {
    const { deps, rec } = fakeDeps();
    const release = gated(rec);
    const e = getScoringEngine(deps);
    const first = e.load();
    const late: string[] = [];
    const second = getScoringEngine().load({ onProgress: (p) => late.push(p.label) });
    release();
    await Promise.all([first, second]);
    expect(late).toEqual(['ครึ่งทาง', 'โหลดโมเดลแล้ว']);
    expect(rec.loads).toBe(1);
  });

  it('โหลดล้มเหลว → load ล้ม ไม่ค้างสถานะกำลังโหลด และกดลองใหม่ได้', async () => {
    const { deps, rec } = fakeDeps();
    rec.failLoad = true;
    const e = getScoringEngine(deps);
    await expect(e.load()).rejects.toThrow('model download failed');
    expect(e.isLoading()).toBe(false);
    expect(e.isReady()).toBe(false);
    await e.load();
    expect(e.isReady()).toBe(true);
    expect(rec.loads).toBe(2);
  });

  it('ผู้ฟังที่เข้ามากลางทางได้รับข้อผิดพลาดเดียวกันเมื่อโหลดล้มเหลว', async () => {
    const { deps, rec } = fakeDeps();
    rec.failLoad = true;
    const release = gated(rec);
    const e = getScoringEngine(deps);
    const first = e.load();
    const second = e.load({ onProgress: () => {} });
    release();
    await expect(first).rejects.toThrow('model download failed');
    await expect(second).rejects.toThrow('model download failed');
  });

  it('เก็บเวลาโหลดโมเดลและเวลาโหลดพจนานุกรมไว้ใน engine (หน้าฝึกที่เปิดใหม่อ่านได้)', async () => {
    const { deps } = fakeDeps();
    const e = getScoringEngine(deps);
    expect(e.modelLoadSec).toBeUndefined();
    await e.load();
    expect(e.modelLoadSec).toBe(1);
    expect(e.lexTimings.fetchMs).not.toBeNull();
    expect(e.lexTimings.parseMs).not.toBeNull();
  });

  it('load ซ้ำเมื่อพร้อมแล้วไม่เขียนทับเวลาโหลดโมเดล', async () => {
    const { deps } = fakeDeps();
    const e = getScoringEngine(deps);
    await e.load();
    await e.load();
    expect(e.modelLoadSec).toBe(1);
  });
});
