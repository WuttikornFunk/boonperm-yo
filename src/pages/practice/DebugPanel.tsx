import { PRACTICE } from '@/game/config';
import {
  describeAudioLength,
  formatRatio,
  formatRms,
  inferenceRatio,
  micSettingsLabel,
  vadStatusLabel,
} from './debugFormat';
import type { Timings } from './debugFormat';

export type { Timings } from './debugFormat';

const ms = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : `${v.toFixed(1)} ms`);

/** แผงดีบักแบบพับ: เวลาแต่ละขั้น ผลการตัดความเงียบ (VAD) และข้อความหน่วยเสียงดิบ ใช้ตัดสินเรื่องย้ายงานเข้า worker (CLAUDE.md ข้อ 5) และปรับเทียบค่า VAD */
export function DebugPanel({ timings: t }: { timings: Timings }) {
  const slowParse = t.lexParseMs !== null && t.lexParseMs !== undefined && t.lexParseMs > PRACTICE.maxParseMs;
  const trim = t.trim;
  const stats = trim?.enabled ? trim.stats : undefined;
  const hasStats = stats !== undefined && stats.frames > 0;
  const rms = (v: number | undefined): string => (hasStats && v !== undefined ? formatRms(v) : '—');
  return (
    <details className="rounded border border-slate-800 p-3 text-sm">
      <summary className="cursor-pointer text-slate-300">ข้อมูลดีบัก</summary>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-mono text-xs text-slate-300">
        <dt>โหลดโมเดล+พจนานุกรม</dt>
        <dd>{t.modelLoadSec === undefined ? '—' : `${t.modelLoadSec.toFixed(1)} s`}</dd>
        <dt>พจนานุกรม: ดาวน์โหลด</dt>
        <dd>{ms(t.lexFetchMs)}</dd>
        <dt>พจนานุกรม: parse (บล็อก main thread)</dt>
        <dd>{ms(t.lexParseMs)}</dd>
        <dt>inference ของโมเดล</dt>
        <dd>{ms(t.inferenceMs)}</dd>
        <dt>inference ต่อความยาวเสียงหลังตัด</dt>
        <dd>{formatRatio(inferenceRatio(t.inferenceMs ?? 0, t.audioSec ?? 0))}</dd>
        <dt>จัดแนว+คิดคะแนน</dt>
        <dd>{ms(t.assessMs)}</dd>
        <dt>ความยาวเสียง (ดิบ → หลังตัด)</dt>
        <dd>{describeAudioLength(t.rawSec, trim)}</dd>
        <dt>VAD (ตัดความเงียบ)</dt>
        <dd>{vadStatusLabel(trim)}</dd>
        <dt>เวลาที่ใช้ตัด</dt>
        <dd>{trim?.enabled ? ms(trim.trimMs) : '—'}</dd>
        <dt>RMS พื้นเสียง (noise floor)</dt>
        <dd>{rms(stats?.noiseFloorRms)}</dd>
        <dt>RMS สูงสุด</dt>
        <dd>{rms(stats?.peakRms)}</dd>
        <dt>RMS เกณฑ์ที่ใช้</dt>
        <dd>{rms(stats?.thresholdRms)}</dd>
        <dt>จำนวนเฟรมที่วัด RMS</dt>
        <dd>{hasStats ? stats.frames : '—'}</dd>
        <dt>ไมค์ (ค่าที่เบราว์เซอร์ใช้จริง)</dt>
        <dd className="break-all">{micSettingsLabel(t.micSettings)}</dd>
        <dt>หน่วยเสียงที่โมเดลได้ยิน</dt>
        <dd className="break-all">{t.heard === undefined ? '—' : t.heard || '(ว่าง)'}</dd>
      </dl>
      {slowParse && (
        <div className="mt-2 text-amber-300">
          parse พจนานุกรมเกิน {PRACTICE.maxParseMs} ms บนเครื่องนี้ ควรย้ายการโหลดเข้า worker (CLAUDE.md ข้อ 5) จดค่านี้ไว้ในรีวิว
        </div>
      )}
    </details>
  );
}
