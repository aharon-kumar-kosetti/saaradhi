<div align="center">

# Saaradhi (సారథి)

### Your Telugu-first AI guide through notices, forms and scams

*Photograph a notice. Understand it in your language. Know exactly what to fill, what to bring, and whether it is a scam.*

![Platform](https://img.shields.io/badge/platform-Android%20(Expo)-3DDC84?logo=android&logoColor=white)
![Languages](https://img.shields.io/badge/languages-Telugu%20%7C%20Hindi%20%7C%20English-5B2EBF)
![Theme](https://img.shields.io/badge/theme-AI%20for%20Bharat-orange)
![Status](https://img.shields.io/badge/status-Level%201%20prototype-blue)
![Hackathon](https://img.shields.io/badge/HackWithAditya-2026-black)

</div>

---

## Can't install the app? Start here

You do not need to download anything to understand Saaradhi. This page walks you through the app screen by screen, explains how it works, and shows what is built today.

> **Saaradhi** is Telugu for *charioteer*: the one who guides you safely. That is the whole idea.

### Screen walkthrough

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screens/screen-1.webp" alt="Choose your language" width="240"/><br/>
      <b>1. Choose your language</b><br/>
      <sub>Telugu, Hindi or English at first launch. Large cards, the selected language ticked, changeable at any time.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screens/screen-2.webp" alt="Privacy consent" width="240"/><br/>
      <b>2. Understand what happens to your photo</b><br/>
      <sub>A photo leaves the phone only with permission, guest data is deleted after 90 days, nothing is ever submitted for you.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screens/screen-3.webp" alt="Home screen" width="240"/><br/>
      <b>3. Simple, large-button home</b><br/>
      <sub>One main action: scan a notice. Gallery and PDF sit beside it, with samples to try and a list of saved notices.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screens/screen-4.webp" alt="Scam result screen" width="240"/><br/>
      <b>4. A clear label, with reasons</b><br/>
      <sub>Dangerous, Suspicious, Safe or Not sure, the sender and amount read from the notice, and plain reasons such as a shortened link.</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screens/screen-5.webp" alt="Settings screen" width="240"/><br/>
      <b>5. Language and data in one place</b><br/>
      <sub>Switch language, see exactly where data is kept, and delete everything with a single tap.</sub>
    </td>
    <td></td>
  </tr>
</table>

### What using it looks like

1. **Open Saaradhi** and pick Telugu, Hindi or English.
2. **Take a photo** of a notice, upload a picture, or pick a PDF.
3. **Check the details** Saaradhi read from it (amount, due date, reference number) and fix anything wrong.
4. **See the label:** Safe, Suspicious or Dangerous, with plain reasons.
5. **Listen or read** what the notice means, what happens if you ignore it, and what to do next.
6. **Follow the form guide:** what to write in each field, where to find it, and which documents to attach.
7. **Get reminders** before the deadline, even without internet.
8. **Ask for a person** if Saaradhi is not sure. Nothing is shared until you agree.

---

## The problem

- **Notices are hard to read.** Utility, tax, bank, insurance and welfare notices use dense, formal language. People often cannot tell what is demanded, by when, or what happens if they ignore it.
- **Forms need a helper.** Elderly, low-literacy and first-generation digital users depend on someone else to read and fill in forms, and that person is not always available.
- **Language is a barrier.** Most apps assume English and typing. Many people are comfortable in Telugu or Hindi, and with voice.
- **Scams look official.** Fake bank alerts, bogus government notices and phishing links copy real documents.
- **Chatbots stop at the answer.** They do not verify senders against official sources, remember deadlines, guide form filling, or hand over to a human.

## Our approach

| Principle | What it means |
|---|---|
| **Registry first** | The AI never decides what is "official". A curated registry of official domains, reference formats and helplines does, and every notice is checked against it. |
| **Notice to action** | Not just an explanation: scan, scam check, explanation, form guide, checklist, reminders, human help. |
| **Voice and language first** | Telugu, Hindi and English everywhere, with read-aloud and a planned voice guide. |
| **Prepare only** | Saaradhi never submits a form or a payment for you. |
| **Honest about doubt** | Scam labels come with reasons and are never a guarantee. Unsure cases go to a human reviewer, with your consent. |

## Features

| Feature | Description | Status |
|---|---|---|
| Language selection | Telugu, Hindi, English, changeable anytime | ✅ Working |
| Sign-in and guest mode | No login for basic help; account for follow-ups | ✅ Working |
| Connected database | Supabase connected to the app | ✅ Working |
| Scan and understand | Camera, gallery and PDF input, field extraction with Gemini, confirm-fields screen | 🎨 Designed |
| Plain-language explanation | What it is, what happens if ignored, what to do, with Read Aloud | 🎨 Designed |
| Scam check | Safe / Suspicious / Dangerous with reasons, checked against the trusted registry | 🎨 Designed |
| Form guide | Field-by-field help, document checklist, draft letters (Telugu, Hindi, English), prepare-only | 🎨 Designed |
| Deadlines and reminders | Local reminders set automatically from the confirmed due date at 7, 3 and 1 days before and on the due day | ✅ Working |
| Voice guide | Speak in Telugu or Hindi and the app guides you step by step | 🗺️ Planned |
| Human review | Send a summary to an admin queue, only with consent | 🗺️ Planned |

✅ working in the current prototype · 🎨 screens and specification ready · 🗺️ planned next

## How it works

```mermaid
flowchart LR
    A[Photo, PDF or voice] --> B[Extract fields<br/>Gemini 3.8 Flash]
    B --> C[You confirm the details]
    C --> D[Scam check<br/>trusted registry]
    D --> E[Explain in te / hi / en<br/>cited sources]
    E --> F[Form guide, checklist<br/>and reminders]
    D -. unsure .-> G[Human review<br/>with your consent]
    E -. no answer .-> G
```

### Architecture

```mermaid
flowchart TB
    subgraph Client["Tier 1: Android app (Expo)"]
      C1[Camera, gallery, PDF]
      C2[Voice in and out]
      C3[Local storage and reminders]
    end
    subgraph API["Tier 2: API (NestJS)"]
      A1[Notice pipeline services]
      A2[Job queue]
    end
    subgraph AI["Tier 3: AI and knowledge"]
      I1[Gemini 3.8 Flash]
      I2[Gemini Live 3.1 + Sarvam AI]
      I3[Retrieval over verified sources]
      I4[Trusted registry]
    end
    subgraph Data["Tier 4: Data and review (Supabase)"]
      D1[(Postgres + pgvector)]
      D2[Auth and private storage]
      D3[Admin review queue]
    end
    Client --> API --> AI
    API --> Data
```

## Privacy and safety

- **Consent first.** A consent screen explains what is stored before your first upload.
- **Guest data stays on your phone** and is deleted automatically after 90 days.
- **Signed-in data** is kept in the cloud and on the device, protected by row-level security so each user sees only their own records.
- **Human review only with permission.** A case reaches the admin queue only if you agree to send it.
- **Prepare only.** Saaradhi never submits forms or payments.
- **Not legal advice.** Saaradhi helps you understand documents and prepare action. It does not replace a lawyer or an official.
- **Privacy approach** follows the principles of India's Digital Personal Data Protection Act, 2023 (consent, minimisation, deletion).

## Tech stack

| Layer | Technology |
|---|---|
| Mobile app | Expo (React Native), TypeScript |
| Backend API | NestJS |
| Database, auth, storage | Supabase (Postgres, pgvector, Auth, Storage, Row-Level Security) |
| Vision and language AI | Gemini 3.8 Flash |
| Voice AI | Gemini Live 3.1, Sarvam AI (Telugu and Hindi) |
| Reminders | expo-notifications (scheduled on the device) |
| Future channels | WhatsApp, Telegram (via Twilio and bots) |

## Roadmap

- [x] Language selection (Telugu, Hindi, English)
- [x] Sign-in and guest mode
- [x] Supabase connected
- [ ] Scan, extraction and confirm-fields flow
- [ ] Trusted registry and scam labels
- [ ] Cited explanations from a verified knowledge base
- [ ] Form guide, document checklist and draft letters
- [ ] Local deadline reminders
- [ ] Voice-controlled step-by-step guidance in Telugu and Hindi
- [ ] Admin review page
- [ ] WhatsApp and Telegram channels
- [ ] Family guardian alerts (with consent)
- [ ] More Indian languages

## Run it yourself

You need Node.js, the Expo Go app on an Android phone, and a Supabase project.

```bash
git clone https://github.com/aharon-kumar-kosetti/saaradhi.git
cd saaradhi

# install and start the app
cd app
npm install
cp .env.example .env     # add your Supabase URL and anon key
npx expo start           # scan the QR code with Expo Go
```

Environment variables (see `.env.example`; never commit real keys):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

### Voice-guided forms, PDF and family share (R3)

The app has three voice-guided forms: **pension**, **ration card** and **income certificate**.

```bash
cd api && npm run start:dev          # needs SARVAM_API_KEY for voice answers
cd app && npx expo start             # open in Expo Go
```

1. Open **Fill a form by voice** on Home and choose a form.
2. Each question is read aloud in Telugu, Hindi or English. Tap **Speak answer** to record. Saaradhi then structures the answer for the box — "my father name is Suresh Kumar" becomes `Suresh Kumar`, "15 August 1960" becomes `15/08/1960`, "forty five thousand" becomes `45000` — so you can check or edit a clean value instead of the raw speech. You can also type any answer.
3. Review the answers and tap **Make the filled PDF**. Pick **Andhra Pradesh** or **Telangana** on the form screen; the PDF mirrors that state's official paper form on a single A4 page — bilingual (English + Telugu) government/department letterhead, numbered boxed sections, photograph box, declaration, signature/thumb-impression line and an office-use box — with a clear "not submitted, not an official document" footer.
4. Tap **Send link to family** to create a share link (`POST /share`). A family member can open `GET /share/<id>` to read the explanation and download `GET /share/<id>/form.pdf`; links expire after `SHARE_TTL_DAYS` (default 7).

Voice input uses Sarvam speech-to-text (`SARVAM_STT_MODEL`, default `saaras:v4`), then `POST /forms/parse-answer` (Gemini) to turn the loose speech into the value for the current box, formatting dates, numbers, Aadhaar, mobile numbers and names. If the voice or the structuring step is unavailable, the raw transcript stays in the box and typing still works. Draft answers stay on the phone for 90 days and are cleared by **Delete my data**. The app never submits the form anywhere.

#### Deadline reminders

When a notice with a due date is saved, reminders are scheduled automatically on the device for 7, 3 and 1 days before the due date and on the due day, at 9 in the morning (offsets already in the past are skipped). Saving asks for notification permission once; if it is refused the notice still saves without reminders, and they can be turned on from the notice's guide screen. Tapping a reminder notification opens the saved notice.

#### APK build and server address

- Set `EXPO_PUBLIC_API_URL` in `app/.env` to the computer's LAN address (for example `http://192.168.1.5:3000`) or a deployed HTTPS API URL before building the APK.
- The APK can also change the server at runtime: **Settings → Server address → Save and test**, and a **Find the computer on this Wi-Fi** button scans the local network for the laptop automatically (no typing the IP). The address is stored on the phone and survives app restarts. Home shows a red banner with a shortcut to this screen when the API cannot be reached, so an APK still works when the laptop IP changes.
- The Android project allows HTTP (cleartext) traffic for LAN development and declares camera, microphone, photo and notification permissions. `expo-print`, `expo-sharing`, `expo-audio` and `expo-speech` are native modules, so an existing APK must be rebuilt after pulling this code.
- Family links use the same API address: if the phone uses `http://192.168.x.x:3000`, the family member opens that URL on the same Wi-Fi; for anywhere access, deploy the API over HTTPS and set its URL as the server address (and `PUBLIC_API_URL` in `api/.env` if needed).

Run API tests and e2e (includes STT validation and family share):

```bash
cd api && npm test
cd api && npm run test:e2e
```

### Accounts, roles and audit (R4)

The API protects data with three roles: `elderly_user`, `family_helper` and `admin`.

```bash
cd api
npm run seed:users        # creates 3 demo accounts in api/.data/users.json (hashed passwords)
npm run start:dev
```

Demo accounts (change them before real use):

| Role | Email | Password | Can do | Cannot do |
|---|---|---|---|---|
| elderly user | elderly@saaradhi.local | elderly-demo-123 | scan notices, scam check, own activity (`/audit/me`) | open audit log, user list, helper view (403) |
| family helper | helper@saaradhi.local | helper-demo-123 | all of the above + see linked elderly user (`/helper/elderly`) | open audit log, user list (403) |
| admin | admin@saaradhi.local | admin-demo-123 | audit log (`/audit`), user list (`/admin/users`), review queue (`/admin/review`) | — |

- Login: `POST /auth/login` returns a Bearer token. Put `JWT_SECRET` (16+ random characters) in `api/.env`.
- Tokens expire after `AUTH_TOKEN_TTL_HOURS` (default 12 hours).
- Rate limits: login 10, extract 30, speech 60, review 20, share 20, others 200 per IP per 15 minutes. Over the limit returns HTTP 429 with `code: rate_limited` and `Retry-After`. Change limits in `.env`.
- Audit log: `api/.data/audit-log.json` holds user id, role, time and action for login, failed login, notice scan, review request and admin views. It never holds notice text, photos, emails or passwords.
- The app has an Account screen in Settings. Sign in as admin to open the audit log.

### Trusted registry and official domains

`data/trusted_registry.json` decides what is official. Its entries stay `verified: false` and `last_verified: null` until the owner checks the department site. Only the owner sets them to `true`.

`official_gov_domains_500.csv` holds 500 candidate domains. Run `cd api && npm run import:domains` to import the Andhra Pradesh, Telangana and Central rows (381 entries) as unverified candidates. The importer never sets `verified: true` or `last_verified`.

## Repository layout

```
saaradhi/
├── app/         Expo (React Native) Android app
├── api/         NestJS API (pipeline services)
├── supabase/    Database schema and policies
├── data/        Trusted registry, glossary and test notices
├── kb/          Verified source documents for the knowledge base
└── docs/        PRD, design notes and screenshots
```

## Testing approach

Saaradhi is tested against a set of 10 real and 10 fake notices, measuring field-extraction accuracy, scam-label accuracy, time from photo to understanding, and native-speaker review of Telugu and Hindi explanations. The interface has also been shown to elderly users, who found the screens and the Telugu and Hindi text easy to understand. Measured results will be added here as the AI flow comes online.

## Team

Built for **HackWithAditya 2026** (theme: *AI for Bharat*) by students of SRKR Engineering College.

| Role | Name |
|---|---|
| Team Lead | Kosetti Aharon Kumar |
| Member | Katreddi Bhanu Teja Sri |
| Member | Reddy Venkata Saketh |
| Member | Jogi Abishai |
| Member | Guddeti Dathri Sri Sai Anvitha |
| Member | Yirri Bhanu Naga Prakash |

## Disclaimer

Saaradhi provides document comprehension and action preparation only. It is not legal advice, and it never submits forms or payments on your behalf. Scam labels are based on available signals and are not a guarantee. When in doubt, contact the official helpline listed for the department.

---

<div align="center">

**Saaradhi: so no one has to face a notice alone.**

</div>
