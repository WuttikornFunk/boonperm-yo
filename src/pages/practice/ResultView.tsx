import { useState } from 'react';
import { wordColor } from '@/game/stars';
import type { WordColor } from '@/game/stars';
import type { ScorerResult } from '@/services/scoring/local/scorer';
import { emptyReason, emptyReasonMessage, summarize } from './view';

const CHIP: Record<WordColor, string> = {
  green: 'border-emerald-500 bg-emerald-700',
  yellow: 'border-amber-400 bg-amber-600',
  red: 'border-rose-500 bg-rose-700',
};

interface Props {
  result: ScorerResult;
  /** ประโยคที่ใช้เทียบ (ตอนอัด) */
  reference: string;
}

/** ผลการให้คะแนน: คะแนนรวม + ดาว + คำสีเขียว/เหลือง/แดง แตะคำเพื่อดูคำแนะนำ ใช้ key ใหม่ทุกครั้งที่ได้ผลใหม่ */
export function ResultView({ result, reference }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const reason = emptyReason(result);
  const pickedWord = picked === null ? undefined : result.words[picked];

  if (reason !== null) {
    return (
      <div className="rounded border border-amber-700 bg-amber-950/40 p-4 text-sm text-amber-100">
        {emptyReasonMessage(reason, result.unknownWords)}
      </div>
    );
  }

  const { stars, passed } = summarize(result);
  return (
    <div className="space-y-3 rounded border border-slate-800 p-4">
      <div className="text-xs text-slate-400">ประโยค: “{reference}”</div>
      <div className="flex flex-wrap items-baseline gap-4">
        <div className="text-4xl font-bold">{Math.round(result.overall)}</div>
        <div className="text-2xl text-amber-400" aria-label={`${stars} ดาว`}>
          {'★'.repeat(stars)}
          {'☆'.repeat(3 - stars)}
        </div>
        <div className={passed ? 'text-emerald-400' : 'text-slate-400'}>{passed ? 'ผ่าน' : 'ยังไม่ผ่าน'}</div>
      </div>
      <div className="text-xs text-slate-400">
        ความแม่นยำ {Math.round(result.accuracy)} · ครบถ้วน {Math.round(result.completeness)}
      </div>

      <div className="flex flex-wrap gap-2">
        {result.words.map((w, i) => {
          const scorable = (w.phonemes?.length ?? 0) > 0;
          const cls = scorable ? CHIP[wordColor(w.score)] : 'border-slate-600 bg-slate-800';
          return (
            <button
              key={i}
              className={`rounded border px-3 py-1 text-lg ${cls} ${picked === i ? 'ring-2 ring-white' : ''}`}
              onClick={() => setPicked(picked === i ? null : i)}
            >
              {w.word}
            </button>
          );
        })}
      </div>

      {pickedWord && (
        <div className="space-y-1 rounded bg-slate-900 p-3 text-sm">
          <div className="font-semibold">
            {pickedWord.word} — {Math.round(pickedWord.score)} คะแนน
          </div>
          {pickedWord.tips.length === 0 ? (
            <div className="text-slate-300">{(pickedWord.phonemes?.length ?? 0) > 0 ? 'ออกเสียงได้ดี ไม่มีข้อแนะนำ' : 'ไม่อยู่ในพจนานุกรม จึงไม่ได้ให้คะแนนคำนี้'}</div>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-slate-200">
              {pickedWord.tips.map((t, k) => (
                <li key={k}>{t.text}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {result.unknownWords.length > 0 && (
        <div className="text-xs text-slate-400">ข้ามคำที่ไม่อยู่ในพจนานุกรม (ไม่ถือเป็นความผิดของคุณ): {result.unknownWords.join(', ')}</div>
      )}
    </div>
  );
}
