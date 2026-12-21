import { peakLevel, resampleTo16kMono, TARGET_SAMPLE_RATE } from './resample';

/** อัดได้ไม่เกินกี่ ms ต่อครั้ง (docs/05 §3) */
export const MAX_RECORD_MS = 15_000;

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

/** เลือกรูปแบบไฟล์ที่เบราว์เซอร์รองรับ (Chrome/Edge = webm, Safari = mp4) ไม่เจอให้เบราว์เซอร์เลือกเอง */
export function pickMimeType(isSupported: (type: string) => boolean): string | undefined {
  return MIME_CANDIDATES.find(isSupported);
}

/** ค่าการตั้งค่าไมค์ที่เบราว์เซอร์ใช้จริง (อ่านจาก track.getSettings()) ไว้ดูที่แผงดีบักเท่านั้น ไม่เปลี่ยนค่าที่ขอ */
export interface MicSettings {
  autoGainControl?: boolean;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
}

/**
 * อ่านค่าการตั้งค่าไมค์จริงของ track แรก (ต้องอ่านก่อนหยุด track) เอาเฉพาะค่า boolean สามตัวนี้ ไม่เอา deviceId ฯลฯ
 * เบราว์เซอร์ที่ไม่มี getSettings หรืออ่านแล้ว error → undefined (ไม่ทำให้การอัดล้ม)
 */
export function readMicSettings(stream: MediaStream): MicSettings | undefined {
  try {
    const s = stream.getAudioTracks?.()[0]?.getSettings?.();
    if (!s) return undefined;
    const out: MicSettings = {};
    if (typeof s.autoGainControl === 'boolean') out.autoGainControl = s.autoGainControl;
    if (typeof s.echoCancellation === 'boolean') out.echoCancellation = s.echoCancellation;
    if (typeof s.noiseSuppression === 'boolean') out.noiseSuppression = s.noiseSuppression;
    return out;
  } catch {
    return undefined;
  }
}

export interface RecordingResult {
  audio: Float32Array;
  sampleRate: number;
  durationSec: number;
  /** แอมพลิจูดสูงสุด 0–1 ถ้าต่ำมากแปลว่าไมค์ไม่ได้เสียง */
  peak: number;
  /** ค่าการตั้งค่าไมค์ที่เบราว์เซอร์ใช้จริง ไม่มีฟิลด์นี้ถ้าอ่านไม่ได้ */
  micSettings?: MicSettings;
}

export class AudioRecorder {
  private stream: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private result: Promise<RecordingResult> | null = null;
  private startedAt = 0;
  private micSettings: MicSettings | undefined;
  /** เพิ่มทุกครั้งที่ cleanup/dispose ใช้ตรวจว่า start() ที่รอสิทธิ์ไมค์อยู่ยังถูกต้องหรือถูกยกเลิกไปแล้ว */
  private epoch = 0;

  get isRecording(): boolean {
    return this.rec?.state === 'recording';
  }

  get elapsedMs(): number {
    return this.isRecording ? Date.now() - this.startedAt : 0;
  }

  /** ขอสิทธิ์ไมค์แล้วเริ่มอัด ครบ MAX_RECORD_MS จะหยุดเองแล้วเรียก onLimit (จากนั้นเรียก stop() เพื่อรับผล) */
  async start(opts: { onLimit?: () => void } = {}): Promise<void> {
    if (this.isRecording) throw new Error('กำลังอัดเสียงอยู่แล้ว');
    this.cleanup();
    const epoch = this.epoch;

    if (!navigator.mediaDevices?.getUserMedia) {
      const e = new Error('mediaDevices unavailable');
      e.name = 'SecurityError';
      throw e;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    if (epoch !== this.epoch) {
      // ถูก dispose (เช่น ผู้ใช้ออกจากหน้า) หรือเริ่มอัดใหม่ระหว่างที่รอสิทธิ์ไมค์ → ปล่อยไมค์ทันที ไม่เริ่มอัด
      stream.getTracks().forEach((t) => t.stop());
      throw Object.assign(new Error('การอัดเสียงถูกยกเลิก'), { name: 'AbortError' });
    }
    this.stream = stream;
    this.micSettings = readMicSettings(stream); // อ่านก่อนที่ track จะถูกหยุด (releaseStream)

    const mimeType = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined);
    this.rec = rec;
    this.chunks = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data);
    };
    rec.start();
    this.startedAt = Date.now();

    this.timer = setTimeout(() => {
      void this.stop().catch(() => {}); // ผลลัพธ์ยังรับได้จาก stop() ครั้งถัดไป (memoized)
      opts.onLimit?.();
    }, MAX_RECORD_MS);
  }

  /** หยุดอัด แล้วคืนเสียง 16 kHz mono (เรียกซ้ำได้ ได้ผลเดิม) */
  stop(): Promise<RecordingResult> {
    if (!this.rec) return Promise.reject(new Error('ยังไม่ได้เริ่มอัดเสียง'));
    this.result ??= this.finish(this.rec);
    return this.result;
  }

  /** ยกเลิกทุกอย่างโดยไม่เอาผล (ใช้ตอนปิดหน้า) */
  dispose(): void {
    if (this.rec && this.rec.state !== 'inactive') {
      this.rec.onstop = null;
      this.rec.stop();
    }
    this.cleanup();
  }

  private async finish(rec: MediaRecorder): Promise<RecordingResult> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const micSettings = this.micSettings;

    const stopped = new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
    });
    if (rec.state !== 'inactive') rec.stop();
    await stopped;
    this.releaseStream();

    const blob = new Blob(this.chunks, { type: rec.mimeType });
    const ctx = new AudioContext();
    try {
      const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
      const audio = await resampleTo16kMono(decoded);
      return {
        audio,
        sampleRate: TARGET_SAMPLE_RATE,
        durationSec: audio.length / TARGET_SAMPLE_RATE,
        peak: peakLevel(audio),
        ...(micSettings && { micSettings }),
      };
    } finally {
      void ctx.close();
    }
  }

  private releaseStream(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  private cleanup(): void {
    this.epoch++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.releaseStream();
    this.rec = null;
    this.result = null;
    this.chunks = [];
    this.micSettings = undefined;
  }
}
