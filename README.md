# ArogyaVaani — Voice-First Healthcare Access Network for India

ArogyaVaani is a full-stack multilingual voice-first healthcare coordination platform connecting patients with verified local pharmacies, hospitals, doctors, and authorized blood banks in India.

## Core Capabilities
1. **Wispr Flow Primary Voice Dictation & Multilingual AI Intent Engine**: Supports Marathi, Hindi, English, and mixed-language commands with mandatory patient confirmation before execution (plus manual keyboard and browser SpeechRecognition fallbacks, and SpeechSynthesis spoken responses).
2. **Medicine Request & Pharmacy Quotation Marketplace**: Explainable 40/25/20/15 vendor match scoring across availability, distance, reliability, and price.
3. **Order Lifecycle & Transparent Payment Ledger**: Razorpay test order creation, HMAC SHA-256 signature verification, idempotency protection, and transparent separation of medicine subtotal, delivery fee, platform fee, and vendor settlement ledger.
4. **Private AWS S3 Document Storage**: Presigned upload and download URLs (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`) with MIME/size/extension validation and strict resource ownership enforcement.
5. **Maps & Location**: OpenStreetMap + React Leaflet with configurable routing and clearly labelled straight-line distance estimation fallback.
6. **Hospital Discovery, Verified Doctor Teleconsultation Enquiry, Blood Assistance & Rural Community Health Worker (CHW) Mode**.

---

## Project Architecture

```text
arogyavaani/
├── client/         # React + Vite + TypeScript + React Router + Leaflet + CSS
├── server/         # Node.js + Express + TypeScript + Supabase + AWS S3 + Razorpay + Zod
├── database/       # PostgreSQL schema.sql (18 tables + RLS), migrations, and idempotent seed.sql
└── package.json    # Root workspace scripts
```

---

## Quick Start & Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `server/.env` and `client/.env.example` to `client/.env`.
- When external credentials (`SUPABASE_SERVICE_ROLE_KEY`, `AWS_SECRET_ACCESS_KEY`, `RAZORPAY_KEY_SECRET`) are omitted in local development, ArogyaVaani automatically activates clearly labelled development adapters with full relational seed data, HMAC signature verification, and ownership checks so the entire end-to-end workflow runs out of the box.

### 3. Run Database Migration Check & Seed
```bash
npm run db:migrate
npm run seed
```

### 4. Start Full-Stack Application (Frontend + Backend)
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000/api`

---

## Demonstration Accounts (Password: `Demo@123`)

| Role | Email | Description |
| :--- | :--- | :--- |
| **Patient** | `patient.demo@arogyavaani.in` | Aarav Deshmukh (Thergaon, Pune) |
| **Verified Vendor 1** | `vendor1.demo@arogyavaani.in` | JanAushadhi Kendra Thergaon (DEMO) |
| **Verified Vendor 2** | `vendor2.demo@arogyavaani.in` | Sahyadri Chemists Wakad (DEMO) |
| **Pending Vendor** | `vendor5.demo@arogyavaani.in` | Pending Verification Chemist Hinjewadi (DEMO) |
| **Rural CHW** | `chw.demo@arogyavaani.in` | Sunita Tai ASHA Worker (DEMO) |
| **Platform Admin** | `admin.demo@arogyavaani.in` | ArogyaVaani Platform Admin (DEMO) |

---

## Available Scripts

- `npm run dev` — Starts both backend and frontend concurrently
- `npm run dev:client` — Starts Vite React frontend
- `npm run dev:server` — Starts Express TypeScript backend
- `npm run build` — Builds backend and frontend for production
- `npm run test` — Runs backend Supertest E2E tests and frontend Vitest suites
- `npm run lint` — Runs TypeScript typechecking across server and client
- `npm run seed` — Seeds idempotent demonstration records
- `npm run db:migrate` — Verifies database schema and migrations
