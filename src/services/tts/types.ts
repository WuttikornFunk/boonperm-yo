/** ความคืบหน้ารวมของการโหลดโมเดล (0–100) พร้อมข้อความสถานะ */
export interface TtsProgress {
  pct: number;
  label: string;
}

export interface TtsAudio {
  /** PCM mono -1..1 */
  audio: Float32Array;
  sampleRate: number;
}

export interface TtsVoice {
  id: string;
  name: string;
  language: string;
  gender: string;
}

export type TtsDevice = 'wasm' | 'webgpu';

/**
 * ทุก TTS engine ต้อง implement interface นี้ (docs/02 §3)
 * เพื่อสลับ Kokoro ↔ Web Speech ↔ ผู้ให้บริการอื่นได้โดยไม่แก้ UI
 */
export interface TtsEngine {
  readonly name: string;
  isReady(): boolean;
  load(opts?: { device?: TtsDevice; onProgress?: (p: TtsProgress) => void }): Promise<void>;
  listVoices(): Promise<TtsVoice[]>;
  speak(text: string, opts?: { voice?: string; speed?: number }): Promise<TtsAudio>;
}
