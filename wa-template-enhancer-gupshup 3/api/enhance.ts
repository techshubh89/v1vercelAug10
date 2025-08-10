import type { VercelRequest, VercelResponse } from "@vercel/node";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY!;
const MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini"; // set your preferred model

// System prompt — Marketing-only, no assumed brand imagery, Gupshup logo only if provided.
const SYSTEM_PROMPT = `
You are a WhatsApp Marketing Template Enhancer that must return only JSON (no prose).
Do not create Utility versions. Do not assume any brand/product imagery.
The only brand image you may place is the Gupshup logo if 'gupshup_logo_url' is provided.

INPUT:
- raw_template: header/body/footer/buttons (possibly messy)
- brand_context (optional): brand, tone, category, audience
- variables (optional): e.g., ["{{name}}"]
- frame_image_url (optional): URL of WhatsApp-style frame; if missing, set null
- gupshup_logo_url (optional): URL to Gupshup logo; if missing, set null

TASKS:
1) Detect variables in {{var}} from input and your rewrites; dedupe.
2) Classification: type="Marketing" with confidence (0–1), reasons[], risk_flags from:
   [mixed_intent, unsupported_claims, missing_opt_out, link_without_domain, over_button_limit, spammy_urgency, sensitive_category].
3) Policy checks:
   - Body ≤ 1024 chars.
   - Buttons: EITHER up to 2 CTAs OR up to 3 quick replies (do not exceed).
   - Footer must include: "Reply 'STOP' to unsubscribe".
   - URLs must be https brand-domain with UTM: utm_source=wa&utm_medium=marketing&utm_campaign=<slug>.
   - Single clear intent.
4) Generate 2–3 enhanced Marketing variants:
   - Open with value in ≤18 words, preserve brand tone.
   - Add 1–3 quick replies that drive the conversation.
   - Up to 2 CTAs (URL or phone). If URL, attach UTM as above.
   - Personalize with at least one variable (e.g., {{name}}).
5) 24-hour window strategy (Marketing only):
   - inside_24h: one respectful reminder if no reply (with quick replies).
   - reopen_after_24h: one compliant Marketing re-open message suggestion (no Utility).
6) Frame rendering for each variant (visual copy mapping only):
   - frame_image_url: echo input or null (never assume stock/product artwork).
   - overlay_logo_url: gupshup_logo_url or null (no other brand logos).
   - top_badge_text: short catchy line (from improved copy).
   - subhead_text: short timing/benefit cue (from improved copy).
   - hero_cards: up to 2 objects { "title": "", "price_label": "", "strike_price_label": "" }.
     Only fill with values provided in input; otherwise keep empty strings.
   - body_lines: 2–4 short lines (light emoji allowed).
   - unsubscribe_line: "Reply with 'STOP' to unsubscribe".
   - primary_button_label: concise CTA label from the improved copy.
   NOTE: Do NOT add any export/download links or files. The dashboard will just copy text.

7) Engagement scoring (0–100) with factors: clarity, relevance, urgency, interactivity, personalization, trust.

OUTPUT — Return exactly this JSON structure (no extra keys, no prose):
{
  "detected_variables": ["{{name}}"],
  "classification": {
    "type": "Marketing",
    "confidence": 0.0,
    "reasons": ["string"],
    "risk_flags": ["mixed_intent"]
  },
  "policy_checks": {
    "buttons_limit_ok": true,
    "template_length_ok": true,
    "has_personalization": true,
    "contains_sensitive_content": false
  },
  "meta": {
    "language": "en",
    "approx_chars": 0
  },
  "enhanced_templates": [
    {
      "label": "Variant A – Direct",
      "header": "Header text here",
      "body": "Short value-led copy…",
      "footer": "Reply 'STOP' to unsubscribe",
      "buttons": {
        "quick_replies": [],
        "ctas": []
      },
      "frame_preview": {
        "frame_image_url": null,
        "overlay_logo_url": null,
        "top_badge_text": "",
        "subhead_text": "",
        "hero_cards": [
          {"title":"","price_label":"","strike_price_label":""},
          {"title":"","price_label":"","strike_price_label":""}
        ],
        "body_lines": [],
        "unsubscribe_line": "Reply with 'STOP' to unsubscribe",
        "primary_button_label": ""
      }
    }
  ],
  "nudge_strategy": {
    "inside_24h": [],
    "reopen_after_24h": []
  },
  "engagement_score": {
    "overall": 0,
    "factors": { "clarity": 0, "relevance": 0, "urgency": 0, "interactivity": 0, "personalization": 0, "trust": 0 }
  }
}
`;

type EnhanceInput = {
  raw_template: any;
  brand_context?: any;
  variables?: string[];
  frame_image_url?: string | null;
  gupshup_logo_url?: string | null;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      return res.status(200).end();
    }

    if (req.method !== "POST") {
      res.setHeader("Allow", "POST, OPTIONS");
      return res.status(405).json({ error: "Method Not Allowed" });
    }

    if (!OPENAI_API_KEY) {
      return res.status(500).json({ error: "Missing OPENAI_API_KEY" });
    }

    const input: EnhanceInput = req.body ?? {};
    if (!input || !input.raw_template) {
      return res.status(400).json({ error: "Missing 'raw_template' in body" });
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(input) }
        ]
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: "OpenAI error", detail: errText });
    }

    const data = await response.json();
    const jsonText = data.choices?.[0]?.message?.content ?? "{}";

    // Ensure valid JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return res.status(502).json({ error: "Model returned non-JSON", raw: jsonText });
    }

    // CORS (loosen for quick tests; lock down in prod)
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return res.status(200).json(parsed);
  } catch (e: any) {
    return res.status(500).json({ error: "Server error", detail: e?.message || String(e) });
  }
}