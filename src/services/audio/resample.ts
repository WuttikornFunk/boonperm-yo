/** ความถี่ที่โมเดลแยกหน่วยเสียง (wav2vec2) ต้องการ */
export const TARGET_SAMPLE_RATE = 16_000;

/**
 * จำนวน sample หลัง resample จาก sourceRate ไป targetRate
 * ใช้จำนวน sample เดิมคูณอัตราส่วนแทนการใช้ duration (ทศนิยมลอยตัวทำให้ 0.1s × 16000 กลายเป็น 1600.0000000000002)
 * ลบ epsilon เล็กน้อยก่อน ceil กันค่าเกินหนึ่ง sample
 */
export function resampledLength(sourceLength: number, sourceRate: number, targetRate: number = TARGET_SAMPLE_RATE): number {
  if (sourceLength <= 0 || sourceRate <= 0) return 0;
  return Math.ceil((sourceLength * targetRate) / sourceRate - 1e-9);
}

/** ค่าสูงสุดของแอมพลิจูด (0–1) ใช้เช็กว่าไมค์ได้เสียงหรือเงียบสนิท */
export function peakLevel(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i]!);
    if (v > peak) peak = v;
  }
  return peak;
}

/** แปลง AudioBuffer (กี่ช่อง/กี่ Hz ก็ได้) เป็น mono 16 kHz Float32Array */
export async function resampleTo16kMono(decoded: AudioBuffer): Promise<Float32Array> {
  const length = resampledLength(decoded.length, decoded.sampleRate);
  if (length === 0) return new Float32Array(0);
  const offline = new OfflineAudioContext(1, length, TARGET_SAMPLE_RATE);
  const src = offline.createBufferSource();
  src.buffer = decoded; // หลายช่อง → ถูก downmix เป็น mono โดยอัตโนมัติ
  src.connect(offline.destination);
  src.start();
  const rendered = await offline.startRendering();
  return new Float32Array(rendered.getChannelData(0));
}

/** แปลงเสียง PCM mono ที่ sample rate ใดๆ (เช่น 24 kHz จาก Kokoro) เป็น 16 kHz mono */
export async function pcmTo16kMono(samples: Float32Array, sampleRate: number): Promise<Float32Array> {
  if (sampleRate === TARGET_SAMPLE_RATE) return samples;
  const buffer = new AudioBuffer({ length: samples.length, sampleRate, numberOfChannels: 1 });
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
  return resampleTo16kMono(buffer);
}
