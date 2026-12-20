# Saaradhi (సారథి) — Release Notes

> **Your Telugu-first AI guide through notices, forms and scams.**

---

## Release: v1.1.0 (versionCode 2)

**Release date:** 20 December 2026
**Package / bundle ID:** `com.saaradhi.app`
**Branch:** `feat/r3-forms-pdf-reminders` (merged with `origin/main` `139a3a0`)

### APK details

| Field | Value |
|---|---|
| File | `releases/Saaradhi-v1.1.0.apk` |
| Size | 42.7 MB (`44,758,443` bytes) |
| SHA-256 | `BA0C0261B7DBBF7A6FDA12263ACC61474B9A95DB37587F270CA498FB474EE69B` |
| Architecture | arm64-v8a |
| Min Android | Android 7.0 (API 24) |
| Target | Android 16 (API 36) |
| Signing | Debug key (sideload only, not Play Store) |

### What's new in v1.1.0

- **Crash-proof photo & file handling (R4):** Shared 8 MB validation & MIME guards (`file-guard.ts`), `try/catch`-wrapped camera/gallery/PDF pickers with busy lock and Open Settings fallback (`pick-file.ts`), abortable uploads and pending buffer cleanup, `<SafeImage>` fallback wrapper, storage read/pruning guards, and `ErrorBoundary` safe reset to Home.
- **Extracted deadline reminders (R3):** Normalized ISO timestamp parsing across `date-input.ts` and `reminders.ts`, live reminder preview on Confirm (including past-date notice), inline **Edit due date** with auto-rescheduling on saved notices, and permission-denied **Open settings** recovery on the Guide screen.
- **Family member edit suggestions (R3 — Option B):** Added a localized (`en`, `te`, `hi`), consent-gated, zero-JS **Suggest changes** form on `/share/:id` with `POST /share/:id/edits`, `GET /share/:id/edits`, and `POST /share/:id/edits/:editId/resolve`. Owners review and explicitly apply or dismiss suggested changes in-app before updating their form draft (prepare-only).
- **Onboarding & cleanup:** 5-step illustrated onboarding flow (`onboarding.tsx`), removed the floating microphone stub button, and fixed `saveFormDraft()` when applying family edits.
- **Firebase config enabled:** Bundled with `firebase@^13.5.1` and `EXPO_PUBLIC_FIREBASE_*` environment configuration.
- **LAN API URL fixed:** Removed the duplicate `localhost` override in `app/.env` so the compiled APK points at the configured LAN server (still changeable in **Settings → Server address**).

---

## Release: v1.0.0 (versionCode 1)

**Release date:** 19 December 2026
**Package / bundle ID:** `com.saaradhi.app`
**Branch:** `origin/main` (through commit `139a3a0`, PR #7)

### APK details

| Field | Value |
|---|---|
| File | `Saaradhi.apk` |
| Size | 64.5 MB |
| SHA-256 | `2FD6115FFF54A21173D56D065BBAFBEEB0E5AE653ED1B62EB45C56C94CF63538` |
| Architecture | arm64-v8a + x86_64 |
| Min Android | Android 7.0 (API 24) |
| Target | Android 16 (API 36) |
| Signing | Debug key (sideload only, not Play Store) |

---

## What's new in this release

### New
- **Scan & understand (M1–M2)** — language select (`te` / `hi` / `en`), consent screen, Home screen, and notice upload via camera, gallery or PDF; fields are extracted and confirmed by the user.
- **Scam check (M3)** — `safe` / `suspicious` / `dangerous` / `unsure` labels with plain-language reasons, checked against a trusted registry, plus an online check module and amount warning.
- **Cited explanations & read-aloud (M4)** — plain-language guidance in Telugu, Hindi and English with read-aloud support and review queue fallback.
- **Form guide, checklist & reminders (M5)** — field-by-field form guidance, document checklist, and editable due-date reminders.
- **Voice-guided forms, PDF export & family share (R3)** — pension, ration card and income certificate filled by voice, PDF export, and shareable links for family members.
- **AI answer structuring (R3)** — loose spoken answers are structured cleanly into the form box value.
- **Official AP / Telangana A4 PDF layouts (R3)** — single A4 page mirroring the paper form with bilingual letterhead, numbered sections, photograph box, declaration and office-use box.
- **Automatic deadline reminders (R3)** — scheduled from the confirmed due date.
- **Floating voice assistant & web-safe notifications (PR #4)** — quick-access floating voice assistant button and web-safe notification handling.
- **Live admin dashboard (PR #5)** — admin login and consent-based review queue wired to Supabase RLS, with mock auth removed.
- **Motion & loading polish (PR #7)** — centralized motion system, interactive primitives, skeleton placeholders, improved loading screens, and smooth tab/screen/layout transitions.
- **Authentication (PR #3)** — Google sign-in (Expo Go and across restarts), username/password auth UI, and Firebase Auth / Firestore migration for authentication and user profiles, alongside guest access.
- **Role-based access & security (R4)** — role-based API access, audit log, rate limiting, and a 500-row official government and utility domains list.
- **Polish & UX** — scan, save and guide loading animations, step-by-step reading progress, error boundary, and configurable server address in **Settings → Server address**.
- **Android native build setup** — prebuilt Android project with NDK 27 release build fixes.

### Fixed
- Removed phone login button and fixed voice assistant SSR hydration (PR #6).
- Disabled native animation driver on web and re-clamped floating voice assistant button (FAB) on window resize (PR #6).
- PDF generation could hang forever; added timeout and automatic retry (PR #2).
- Race condition dropping username on profile creation.
- Reconciled auth context after merge and added button busy state.
- Ignore a zero `PORT` value and listen on port `3000`.
- Route users onward after first-time language selection.
- Sign-in option responsiveness and web rendering stability.
- Google sign-in completion on Expo Go and after app restart.
- API binding, CORS, env loading, and file upload handling.

---

## How to install & run

1. Sideload `Saaradhi.apk` (allow "install from unknown sources").
2. Run the Saaradhi API on a laptop: `cd api && npm run start:dev`.
3. On the phone (same Wi-Fi), open the app → **Settings → Server address** and enter the laptop's IP (e.g. `http://192.168.1.5:3000`).

---

## Permissions used

Camera, microphone (voice input), notifications (reminders), storage/media (Android ≤ 12), internet.

---

## Known limitations

- Needs the backend API running on the local network (not fully offline).
- Voice input requires a Sarvam key on the API; otherwise typing still works.
- Signed with a debug key — use EAS for a production-signed Play Store build.
- Prepare-only: the app never submits forms or payments, and is not legal advice.

---

## Contributions (`origin/main`)

- **Kosetti Aharon Kumar** (Team Lead) — M0–M5 app shell and core flow (language/consent/Home, notice extraction, scam checker, cited explanations + read-aloud, form guide + checklist + reminders), scan/save/guide loading animations, README and screenshots.
- **Guddeti Dathri Sri Sai Anvitha** — API pipeline (online check module, extraction improvements, rate limiting, CORS/env binding), form guidance, error boundary, R4 role-based access + audit log, 500 official government/utility domains list, R3 voice-guided forms + AI answer structuring + official AP/Telangana A4 PDF layouts + deadline reminders + PDF timeout/retry + family share + APK server config, motion system & loading/skeleton UI polish (PR #7), and PR integration.
- **Jogi Abishai** — authentication (phone OTP, Google sign-in with guest access, username/password auth UI, Firebase Auth & Firestore migration in PR #3, auth merge/profile race-condition fixes), web rendering fixes, Supabase schema update, and i18n support.
- **Yirri Bhanu Naga Prakash** — prebuilt Android project with NDK 27 release build fixes, and live admin dashboard with Supabase RLS and consent-based review queue (PR #5).
- **Katreddi Bhanu Teja Sri** — floating voice assistant button and web-safe notification handling (PR #4).
- **Reddy Venkata Saketh** — removed phone login button, fixed voice assistant SSR hydration, disabled native driver on web, and re-clamped FAB on resize (PR #6).

---

## Team — HackWithAditya 2026 (AI for Bharat)

Kosetti Aharon Kumar (Team Lead) · Katreddi Bhanu Teja Sri · Reddy Venkata Saketh · Jogi Abishai · Guddeti Dathri Sri Sai Anvitha · Yirri Bhanu Naga Prakash
