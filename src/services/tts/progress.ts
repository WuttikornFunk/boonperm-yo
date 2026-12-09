import type { TtsProgress } from './types';

/** รูปแบบ event ที่ transformers.js ส่งมาตอนโหลดไฟล์โมเดล (เฉพาะฟิลด์ที่ใช้) */
export interface HubProgressEvent {
  status: string;
  file?: string;
  name?: string;
  loaded?: number;
  total?: number;
}

/**
 * รวมความคืบหน้าของหลายไฟล์ให้เป็นเปอร์เซ็นต์เดียว
 * ใช้ผลรวม loaded / ผลรวม total ของไฟล์ที่เห็นแล้ว
 */
export function createProgressAggregator() {
  const files = new Map<string, { loaded: number; total: number }>();
  let ready = false;

  return function update(ev: HubProgressEvent): TtsProgress {
    const key = ev.file ?? ev.name;
    if (key) {
      const prev = files.get(key) ?? { loaded: 0, total: 0 };
      if (ev.status === 'progress' && typeof ev.loaded === 'number' && typeof ev.total === 'number') {
        files.set(key, { loaded: ev.loaded, total: ev.total });
      } else if (ev.status === 'done') {
        files.set(key, { loaded: prev.total, total: prev.total });
      } else if (!files.has(key)) {
        files.set(key, prev);
      }
    }
    if (ev.status === 'ready') ready = true;

    let loaded = 0;
    let total = 0;
    for (const f of files.values()) {
      loaded += f.loaded;
      total += f.total;
    }
    const pct = ready ? 100 : total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
    const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
    const label = ready ? 'พร้อมใช้งาน' : total > 0 ? `กำลังโหลดโมเดล ${mb(loaded)} / ${mb(total)} MB` : 'กำลังเตรียมโมเดล…';
    return { pct, label };
  };
}
