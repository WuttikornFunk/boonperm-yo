/** พจนานุกรม: คำ (ตัวพิมพ์เล็ก) → รายการคำอ่านแบบ ARPAbet เช่น need → ["N IY1 D"] */
export type Lexicon = Record<string, string[]>;

/**
 * อ่านไฟล์ cmudict.dict เป็น Lexicon
 * - ข้ามบรรทัดว่างและคอมเมนต์ ";;;" และตัดคอมเมนต์ท้ายบรรทัด " # ..."
 * - word(2), word(3) คือคำอ่านทางเลือกของ word: รวมเข้าคำหลักโดยคงลำดับ (แบบแรกสุดมาก่อน)
 */
export function parseCmudict(text: string): Lexicon {
  const map = new Map<string, string[]>();
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.replace(/\s+#.*$/u, '').trim();
    if (line === '' || line.startsWith(';;;')) continue;
    const sp = line.indexOf(' ');
    if (sp < 0) continue;
    const word = line.slice(0, sp).toLowerCase().replace(/\(\d+\)$/u, '');
    const pron = line.slice(sp + 1).trim().replace(/\s+/gu, ' ');
    if (pron === '') continue;
    const list = map.get(word);
    if (list === undefined) map.set(word, [pron]);
    else if (!list.includes(pron)) list.push(pron);
  }
  return Object.fromEntries(map);
}
