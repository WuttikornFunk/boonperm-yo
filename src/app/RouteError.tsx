import { useRouteError } from 'react-router-dom';

/** แสดงแทนหน้าที่โหลดหรือแสดงผลไม่สำเร็จ (เช่น เน็ตหลุด หรือมี deploy ใหม่ทำให้ไฟล์ chunk เดิมหายระหว่างเปิดแท็บค้างไว้) */
export function RouteError() {
  const error = useRouteError();
  const detail = error instanceof Error ? error.message : '';
  return (
    <div className="space-y-3 rounded border border-red-700 bg-red-950 p-4">
      <h1 className="font-semibold">หน้านี้แสดงไม่ได้</h1>
      <p className="text-sm text-red-200">อาจเป็นเพราะอินเทอร์เน็ตหลุดระหว่างโหลดหน้า หรือมีเวอร์ชันใหม่ออกระหว่างที่เปิดแท็บค้างไว้ ลองโหลดหน้าใหม่ ถ้ายังเป็นอีกให้แจ้งผู้พัฒนาพร้อมข้อความด้านล่าง</p>
      {detail && <p className="break-all font-mono text-xs text-red-300">{detail}</p>}
      <button className="rounded bg-sky-600 px-4 py-2 font-semibold" onClick={() => window.location.reload()}>
        โหลดหน้าใหม่
      </button>
    </div>
  );
}
