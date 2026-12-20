/** เวลาโหลดพจนานุกรม แยกดาวน์โหลดกับ parse (ช่วง parse บล็อก main thread — เกณฑ์ใน PRACTICE.maxParseMs) */
export interface LexiconTimings {
  fetchMs: number | null;
  parseMs: number | null;
}

/**
 * ห่อ fetch ให้วัดเวลาดาวน์โหลดไฟล์ (fetchMs) กับเวลา JSON.parse (parseMs) แยกกัน
 * ส่ง Response ที่เนื้อหาเดิมกลับไป จึงใช้กับ loadCmudict ได้โดยไม่ต้องแก้ตัวโหลด
 */
export function timedFetch(base: typeof fetch, sink: LexiconTimings): typeof fetch {
  return async (input, init) => {
    sink.fetchMs = null;
    sink.parseMs = null;
    const t0 = performance.now();
    const res = await base(input, init);
    const text = await res.text();
    sink.fetchMs = performance.now() - t0;

    const copy = new Response(text, { status: res.status, statusText: res.statusText });
    const json = copy.json.bind(copy);
    copy.json = async () => {
      const t1 = performance.now();
      try {
        return await json();
      } finally {
        sink.parseMs = performance.now() - t1;
      }
    };
    return copy;
  };
}
