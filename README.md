# Saaradhi

Android app (Expo / React Native) and backend API (NestJS) that help elderly and first-gen users in Andhra Pradesh and Telangana understand notices and forms in Telugu, Hindi, and English, check for scams, and prepare documents before visiting an office.

> **Prepare only:** Saaradhi never submits forms or payments on the user's behalf. Document comprehension, not legal advice.

## Requirements

- **Node.js** 20+ and **npm** (or **Docker** for Compose setup)
- **Expo Go** on Android (or Android SDK/emulator if building an APK)
- Optional API keys for full AI features (plain-text extraction, scam check, KB explanation, review queue, and family share all work without them):
  - `GEMINI_API_KEY` — photo extraction and voice answer structuring
  - `SARVAM_API_KEY` — Telugu/Hindi speech-to-text and TTS
  - `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` — optional hosted Postgres/audit sync

## Quick Start (One Command)

### Docker Compose (API)

```bash
docker compose up --build
```

Verify:

```bash
curl http://localhost:3000/health
```

### Windows (PowerShell)

```powershell
.\start.ps1                        # creates .env if missing, installs, builds, starts API on :3000
.\start.ps1 -WithTests -WithPerf   # also runs coverage tests, E2E suite, and perf benchmark
```

### macOS / Linux

```bash
./start.sh                         # creates .env if missing, installs, builds, starts API on :3000
./start.sh --with-tests --with-perf
```

## Manual Setup

### 1. Environment variables

Copy `.env.example` to `api/.env` and `app/.env` (never commit real keys):

```bash
cp .env.example api/.env
cp .env.example app/.env
```

Key variables:

| File | Variable | Default / Notes |
|---|---|---|
| `api/.env` | `PORT` | `3000` |
| `api/.env` | `HOST` | `0.0.0.0` (set `127.0.0.1` for local-only) |
| `api/.env` | `JWT_SECRET` | 16+ random chars (required for `/auth/login`) |
| `api/.env` | `AUTH_TOKEN_TTL_HOURS` | `12` |
| `api/.env` | `GEMINI_API_KEY` | Optional; needed for photo/image extraction and `/forms/parse-answer` |
| `api/.env` | `SARVAM_API_KEY` | Optional; needed for `/speech/stt` (`SARVAM_STT_MODEL=saaras:v4`) |
| `api/.env` | `GOOGLE_TTS_API_KEY` | Optional fallback TTS |
| `api/.env` | `SAFE_BROWSING_API_KEY` | Optional URL check |
| `api/.env` | `SHARE_TTL_DAYS` | `7` |
| `api/.env` | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Optional cloud DB/audit sync |
| `app/.env` | `EXPO_PUBLIC_API_URL` | `http://<your-lan-ip>:3000` for phone/APK, or deployed HTTPS URL |
| `app/.env` | `EXPO_PUBLIC_FIREBASE_*` | Firebase client config (public identifiers) |
| `app/.env` | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Public Google Sign-In Web client ID |

Rate limits can also be tuned in `api/.env` (`RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_LOGIN_MAX`, `RATE_LIMIT_EXTRACT_MAX`, `RATE_LIMIT_SPEECH_MAX`, `RATE_LIMIT_FORMFILL_MAX`, `RATE_LIMIT_REVIEW_MAX`, `RATE_LIMIT_SHARE_MAX`).

### 2. Run the API

```bash
cd api
npm install
npm run start:dev     # dev server with watch mode
# or production:
npm run build
npm run start:prod
```

Health check:

```bash
curl http://localhost:3000/health
# {"status":"ok","service":"saaradhi-api","version":"0.1.0"}
```

### 3. Run the Expo App

```bash
cd app
npm install
npx expo start        # scan the QR code with Expo Go
```

For an installed APK on a phone, you can also update the API server address at runtime via **Settings → Server address** (or use **Find the computer on this Wi-Fi**).

## Tests & Performance

Run the full API test suite (unit tests with **≥ 60% v8 coverage gate** + E2E tests including `test/main-flow.e2e-spec.ts`) in one command:

```bash
cd api && npm run test:all
```

Individual commands:

```bash
cd api && npm test             # unit tests only
cd api && npm run test:cov     # unit tests + coverage gate (>= 60% stmts/branches/funcs/lines)
cd api && npm run test:e2e     # E2E integration tests (health -> extract -> scam -> explain -> review -> share -> audit)
cd api && npm run accuracy     # extraction accuracy table on /data/notices
cd api && npm run scam-report  # scam verdict table on sample fake/real notices
cd app && npx tsc --noEmit     # app TypeScript check
```

### Explanation performance benchmark (< 8s SLA)

```bash
cd api
npm run build
npm run perf:explain
```

Against an already-running server (for example Docker Compose):

```bash
API_URL=http://localhost:3000 node api/scripts/perf-explain.mjs
```

## Optional Data & Account Scripts

Run from `api/`:

```bash
npm run seed:users       # creates local demo accounts in api/.data/users.json
npm run seed:admin       # creates an admin from ADMIN_EMAIL / ADMIN_PASSWORD in api/.env
npm run import:domains   # imports candidate domains from official_gov_domains_500.csv (all verified: false)
```

Demo accounts created by `seed:users` (change before any real deployment):

| Role | Email | Password |
|---|---|---|
| `elderly_user` | `elderly@saaradhi.local` | `elderly-demo-123` |
| `family_helper` | `helper@saaradhi.local` | `helper-demo-123` |
| `admin` | `admin@saaradhi.local` | `admin-demo-123` |

## Project Layout

```text
api/                 NestJS API, unit/E2E tests, Dockerfile, benchmark & seed scripts
app/                 Expo (React Native) Android app
data/                Trusted registry, glossary, and sample notices
kb/                  Knowledge base source documents
supabase/            Postgres schema and RLS policies
docs/                Design tokens, milestones, and screenshots
releases/            Built APK releases
docker-compose.yml   One-command containerized API setup
start.ps1 / start.sh One-command local setup scripts
.env.example         Environment variable template
```

## Key API Endpoints

- `GET /health` — service health check
- `POST /extract` — extract notice fields from plain text, image, or PDF
- `POST /scam/check` — verify links/signals against `data/trusted_registry.json`
- `POST /explain` — cited plain-language explanation (`te`, `hi`, `en`)
- `POST /review` — queue a consented case for human review
- `POST /speech/stt` · `POST /speech/tts` — voice input/output via Sarvam
- `POST /forms/parse-answer` — structure a spoken answer into a single form field
- `POST /share` · `GET /share/:id` · `GET /share/:id/form.pdf` — expiring family share links
- `POST /auth/login` · `GET /audit` · `GET /audit/me` — role-based access and audit log
