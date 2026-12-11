# Deploying Loy Payway on Railway (API + Dashboard + Gemini Voice)

This guide explains how to host both the **Loy Payway API Server** and the **Next.js Merchant Dashboard** as two services inside a single Railway project, with **Gemini TTS voice announcements** in Khmer and English whenever a payment succeeds.

---

## Architecture on Railway

- **Service 1 (`loy-payway-api`)** — Express API + KHQR polling + Gemini TTS voice endpoint (`/api/voice/*`)
  - Config file: `railway.server.json` (builds `docker/Dockerfile`)
  - Healthcheck: `GET /health`
- **Service 2 (`loy-payway-dashboard`)** — Next.js Merchant Dashboard with automatic Khmer/English payment voice playback
  - Config file: `railway.dashboard.json` (builds `docker/Dockerfile.dashboard`)
  - Healthcheck: `GET /`
- **Optional Service 3 (PostgreSQL)** — Railway Postgres plugin for persistent merchants & transactions (otherwise the server runs with in-memory storage).

---

## Step 1: Deploy the API Server Service

1. In [Railway](https://railway.com), click **New Project → Deploy from GitHub Repo** and select `molikaleak/LoyPayWay`.
2. Open the service **Settings → Config as Code** and set **Railway Config File** to:
   ```text
   railway.server.json
   ```
3. Under **Settings → Networking**, click **Generate Domain** (e.g. `https://loy-payway-api.up.railway.app`).
4. Under **Variables**, add:
   | Variable | Value | Notes |
   | --- | --- | --- |
   | `GEMINI_API_KEY` | `AIza...` | Required for Gemini TTS voice output ([Google AI Studio](https://aistudio.google.com/apikey)) |
   | `GEMINI_TTS_MODEL` | `gemini-3.8-flash-lite-tts` | Default fast TTS model supporting Khmer & English |
   | `GEMINI_TTS_VOICE` | `Kore` | Prebuilt Gemini voice (`Kore`, `Puck`, `Charon`, `Aoede`, etc.) |
   | `GEMINI_TTS_LANGUAGE` | `km` | Default language (`km` for Khmer, `en` for English) |
   | `PAYWAY_ALLOW_DEMO` | `true` | Set to `false` when using live Bakong credentials |
   | `BAKONG_BEARER_TOKEN` | *(optional)* | Required only when `PAYWAY_ALLOW_DEMO=false` |
   | `DATABASE_URL` | *(optional)* | Link `${{Postgres.DATABASE_URL}}` if using Railway Postgres |

5. Verify deployment by opening:
   - `https://<your-api-domain>/health` → should return `{"status":"ok","voiceEnabled":true,...}`
   - `https://<your-api-domain>/api/voice/config` → shows active Gemini TTS model and languages.

---

## Step 2: Deploy the Dashboard Service

1. In the **same Railway project**, click **+ New → GitHub Repo** and select `molikaleak/LoyPayWay` again.
2. Open the new service **Settings → Config as Code** and set **Railway Config File** to:
   ```text
   railway.dashboard.json
   ```
3. Under **Variables**, add:
   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_BASE` | `https://<your-api-domain>` *(the Railway domain from Step 1, no trailing slash)* |
4. Under **Settings → Networking**, click **Generate Domain** (e.g. `https://loy-payway-dashboard.up.railway.app`).
5. *(Recommended)* Back on the **API Server** service, set `CORS_ORIGIN` to `https://<your-dashboard-domain>`.

---

## Step 3: Test Gemini Voice Announcements

1. Open your Railway dashboard URL.
2. In the top bar, confirm **🔊 Voice On** is enabled and choose **KH (ខ្មែរ)** or **EN (English)**.
3. Click **Test Voice** (this also unlocks browser audio autoplay).
4. Go to **QR Generator**, generate a payment (e.g. `4.50 USD` or `15000 KHR`). When the status flips to `SUCCESS`, the browser automatically calls `GET /api/voice/transactions/:id?language=km|en`, which calls Gemini TTS and voices out the exact payment amount!

### Direct API Usage (for POS / Soundbox / External Clients)

```bash
# Announce a specific amount (returns audio/wav)
curl -X POST https://<your-api-domain>/api/voice/announce \
  -H "Content-Type: application/json" \
  -d '{"amount": 4.50, "currency": "USD", "language": "km"}' \
  --output payment.wav

# Announce a completed transaction by ID (cached per transaction + language)
curl "https://<your-api-domain>/api/voice/transactions/<transaction-id>?language=en" \
  --output payment.wav
```
