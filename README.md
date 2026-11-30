# Kamai Khata (कमाई खाता)

A voice-first money diary for auto-rickshaw drivers and street food vendors in India.

After a ride, sale or purchase, the user taps the mic and says one short line in any of the **11 languages Sarvam supports for both speech recognition and speech output** (Hindi, Marathi, Tamil, Bengali, Gujarati, Kannada, Malayalam, Odia, Punjabi, Telugu and English), usually mixed with English: "Uber ride 320 cash", "CNG 250", "50 plate gaye". The app saves it as an entry and speaks back a short confirmation. At night the user asks "aaj kitna bacha?" and hears the day's profit. Vendors ask "kal kya laun?" and get a stock list based on their own past sales. At the end of the month the app produces an income record (PDF) that can be shared with a bank or lender.

Typing is only a fallback: the keypad appears after three failed attempts, and there is a manual entry button in Settings.

Hackathon theme: **Livelihoods and small business**. The full build spec is in [`SPEC.md`](SPEC.md).

**Demo video:** _link to be added_ <!-- TODO: paste the demo video URL here -->

---

## Run it

```bash
cp .env.example .env    # optional; the app runs without it
docker compose up --build
# open http://localhost:3000 in Chrome (desktop, or Android with port forwarding)
```

That's all. With no `.env` and no keys, the app still starts, and voice runs on the browser's own speech recognition and speech synthesis (Chrome only). Users never see provider names or key status; open `http://localhost:3000/?debug=1` to see which providers are active and which keys are missing.

Data is kept in the `kamai-data` Docker volume (`/data/kamai.db` and `/data/tts-cache`), so it survives `docker compose down` / `up`. To wipe it, run `docker compose down -v`.

The microphone needs a secure context. `http://localhost:3000` counts as secure; a deployed copy must be served over HTTPS. To use a phone over USB, run `adb reverse tcp:3000 tcp:3000` and open `http://localhost:3000` in Chrome on the phone.

**Try it quickly:** pick a language, say or type your name, choose a role, then tap **Load demo data**. That loads 28 days of sample entries, so the summary, stock plan and loan PDF have something to show straight away. Add `?debug=1` to the URL for developer mode: a text box that sends typed lines through the same pipeline as speech, provider chips and "key not set" banners in the header, and a provider status list in Settings.

### Local development (without Docker)

Needs Node 20.

```bash
npm install
npm run dev:server    # API on :3000 (tsx watch)
npm run dev:web       # Vite on :5173, proxies /api to :3000
npm test              # vitest: parser, number normaliser, dialog engine, stock planner
npm run typecheck
npm run build && npm start   # production build, served by Express on :3000
```

---

## Environment variables

Every variable is optional. Copy `.env.example` to `.env` and fill in what you have. Leaving a placeholder such as `your-sarvam-api-key-here` in place counts as "not set".

| Variable | Default | What it does |
| --- | --- | --- |
| `WISPR_API_KEY` | _(empty)_ | Wispr Flow speech-to-text (primary STT). |
| `SARVAM_API_KEY` | _(empty)_ | Sarvam: STT fallback (`saaras:v4`), LLM fallback (`sarvam-105b`) and spoken replies (`bulbul:v3`). |
| `STT_PRIMARY` | `wispr` | Which STT engine to try first: `wispr` or `sarvam`. |
| `STT_DUAL_CHECK` | `true` | When both keys are set, run both STT engines in parallel. If they hear different amounts, the app asks "250 or 350?". |
| `LLM_ENABLED` | `true` | `false` uses the rule parser only. |
| `TTS_SPEAKER` | `priya` | Any `bulbul:v3` speaker, in lowercase. |
| `TTS_PACE` | `0.9` | Speaking speed of the replies. |
| `LARGE_AMOUNT_CONFIRM` | `5000` | Entries above this amount (₹) need a spoken yes/no. Entries above 3× the user's own average also need one, once they have 10 or more entries. |
| `PORT` | `3000` | HTTP port (local runs; in Docker it is fixed at 3000). |
| `DATA_DIR` | `/data` | Where the SQLite database and the TTS cache live (local runs default to `./data`; in Docker it is the volume). |
| `RATE_LIMIT_PER_MIN` | `20` | Calls per device per minute to the routes that can reach a paid provider (`/voice`, `/stt`, `/text`, `/tts`, `/onboarding`). One IP gets 5× this. Over the limit: `429 { error: "rate_limited" }`. `0` turns it off. |
| `SARVAM_DAILY_LIMIT` | `1500` | Sarvam API calls per day (resets at midnight IST). After that the server acts as if the Sarvam key were unset until the next day: browser speech, rule parser, browser voice. `0` means no cap. |
| `TRUST_PROXY` | `1` | Proxy hops in front of the app, so per-IP limits see the real client IP. |
| `TTS_PREWARM` | `true` | Synthesise the fixed reply phrases at startup. Turn off on hosts that wipe the disk on every restart, or each restart re-buys them. |

API keys are only read by the server. The browser never sees them, and every provider call goes through the backend.

### What happens when a key is missing

| Feature | With keys | Without keys |
| --- | --- | --- |
| Speech-to-text | Wispr, then Sarvam (5 s timeout each) | Browser Web Speech API (Chrome) |
| Understanding | Rule parser first; Sarvam LLM only when the rules aren't confident | Rule parser only |
| Spoken replies | Sarvam Bulbul voice (cached on disk) | Browser `speechSynthesis` |

A missing key never causes a 500. The affected endpoint returns `503 { error: "stt_key_not_set" }` (or `tts_key_not_set`) and the client switches to the keyless path.

---

## Deploy (Render, free)

`render.yaml` is a Render Blueprint for one free Docker web service. Render builds the same `Dockerfile`, serves it over HTTPS (so the mic works on phones), and health-checks `/api/health`.

1. Push this repo to GitHub. `.env` is gitignored and dockerignored, so no key leaves your machine.
2. In the [Render dashboard](https://dashboard.render.com): **New → Blueprint**, then pick the repo. Render reads `render.yaml`.
3. When it asks for `SARVAM_API_KEY`, paste the key (it is stored as a secret in Render, never in git). Leave `WISPR_API_KEY` empty unless you have one. With no keys at all the app still works on browser speech.
4. Wait for the first build (a few minutes), then open `https://<service-name>.onrender.com`. Every push to `main` redeploys.

Because the URL is public and the key is yours, the Blueprint turns on the guards: `RATE_LIMIT_PER_MIN=20` per device, `SARVAM_DAILY_LIMIT=1500` Sarvam calls a day, and `TTS_PREWARM=false`. Change them in the Render dashboard under **Environment**.

**Free-plan limits:**

- **Data resets.** The free disk is wiped on every restart, redeploy and wake-up, so profiles and entries disappear. When that happens, the app tells the user the free server restarted and takes them through onboarding again.
- **Sleep.** After 15 minutes with no traffic the service sleeps. The next visit waits about a minute for it to wake.
- **Per-instance limits.** The rate limit and daily cap are counted in memory, so they also reset when the service restarts.

**Upgrade path (no code changes):** switch the service to a paid instance (Starter, about $7/month), add a persistent disk mounted at `/data`, and set `TTS_PREWARM=true`. Entries then survive restarts, the service no longer sleeps, and the reply cache is kept.

---

## Architecture

```
 Phone browser (Chrome, Android)                       Docker container "app" (Node 20)
 ┌───────────────────────────────────┐                 ┌───────────────────────────────────────────┐
 │ React PWA                          │                 │ Express                                    │
 │  • Mic button → VAD (16 kHz)       │  POST /api/voice│  /api/voice                                │
 │  • WAV encode + loudness (dBFS)    │ ───────────────▶│   1. STT chain: Wispr → Sarvam             │
 │  • Plays reply audio / caption     │                 │      (optional dual-check)                 │
 │  • Offline queue (IndexedDB)       │ ◀───────────────│   2. Normalise text (numbers, ₹, commas)   │
 │                                    │  JSON + audio   │   3. Dialog engine (pending state)         │
 │  Keyless mode:                     │                 │   4. Rule parser → LLM fallback            │
 │  • Web Speech API STT  ───────────▶│  POST /api/text │   5. Apply action (SQLite)                 │
 │  • speechSynthesis TTS             │                 │   6. Build reply (templates) → TTS (cache) │
 └───────────────────────────────────┘                 │  SQLite /data/kamai.db  (volume)           │
                                                        │  TTS cache /data/tts-cache  (volume)       │
                                                        └───────────────────────────────────────────┘
                                                                  │            │            │
                                                           Wispr Flow API   Sarvam STT   Sarvam LLM / TTS
```

```mermaid
flowchart LR
  subgraph Browser["Phone browser (React PWA)"]
    Mic["Mic button<br/>Silero VAD, 16 kHz"] --> Wav["WAV encode<br/>+ loudness (dBFS)"]
    WS["Web Speech API<br/>(keyless)"]
    Q[("Offline queue<br/>IndexedDB")]
    Play["Reply audio /<br/>speechSynthesis + caption"]
  end

  subgraph Server["Docker container: Express on :3000"]
    Voice["/api/voice"] --> STT["STT chain<br/>Wispr → Sarvam<br/>(dual-check)"]
    Text["/api/text"]
    STT --> Norm["Normaliser<br/>(number words, ₹, commas)"]
    Text --> Norm
    Norm --> Dialog["Dialog engine<br/>(pending question per device)"]
    Dialog --> Rules["Rule parser"]
    Rules -. "low confidence" .-> LLM["Sarvam LLM<br/>(JSON schema + zod)"]
    Dialog --> DB[("SQLite<br/>/data/kamai.db")]
    Dialog --> Tpl["Reply templates<br/>hi / mr / ta"] --> TTS["Sarvam TTS<br/>+ disk cache"]
  end

  Wav -->|multipart| Voice
  Wav -.->|offline| Q -.->|back online| Voice
  WS -->|transcript| Text
  TTS -->|JSON + base64 audio| Play
```

**How a turn works:**

1. **Capture.** Tapping the mic starts voice activity detection (VAD), which ends the clip after about 1.2 s of silence; there is a 15 s cap. Clips shorter than 400 ms never reach the server. With no STT key, Chrome's built-in recogniser is used instead and the transcript goes to `/api/text`.
2. **Speech-to-text.** The server tries Wispr, then Sarvam. With both keys set, it runs them in parallel and compares the amounts they heard.
3. **Normalise.** Number words in all three languages, and in Roman spellings, become digits: "dedh sau" → 150, "तीनशे" → 300, "முன்னூறு" → 300, "1,00,000" → 100000.
4. **Understand.** The rule parser always runs first. The LLM is only called when the rules aren't confident and a key is set. Amounts the LLM returns that the user never said are dropped.
5. **Dialog.** A per-device state machine handles follow-up questions: "250 ya 350?", "कितने का CNG?", confirming large amounts, and the 15 s expiry. After 3 failed attempts in a row it opens the keypad.
6. **Reply.** Fixed templates in each language, spoken by Sarvam Bulbul (cached by text) or by the phone's own voice.

### Repo layout

```
├── Dockerfile, docker-compose.yml, .env.example, SPEC.md
├── server/                 Node 20 + Express 4 (TypeScript, compiled with tsc)
│   └── src/
│       ├── routes/         voice, text, entries, profile, summary, report, tts, demo, config
│       ├── stt/            wispr.ts, sarvam.ts, chain + dual-check
│       ├── nlu/            normalise.ts, lexicon.ts, rules.ts, llm.ts
│       ├── dialog/         engine.ts (pending state machine)
│       ├── replies/        templates.ts (hi / mr / ta)
│       ├── tts/            Sarvam bulbul:v3 + sha1 file cache
│       ├── logic/          summary, stock plan, PDF report, demo data
│       ├── db.ts           better-sqlite3 schema and queries
│       └── tests/          vitest suites
└── web/                    React 18 + Vite 5 + Tailwind 3 PWA
    └── src/
        ├── voice/          VAD recorder, WAV encoder, browser STT, player, offline queue
        ├── screens/        Onboarding, Home, Summary, Settings
        ├── components/     MicButton, EntryCard, Keypad, ChoiceButtons, ProviderChips, …
        ├── store.ts        Zustand store
        └── i18n/           UI strings (hi / mr / ta / en)
```

---

## What it understands

| Say (example) | Result |
| --- | --- |
| "Uber ride 320 cash" · "ola ki ride 3,20" · "₹450 rapido upi" | Income, with platform and payment mode |
| "CNG 250" · "सीएनजी दो सौ पचास भरा" · "petrol teen sau" · "toll 40" | Expense by category |
| "aloo 6 kilo 180 ka liya" | Stock purchase (item, quantity, unit, amount) |
| "50 plate gaye" | Vendor sale: plates × the user's plate price |
| "aloo khatam" · "बटाटा संपला" | Item ran out today (used by the stock plan) |
| "aaj kitna bacha?" · "is hafte ka hisaab" · "आज किती उरले" · "இன்னைக்கு எவ்வளவு மிச்சம்" | Spoken summary, compared with yesterday |
| "kal kya laun?" | Tomorrow's stock list, based on the same weekday in past weeks |
| "galat hai, pichla hatao" | Undo the last entry (within 10 minutes) |
| "loan ke liye record banao" | Monthly income PDF, plus a share sheet or WhatsApp |
| "250 ya 350" | Asks which one; answer by voice ("pehla") or by tapping |
| "300" (no context) | Driver: confirms it as income. A bare number right after an entry reuses that entry's type. |

Only the Hindi lines come from native-level writing. The reply lines, UI text and keywords for the other languages should be reviewed by native speakers before real use. Hindi, Marathi and Tamil live inline in `server/src/replies/templates.ts`, `server/src/nlu/lexicon.ts` and `web/src/i18n/ui-strings.ts`; the other seven languages are in the sibling `*.extra.ts` files (plus `server/src/nlu/numbers.extra.ts` for number words). Tests in `server/src/tests/languages.test.ts` check that every language has every reply line with the same placeholders.

## API

All routes are under `/api`. Every request except `health` and `config` needs an `X-Device-Id` header; plain links such as the PDF can use `?device=` instead. There is no login: the client creates a UUID on first launch and stores it in `localStorage`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` · `/config` | Liveness; which providers are active |
| GET · PUT · DELETE | `/profile` | Name, language, role, plate price |
| POST | `/onboarding` | Voice onboarding steps (name, role, plate price) |
| POST | `/voice` | Multipart WAV → STT → dialog → `VoiceResponse` |
| POST | `/stt` | Transcription only (used when replaying offline clips) |
| POST | `/text` | Transcript (browser STT, button taps, debug box) → `VoiceResponse`; `practice: true` (onboarding try-out) parses and replies without saving |
| POST | `/tts` | `audio/wav`, or 503 `tts_key_not_set` (also after the daily Sarvam cap) |
| GET · POST · DELETE | `/entries` | Today's entries; keypad entry; delete |
| GET | `/summary?period=today\|week\|month` | Totals, by day, by category |
| GET | `/report.pdf?month=YYYY-MM` | Bank-facing monthly income record |
| POST | `/demo/seed` · `/demo/reset` | Load or clear the 28-day sample data |

`/voice`, `/stt`, `/text`, `/tts` and `/onboarding` are rate-limited per device and per IP (see `RATE_LIMIT_PER_MIN`) and return `429 { error: "rate_limited" }` with a `Retry-After` header when over the limit.

## Third-party services and cost

| Dependency | Used for | Price (published, Nov 2026) | Mitigation |
| --- | --- | --- | --- |
| Wispr Flow API | Primary STT | No public per-minute API rate | Sarvam fallback, `STT_PRIMARY` switch, dual-check |
| Sarvam `saaras:v4` | STT fallback and dual-check | ₹30 per hour of audio | Timeouts, retries |
| Sarvam `bulbul:v3` | Spoken replies | ₹30 per 10,000 characters | Disk cache, with fixed phrases pre-warmed at startup |
| Sarvam `sarvam-105b` | Fallback understanding | Free tier / per-token | Rules first; most turns never reach the LLM; 6 s timeout |
| Browser speech APIs | Keyless fallback | Free | Chrome only |

Rough cost per active user per day (40 entries of about 3 s each): STT ≈ ₹1 (₹2 with dual-check) and TTS ≈ ₹4.8. TTS dominates, which is why replies are cached.

## Privacy

- No accounts and no cloud database. Everything stays in the SQLite file on the volume, scoped by device ID. On a hosted deploy, that file sits on the host's disk (on Render free, it is wiped on restart).
- Audio is sent to the STT provider only when a key is configured. It is not stored on the server.
- Settings has a **Reset** button that deletes the profile and all entries for the device.
