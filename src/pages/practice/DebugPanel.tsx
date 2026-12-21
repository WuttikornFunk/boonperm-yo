import { PRACTICE } from '@/game/config';

export interface Timings {
  /** เวลารวมจนโหลดโมเดลและพจนานุกรมเสร็จ (วินาที) */
  modelLoadSec?: number;
  lexFetchMs?: number | null;
  lexParseMs?: number | null;
  inferenceMs?: number;
  assessMs?: number;
  audioSec?: number;
  heard?: string;
}

const ms = (v: number | null | undefined): string => (v === null || v === undefined ? '—' : `${v.toFixed(1)} ms`);

/** แผงดีบักแบบพับ: เวลาแต่ละขั้นและข้อความหน่วยเสียงดิบ ใช้ตัดสินเรื่องย้ายงานเข้า worker (CLAUDE.md ข้อ 5) */
export function DebugPanel({ timings: t }: { timings: Timings }) {
  const slowParse = t.lexParseMs !== null && t.lexParseMs !== undefined && t.lexParseMs > PRACTICE.maxParseMs;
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
        <dt>จัดแนว+คิดคะแนน</dt>
        <dd>{ms(t.assessMs)}</dd>
        <dt>ความยาวเสียงที่อัด</dt>
        <dd>{t.audioSec === undefined ? '—' : `${t.audioSec.toFixed(2)} s`}</dd>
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
