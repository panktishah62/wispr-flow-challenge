# Kamai Khata: Build Spec (Round 2 Prototype)

> Give this whole file to Claude Code as the source of truth. Put it in the repo root as `SPEC.md`. When something here conflicts with a guess, follow this file.

---

## 0. One-paragraph summary

Kamai Khata is a voice-first money diary for auto drivers and street food vendors in India. After each ride, sale or purchase, the user says one short line in Hindi, Marathi or Tamil, usually mixed with English ("Uber ride 320 cash", "CNG 250", "50 plate gaye"). The app turns it into a saved entry and speaks back a short confirmation. At night the user asks "aaj kitna bacha?" and hears their profit. Vendors ask "kal kya laun?" and hear a stock list based on their own past sales. At month end, the app makes an income record (PDF) the user can share with a bank. Typing is only an emergency fallback.

Hackathon theme: **Livelihoods and small business.**

---

## 1. Hard requirements (from the hackathon rules; do not break)

1. The whole app starts with `**docker compose up**` from the repo root, with no other steps.
2. It must start and show its main screen **even with no **`**.env**`** file and no API keys**. Every feature that needs a key shows "key not set" and falls back to the keyless path (section 6.5).
3. Commit a `**.env.example**` listing every environment variable with placeholder values. **Never commit real keys.** Add `.env` to `.gitignore`.
4. **Voice-first**: users give input by voice. The keypad exists only as a fallback after repeated failures, plus a manual entry button in settings.
5. The repo must be public and include a README with: what it is, how to run, the env vars, the architecture diagram and a link to the demo video.
6. Any stack is allowed as long as it runs with Docker Compose. The stack below is final; don't swap it.

---

## 2. Final tech stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Language | TypeScript everywhere | `strict: true` |
| Frontend | React 18 + Vite 5 + Tailwind CSS 3 | Mobile-first PWA via `vite-plugin-pwa` |
| Client state | Zustand | One store: profile, today totals, dialog UI state |
| Voice capture | `@ricky0123/vad-web` (Silero VAD) | Gives 16 kHz Float32 audio on speech end |
| Offline queue | `idb-keyval` (IndexedDB) | Stores pending WAV blobs only |
| Backend | Node 20 LTS + Express 4 | Serves the API **and** the built frontend (one container) |
| Uploads | `multer` (memory storage, 2 MB limit) |  |
| Validation | `zod` | All request bodies and LLM output |
| Database | SQLite via `better-sqlite3` | File at `/data/kamai.db` on a Docker volume |
| PDF | `pdfkit` | English labels (bank-facing), so no Indic font shaping is needed |
| HTTP client | Native `fetch` (Node 20) with `AbortController` timeouts |  |
| Tests | `vitest` | Parser, number normaliser, dialog engine, stock planner |
| Container | One `Dockerfile` (multi-stage), one `docker-compose.yml` service |  |

### 2.1 Voice and AI providers (third-party dependencies)

| Role | Primary | Fallback 1 | Fallback 2 (keyless) |
| --- | --- | --- | --- |
| Speech-to-text (STT) | **Wispr Flow REST API** | **Sarvam **`**saaras:v4**`, mode `codemix` | Browser Web Speech API (`webkitSpeechRecognition`), Chrome only |
| Understanding (intent + slots) | **Rule-based parser** (in code, always runs first) | **Sarvam **`**sarvam-105b**` chat completions with JSON schema | Rule parser only (returns `unknown` when rules fail) |
| Text-to-speech (TTS) | **Sarvam **`**bulbul:v3**`, speaker `priya` | n/a | Browser `speechSynthesis` |

Why the rule parser comes first: most utterances are short and repetitive ("CNG 250"). Rules are instant, free and deterministic. The LLM is only called when rules can't produce a confident result.

---

## 3. Architecture

```
 Phone browser (Chrome, Android)                       Docker container "app" (Node 20)
 ┌───────────────────────────────────┐                 ┌───────────────────────────────────────────┐
 │ React PWA                          │                 │ Express                                    │
 │  • Mic button → VAD (16 kHz)       │  POST /api/voice│  /api/voice                                │
 │  • WAV encode + loudness (dBFS)    │ ───────────────▶│   1. STT chain: Wispr → Sarvam             │
 │  • Plays reply audio / caption     │                 │      (optional dual-check, section 6.3)    │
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

- **One container** serves the static frontend (`/`) and the API (`/api/*`) on port **3000**.
- No login. The client creates a UUID on first launch, saves it in `localStorage` and sends it as the `X-Device-Id` header on every request. All data is scoped by device ID.
- The microphone needs a secure context. `http://localhost:3000` counts as secure. A deployed link must be HTTPS.

---

## 4. Repo layout

```
kamai-khata/
├── SPEC.md                 # this file
├── README.md
├── .env.example
├── .gitignore              # node_modules, dist, .env, data/
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── package.json            # npm workspaces: ["web", "server"]
├── web/
│   ├── index.html
│   ├── vite.config.ts      # PWA plugin + static-copy of VAD/onnx assets + /api proxy to :3000 in dev
│   ├── tailwind.config.ts
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                 # routes: Onboarding, Home, Summary, Settings
│       ├── api.ts                  # fetch wrapper (adds X-Device-Id, timeouts)
│       ├── store.ts                # Zustand
│       ├── i18n/ui-strings.ts      # on-screen labels in hi/mr/ta/en
│       ├── voice/
│       │   ├── recorder.ts         # MicVAD wrapper → {wavBlob, durationMs, rmsDb}
│       │   ├── wav.ts              # Float32 → 16-bit PCM WAV (16 kHz, mono)
│       │   ├── browserStt.ts       # Web Speech API fallback (maxAlternatives = 3)
│       │   ├── player.ts           # plays base64 WAV, else speechSynthesis
│       │   └── offlineQueue.ts     # idb-keyval queue + flush on 'online'
│       ├── screens/ Onboarding.tsx Home.tsx Summary.tsx Settings.tsx
│       └── components/ MicButton.tsx EntryCard.tsx ChoiceButtons.tsx Keypad.tsx ProviderChips.tsx KeyBanner.tsx
└── server/
    └── src/
        ├── index.ts                # Express app, static files, routes
        ├── config.ts               # reads env, exposes which providers are active
        ├── db.ts                   # better-sqlite3 + migrations
        ├── routes/ voice.ts text.ts entries.ts profile.ts summary.ts report.ts tts.ts demo.ts config.ts
        ├── stt/ wispr.ts sarvam.ts index.ts        # chain + dual-check
        ├── nlu/
        │   ├── normalise.ts        # number words → digits, ₹/commas, lowercase Latin
        │   ├── lexicon.ts          # keyword lists per language (section 7)
        │   ├── rules.ts            # rule parser
        │   ├── llm.ts              # Sarvam sarvam-105b with JSON schema
        │   └── index.ts            # rules → LLM fallback → ParsedIntent
        ├── dialog/engine.ts        # pending-state machine (section 8)
        ├── replies/templates.ts    # spoken reply templates (section 9)
        ├── tts/ sarvam.ts cache.ts
        ├── logic/ summary.ts stockPlan.ts report.ts
        └── tests/ *.test.ts
```

---

## 5. Docker, env and running

### 5.1 `Dockerfile` (multi-stage)

```
FROM node:20-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY web/package.json web/
COPY server/package.json server/
RUN npm ci
COPY . .
RUN npm run build            # builds web → web/dist and server → server/dist

FROM node:20-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/server/package.json server/
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/web/dist ./web/dist
RUN mkdir -p /data
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/dist/index.js"]
```

### 5.2 `docker-compose.yml`

```
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:            # Compose reads .env automatically if it exists; every value has a default, so no .env is needed
      WISPR_API_KEY: ${WISPR_API_KEY:-}
      SARVAM_API_KEY: ${SARVAM_API_KEY:-}
      STT_PRIMARY: ${STT_PRIMARY:-wispr}
      STT_DUAL_CHECK: ${STT_DUAL_CHECK:-true}
      LLM_ENABLED: ${LLM_ENABLED:-true}
      TTS_SPEAKER: ${TTS_SPEAKER:-priya}
      TTS_PACE: ${TTS_PACE:-0.9}
      LARGE_AMOUNT_CONFIRM: ${LARGE_AMOUNT_CONFIRM:-5000}
    volumes:
      - kamai-data:/data
    restart: unless-stopped
volumes:
  kamai-data:
```

> Don't use `env_file:` here. A plain `env_file: .env` makes `docker compose up` fail when the file is missing, which breaks the "runs with no .env" rule. Test `docker compose up` with **no** `.env` file before submitting.

### 5.3 `.env.example`

```
# Speech-to-text (primary). Leave empty to skip.
WISPR_API_KEY=your-wispr-api-key-here
# Sarvam: used for STT fallback, LLM fallback and TTS. Leave empty to skip.
SARVAM_API_KEY=your-sarvam-api-key-here

# Optional tuning (defaults shown)
STT_PRIMARY=wispr              # wispr | sarvam
STT_DUAL_CHECK=true            # when both keys exist, run both STT engines and compare amounts
LLM_ENABLED=true               # false = rule parser only
TTS_SPEAKER=priya              # any bulbul:v3 speaker, lowercase
TTS_PACE=0.9
LARGE_AMOUNT_CONFIRM=5000      # ₹; entries above this need a yes/no
PORT=3000
DATA_DIR=/data
```

### 5.4 Run commands (put these in the README)

```
cp .env.example .env    # optional; the app runs without it
docker compose up --build
# open http://localhost:3000 in Chrome (desktop or Android with port forwarding)
```

---

## 6. Voice pipeline (exact behaviour)

### 6.1 Capture (client)

- **Tap-to-talk.** Tapping the mic button starts `MicVAD`. VAD ends the utterance automatically after silence. A second tap stops it manually. Hard cap: 15 s.
- VAD settings: speech-end silence ≈ **1.2 s**, minimum speech ≈ **400 ms**, pre-speech padding ≈ 300 ms. Check the current `@ricky0123/vad-web` API docs for exact option names (they changed between versions: `redemptionFrames` vs `redemptionMs`, and so on).
- Copy VAD and onnxruntime assets into `web/dist` with `vite-plugin-static-copy`: `vad.worklet.bundle.min.js`, `silero_vad_*.onnx`, and the onnxruntime-web `*.wasm` and `*.mjs` files. Set `baseAssetPath` and `onnxWASMBasePath` to `/vad/`.
- `getUserMedia` constraints: `{ echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }` (pass through VAD's `getStream` option).
- On speech end: take the Float32Array (16 kHz), compute **RMS in dBFS** (`20*log10(rms)`) and the duration, then encode to **16-bit PCM mono WAV at 16 kHz**.
- VAD misfire (speech shorter than the minimum): don't call the server. Play the local `no_speech` reply.
- UI states for the mic button: `idle` (blue), `listening` (pulsing red ring), `thinking` (spinner), `speaking` (green wave). Haptic feedback with `navigator.vibrate(30)` on start and stop.

### 6.2 Request

`POST /api/voice` (multipart): `audio` (WAV), `lang` (`hi|mr|ta`), `rmsDb` (number), `durationMs` (number), `clientTs` (ISO string).

If the request fails because the device is offline, put the WAV and metadata into the IndexedDB queue (section 10.9).

### 6.3 STT chain (server)

```
if WISPR key and STT_PRIMARY=wispr:      primary = Wispr,  secondary = Sarvam (if key)
else if SARVAM key:                       primary = Sarvam, secondary = Wispr (if key)
else:                                     return 503 { error: "stt_key_not_set" }  → client switches to browser STT
```

- Call the primary with a **5 s timeout**. If it errors, times out or returns empty text, call the secondary with a 5 s timeout.
- **Dual-check** (`STT_DUAL_CHECK=true` and both keys set): call Wispr and Sarvam **in parallel**, normalise both transcripts and extract the amount from each. If both found an amount and they differ, return both as candidates for the "250 bola ya 350?" question (section 8). Otherwise use the primary's transcript. This is the main defence against misheard numbers.
- Return `{ text, provider, alternatives: string[] }`.

**Wispr Flow request**

```
POST https://platform-api.wisprflow.ai/api/v1/dash/api
Authorization: Bearer ${WISPR_API_KEY}
Content-Type: application/json

{
  "audio": "<base64 of the 16 kHz WAV>",
  "language": ["hi"],                       // "hi" | "mr" | "ta" from the profile
  "context": {
    "app": { "name": "Kamai Khata", "type": "other" },
    "dictionary_context": ["Ola","Uber","Rapido","CNG","petrol","toll","parking","UPI","PhonePe","GPay","cash","aloo","tel","pav","besan","chai","plate","udhaar"],
    "user_first_name": "<profile.name>"
  }
}
```

Response fields used: `text`, `detected_language`. Wispr cleans up text (removes fillers, may format numbers as `₹320` or `3,20`), and the normaliser handles that. If the API rejects the body for a missing `properties` field, add `"properties": {}`. The docs mark it deprecated but the OpenAPI spec still lists it as required.

**Sarvam STT request**

```
POST https://api.sarvam.ai/speech-to-text
api-subscription-key: ${SARVAM_API_KEY}
Content-Type: multipart/form-data

file=@audio.wav
model=saaras:v4
mode=codemix                 # English words in Latin, Indic words in native script
language_code=hi-IN          # hi-IN | mr-IN | ta-IN
keyterms=["Ola","Uber","Rapido","CNG","UPI","PhonePe","GPay","aloo","pav","besan","plate"]   # JSON string, ≤50 terms
```

Response field used: `transcript`.

### 6.4 Text path

`POST /api/text` with JSON `{ text, alternatives?: string[], lang, confidence?: number }`. It runs the same steps after STT. Used by the browser STT fallback and by the dev "type instead" box (hidden behind `?debug=1`).

### 6.5 Keyless mode (no keys at all)

- `GET /api/config` returns `{ stt: { wispr: bool, sarvam: bool }, llm: bool, tts: bool }`.
- If neither STT key is set, the client uses `webkitSpeechRecognition` with `lang` = `hi-IN | mr-IN | ta-IN`, `maxAlternatives = 3` and `interimResults = false`, then sends the result to `/api/text` with the alternatives and the top result's confidence. Show a yellow banner: "Voice key not set: using browser speech (Chrome only)".
- If the browser has no `webkitSpeechRecognition` (Firefox, for example): show a red banner, "Voice needs Chrome or an API key", and show the keypad.
- If there is no TTS key: the server returns `replyAudio: null`, and the client speaks the reply with `speechSynthesis`, picking a voice whose `lang` starts with the profile language, then `hi-IN`, else caption only.
- **ProviderChips** in the header always show the active providers, for example `STT: Wispr · NLU: rules · TTS: Sarvam`. This helps judges see what's running.

### 6.6 Normalise (server, before parsing)

1. Unicode NFC, trim, collapse spaces. Lowercase Latin characters only.
2. Remove `₹`, `rs`, `rs.`, `rupees`, `rupaye`, `रुपये`, `रुपए`, `ரூபாய்` as standalone tokens (remember that an amount followed them).
3. Remove thousands separators inside numbers (`1,450` → `1450`, Indian style `1,00,000` → `100000`).
4. Convert native digits to ASCII (`०-९`, `௦-௯`).
5. Convert **number words** to digits in Hindi, Marathi, Tamil and English (`teen sau bees` / `तीन सौ बीस` / `three twenty` / `முன்னூற்று இருபது` → `320`). Build full 0–100 tables for each language, in native script and common Roman spellings, plus multipliers: hundred = `sau/सौ/शे/शंभर/நூறு/hundred`, thousand = `hazaar/हज़ार/हजार/ஆயிரம்/thousand`, lakh = `lakh/लाख/லட்சம்`, `dedh/डेढ़` (1.5), `dhai/ढाई` (2.5), `saade/साढ़े` (+0.5). English pairs like "three twenty" mean 320 only when directly followed or preceded by a money context word. Otherwise 3 and 20 stay separate.
6. Output `{ text, numbers: Array<{ value, start, end, unit?: 'kg'|'litre'|'plate'|'piece' }> }`, where `unit` is set when the number is directly followed by a unit word (section 7).

---

## 7. Understanding: intents, slots and the rule parser

### 7.1 Intent schema (shared by rules and LLM)

```
type Intent =
  | 'income' | 'expense' | 'sale' | 'stock_out' | 'purchase'
  | 'summary' | 'stock_plan' | 'undo' | 'loan_report'
  | 'set_plate_price' | 'yes' | 'no' | 'choose_first' | 'choose_second'
  | 'unknown';

interface ParsedIntent {
  intent: Intent;
  amount?: number;            // ₹, integer
  category?: string;          // see 7.3 (e.g. 'ride', 'cng', 'toll', 'stock')
  item?: string;              // vendor item key, e.g. 'aloo'
  qty?: number;               // plates, kg, litres
  unit?: 'plate'|'kg'|'litre'|'piece';
  payment?: 'cash'|'upi';
  platform?: 'uber'|'ola'|'rapido'|'direct';
  period?: 'today'|'week'|'month';     // for summary
  confidence: number;         // 0–1
  source: 'rules'|'llm';
}
```

`purchase` is a vendor buying stock: an expense with an item and quantity ("aloo 6 kilo 180"). It is saved as an expense with `category='stock'`.

### 7.2 Rule parser algorithm

1. Match keyword groups (7.3) against the normalised text. Matching is token-based, case-insensitive for Latin, and covers native-script and Roman variants.
2. Pick the intent by priority: `yes/no/choose_*` (only when the dialog is waiting for one) → `undo` → `loan_report` → `summary` → `stock_plan` → `set_plate_price` → `stock_out` → `sale` → `purchase` → `expense` → `income`.
3. Slots: - **amount** = the number that is *not* attached to a unit. If there are two or more such numbers → set `ambiguous: [a, b]` (the dialog engine asks which one). - **qty** = a number attached to `plate/kilo/kg/litre/piece` words. - **payment** from payment words. Default `cash`. - **platform** from platform words. Default `direct` for rides.
4. Confidence: - 0.95: intent keyword matched and exactly one amount (or none needed). - 0.75: intent inferred only from a category word (e.g. "petrol 300" → expense). - 0.5: an amount but no intent or category word ("300") → the dialog asks `ask_type`. - 0: nothing matched → go to LLM.
5. Bare number with no keyword: if the user's role is driver, treat it as `income` at confidence 0.5. The dialog asks "kamai hai ya kharcha?" unless the previous entry was in the last 15 s.

### 7.3 Lexicon (keyword groups; build `lexicon.ts` from this)

| Group | Hindi / Roman | Marathi | Tamil | English / brand |
| --- | --- | --- | --- | --- |
| income | सवारी, भाड़ा, bhada, kamai, कमाई, मिला, mila | भाडं, कमाई, मिळाले | சவாரி, வருமானம், கிடைச்சது | ride, trip, fare, earned |
| platform | — | — | — | uber, ola, rapido, namma yatri |
| expense (generic) | खर्चा, kharcha, दिया, diya, भरा, bhara | खर्च, दिले, भरले | செலவு, கொடுத்தேன் | spent, paid |
| cat: cng | सीएनजी | सीएनजी | சிஎன்ஜி | cng, gas (driver role) |
| cat: petrol/diesel | पेट्रोल, डीज़ल | पेट्रोल, डिझेल | பெட்ரோல், டீசல் | petrol, diesel |
| cat: toll / parking | टोल, पार्किंग | टोल, पार्किंग | டோல், பார்க்கிங் | toll, parking |
| cat: rent | किराया, kiraya, रेंट | भाडे (with "रिक्षा"), रेंट | வாடகை | rent |
| cat: repair | मरम्मत, रिपेयर, पंक्चर | दुरुस्ती, पंक्चर | ரிப்பேர், பஞ்சர் | repair, puncture, service |
| cat: commission | कमीशन | कमिशन | கமிஷன் | commission |
| cat: food | खाना, चाय | जेवण, चहा | சாப்பாடு, டீ | food, chai, tea |
| vendor items | आलू/aloo, तेल/tel, पाव/pav, बेसन/besan, प्याज़/pyaz, गैस/सिलेंडर, मसाला | बटाटा, तेल, पाव, बेसन, कांदा, गॅस | உருளைக்கிழங்கு, எண்ணெய், பாவ், கடலை மாவு, வெங்காயம், கேஸ் | potato, oil, onion, cylinder |
| unit: plate | प्लेट, plate | प्लेट | பிளேட் | plate |
| unit: kg / litre / piece | किलो, kilo, लीटर, पीस | किलो, लिटर, नग | கிலோ, லிட்டர், பீஸ் | kg, litre, pcs |
| sale | बिके, गए, gaye, बेचे | विकल्या, गेल्या | விற்றது, போச்சு | sold |
| stock_out | ख़त्म, खत्म, khatam | संपले, संपला | தீர்ந்தது, முடிஞ்சது | finished, over, khatam |
| purchase | लिया, liya, खरीदा, लाया | घेतले, आणले | வாங்கினேன் | bought |
| summary | कितना बचा, kitna bacha, हिसाब, hisaab, मुनाफ़ा | किती उरले, हिशोब, नफा | எவ்வளவு மிச்சம், கணக்கு, லாபம் | profit, total, summary |
| period | आज/aaj, हफ्ते/hafte, महीने/mahine | आज, आठवडा, महिना | இன்று, இன்னைக்கு, வாரம், மாசம் | today, week, month |
| stock_plan | कल क्या लाऊँ, kal kya laun, क्या लाना | उद्या काय आणू | நாளைக்கு என்ன வாங்கணும் | what to buy tomorrow |
| undo | गलत, galat, पिछला हटाओ, hatao, कैंसल | चूक, मागचं काढ, रद्द | தப்பு, கடைசியை நீக்கு | wrong, undo, cancel, delete |
| loan_report | लोन, रिकॉर्ड, record | कर्ज, लोन, रेकॉर्ड | கடன், லோன், ரெக்கார்டு | loan, report, record |
| set*plate*price | एक प्लेट … का, प्लेट का रेट | एक प्लेट … ला | ஒரு பிளேட் … | plate price |
| yes | हाँ, haan, हां, जी, सही, ठीक | हो, होय, बरोबर | ஆமாம், சரி | yes, ok, correct |
| no | नहीं, nahi, ना, na, गलत | नाही, नको | இல்லை, வேண்டாம் | no |
| choose_first / second | पहला, pehla / दूसरा, doosra | पहिला / दुसरा | முதல் / இரண்டாவது | first / second |
| payment: upi | यूपीआई, ऑनलाइन, gpay, phonepe, paytm | — | — | upi, online, gpay, phonepe, paytm |
| payment: cash | नकद, कैश | रोख, कॅश | ரொக்கம், கேஷ் | cash |

Tell the team: a native speaker should review the Marathi and Tamil words before the demo.

### 7.4 LLM fallback (Sarvam `sarvam-105b`)

Called only when the rule confidence is 0, or 0.5 with `LLM_ENABLED=true`. Timeout: **6 s**. On timeout or error, return `{ intent: 'unknown', confidence: 0 }`.

```
POST https://api.sarvam.ai/v1/chat/completions
api-subscription-key: ${SARVAM_API_KEY}
Content-Type: application/json

{
  "model": "sarvam-105b",
  "temperature": 0,
  "reasoning_effort": null,
  "max_tokens": 200,
  "response_format": { "type": "json_schema", "json_schema": { "name": "parsed_intent", "strict": true, "schema": <JSON schema of ParsedIntent minus 'source'> } },
  "messages": [
    { "role": "system", "content": "<SYSTEM PROMPT below>" },
    { "role": "user", "content": "role=<driver|vendor>; lang=<hi|mr|ta>; pending=<pending slot or none>; text=<normalised text>" }
  ]
}
```

System prompt (use exactly this):

```
You convert one short spoken sentence from an Indian auto driver or street food vendor into JSON.
The sentence may mix Hindi, Marathi or Tamil with English. Numbers are already digits.
Intents: income (money earned, e.g. a ride fare), expense (money spent), purchase (vendor bought stock, has item and usually qty),
sale (plates sold), stock_out (an item ran out), summary (asks profit/total; set period today/week/month),
stock_plan (asks what to buy tomorrow), undo (last entry was wrong / delete it), loan_report (wants income record for a loan),
set_plate_price (states the price of one plate), yes, no, choose_first, choose_second, unknown.
Rules: amount is rupees as an integer. qty is a count of plates/kg/litres. Never invent an amount that is not in the sentence.
If unsure, use intent "unknown" and confidence below 0.5. Output only JSON matching the schema.
```

Strict JSON schemas usually need every property listed as required. Make all fields required and allow `null` for the optional ones (e.g. `"amount": {"type": ["integer","null"]}`), then convert nulls to `undefined` after parsing. If the API rejects `json_schema`, fall back to `{"type":"json_object"}` and rely on zod.

Validate the response with zod. If invalid, retry once. If still invalid → `unknown`.

---

## 8. Dialog engine (server, per device, in memory)

State is kept per `deviceId` in a `Map`. Any pending state **expires after 15 s**, and then the next utterance is treated fresh.

```
type Pending =
  | { kind: 'none' }
  | { kind: 'choose_amount'; candidates: [number, number]; draft: Draft }   // "250 bola ya 350?"
  | { kind: 'confirm_large'; draft: Draft }                                  // "5000 sahi hai?"
  | { kind: 'ask_slot'; slot: 'amount' | 'type'; draft: Draft }             // "Kitne ka CNG?" / "Kamai hai ya kharcha?"
  | { kind: 'confirm_share'; reportUrl: string };                           // "WhatsApp pe bhejun?"
```

Processing order for each utterance:

1. **No speech or noise.** If the transcript is empty: if `rmsDb > -20`, reply `noisy` and send `vibrate: [80,60,80]`; otherwise reply `no_speech`. Increment `failCount`.
2. **Pending present?** - `choose_amount`: accept `choose_first`/`choose_second`, or a number equal to one of the candidates, or a tap (`POST /api/text` with `text` = the number). Save the draft with the chosen amount. Anything else → repeat the question once, then cancel with `cancelled`. - `confirm_large`: `yes` → save. `no` → reply `cancelled`. A new number → replace the amount, then save if it's under the limit or ask again if it isn't. - `ask_slot amount`: the first number found completes the draft. `ask_slot type`: income or expense keywords (or `yes` = income for drivers) complete it. - `confirm_share`: `yes` → response `ui.action = 'share_report'`. `no` → `cancelled`.
3. **Parse** (rules → LLM).
4. **Ambiguity checks** before saving any money entry: - Two candidate amounts (from the parser's `ambiguous` field, dual-check STT, or browser STT alternatives whose amounts differ while the top confidence is \< 0.7) → `choose_amount`. - Confidence \< 0.7 with one amount and no alternatives → ask `confirm_large`-style yes/no: "{amount} सही है?" - Amount > `LARGE_AMOUNT_CONFIRM` **or** > 3× the user's average entry amount for that intent (with at least 10 entries) → `confirm_large`. - Amount missing on income, expense or purchase → `ask_slot amount`. - Intent unclear but amount present → `ask_slot type`.
5. **Act** (section 10) and reply. Reset `failCount` to 0 on success.
6. **Unknown** → reply `unknown`. Increment `failCount`.
7. If `failCount >= 3` → include `ui.showKeypad = true` and reply `keypad_fallback`. Reset the count after a keypad entry.

### 8.1 `/api/voice` and `/api/text` response shape

```
interface VoiceResponse {
  transcript: string;
  sttProvider: 'wispr'|'sarvam'|'browser'|null;
  nluSource: 'rules'|'llm'|null;
  intent: Intent;
  replyText: string;                 // shown as caption
  replyAudio: string | null;         // base64 WAV from Bulbul, or null → client uses speechSynthesis
  entry?: Entry;                     // created or deleted entry
  today: { income: number; expense: number; profit: number };
  ui: {
    pending: Pending['kind'];
    choices?: [number, number];      // render two big buttons
    yesNo?: boolean;                 // render big ✓ and ✗ buttons
    showKeypad?: boolean;
    vibrate?: number[];
    action?: 'share_report';
    reportUrl?: string;
  };
}
```

---

## 9. Spoken replies (templates)

Rules: replies are short (under 12 words where possible) and in the profile language. Keep these English words as they are: ride, CNG, UPI, WhatsApp. Numbers stay as digits; Bulbul reads them (send `enable_preprocessing: true`). Hindi uses a female voice, so first-person verbs are feminine (दूँगी, पाऊँगी).

| Key | Hindi (hi) | Marathi (mr) | Tamil (ta) |
| --- | --- | --- | --- |
| `income_saved` | {amount} रुपये कमाई जोड़ी। आज की कमाई {todayIncome}। | {amount} रुपये कमाई जोडली. आजची कमाई {todayIncome}. | {amount} ரூபாய் வருமானம் சேர்த்தேன். இன்றைய வருமானம் {todayIncome}. |
| `expense_saved` | {amount} रुपये {category} खर्चा लिखा। | {category} खर्च {amount} रुपये लिहिला. | {category} செலவு {amount} ரூபாய் எழுதினேன். |
| `purchase_saved` | {qty} {unit} {item}, {amount} रुपये लिखा। | {qty} {unit} {item}, {amount} रुपये लिहिले. | {qty} {unit} {item}, {amount} ரூபாய் எழுதினேன். |
| `sale_saved` | {qty} प्लेट लिखे। आज {todayPlates} प्लेट। | {qty} प्लेट लिहिल्या. आज {todayPlates} प्लेट. | {qty} பிளேட் எழுதினேன். இன்று {todayPlates} பிளேட். |
| `stock_out_saved` | {item} खत्म, नोट किया। | {item} संपले, नोंद केली. | {item} தீர்ந்தது, குறித்துக்கொண்டேன். |
| `summary` | {periodWord} कमाई {income}, खर्चा {expense}, मुनाफा {profit}। {compare} | {periodWord} कमाई {income}, खर्च {expense}, नफा {profit}. {compare} | {periodWord} வருமானம் {income}, செலவு {expense}, லாபம் {profit}. {compare} |
| `compare_more` / `compare_less` | कल से {diff} ज़्यादा। / कल से {diff} कम। | कालपेक्षा {diff} जास्त. / कालपेक्षा {diff} कमी. | நேற்றை விட {diff} அதிகம். / நேற்றை விட {diff} குறைவு. |
| `stock_plan` | कल {weekday} है। {items} लाइए। | उद्या {weekday} आहे. {items} आणा. | நாளை {weekday}. {items} வாங்குங்கள். |
| `stock_plan_no_data` | एक हफ्ते का हिसाब होने के बाद बता पाऊँगी। | एक आठवड्याचा हिशोब झाल्यावर सांगू शकेन. | ஒரு வாரக் கணக்கு சேர்ந்த பிறகு சொல்ல முடியும். |
| `undo_done` | पिछला {amount} {category} हटाया। | मागचं {amount} {category} काढलं. | கடைசி {amount} {category} நீக்கினேன். |
| `undo_nothing` | हटाने के लिए कुछ नहीं है। | काढण्यासाठी काही नाही. | நீக்க எதுவும் இல்லை. |
| `choose_amount` | {a} बोला या {b}? | {a} म्हणालात की {b}? | {a} சொன்னீங்களா, {b} சொன்னீங்களா? |
| `confirm_amount` | {amount} सही है? हाँ या ना? | {amount} बरोबर आहे का? हो की नाही? | {amount} சரியா? ஆமாம் அல்லது இல்லை? |
| `ask_amount` | कितने का {category}? | {category} किती रुपयांचं? | {category} எவ்வளவு? |
| `ask_type` | कमाई है या खर्चा? | कमाई आहे की खर्च? | வருமானமா, செலவா? |
| `no_speech` | कुछ सुना नहीं, फिर से बोलिए। | काही ऐकू आलं नाही, पुन्हा बोला. | எதுவும் கேட்கவில்லை, மீண்டும் சொல்லுங்கள். |
| `noisy` | शोर ज़्यादा है। फ़ोन मुँह के पास लाकर बोलिए। | आवाज खूप आहे. फोन तोंडाजवळ धरून बोला. | சத்தம் அதிகம். போனை வாய் அருகே வைத்து பேசுங்கள். |
| `unknown` | समझ नहीं आया। ऐसे बोलिए: राइड 300, या CNG 200। | समजलं नाही. असं बोला: राइड 300, किंवा CNG 200. | புரியவில்லை. இப்படி சொல்லுங்கள்: ரைடு 300, அல்லது CNG 200. |
| `cancelled` | ठीक है, नहीं लिखा। | ठीक आहे, लिहिलं नाही. | சரி, எழுதவில்லை. |
| `keypad_fallback` | बटन से लिख दीजिए। | बटण वापरून लिहा. | பட்டனில் பதிவு செய்யுங்கள். |
| `offline_saved` | नेट नहीं है। नेट आने पर लिख दूँगी। | नेट नाही. नेट आल्यावर लिहीन. | இணையம் இல்லை. இணையம் வந்ததும் எழுதுவேன். |
| `loan_ready` | रिकॉर्ड बन गया। WhatsApp पे भेजूँ? | रेकॉर्ड तयार झालं. WhatsApp वर पाठवू का? | பதிவு தயார். WhatsApp-ல் அனுப்பட்டுமா? |
| `plate_price_saved` | एक प्लेट {amount} रुपये, सेव किया। | एक प्लेट {amount} रुपये, सेव केलं. | ஒரு பிளேட் {amount} ரூபாய், சேமித்தேன். |
| `ask_name` | आपका नाम क्या है? | तुमचं नाव काय? | உங்கள் பெயர் என்ன? |
| `ask_role` | आप ऑटो चलाते हैं या ठेला लगाते हैं? | तुम्ही रिक्षा चालवता की गाडी लावता? | நீங்கள் ஆட்டோ ஓட்டுகிறீர்களா, கடை வைத்திருக்கிறீர்களா? |
| `ask_plate_price` | एक प्लेट कितने की बेचते हैं? | एक प्लेट किती रुपयांना विकता? | ஒரு பிளேட் எவ்வளவுக்கு விற்கிறீர்கள்? |
| `welcome` | नमस्ते {name}! कमाई या खर्चा बोलिए। | नमस्कार {name}! कमाई किंवा खर्च बोला. | வணக்கம் {name}! வருமானம் அல்லது செலவு சொல்லுங்கள். |

Also add maps for category display names (`cng` → "CNG", `toll` → टोल/टोल/டோல், and so on), item names in each language, weekday names and period words (आज/इस हफ्ते/इस महीने; आज/या आठवड्यात/या महिन्यात; இன்று/இந்த வாரம்/இந்த மாதம்).

Have a native speaker check the Marathi and Tamil lines before recording the demo.

### 9.1 TTS (Sarvam Bulbul v3)

```
POST https://api.sarvam.ai/text-to-speech
api-subscription-key: ${SARVAM_API_KEY}
Content-Type: application/json

{ "text": "<reply>", "language_code": "hi-IN", "model": "bulbul:v3", "speaker": "priya",
  "pace": 0.9, "speech_sample_rate": 22050, "output_audio_codec": "wav", "enable_preprocessing": true }
```

- The response has `audios[0]` (base64 WAV). Return it as `replyAudio`.
- **Cache**: key = `sha1(lang|speaker|pace|text)`, stored as files in `/data/tts-cache/`. On server start, pre-warm all templates that have no variables (`no_speech`, `noisy`, `unknown`, `ask_type`, `cancelled`, and so on) for all three languages, in the background, only if the key is set.
- TTS timeout: 5 s. On failure → `replyAudio: null` (the client falls back to `speechSynthesis`).

---

## 10. Features and logic

### 10.1 Onboarding (voice-led, first launch only)

1. Screen with three big language buttons: **हिंदी · मराठी · தமிழ்** (tap; voice can't be used before the language is known).
2. The app speaks `ask_name` → the user says their name → keep the transcript as `name`. Strip filler such as "mera naam".
3. The app speaks `ask_role` → the user answers (driver keywords: ऑटो/रिक्षा/ஆட்டோ/auto/driver; vendor keywords: ठेला/गाडी/கடை/stall/vendor). Also show two big tap buttons.
4. Vendors only: `ask_plate_price` → a number → `plate_price`.
5. Speak `welcome`. Show a "Load demo data" button (section 10.8) and a "Start fresh" button.

### 10.2 Income, expense, purchase, sale, stock_out

- `income`: save `{type:'income', amount, category: 'ride', platform, payment}`.
- `expense`: save `{type:'expense', amount, category}`.
- `purchase`: save `{type:'expense', category:'stock', item, qty, unit, amount}`. If the amount is missing → `ask_slot amount`.
- `sale`: save `{type:'income', category:'sale', item?, qty, amount}`. If there's no amount, use `qty × profile.plate_price`. If `plate_price` is not set, save the qty only with amount 0, and on the next turn ask `ask_plate_price`.
- `stock_out`: save `{type:'event', category:'stock_out', item}` with the timestamp.

### 10.3 Summary

- `today`: sum income and expense for the local date (Asia/Kolkata) → `profit = income − expense`.
- Compare with yesterday's profit → `compare_more` / `compare_less`. Skip if yesterday has no entries.
- `week`: last 7 days including today. `month`: calendar month to date.

### 10.4 Stock plan (vendors)

For each item bought in the last 28 days: 1. Find the purchases of that item on the **same weekday as tomorrow** in the last 4 weeks. 2. `base = average qty` over those days (ignore days with no purchase of that item). 3. If any `stock_out` event for that item happened **before 20:00** on those days → `base × 1.10`. 4. Round to the nearest 0.5. Speak at most 4 items, in order of amount spent. 5. If the profile has fewer than 7 distinct days of entries → `stock_plan_no_data`.

### 10.5 Undo

Delete the most recent saved entry (any type) from the last **10 minutes** → `undo_done`. If there is none → `undo_nothing`. The UI also shows an "↶ Undo" chip on the newest card for 10 seconds.

### 10.6 Loan report

- `GET /api/report.pdf?month=YYYY-MM`. pdfkit, A4, English, one page:
- Title "Kamai Khata – Monthly Income Statement". Name, role, month, generated date.
- Table: total income, total expenses, net income, days worked, average daily net, best day, income by platform (drivers) or plates sold (vendors), and a cash vs UPI split.
- A small bar chart of daily net (drawn with rectangles).
- Footer: "Self-recorded by voice in Kamai Khata. Entries can be verified on request."
- Voice flow: `loan_report` → build the URL → reply `loan_ready` → pending `confirm_share` → `yes` → client fetches the PDF and calls `navigator.share({ files: [pdfFile], title })`. If file sharing isn't supported → open a `https://wa.me/?text=` link with a text summary, and offer a PDF download.

### 10.7 Keypad fallback

Opens as a bottom sheet: a big numeric keypad (digits 64 px), category buttons with icons (Ride, CNG, Toll, Food, Stock, Sale) and a ✓ button. It calls `POST /api/entries`. Closing it returns to the mic. It is also reachable from Settings → "Manual entry".

### 10.8 Demo data (important for the video and for judges)

`POST /api/demo/seed { role }` creates 28 days of realistic entries for the device: - **Driver**: 12–20 rides a day, ₹80–450 each, a mix of Uber, Ola, Rapido and direct; CNG ₹200–350 once or twice a day; daily rent ₹350; occasional toll ₹40 and food ₹60; about 70% cash and 30% UPI. - **Vendor**: plate price ₹30; 60–140 plates a day, with a weekend bump of +30%; daily purchases of aloo 4–8 kg (₹30/kg), tel 1–3 litres (₹140/litre), pav 60–150 pieces (₹3 each), besan 1–2 kg; stock_out of aloo before 20:00 on about 3 Saturdays. - Use a seeded random generator so the data is the same every run. Also add `POST /api/demo/reset`.

### 10.9 Offline

- `vite-plugin-pwa` caches the app shell, so the page opens offline.
- If `/api/voice` fails with a network error: save `{wav, lang, rmsDb, durationMs, clientTs}` to IndexedDB, add a grey "Pending" card, and speak `offline_saved` with `speechSynthesis` (pre-recorded text).
- On the `online` event and on app start: send queued items in order, replace the pending cards with the results, and speak a short combined confirmation ("3 entries written") or each reply.

---

## 11. Data model (SQLite)

```
CREATE TABLE IF NOT EXISTS profiles (
  device_id   TEXT PRIMARY KEY,
  name        TEXT,
  lang        TEXT NOT NULL DEFAULT 'hi' CHECK (lang IN ('hi','mr','ta')),
  role        TEXT CHECK (role IN ('driver','vendor')),
  plate_price INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS entries (
  id          TEXT PRIMARY KEY,               -- uuid
  device_id   TEXT NOT NULL,
  ts          TEXT NOT NULL,                  -- ISO timestamp (client time when spoken)
  local_date  TEXT NOT NULL,                  -- YYYY-MM-DD in Asia/Kolkata
  type        TEXT NOT NULL CHECK (type IN ('income','expense','event')),
  category    TEXT NOT NULL,                  -- ride|sale|cng|petrol|toll|parking|rent|repair|commission|food|stock|stock_out|other
  amount      INTEGER NOT NULL DEFAULT 0,     -- rupees
  item        TEXT,
  qty         REAL,
  unit        TEXT,
  payment     TEXT CHECK (payment IN ('cash','upi')),
  platform    TEXT,
  transcript  TEXT,                           -- what was heard (for trust and debugging)
  stt_provider TEXT,
  nlu_source  TEXT,
  input_mode  TEXT NOT NULL DEFAULT 'voice' CHECK (input_mode IN ('voice','keypad','demo')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_entries_device_date ON entries(device_id, local_date);

CREATE TABLE IF NOT EXISTS voice_log (           -- metrics for the pitch (accuracy, latency)
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT, ts TEXT, lang TEXT,
  stt_provider TEXT, stt_ms INTEGER, nlu_source TEXT, nlu_ms INTEGER, tts_ms INTEGER, total_ms INTEGER,
  intent TEXT, confidence REAL, outcome TEXT      -- saved|asked|cancelled|unknown|noisy|no_speech
);
```

---

## 12. REST API (all under `/api`; every request except `health` and `config` needs `X-Device-Id`)

| Method | Path | Body / query | Returns |  |  |
| --- | --- | --- | --- | --- | --- |
| GET | `/health` | — | `{ ok: true }` |  |  |
| GET | `/config` | — | Provider flags (6.5) |  |  |
| GET | `/profile` | — | Profile or 404 |  |  |
| PUT | `/profile` | `{ name?, lang?, role?, plate_price? }` | Profile |  |  |
| POST | `/voice` | multipart (6.2) | `VoiceResponse` |  |  |
| POST | `/text` | `{ text, alternatives?, lang, confidence? }` | `VoiceResponse` |  |  |
| POST | `/tts` | `{ text, lang }` | `audio/wav`, or 503 `{error:"tts_key_not_set"}` |  |  |
| GET | `/entries` | `?date=YYYY-MM-DD` (default today) | `Entry[]`, newest first |  |  |
| POST | `/entries` | Entry fields (keypad) | `Entry` |  |  |
| DELETE | `/entries/:id` | — | `{ ok: true }` |  |  |
| GET | `/summary` | `?period=today\ | week\ | month` | `{ income, expense, profit, byDay[], byCategory[] }` |
| GET | `/report.pdf` | `?month=YYYY-MM` | PDF |  |  |
| POST | `/demo/seed` | `{ role }` | `{ inserted }` |  |  |
| POST | `/demo/reset` | — | `{ ok: true }` |  |  |

Errors: JSON `{ error: string, message?: string }`. A missing key is **never** a 500. It's a 503 with an `*_key_not_set` code, and the client falls back.

---

## 13. Screens (mobile-first, 360–430 px wide)

**Header** (all screens): app name, language switch, ProviderChips, and a KeyBanner when a key is missing.

**Home** - Top: today's profit, 48 px bold (green if ≥ 0, red if \< 0), with small "Income ₹X · Expense ₹Y" beneath. - Middle: today's entries as cards, newest first. A card shows an icon, label, amount (green +₹ / red −₹), time, and the heard transcript in small grey italics (so users can see what was heard). Pending cards are grey with a clock icon. - Caption area: last reply text, 24 px. - When `ui.choices` is set: two huge buttons ("₹250" / "₹350"). When `ui.yesNo`: ✓ / ✗ buttons. - Bottom centre: **mic button**, 160 px circle, fixed. Hint text under it in the user's language: "बोलिए: राइड 300".

**Summary**: Today / Week / Month tabs. Three big numbers, a simple daily bar list (plain divs; no chart library needed), and a "Loan record (PDF)" button.

**Settings**: name, language, role, plate price, Manual entry, Load demo data, Reset, and provider status.

Accessibility: minimum tap target 56 px, contrast 4.5:1, every reply both spoken and shown, no information shown only by colour.

---

## 14. Tests (vitest; these must pass)

`server/src/tests/nlu.test.ts`: assert intent and slots for at least these cases:

| Input (lang) | Expected |
| --- | --- |
| `Uber ride 320 cash` (hi) | income, 320, platform uber, cash |
| `ola ki ride 3,20` (hi) | income, 320, platform ola |
| `₹450 rapido upi` (hi) | income, 450, rapido, upi |
| `CNG 250` (hi) | expense, 250, cng |
| `सीएनजी दो सौ पचास भरा` (hi) | expense, 250, cng |
| `toll 40` (hi) | expense, 40, toll |
| `petrol teen sau` (hi) | expense, 300, petrol |
| `aloo 6 kilo 180 ka liya` (hi) | purchase, item aloo, qty 6, unit kg, amount 180 |
| `50 plate gaye` (hi) | sale, qty 50 |
| `aloo khatam` (hi) | stock_out, aloo |
| `aaj kitna bacha` (hi) | summary, today |
| `is hafte ka hisaab` (hi) | summary, week |
| `kal kya laun` (hi) | stock_plan |
| `galat hai pichla hatao` (hi) | undo |
| `loan ke liye record banao` (hi) | loan_report |
| `250 ya 350` (hi) | ambiguous \[250, 350\] |
| `300` (hi, driver) | income, 300, confidence 0.5 |
| `भाडं 200 मिळाले` (mr) | income, 200 |
| `बटाटा संपला` (mr) | stock_out, aloo |
| `आज किती उरले` (mr) | summary, today |
| `சவாரி 300 கிடைச்சது` (ta) | income, 300 |
| `பெட்ரோல் 500` (ta) | expense, 500, petrol |
| `இன்னைக்கு எவ்வளவு மிச்சம்` (ta) | summary, today |
| `the weather is nice` (hi) | unknown (with LLM disabled) |

Also add tests for: the number normaliser (all three languages and Roman spellings, `dedh sau` = 150, `1,00,000`), the dialog engine (choose*amount, confirm*large, ask_slot, the 15 s expiry, keypad after 3 failures), and the stock planner (with seeded data).

---

## 15. Build order for Claude Code

1. Workspace scaffold, Dockerfile, compose, `/api/health`, and a static React page. Run `npm install` once so `package-lock.json` exists and is committed (the Dockerfile uses `npm ci`). **Check that **`**docker compose up --build**`** works with no **`**.env**`**.**
2. SQLite schema, profile and entries endpoints, Home screen with cards and totals, keypad.
3. Normaliser, lexicon and rule parser, with tests (section 14).
4. Dialog engine, reply templates and the `/api/text` path. Browser STT and `speechSynthesis` (keyless voice works end to end here).
5. VAD recorder, WAV encode, `/api/voice`, Wispr and Sarvam STT chain, dual-check.
6. Sarvam TTS with cache, plus the LLM fallback.
7. Summary, stock plan, loan PDF and share, demo seed.
8. Onboarding, offline queue, PWA, polish, README.
9. Final check: section 16.

Don't move to the next step until the current step runs in Docker.

---

## 16. Acceptance checklist (run before submitting)

- \[ \] Fresh clone → `docker compose up --build` → `http://localhost:3000` shows the onboarding or home screen, **with no **`**.env**`.
- \[ \] With no keys, in Chrome: all 7 flows work by voice through browser STT, replies are spoken by `speechSynthesis`, and the banners say which keys are missing.
- \[ \] With keys: provider chips show Wispr / Sarvam, and replies play in the Bulbul voice.
- \[ \] Flows: income, expense, vendor sale and stock_out, summary with compare, stock plan (after demo seed), undo, loan PDF and share.
- \[ \] Errors: silence → `no_speech`; loud noise → `noisy` and vibrate; "250 ya 350" → two buttons and a spoken question, answered by voice "pehla"; ₹6,000 → yes/no confirmation; "CNG dala" → "कितने का CNG?" → "250" saves; 3 unknowns → keypad.
- \[ \] Offline: turn off the network, speak → grey pending card; network back → entry saved and confirmed.
- \[ \] Data persists after `docker compose down` and `up` (volume).
- \[ \] `npm test` passes. No real keys anywhere in git history.
- \[ \] Median reply time under 2.5 s with keys (check `voice_log`).

---

## 17. Third-party dependencies, cost and risk (also for the pitch deck)

| Dependency | Used for | Price (as published, Nov 2026) | Risk | Mitigation |
| --- | --- | --- | --- | --- |
| Wispr Flow API | Primary STT | Billed through Wispr's developer platform; no public per-minute API rate found. Consumer Pro plan is $12–15/user/month | Access is enterprise-oriented and pricing unknown; quality on Marathi and Tamil not proven | Sarvam fallback; `STT_PRIMARY` switch; dual-check |
| Sarvam `saaras:v4` | STT fallback and dual-check | ₹30 per hour of audio, billed per second | Rate limits on the free tier; API version changes (v3 → v4) | Timeouts, retries, model name in config |
| Sarvam `bulbul:v3` | Spoken replies | ₹30 per 10,000 characters | Biggest running cost (about 40 replies × 40 characters per user per day) | Cache fixed phrases; "short replies" setting; browser TTS fallback |
| Sarvam `sarvam-105b` | Fallback understanding | Listed as free on the pricing page; the docs also show per-token rates (₹4–10 input / ₹16–25 output per 1M tokens) | Latency (reasoning model) | Rules first (most turns never reach the LLM); reasoning off; 6 s timeout |
| Browser Web Speech API / speechSynthesis | Keyless fallback | Free | Chrome only; quality varies by device | Used only when keys are missing |

Rough cost per active user per day (40 entries, about 3 s each): STT about 2 minutes of audio ≈ ₹1 (₹2 with dual-check), TTS about 1,600 characters ≈ ₹4.8. TTS dominates, so caching and shorter replies matter most.

---

## 18. Things Claude Code should NOT do

- Don't add login, accounts or a cloud database. The device ID is enough for the prototype.
- Don't call the LLM for every utterance. Rules come first.
- Don't put API keys in the frontend. All provider calls go through the server.
- Don't crash or return 500 when a key is missing.
- Don't use a chart library or a UI kit; Tailwind and plain divs are enough.
- Don't change the reply templates' meaning; only fix grammar if a native speaker flags it.
