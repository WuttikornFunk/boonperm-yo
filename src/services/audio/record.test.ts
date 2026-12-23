import { describe, expect, it } from 'vitest';
import { AudioRecorder, MAX_RECORD_MS, pickMimeType, readMicSettings } from './record';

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

describe('readMicSettings', () => {
  const streamOf = (settings: unknown) =>
    ({ getAudioTracks: () => [{ getSettings: () => settings }] }) as unknown as MediaStream;

  it('อ่านเฉพาะ autoGainControl / echoCancellation / noiseSuppression (ไม่เอา deviceId หรือค่าอื่น)', () => {
    const s = readMicSettings(
      streamOf({ autoGainControl: true, echoCancellation: true, noiseSuppression: false, deviceId: 'abc', sampleRate: 48000 }),
    );
    expect(s).toEqual({ autoGainControl: true, echoCancellation: true, noiseSuppression: false });
  });

  it('ค่าที่เบราว์เซอร์ไม่รายงานจะไม่ถูกใส่ในผล', () => {
    expect(readMicSettings(streamOf({ noiseSuppression: true }))).toEqual({ noiseSuppression: true });
  });

  it('ไม่มี track / ไม่มี getSettings / ไม่มี getAudioTracks → undefined', () => {
    expect(readMicSettings({ getAudioTracks: () => [] } as unknown as MediaStream)).toBeUndefined();
    expect(readMicSettings({ getAudioTracks: () => [{}] } as unknown as MediaStream)).toBeUndefined();
    expect(readMicSettings({} as unknown as MediaStream)).toBeUndefined();
  });

  it('getSettings โยน error → undefined (การอ่านค่าไม่ทำให้การอัดล้ม)', () => {
    const s = { getAudioTracks: () => [{ getSettings: () => { throw new Error('boom'); } }] } as unknown as MediaStream;
    expect(readMicSettings(s)).toBeUndefined();
  });
});

describe('AudioRecorder: ค่าการตั้งค่าไมค์ที่เบราว์เซอร์ใช้จริง', () => {
  /** จำลองไมค์ + MediaRecorder + การถอดรหัสเสียง 1 วินาทีที่ 16 kHz พอให้ start()/stop() ทำงานครบใน Node */
  function recordingEnv(track: object, constraintsSeen: unknown[] = [], withAudioTracks = true) {
    const stream = { getTracks: () => [track], ...(withAudioTracks && { getAudioTracks: () => [track] }) } as unknown as MediaStream;
    return stubGlobals({
      navigator: {
        mediaDevices: {
          getUserMedia: async (c: unknown) => {
            constraintsSeen.push(c);
            return stream;
          },
        },
      },
      MediaRecorder: class {
        static isTypeSupported = () => true;
        state = 'inactive';
        mimeType = 'audio/webm';
        ondataavailable: unknown = null;
        onstop: (() => void) | null = null;
        start() {
          this.state = 'recording';
        }
        stop() {
          this.state = 'inactive';
          queueMicrotask(() => this.onstop?.());
        }
      },
      AudioContext: class {
        decodeAudioData = async () => ({ length: 16_000, sampleRate: 16_000, duration: 1, numberOfChannels: 1 });
        close = async () => {};
      },
      OfflineAudioContext: class {
        destination = {};
        createBufferSource() {
          return { buffer: null, connect() {}, start() {} };
        }
        startRendering = async () => ({ getChannelData: () => new Float32Array(16_000).fill(0.1) });
      },
    });
  }

  it('stop() คืนค่าที่อ่านไว้ก่อนหยุด track (หลังหยุดแล้วเบราว์เซอร์อาจคืนค่าว่าง)', async () => {
    let stopped = false;
    const track = {
      stop: () => {
        stopped = true;
      },
      getSettings: () => (stopped ? {} : { autoGainControl: true, echoCancellation: true, noiseSuppression: false, deviceId: 'x' }),
    };
    const restore = recordingEnv(track);
    try {
      const rec = new AudioRecorder();
      await rec.start();
      const r = await rec.stop();
      expect(stopped).toBe(true);
      expect(r.micSettings).toEqual({ autoGainControl: true, echoCancellation: true, noiseSuppression: false });
      expect(r.audio).toHaveLength(16_000);
    } finally {
      restore();
    }
  });

  it('ขอค่าจากไมค์เหมือนเดิม: ไม่ใส่ autoGainControl (อ่านค่าอย่างเดียว ไม่เปลี่ยนค่าที่ขอ)', async () => {
    const seen: unknown[] = [];
    const restore = recordingEnv({ stop() {}, getSettings: () => ({}) }, seen);
    try {
      const rec = new AudioRecorder();
      await rec.start();
      await rec.stop();
      expect(seen).toEqual([{ audio: { echoCancellation: true, noiseSuppression: true } }]);
    } finally {
      restore();
    }
  });

  it('stream ที่ไม่มี getAudioTracks: ยังอัดและ stop ได้ และไม่มีฟิลด์ micSettings (Lab pages ไม่พัง)', async () => {
    const restore = recordingEnv({ stop() {} }, [], false);
    try {
      const rec = new AudioRecorder();
      await rec.start();
      const r = await rec.stop();
      expect('micSettings' in r).toBe(false);
      expect(r.durationSec).toBe(1);
    } finally {
      restore();
    }
  });
});
