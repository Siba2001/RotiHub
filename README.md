# Roti Hub — React + Vercel + Turso Cloud SQLite

A full-stack food ordering web application for daily homemade Roti & Curry home delivery, built with **React (Vite)**, **Vercel Serverless Functions (`api/`)**, and **Turso Cloud SQLite (`@libsql/client`)**.

## Architecture
- **Frontend (`src/`)**: React 18 + CSS3 + JavaScript (responsive across laptop, tablet, mobile, and small mobile).
- **Vercel Serverless API (`api/`)**:
  - `api/auth.js`: Verifies `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env` / Vercel Environment Variables using constant-time SHA-256 comparison and HMAC-SHA256 `HttpOnly` cookies.
  - `api/storefront.js`: Serves live shop settings and daily menu items from Turso.
  - `api/orders.js`: Validates orders, recalculates prices & stock atomically in Turso, builds sanitized WhatsApp + Google Maps GPS links, and provides public order status tracking.
  - `api/admin.js`: Protected Admin API for Pending Orders, Delivery dispatch, Yesterday's Deliveries stats, Daily Menu CRUD, Regular Customers, Shop Settings, and JSON backup export.

## Local Development
1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `SESSION_SECRET` inside `.env`.
   *(Leave `TURSO_DATABASE_URL` empty locally to test with `data/rotihub.db`, or paste your Turso credentials to connect directly to your cloud database.)*
2. Run locally:
   ```powershell
   npm install
   npm run dev
   ```
   - Customer Storefront: `http://localhost:5173`
   - Admin Panel: `http://localhost:5173/admin`

## Deploying to Vercel with Turso
1. Push this repository to GitHub.
2. Import the project in **Vercel** (Framework Preset: **Vite**).
3. Add **Turso Cloud** from **Vercel → Integrations → Turso Cloud** (or create a database at [turso.tech](https://turso.tech)) so `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set in Vercel Environment Variables.
4. Also set `ADMIN_USERNAME`, `ADMIN_PASSWORD`, and `SESSION_SECRET` in **Vercel → Project Settings → Environment Variables**.
5. Deploy — tables and starter menu items seed automatically on the first request.

## Tests & Build
```powershell
npm test
npm run build
```
