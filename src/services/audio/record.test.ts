import { describe, expect, it } from 'vitest';
import { AudioRecorder, MAX_RECORD_MS, pickMimeType } from './record';

describe('pickMimeType', () => {
  it('Chrome/Edge: เลือก webm+opus ก่อน', () => {
    expect(pickMimeType(() => true)).toBe('audio/webm;codecs=opus');
  });
  it('Safari: ตกไป mp4', () => {
    expect(pickMimeType((t) => t === 'audio/mp4')).toBe('audio/mp4');
  });
  it('ไม่รองรับสักแบบ → undefined ให้เบราว์เซอร์เลือกเอง', () => {
    expect(pickMimeType(() => false)).toBeUndefined();
  });
});

describe('MAX_RECORD_MS', () => {
  it('จำกัด 15 วินาทีตาม docs/05', () => {
    expect(MAX_RECORD_MS).toBe(15_000);
  });
});

/** แทนที่ตัวแปร global ชั่วคราว (navigator/MediaRecorder ไม่มีใน Node) คืนฟังก์ชันคืนค่าเดิม */
function stubGlobals(values: Record<string, unknown>): () => void {
  const saved = Object.keys(values).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)] as const);
  for (const [k, v] of Object.entries(values)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => {
    for (const [k, d] of saved) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete (globalThis as Record<string, unknown>)[k];
    }
  };
}

describe('AudioRecorder: dispose ระหว่างรอสิทธิ์ไมค์', () => {
  it('ปล่อยไมค์ทันทีเมื่อได้ stream มา และไม่เริ่มอัด (ไม่ปล่อยให้อัดต่อหลังออกจากหน้า)', async () => {
    let resolveStream: (s: MediaStream) => void = () => {};
    let stopped = 0;
    let recordersCreated = 0;
    const stream = { getTracks: () => [{ stop: () => void stopped++ }] } as unknown as MediaStream;
    const restore = stubGlobals({
      navigator: { mediaDevices: { getUserMedia: () => new Promise<MediaStream>((r) => (resolveStream = r)) } },
      MediaRecorder: class {
        static isTypeSupported = () => true;
        constructor() {
          recordersCreated++;
        }
      },
    });
    try {
      const rec = new AudioRecorder();
      const started = rec.start();
      rec.dispose(); // ผู้ใช้ออกจากหน้าระหว่างที่กล่องขอสิทธิ์ยังเปิดอยู่
      resolveStream(stream);
      await expect(started).rejects.toThrow('ยกเลิก');
      expect(stopped).toBe(1);
      expect(recordersCreated).toBe(0);
      expect(rec.isRecording).toBe(false);
    } finally {
      restore();
    }
  });

  it('เรียก start() ซ้อนกัน อันเก่าถูกยกเลิกและปล่อยไมค์ อันใหม่ใช้งานต่อได้', async () => {
    const resolvers: ((s: MediaStream) => void)[] = [];
    const stoppedStreams: number[] = [];
    const mk = (id: number) => ({ getTracks: () => [{ stop: () => void stoppedStreams.push(id) }] }) as unknown as MediaStream;
    let created = 0;
    const restore = stubGlobals({
      navigator: { mediaDevices: { getUserMedia: () => new Promise<MediaStream>((r) => resolvers.push(r)) } },
      MediaRecorder: class {
        static isTypeSupported = () => true;
        state = 'inactive';
        constructor() {
          created++;
        }
        start() {
          this.state = 'recording';
        }
        stop() {
          this.state = 'inactive';
        }
      },
    });
    try {
      const rec = new AudioRecorder();
      const first = rec.start();
      const second = rec.start();
      resolvers[0]!(mk(1));
      resolvers[1]!(mk(2));
      await expect(first).rejects.toThrow('ยกเลิก');
      await second;
      expect(stoppedStreams).toEqual([1]);
      expect(created).toBe(1);
      expect(rec.isRecording).toBe(true);
      rec.dispose();
    } finally {
      restore();
    }
  });
});
