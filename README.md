# Wedding Invitation, Photoshoot Gallery & Original Photo Relay

A mobile-first wedding invitation web application featuring an animated wax-seal envelope intro, digital invitation card with live countdown and `.ics` calendar export, paginated WebP couple photoshoot & memorable pictures gallery, and original-quality guest photo & wish uploads backed by **Cloudflare R2** and **Telegram**.

## Workspace Layout

- `frontend/` — React + TypeScript + Vite SPA (self-hosted fonts, responsive olive-sage & ivory theme, paginated gallery + accessible `<dialog>` lightbox, direct-to-R2 presigned uploader).
- `backend/` — Node.js + TypeScript + Fastify relay API (magic-byte file verification, constant-time passcode verification, rate-aware Telegram `sendMessage` + `sendDocument`/`sendMediaGroup` queue, R2 JSON wish archive).
- `scripts/` — `prepare-media.ts` (builds optimized WebP thumbnails and full gallery frames) and `generate-qr.ts` (generates print-ready SVG & PNG QR codes).

## Quick Setup

1. Install dependencies in root, `backend/`, and `frontend/`:
   ```sh
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```
2. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then fill in your Telegram Bot API endpoint, bot token, target chat ID, R2 bucket credentials, and event display variables.
3. Configure your Cloudflare R2 bucket CORS policy to permit `PUT` requests from your frontend origin.
4. Generate/refresh the bundled WebP gallery assets (replace files in `scripts/raw-placeholders/` with your real couple photos when ready):
   ```sh
   npm run prepare:media
   ```
5. Run locally in two terminals:
   ```sh
   npm run dev:backend
   npm run dev:frontend
   ```
6. Generate print-ready QR codes (SVG + 1200px PNG, Error Correction `H`) for your deployed production domain:
   ```sh
   npm run generate:qr -- --url "<your-deployed-https-url>"
   ```
