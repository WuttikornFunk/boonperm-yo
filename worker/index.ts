import { upstreamUrl } from './proxy';

/**
 * Cloudflare Worker: ให้บริการเฉพาะ /hf/* (proxy ไฟล์โมเดล Kokoro จาก huggingface.co แบบ same-origin)
 * เส้นทางอื่นไม่เข้า Worker นี้ — static assets + SPA fallback จัดการเอง (ดู run_worker_first ใน wrangler.jsonc)
 */
const PASS_HEADERS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405 });
    }
    const upstream = upstreamUrl(request.url);
    if (!upstream) return new Response('Not Found', { status: 404 });

    const headers = new Headers();
    const range = request.headers.get('range');
    if (range) headers.set('range', range);

    // cf: ให้ Cloudflare แคชคำตอบที่ edge เพื่อลดการดึงซ้ำจาก HF
    const res = await fetch(upstream, {
      method: request.method,
      headers,
      redirect: 'follow',
      cf: { cacheEverything: true, cacheTtl: 86400 },
    } as RequestInit);

    const out = new Headers();
    for (const name of PASS_HEADERS) {
      const v = res.headers.get(name);
      if (v) out.set(name, v);
    }
    out.set('cache-control', res.ok ? 'public, max-age=86400' : 'no-store');
    return new Response(res.body, { status: res.status, headers: out });
  },
};
