let ctx: AudioContext | null = null;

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
