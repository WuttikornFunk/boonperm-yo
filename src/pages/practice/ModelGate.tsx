import type { TtsProgress } from '@/services/tts/types';

interface Props {
  loading: boolean;
  progress: TtsProgress | null;
  onLoad: () => void;
}

/** ด่านก่อนเริ่มฝึก: ต้องกดดาวน์โหลดเองเสมอ (ไม่โหลดอัตโนมัติ เพราะไฟล์ใหญ่และกินเน็ตมือถือ) */
export function ModelGate({ loading, progress, onLoad }: Props) {
  return (
    <div className="space-y-3 rounded border border-amber-700 bg-amber-950/40 p-4">
      <h2 className="font-semibold">ต้องดาวน์โหลดโมเดลตรวจเสียงก่อนเริ่มฝึก</h2>
      <p className="text-sm text-slate-300">
        ไฟล์โมเดลประมาณ <b>355 MB</b> (บวกพจนานุกรมอีกราว 1 MB) ครั้งแรกอาจใช้เวลาหลายนาที ควรเชื่อมต่อ <b>Wi-Fi</b> ก่อนกด
        ครั้งต่อไปเบราว์เซอร์จะใช้ไฟล์ที่แคชไว้ ไม่ต้องดาวน์โหลดซ้ำ
      </p>
      <button className="rounded bg-sky-600 px-4 py-2 font-semibold disabled:opacity-50" onClick={onLoad} disabled={loading}>
        {loading ? 'กำลังดาวน์โหลด…' : 'ดาวน์โหลดโมเดล (~355 MB)'}
      </button>
      {loading && progress && (
        <div className="text-sm text-slate-300">
          {progress.label} ({progress.pct.toFixed(0)}%)
        </div>
      )}
    </div>
  );
}
