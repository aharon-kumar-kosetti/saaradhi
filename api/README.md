# saaradhi-api

NestJS API for Saaradhi. Prepare-only: nothing here submits a form or payment on the user's behalf.

```bash
npm install
npm run start:dev     # http://127.0.0.1:3000/health
npm test
npm run test:e2e
```

Environment comes from `api/.env` (copy the root `.env.example`). Never commit real keys.
Project rules: see the root [CLAUDE.md](../CLAUDE.md).

## R3 voice forms and family share

- `POST /speech/stt` accepts `{ audioBase64, mimeType, language }` (max 2.5 MB) and transcribes with Sarvam (`SARVAM_STT_MODEL`, default `saaras:v4`). Audio is not stored or logged. Returns `503 not_configured` without `SARVAM_API_KEY`.
- `POST /share` accepts a consented filled form (`consent: true`, `form_code`, `language`, `title`, `fields`, `explanation`, `pdfBase64`), stores it in `api/.data/shares` for `SHARE_TTL_DAYS` (default 7) and returns a family link.
- `GET /share/:id` renders the mobile family page; `GET /share/:id/form.pdf` serves the filled PDF. Links expire, are rate-limited and audited (`share.created`, `share.viewed`).
