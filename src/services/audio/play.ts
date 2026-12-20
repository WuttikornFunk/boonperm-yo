let ctx: AudioContext | null = null;

/**
 * เรียกใน click handler ก่อน await ใดๆ เพื่อสร้าง/ปลุก AudioContext ในจังหวะที่ผู้ใช้กด
 * (iOS Safari ไม่ยอมให้เล่นเสียงถ้าสร้างหลังรอนาน เช่น หลังโหลดโมเดล/สร้างเสียง)
 */
export function unlockAudio(): void {
  ctx ??= new AudioContext();
  void ctx.resume().catch(() => {});
}

/** เล่นเสียง PCM mono ที่ได้จาก TTS แล้วคืน Promise เมื่อเล่นจบ */
export function playPcm(audio: Float32Array, sampleRate: number, rate = 1): Promise<void> {
  ctx ??= new AudioContext();
  const buffer = ctx.createBuffer(1, audio.length, sampleRate);
  buffer.copyToChannel(new Float32Array(audio), 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  src.connect(ctx.destination);
  return new Promise((resolve) => {
    src.onended = () => resolve();
    void ctx!.resume().then(() => src.start());
  });
}
