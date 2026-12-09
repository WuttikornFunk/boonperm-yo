/** ความยาวเสียง (วินาที) */
export function audioDurationSec(samples: number, sampleRate: number): number {
  return sampleRate > 0 ? samples / sampleRate : 0;
}

/**
 * Real-time factor = เวลาที่ใช้สร้าง / ความยาวเสียง
 * ต่ำกว่า 1 แปลว่าสร้างเร็วกว่าเล่นจริง (ยิ่งต่ำยิ่งดี)
 */
export function realTimeFactor(genSeconds: number, audioSeconds: number): number {
  return audioSeconds > 0 ? genSeconds / audioSeconds : Infinity;
}
