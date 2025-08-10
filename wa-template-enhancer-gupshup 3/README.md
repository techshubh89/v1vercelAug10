# WA Template Enhancer (Marketing-only, Gupshup-only) — Vercel API

A minimal serverless API that rewrites **WhatsApp Marketing templates** into compliant, high‑engagement variants.  
**No Utility templates**, **no assumed brand imagery**, and **only the Gupshup logo** may be overlaid if provided.  
Ready to deploy on **Vercel** and consume from your dashboard.

---

## ✨ Features
- Marketing-only classification (+ confidence, reasons, risk flags)
- 2–3 enhanced variants with quick replies & CTAs
- 24‑hour window nudge strategy (Marketing only)
- WhatsApp-frame **copy mapping** (`frame_preview`) with optional **Gupshup logo** only
- JSON‑only responses, dashboard can copy (no export/download links)

---

## 🚀 Deploy on Vercel (Step-by-step)

1. **Fork/Upload** this repo to your GitHub.
2. In Vercel → **New Project** → Import this repo.
3. Add **Environment Variables**:
   - `OPENAI_API_KEY` — your OpenAI key
   - *(optional)* `OPENAI_MODEL` — default `gpt-4.1-mini`
4. Click **Deploy**.

Your endpoint will be:  
`POST https://<your-vercel-app>.vercel.app/api/enhance`

---

## 🔧 Local Dev (optional)
```bash
npm i -g vercel
vercel login
npm install
vercel dev
```

---

## 🧾 Request Body
```jsonc
{
  "raw_template": {
    "header": "Header text",
    "body": "Body with {{name}} etc",
    "footer": "Reply 'STOP' to unsubscribe",
    "buttons": [
      {"type":"url","text":"Shop now","url":"https://brand.com"}
    ]
  },
  "brand_context": {"brand":"Demo","tone":"witty"},
  "variables": ["{{name}}"],
  "frame_image_url": null,
  "gupshup_logo_url": "https://your-cdn.com/gupshup.svg"
}
```

### cURL Example
```bash
curl -X POST https://<your-app>.vercel.app/api/enhance   -H "Content-Type: application/json"   -d @examples/sample_request.json
```

---

## 🔒 Constraints Enforced
- **No Utility** template generation.
- **No assumed brand/product imagery**; only `gupshup_logo_url` if provided.
- WhatsApp/Meta policy guardrails: body length, button limits, opt‑out line, single intent.
- Always returns **valid JSON** (or a 502 with raw text if model misbehaves).

---

## 📦 Output Schema (abridged)
See `api/enhance.ts` for the full schema enforced by the system prompt.  
The key sections include: `classification`, `policy_checks`, `enhanced_templates[]` (with `frame_preview`), `nudge_strategy`, and `engagement_score`.

---

## 📝 License
MIT