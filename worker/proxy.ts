/** เฉพาะ repo ที่แอปใช้จริงเท่านั้น — ไม่ใช่ open proxy */
const ALLOWED_PREFIXES = [
  '/hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/',
  '/hf/robg/speako-phoneme-recognizer/resolve/',
];
/** คืน URL ปลายทางบน huggingface.co ถ้าเส้นทางอนุญาต ไม่เช่นนั้นคืน null */
export function upstreamUrl(requestUrl: string): string | null {
  const u = new URL(requestUrl);
  if (!ALLOWED_PREFIXES.some((p) => u.pathname.startsWith(p))) return null;
  return `https://huggingface.co${u.pathname.slice('/hf'.length)}${u.search}`;
}
