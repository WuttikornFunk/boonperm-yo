import type { TtsProgress } from '@/services/tts/types';

export interface PhonemeResult {
  /** ข้อความหน่วยเสียงดิบที่โมเดลคืนมา (IPA คั่นคำด้วยช่องว่าง) */
  text: string;
  /** เวลาที่ใช้ประมวลผลในโมเดล (มิลลิวินาที) ไม่รวมเวลาโหลด */
  inferenceMs: number;
}

/** อะแดปเตอร์ของโมเดลแยกหน่วยเสียง (เปลี่ยนโมเดลได้โดยไม่แตะส่วนที่เรียกใช้) */
export interface PhonemeRecognizer {
  readonly name: string;
  isReady(): boolean;
  load(opts?: { onProgress?: (p: TtsProgress) => void }): Promise<void>;
  /** รับเสียง 16 kHz mono Float32 */
  recognize(audio16k: Float32Array): Promise<PhonemeResult>;
}
