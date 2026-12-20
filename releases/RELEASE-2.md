# Saaradhi — Release 2

**Release date:** 20 December 2026  
**Branch:** `feat/r3-forms-pdf-reminders`  
**Focus:** Non-functional requirements (performance, automated testing with coverage, E2E main flow, one-command setup) and repository cleanup.

> APKs are intentionally excluded from git (ignored via `*.apk` in `.gitignore`). Distribute built APKs separately (for example via GitHub Releases).

## What's New

### Performance (< 8s SLA)
- Added `api/scripts/perf-explain.mjs` (`npm run perf:explain`) to benchmark `POST /explain` (Telugu, Hindi, English, and no-answer cases) and the full local pipeline (`extract + scam + explain`).
- Supports running against a freshly spawned `dist/main.js` or an existing server via `API_URL=...`.

Measured results (`dist/main.js`, local):

| Flow | Runs | Min | Avg | p50 | p95 | Max | SLA (< 8000 ms) |
|---|---:|---:|---:|---:|---:|---:|---|
| `POST /explain` | 20 | 3.08 ms | 11.89 ms | 14.52 ms | 17.51 ms | 18.82 ms | Pass |
| `extract + scam + explain` | 10 | 33.20 ms | 46.41 ms | 49.53 ms | 51.28 ms | 51.28 ms | Pass |

### Automated Tests & Coverage (≥ 60%)
- Added unit tests for Phase-2 modules:
  - `api/src/audit/audit.service.spec.ts`
  - `api/src/share/share.html.spec.ts`
  - `api/src/common/http-exception.filter.spec.ts`
- Added a global v8 coverage gate of **≥ 60%** (statements, branches, functions, lines) in `api/vitest.config.ts`.
- Added one-command test runner `npm run test:all` in `api/package.json` (runs `test:cov` followed by `test:e2e`).

Verified results:

- **Unit tests:** 18/18 files passed, 98/98 tests passed
- **Coverage:** Statements **68.01%** · Branches **60.86%** · Functions **67.93%** · Lines **72.59%**
- **App typecheck (`npx tsc --noEmit`):** 0 errors

### End-to-End Integration Test
- Added `api/test/main-flow.e2e-spec.ts` walking through the core user journey:
  `GET /health` → `POST /extract` → `POST /scam/check` → `POST /explain` (asserts `< 8000 ms`) → `POST /review` (consented) → `POST /share` + `GET /share/:id` + `GET /share/:id/form.pdf` → `POST /auth/login` + `GET /audit` (verifies no PII leaked).
- **E2E suite:** 5/5 files passed, 31/31 tests passed.

### One-Command Setup & Docs
- Added `api/Dockerfile`, `api/.dockerignore`, and `docker-compose.yml` (`docker compose up --build`).
- Added `start.ps1` (Windows) and `start.sh` (macOS/Linux) with optional `-WithTests` / `--with-tests`, `-WithPerf` / `--with-perf`, and `-BuildOnly` / `--build-only` flags.
- Rewrote root `README.md` into a concise setup-and-run guide (~6.3 KB, under 1 MB).

### Cleanup
- Removed stray unreferenced root images (`WhatsApp Image *.jpeg`).
- Removed local AI tooling/skill folders and agent instruction files (`.claude/`, `.freebuff/`, `AGENTS.md`, `CLAUDE.md`) and cleaned references in `api/README.md`, `app/README.md`, and `.gitignore`.
- Kept release notes organized under `releases/` (`RELEASE-1.md`, `RELEASE-2.md`).

## Demo Commands

```powershell
# One-command API start (Windows)
.\start.ps1

# Docker Compose (on a machine with Docker)
docker compose up --build

# Full test suite (coverage >= 60% + E2E main flow)
cd api; npm run test:all

# Explanation performance benchmark (< 8s SLA)
cd api; npm run build; npm run perf:explain
```

## Notes
- Google Sign-In on the existing `v1.1.0` debug-signed APK requires registering its SHA-1 / SHA-256 fingerprints in Firebase Console (`saaradhi-b89fa`, package `com.saaradhi.app`) — no APK rebuild needed.
- Docker is not installed on the build machine, so `docker compose up --build` was not executed locally; the Windows one-command script (`start.ps1 -WithTests -WithPerf -BuildOnly`) was verified end-to-end.
