/** เฉพาะ repo ของ Kokoro เท่านั้น — ไม่ใช่ open proxy */
const ALLOWED_PREFIX = '/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/';

/** คืน URL ปลายทางบน huggingface.co ถ้าเส้นทางอนุญาต ไม่เช่นนั้นคืน null */
export function upstreamUrl(requestUrl: string): string | null {
  const u = new URL(requestUrl);
  if (!u.pathname.startsWith(ALLOWED_PREFIX)) return null;
  return `https://huggingface.co${u.pathname.slice('/hf'.length)}${u.search}`;
}
