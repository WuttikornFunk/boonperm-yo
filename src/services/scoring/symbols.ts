export interface SymbolCount {
  symbol: string;
  /** รหัส Unicode เช่น U+0259 ใช้แยกตัวอักษรที่หน้าตาคล้ายกัน */
  codePoint: string;
  count: number;
}

/** นับสัญลักษณ์ (ไม่รวมช่องว่าง) ในผลลัพธ์ของโมเดล เรียงจากพบบ่อยไปน้อย — ใช้สรุปชุดสัญลักษณ์ในเอกสาร 002 */
export function countSymbols(text: string): SymbolCount[] {
  const counts = new Map<string, number>();
  for (const ch of text) {
    if (/\s/u.test(ch)) continue;
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([symbol, count]) => ({
      symbol,
      codePoint: `U+${symbol.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.codePoint.localeCompare(b.codePoint));
}
