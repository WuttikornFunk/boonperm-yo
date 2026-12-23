import { VAD } from '@/game/config';
import { TARGET_SAMPLE_RATE } from './resample';

/** ค่าที่ใช้ตัดสิน (ค่าเริ่มต้นอยู่ที่ VAD ใน src/game/config.ts) */
export interface VadOptions {
  frameMs: number;
  noiseFloorPercentile: number;
  thresholdRatio: number;
  thresholdPeakCap: number;
  minRms: number;
  releaseRatio: number;
  minSpeechFrames: number;
  padHeadMs: number;
  padTailMs: number;
  minOutputMs: number;
}

/** ตัวเลขที่ใช้ตัดสิน (RMS 0–1) เอาไว้ปรับเทียบที่แผงดีบัก */
export interface TrimStats {
  frames: number;
  /** RMS ที่ percentile ต่ำของทั้งคลิป = พื้นเสียงรบกวนที่ประมาณได้ */
  noiseFloorRms: number;
  /** RMS ของเฟรมที่ดังที่สุด */
  peakRms: number;
  /** เกณฑ์เริ่มนับเป็นเสียงพูดที่ใช้จริง */
  thresholdRms: number;
}

export interface TrimResult {
  /** เสียงที่ตัดแล้ว (มุมมองบน buffer เดิม ไม่ใช่สำเนา) ไม่พบเสียงพูดคือคลิปว่าง ไม่ได้ตัดเลยคือเสียงเดิมตัวเดิม */
  audio: Float32Array;
  /** false = มั่นใจว่าไม่มีเสียงพูด (เงียบ/เบากว่า minRms/มีแต่เสียงคลิก) */
  speechFound: boolean;
  startSample: number;
  endSample: number;
  originalSamples: number;
  stats: TrimStats;
}

const EMPTY_STATS: TrimStats = { frames: 0, noiseFloorRms: 0, peakRms: 0, thresholdRms: 0 };

/**
 * ตัดความเงียบหัว/ท้ายด้วย RMS ทุก 20 ms (docs/05 ข้อ 2 (4)) ตัดเฉพาะหัวท้าย ไม่ตัดช่วงเงียบกลางประโยค
 *
 * 1. พื้นเสียงรบกวน = RMS ที่ percentile ต่ำของเฟรมทั้งคลิป (ไม่ใช้ 300 ms แรกเพราะถ้าผู้เรียนพูดทันทีหลังกดอัด
 *    ช่วงนั้นคือเสียงพูด เกณฑ์จะสูงเกินจนตัดเสียงพูดทิ้ง)
 * 2. เกณฑ์ = max(minRms, min(พื้น × thresholdRatio, RMS สูงสุด × thresholdPeakCap))
 * 3. เสียงพูด = เฟรมที่ ≥ เกณฑ์ ติดกันอย่างน้อย minSpeechFrames เฟรม (เสียงคลิกสั้นๆ ไม่นับ)
 * 4. ขยายขอบออกตราบที่เฟรมถัดไปยัง ≥ เกณฑ์ × releaseRatio (เกณฑ์ปล่อยต่ำกว่าเกณฑ์เริ่ม) กันตัดท้ายคำที่ค่อยๆ เบาลง
 * 5. เผื่อ padding หัว/ท้าย (ท้ายมากกว่า)
 *
 * คลิปสั้นกว่า minOutputMs ส่งคืนทั้งคลิปโดยไม่ตัดสิน คลิปว่าง (0 sample) ถือว่าไม่มีเสียงพูด
 */
export function trimSilence(audio: Float32Array, opts: VadOptions = VAD, sampleRate: number = TARGET_SAMPLE_RATE): TrimResult {
  const n = audio.length;
  const msToSamples = (ms: number) => Math.round((ms * sampleRate) / 1000);
  const frameLen = Math.max(1, msToSamples(opts.frameMs));

  const keepAll = (stats: TrimStats): TrimResult => ({
    audio,
    speechFound: true,
    startSample: 0,
    endSample: n,
    originalSamples: n,
    stats,
  });
  const noSpeech = (stats: TrimStats): TrimResult => ({
    audio: audio.subarray(0, 0),
    speechFound: false,
    startSample: 0,
    endSample: 0,
    originalSamples: n,
    stats,
  });

  if (n === 0) return noSpeech(EMPTY_STATS);
  if (n < msToSamples(opts.minOutputMs) || n < frameLen) return keepAll(EMPTY_STATS);

  const frames = Math.floor(n / frameLen);
  const rms = new Float32Array(frames);
  let peak = 0;
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    const from = f * frameLen;
    for (let i = from; i < from + frameLen; i++) sum += audio[i]! * audio[i]!;
    const v = Math.sqrt(sum / frameLen);
    rms[f] = v;
    if (v > peak) peak = v;
  }

  const sorted = rms.slice().sort();
  const floor = sorted[Math.min(frames - 1, Math.floor(opts.noiseFloorPercentile * (frames - 1)))]!;
  const threshold = Math.max(opts.minRms, Math.min(floor * opts.thresholdRatio, peak * opts.thresholdPeakCap));
  const stats: TrimStats = { frames, noiseFloorRms: floor, peakRms: peak, thresholdRms: threshold };

  if (peak < opts.minRms) return noSpeech(stats);

  // หาเฟรมแรกและเฟรมสุดท้ายของช่วงที่ ≥ เกณฑ์ติดกันอย่างน้อย minSpeechFrames เฟรม
  let first = -1;
  let last = -1;
  let run = 0;
  for (let f = 0; f < frames; f++) {
    if (rms[f]! >= threshold) {
      run++;
      if (run >= opts.minSpeechFrames) {
        if (first < 0) first = f - run + 1;
        last = f;
      }
    } else {
      run = 0;
    }
  }
  if (first < 0) return noSpeech(stats);

  const release = threshold * opts.releaseRatio;
  let s = first;
  while (s > 0 && rms[s - 1]! >= release) s--;
  let e = last;
  while (e < frames - 1 && rms[e + 1]! >= release) e++;

  const startSample = Math.max(0, s * frameLen - msToSamples(opts.padHeadMs));
  // เฟรมสุดท้ายที่ยังเป็นเสียงพูด = ท้ายคลิป → เก็บถึงปลายสุด (รวมเศษ sample ที่ไม่ครบเฟรม)
  const endSample = e === frames - 1 ? n : Math.min(n, (e + 1) * frameLen + msToSamples(opts.padTailMs));

  if (startSample === 0 && endSample === n) return keepAll(stats);
  return {
    audio: audio.subarray(startSample, endSample),
    speechFound: true,
    startSample,
    endSample,
    originalSamples: n,
    stats,
  };
}
