import { worlds } from '@/content/loader';

export function MapPage() {
  return (
    <section>
      <h1 className="mb-4 text-2xl font-bold">แผนที่โลก</h1>
      <ul className="space-y-2">
        {worlds.map((w) => (
          <li key={w.id} className="rounded border border-slate-800 p-3">
            <div className="font-semibold">{w.title}</div>
            <div className="text-sm text-slate-400">{w.stages.length} ด่าน</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
