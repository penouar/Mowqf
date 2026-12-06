# Mowqf · موقف

**A day of work should always end with a day's pay.**
Mowqf connects Moroccan day workers with employers, locks the wages at CIH Bank before the job starts, and pays the worker into a CIH wallet the same day. Darija-first, voice for workers who can't read.

CIH Bank University Hackathon Tour 2026 · AUI Ifrane · Team: Yassine Ech-chafai, Mohamed Amine Menouer, Mohammed El Jahid.

---

## Run it (5 minutes)

Requirements: **Node.js 20+** (tested on 22). No database server, no Docker.

```bash
npm install
cp .env.example .env        # defaults work as is
npm run setup               # creates the SQLite DB + demo data (through the CIH mock)
npm run dev                 # http://localhost:3000
```

**On two phones (the demo):** connect the laptop and both phones to the same Wi-Fi, then open `http://<laptop-IP>:3000` on each phone (`ipconfig` on Windows / `ipconfig getifaddr en0` on Mac to find the IP).
- Phone 1: tap **سلمى · مشغلة** (employer). Phone 2: tap **حميد · خدام** (worker).
- Camera (QR scan) and GPS need HTTPS on phones. Over plain Wi-Fi the app falls back to typing the 6-letter check-in code, and GPS check-in still works without coordinates. For real camera/GPS, deploy (see below) or run `npx ngrok http 3000`.

Useful commands:

| Command | What it does |
|---|---|
| `npm run demo:reset` | Wipe and re-seed the demo data (also available as a button on `/admin`) |
| `npm test` | Unit tests for fees, cancellation rules, auto-pick |
| `npm run build && npm start` | Production build |

Sandbox OTP everywhere: **123456** (prefilled).

### Demo accounts

| Who | Phone | Role |
|---|---|---|
| سلمى بنعلي (Salma) | 0661000001 | Individual employer, CIH wallet N2 (4,850 MAD) |
| فيرمة أطلس (Ferme Atlas) | 0661000002 | Business employer, CIH Pro account (84,200 MAD), KYB done |
| حميد (Hamid) | 0662000001 | Worker: painter + electrician, 34 past payments (income record) |
| يوسف، عبد الله، طارق، سعيد… | 0662000002… | Workers |
| 14 farm workers | 0663000001… | Applied to Ferme Atlas' 12-worker harvest job |

Tap the logo in either app to switch accounts instantly.

---

## Demo script (matches the pitch)

1. **Salma** → service grid → *بلومبي* → describes the job → **حسّن الطلب** (AI assistant flags missing specs, writes the "done means" contract) → adjusts the wage with −10/+10 → publish.
2. **Hamid** sees the job in Darija, taps 🔊, **بغيت هاد الخدمة**.
3. **Salma** → job → confirm Hamid → **أكّد واحجز الخلصة ف CIH** → wallet → OTP. Hamid's phone switches to 🔒 *الفلوس محجوزة عند CIH*.
4. **Hamid** → **وصلت ✅** (GPS) or **سكان QR** (code shown on Salma's phone).
5. **Salma** → **الخدمة سالات للجميع** → 2-hour auto-release countdown → **خلّص دابا** (or ⏩).
6. **Hamid's phone jumps to the paid screen** (+X درهم, voice) → **فلوسي** → income record → cardless ATM code.
7. Switch to **Ferme Atlas**: 12 workers → bulk mode appears in the same form → backups + transport → **auto-pick** → fund from CIH Pro (>10,000 MAD triggers ApprovePayment).
8. Open **`/admin`**: every CIH API call the demo just made, with request/response.

---

## What we used and why

| Choice | Why |
|---|---|
| **Next.js 15 (App Router) + TypeScript** | One project for the UI and the API (route handlers), one command to run, deploys to Vercel. TypeScript catches mistakes in money logic. |
| **Tailwind CSS with the Stitch design tokens** | The Stitch export already used Tailwind; we ported its colors, type scale, spacing and radii 1:1 into `tailwind.config.ts`, so screens match the design. |
| **SQLite via Drizzle ORM + libSQL** | Zero setup (a file, no DB server) and works on Windows/Mac/Linux. We first tried Prisma, but it downloads engine binaries at install time, which breaks on restricted networks (like a hackathon venue). Drizzle has no binaries. Moving to Postgres later = change the dialect. |
| **Our own stateful CIH mock** (`src/lib/cih/mock.ts`) | The CIH docs ship a static mock (Prism) that always returns the same example. For a live demo we need balances that really move: employer wallet goes down, escrow goes up, worker wallet goes up. Same paths, field names and envelopes as the PDFs. |
| **One `cihClient`** (`src/lib/cih/client.ts`) with `CIH_MODE=mock \| sandbox` | The app never calls CIH directly. Switching to the real sandbox = env vars, no code change. Every call is logged to `cih_call_logs` and shown on `/admin`. |
| **Escrow = our ledger on top of CIH rails** | CIH has no escrow API. Money sits in Mowqf's CIH **merchant wallet**; our `escrow_entries` table records who it belongs to (fund, release, standby, cancellation, refund, fee). |
| **SWR polling (2.5 s)** | Keeps the two phones in sync without websockets. Simple and reliable on venue Wi-Fi. |
| **Session cookie + phone/OTP** | No passwords for an MVP; the demo switcher logs in instantly. |
| **Anthropic Claude (optional)** | AI requirements assistant + French→Darija translation of job cards. Without `ANTHROPIC_API_KEY`, rule-based fallbacks run, so the demo never depends on internet. |
| **Web Speech API + optional MP3s** | Free text-to-speech on the phone; recorded Darija clips in `public/audio/` override it (see that folder's README). |
| **Self-hosted fonts** (Noto Kufi/Sans Arabic, Material Symbols via npm) | No Google Fonts request → works offline. |
| **SVG map from the design**, mapped to real coordinates | Works offline, matches Stitch. Distances are real (haversine). Leaflet/OSM is a later upgrade. |
| **Vitest** | Unit tests for the rules that move money. |

### Business rules (all in `src/lib/config.ts`, `fees.ts`, `cancellation.ts`)

- **Bulk vs occasional = number of workers** (`BULK_THRESHOLD`, default 5). One interface; bulk options appear in place.
- Lead time: occasional 4 h, bulk 48 h.
- Fees after launch: bulk 3 / 2.5 / 2 MAD per worker-day (tiers 1–10 / 11–50 / 50+); occasional 8 %, min 10 MAD. `LAUNCH_OFFER=all` (0 MAD for everyone) | `bulk` | `none`. **The worker never pays.**
- Backups: 25 MAD each → 20 to the worker on standby, 5 to Mowqf. A called-in backup earns the no-show's escrowed wage; the unused 20 is refunded.
- Transport: 20 MAD per worker per day, licensed partners only (partner payout simulated).
- Cancellation: >24 h free · <24 h 25 % of a day's wage · after check-in 50 %, split 80 % worker / 20 % Mowqf, taken from escrow automatically.
- Minimum wage: farm SMAG 97.44 MAD/day; other jobs SMIG/hour × hours (**verify `SMIG_HOURLY` before the pitch**). Publishing below is blocked.
- Disputes: 2 h window after "done", then auto-release. A dispute freezes only that worker's pay; support decides on `/admin` (pay worker / refund employer).

---

## CIH API integration note (Playbook block 6)

| Step | Actor | CIH API (doc section) | Status |
|---|---|---|---|
| Worker / individual wallet | Worker, employer | PreCreateClientAccount → ActivateClientAccount (Wallet 3.2, 3.3) | Functional on mock |
| KYC upgrade to N2 with CIN | Worker, employer | preUpgrade simulation → GetUpgradeOTP → confirmation (3.13) | Functional on mock |
| Mowqf escrow wallet | Mowqf | MerchantCreation → MerchantActivation (3.25) | Functional on mock (seed) |
| Business onboarding | Employer | SubmitKYB → SubmitKYC → VerifyIdentityProof → SignAgreement → CreateAccount (BaaS 4.1, 4.2) | Functional on mock |
| Lock wages, individual | Employer | WalletToMerchant simulation → OTP → confirmation (3.16) | Functional on mock |
| Lock wages, business | Employer | CreateInstantPayment (BaaS 4.3.1) + ApprovePayment > 10,000 MAD (5.2.2), split at 20,000 MAD | Functional on mock |
| Lock wages, card | Employer | CreatePaymentLink (5.1.1) + GetPaymentLink (5.1.2) | Functional on mock (card payment simulated) |
| Pay worker / standby / cancellation comp / refund | Mowqf | MerchantToWallet simulation → OTP send → OTP get → confirmation (3.27) | Functional on mock |
| Balance, history, income record | Worker, employer | GetAccountBalance (3.9), GetClientHistoric (3.8), BaaS GetAccountBalance (4.2.3) | Functional on mock |
| Cardless ATM | Worker | RGab simulation → OTP → confirmation (3.22), 3 MAD fee | Functional on mock |
| Cash out at agent | Worker | CashOut simulation → OTP → confirmation (3.11) | Functional on mock |
| Wages to CIH bank account | Worker | TransfertVirement (3.28) | Functional on mock (needs standing consent in production) |
| Webhooks | System | CreateWebhookSubscription (4.5.1) + `/api/webhooks/cih` HMAC check (7.3) | Endpoint ready, not subscribed in demo |
| Refund to Pro/card payers | Mowqf | Bank transfer from Mowqf's account | Simulated (planned) |
| Payroll PDF | Employer | CreateRegulatoryReport (4.6.2) | Planned (CSV export works) |

The mock is also exposed over HTTP for Postman: `POST /api/mock-cih/gateway/external/wallets/1.0/wallet/clientinfo` (any `Authorization: Bearer x`).

To use the real sandbox: set `CIH_MODE=sandbox`, `CIH_WALLET_BASE_URL`, `CIH_BAAS_BASE_URL`, `CIH_CLIENT_ID`, `CIH_CLIENT_SECRET`.

---

## Project map

```
src/
  app/
    page.tsx                 landing (role choice, login, demo accounts)
    onboarding/              phone OTP → CIN scan + selfie → location → skills → CIH wallet N2
    employer/                home · jobs · post · jobs/[id] workspace · favorites · payments · account (KYB)
    worker/                  feed · jobs/[id] · my-jobs (timeline, check-in) · paid/[id] · money
    admin/                   CIH call log, escrow balance, disputes, reset
    api/                     route handlers (auth, employer, worker, ai, admin, mock-cih, webhooks)
  lib/
    jobs.ts                  job lifecycle + escrow (the core)
    cih/client.ts            the only place that talks to CIH
    cih/mock.ts              stateful CIH Wallet + BaaS mock
    fees.ts cancellation.ts scoring.ts config.ts jobcard.ts ai.ts i18n.ts speech.ts
  db/schema.ts seed.ts       Drizzle schema + demo data
docs/                        brief, CIH API PDFs, Stitch designs
```

Job lifecycle: `OPEN → FUNDED → IN_PROGRESS → AWAITING_RELEASE → PAID`, side branches `DISPUTED` and `CANCELLED`.

## Deploy (optional)

Vercel works for the UI, but SQLite files don't persist there. For a hosted demo, point `DATABASE_URL` to a free [Turso](https://turso.tech) libSQL database (same driver, no code change) and run `npm run setup` against it once. Or run `npm run build && npm start` on a laptop.

## Deploy on Render

The repo ships a [`render.yaml`](render.yaml) Blueprint. In Render: **New → Blueprint**, pick this repo, then **Apply**.
The service builds with `npm run build`, then on every boot creates the SQLite schema and seeds the demo accounts
(CIH runs in mock mode). Optionally set `ANTHROPIC_API_KEY` in the service's environment for the AI assistant.
