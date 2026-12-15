# Roti Hub — React Food Ordering, Live Delivery Location & Vercel Deployment

A **React (Vite) + Vercel Serverless Auth** web application for daily homemade Roti & Curry home delivery — **zero database required**.

## Architecture
- **Frontend (`src/`)**: Pure React + CSS3 + JavaScript (responsive across laptop, tablet, mobile, and small mobile). Menu items, orders, regular customers, and shop settings are managed dynamically via browser storage (`localStorage` seeded from `src/config/initial-data.json`) with JSON backup/restore.
- **Serverless Auth (`api/auth.js`)**: Lightweight Vercel Serverless Function that verifies `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env` (or Vercel Environment Variables) using constant-time comparison and signed `HttpOnly` cookies — keeping your Admin credentials completely hidden from the browser bundle.

## Local Development
1. Create a `.env` file (ignored by Git) by copying `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Set your own `ADMIN_USERNAME` and `ADMIN_PASSWORD` inside `.env`.
2. Install dependencies & run:
   ```powershell
   npm install
   npm run dev
   ```
   - Customer website: `http://localhost:5173`
   - Admin Panel: `http://localhost:5173/admin`

## Deploying to Vercel
1. Push your repository to GitHub.
2. Import the repository in **Vercel** (Framework Preset: **Vite**).
3. In **Project Settings → Environment Variables**, add:
   - `ADMIN_USERNAME` (your admin ID)
   - `ADMIN_PASSWORD` (your strong admin password)
   - `SESSION_SECRET` (optional random 32+ character string)
4. Click **Deploy** — [vercel.json](file:///d:/My%20Fronted%20Project/RotiHub/vercel.json) handles SPA routing (`/admin`), `/api/auth`, and security headers automatically.

## Tests & Build
```powershell
npm test
npm run build
```
