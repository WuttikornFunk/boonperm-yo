# 03 — สมัครและตั้งค่าบริการฟรี

> ⚠️ เงื่อนไข free tier เปลี่ยนบ่อย ก่อนสมัครแต่ละเจ้าให้เช็กหน้า pricing หรือ limits ล่าสุดอีกครั้ง ข้อมูลในไฟล์นี้อ้างอิงช่วง ต.ค.–ธ.ค. 2026

## สรุปบริการทั้งหมด

| บริการ | ใช้ทำอะไร | ต้องใช้บัตร? | จำเป็นตอนไหน |
|---|---|---|---|
| GitHub | เก็บโค้ด | ไม่ | Sprint 0 |
| Cloudflare (Pages + Workers + Workers AI) | โฮสต์, ซ่อน key, Whisper สำรอง | ไม่ | Sprint 0 |
| Hugging Face | โหลดโมเดล (ไม่ต้องสมัครก็โหลดได้) | ไม่ | Sprint 1 |
| Azure Speech (F0) | ให้คะแนนละเอียด 5 ชม./เดือน | ลอง Azure for Students ก่อน | Sprint 5 |
| Google AI Studio (Gemini) | AI สนทนาและสร้างโจทย์ | ไม่ | Sprint 5 |
| Groq | AI สนทนาแบบเร็ว (สำรอง) | ไม่ | Sprint 5 |

## ขั้นที่ 1 — GitHub + Cloudflare Pages (Sprint 0)

1. สร้าง repo `boonperm-yo` บน GitHub (ตั้งเป็น private ได้)
2. สมัคร Cloudflare → Workers & Pages → Create → Pages → Connect to Git
3. ตั้งค่าการ build:
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Output directory: `dist`
4. push ขึ้น `main` แล้ว Cloudflare จะ deploy อัตโนมัติ ได้ URL `https://boonperm-yo.pages.dev`

## ขั้นที่ 2 — Cloudflare Worker สำหรับซ่อน key (Sprint 0 ทำโครงไว้ก่อน)

```bash
npm create cloudflare@latest boonperm-yo-api -- --type=hello-world --ts
cd boonperm-yo-api
```

เก็บ key เป็น secret ห้ามเขียนลงในโค้ด:

```bash
npx wrangler secret put AZURE_SPEECH_KEY
npx wrangler secret put AZURE_SPEECH_REGION   # เช่น southeastasia
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put APP_SECRET            # รหัสง่ายๆ กันคนอื่นมาใช้ Worker ของเรา
```

โครงสร้าง Worker (ตัวอย่าง endpoint ออก token ของ Azure):

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const cors = {
      'Access-Control-Allow-Origin': 'https://boonperm-yo.pages.dev',
      'Access-Control-Allow-Headers': 'content-type, x-app-secret',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.headers.get('x-app-secret') !== env.APP_SECRET)
      return new Response('forbidden', { status: 403, headers: cors });

    if (url.pathname === '/api/azure-token') {
      const r = await fetch(
        `https://${env.AZURE_SPEECH_REGION}.api.cognitive.microsoft.com/sts/v1.0/issueToken`,
        { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': env.AZURE_SPEECH_KEY } },
      );
      const token = await r.text();     // อายุประมาณ 10 นาที
      return Response.json({ token, region: env.AZURE_SPEECH_REGION }, { headers: cors });
    }
    // /api/chat → ส่งต่อไป Gemini/Groq (Sprint 5)
    return new Response('not found', { status: 404, headers: cors });
  },
};
```

> `APP_SECRET` ไม่ได้ปลอดภัย 100% เพราะยังอยู่ในโค้ดฝั่งหน้าเว็บ แต่พอสำหรับเว็บที่ใช้คนเดียว และกันบอทสุ่มยิงได้ ถ้าวันหลังเปิดให้คนอื่นใช้ค่อยเปลี่ยนเป็นระบบ login

## ขั้นที่ 3 — Azure Speech (Sprint 5)

1. ลองสมัคร **Azure for Students** ด้วยอีเมลมหาวิทยาลัยก่อน (เท่าที่ทราบไม่ต้องใช้บัตร ควรเช็กเงื่อนไขล่าสุด)
2. Azure Portal → Create resource → **Speech** (ต้องสร้างเป็น resource Speech แยกโดยตรง ไม่ใช่ผ่าน Foundry เพราะ F0 ใช้ได้เฉพาะแบบนี้)
3. Pricing tier: **Free F0**
4. Region: `Southeast Asia` (ใกล้ไทย)
5. ไปที่ Keys and Endpoint → คัดลอก KEY 1 กับ Region ไปใส่ `wrangler secret`
6. **ตั้ง Budget alert** ไว้ด้วยกันพลาด แม้ F0 จะไม่เก็บเงิน (ถ้าเกินโควตาจะได้ error แทน)

## ขั้นที่ 4 — Gemini + Groq (Sprint 5)

- **Gemini:** เข้า aistudio.google.com → Get API key
  - คัดลอกชื่อโมเดลจาก console เอง เพราะชื่อเปลี่ยนบ่อย
  - free tier อาจนำข้อมูลไปใช้ฝึกโมเดล ห้ามส่งข้อมูลส่วนตัว
- **Groq:** เข้า console.groq.com → API Keys
  - ดูโควตาจริงที่หน้า Settings → Limits
  - ถ้าใช้เกินจะได้ error 429 ไม่มีการเก็บเงิน

## ขั้นที่ 5 — ข้อมูลที่ต้องดาวน์โหลดมาเก็บ (Sprint 1–3)

| ข้อมูล | ที่มา | เก็บไว้ที่ |
|---|---|---|
| CMUdict | github.com/cmusphinx/cmudict | `scripts/data/` → แปลงเป็น `public/data/cmudict.json` |
| ประโยค Tatoeba (อังกฤษ + คู่แปลไทย) | tatoeba.org/downloads | `scripts/data/` → คัดแล้วใส่ใน `content/` |
| พจนานุกรม | dictionaryapi.dev (เรียกตอนใช้งาน ไม่ต้องโหลดเก็บ) | — |

## Checklist Sprint 0

- [ ] สร้าง repo บน GitHub
- [ ] Cloudflare Pages deploy หน้า "Hello" ได้
- [ ] Worker deploy ได้ และ `/api/health` ตอบกลับได้
- [ ] สร้างไฟล์ `.env.local` ใส่ `VITE_API_BASE` กับ `VITE_APP_SECRET` (และใส่ไฟล์นี้ใน `.gitignore`)
