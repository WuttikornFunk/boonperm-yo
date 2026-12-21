import type { MicSettings, RecordingResult } from '@/services/audio/record';
import { TARGET_SAMPLE_RATE } from '@/services/audio/resample';
import type { ScorerResult, TrimReport } from '@/services/scoring/local/scorer';

/** ตรรกะล้วนของแผงดีบัก /practice (ไม่แตะ React/เบราว์เซอร์) เพื่อทดสอบอัตโนมัติได้ */

export interface Timings {
  /** เวลารวมจนโหลดโมเดลและพจนานุกรมเสร็จ (วินาที) */
  modelLoadSec?: number;
  lexFetchMs?: number | null;
  lexParseMs?: number | null;
  inferenceMs?: number;
  assessMs?: number;
  /** ความยาวเสียงที่อัดจริง ก่อนตัดความเงียบ (วินาที) */
  rawSec?: number;
  /** ความยาวเสียงที่ส่งโมเดล หลังตัดความเงียบ (วินาที) ใช้คิด inference ต่อความยาวเสียง 0 = ไม่ได้ส่งโมเดล */
  audioSec?: number;
  heard?: string;
  trim?: TrimReport;
  micSettings?: MicSettings | undefined;
}

/** ความยาวเสียงหลังตัดเป็นวินาที */
export const trimmedSecOf = (trim: Pick<TrimReport, 'trimmedSamples'>): number => trim.trimmedSamples / TARGET_SAMPLE_RATE;

/** ตัดออกที่หัว/ท้ายกี่ ms null = ไม่พบเสียงพูด (ไม่มีขอบให้พูดถึง) */
export function trimmedEdgesMs(
  trim: Pick<TrimReport, 'speechFound' | 'startSample' | 'endSample' | 'originalSamples'>,
): { headMs: number; tailMs: number } | null {
  if (!trim.speechFound) return null;
  return {
    headMs: (trim.startSample * 1000) / TARGET_SAMPLE_RATE,
    tailMs: ((trim.originalSamples - trim.endSample) * 1000) / TARGET_SAMPLE_RATE,
  };
}

/** เวลา inference (วินาที) ต่อความยาวเสียงหลังตัด (วินาที) null ถ้าหาไม่ได้ (ไม่ส่งโมเดล/ค่าไม่สมเหตุสมผล) ไม่หารด้วยศูนย์ */
export function inferenceRatio(inferenceMs: number, trimmedSec: number): number | null {
  if (!Number.isFinite(inferenceMs) || !Number.isFinite(trimmedSec) || inferenceMs <= 0 || trimmedSec <= 0) return null;
  return inferenceMs / 1000 / trimmedSec;
}

export const formatRatio = (r: number | null): string => (r === null ? '—' : `${r.toFixed(2)} เท่า`);

/** RMS (0–1) ทศนิยม 4 ตำแหน่ง */
export const formatRms = (v: number): string => v.toFixed(4);

const sec2 = (v: number): string => `${v.toFixed(2)} s`;

/** ความยาวเสียงดิบ → หลังตัด พร้อมตัดหัว/ท้ายกี่ ms */
export function describeAudioLength(rawSec: number | undefined, trim: TrimReport | undefined): string {
  const raw = rawSec ?? (trim ? trim.originalSamples / TARGET_SAMPLE_RATE : undefined);
  if (raw === undefined) return '—';
  if (!trim) return sec2(raw);
  if (!trim.enabled) return `${sec2(raw)} (VAD ปิด ไม่ตัด)`;
  if (!trim.speechFound) return `${sec2(raw)} → ${sec2(0)} (ไม่พบเสียงพูด ไม่ส่งโมเดล)`;
  const edges = trimmedEdgesMs(trim);
  const head = edges ? edges.headMs.toFixed(0) : '0';
  const tail = edges ? edges.tailMs.toFixed(0) : '0';
  return `${sec2(raw)} → ${sec2(trimmedSecOf(trim))} (ตัดหัว ${head} ms, ท้าย ${tail} ms)`;
}

export function vadStatusLabel(trim: TrimReport | undefined): string {
  if (!trim) return '—';
  if (!trim.enabled) return 'ปิด';
  return trim.speechFound ? 'เปิด' : 'เปิด · ไม่พบเสียงพูด ไม่ส่งโมเดล';
}

const onOff = (v: boolean | undefined): string => (v === undefined ? 'ไม่ทราบ' : v ? 'เปิด' : 'ปิด');

/** ค่าการตั้งค่าไมค์ที่เบราว์เซอร์ใช้จริง ไม่มีข้อมูลเลยคือ "ไม่ทราบ" */
export function micSettingsLabel(s: MicSettings | undefined): string {
  if (!s || (s.autoGainControl === undefined && s.echoCancellation === undefined && s.noiseSuppression === undefined)) return 'ไม่ทราบ';
  return `autoGainControl: ${onOff(s.autoGainControl)} · echoCancellation: ${onOff(s.echoCancellation)} · noiseSuppression: ${onOff(s.noiseSuppression)}`;
}

/**
 * ตัวเลขของแผงดีบักจากผลการให้คะแนนหนึ่งครั้ง
 * - audioSec = ความยาวหลังตัด (ไม่ใช่ความยาวดิบ) เพื่อให้ inference ต่อความยาวเสียงสะท้อนงานที่โมเดลทำจริง
 * - assessMs ไม่รวมเวลาตัด (แสดงแยกอยู่แล้ว) และไม่ติดลบ
 */
export function timingsFromAttempt(a: {
  result: Pick<ScorerResult, 'inferenceMs' | 'heard' | 'trim'>;
  rec: Pick<RecordingResult, 'durationSec' | 'micSettings'>;
  totalMs: number;
}): Pick<Timings, 'inferenceMs' | 'assessMs' | 'rawSec' | 'audioSec' | 'heard' | 'trim' | 'micSettings'> {
  const { result, rec, totalMs } = a;
  return {
    inferenceMs: result.inferenceMs,
    assessMs: Math.max(0, totalMs - result.inferenceMs - result.trim.trimMs),
    rawSec: rec.durationSec,
    audioSec: trimmedSecOf(result.trim),
    heard: result.heard,
    trim: result.trim,
    micSettings: rec.micSettings,
  };
}
