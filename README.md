# Roti Hub — Daily Food Ordering, Live Delivery Location & Admin Panel

A full-stack web application built with **HTML, CSS, JavaScript, React (Vite)** and a **secure Node.js + Express + SQLite API** for daily homemade Roti & Curry home delivery.

## Key Features

### Customer Ordering Website (`/`)
- **Dynamic Daily Menu**: Displays items, categories, daily specials, stock counts, prices, and open/closed status directly from the backend database (nothing hardcoded in React).
- **Daily Regular Customer Convenience**: Remembers last delivery details locally and provides a one-tap **Repeat Daily Order** button.
- **Address & Live GPS Location for Delivery Boy**: Captures live browser GPS coordinates (`lat, lng` + accuracy) with Google Maps verification and a manual coordinate fallback.
- **WhatsApp Order Confirmation**: Saves the order on the server, generates an itemized WhatsApp message with the customer's chosen items, total payable, address, and clickable **Google Maps Live Location link**, and redirects to WhatsApp.
- **Live Order Status Tracker**: Customers can track their Order ID (`RH-YYYYMMDD-XXXX`) from Pending → Confirmed → Preparing → Out for Delivery → Delivered.

### Owner Admin Panel (`/admin`)
- **First-Time Secure Setup / Login**: No hardcoded admin passwords—on first launch, create your owner credentials via `/admin` (or `.env`), stored with `scrypt` salted password hashing and HMAC-SHA256 `HttpOnly` cookie sessions.
- **Orders & Delivery Dispatch**: View live incoming orders, filter by status/search, update order statuses, **Call** or **WhatsApp** the client directly, and open the customer's **Live GPS Pin in Google Maps** for the delivery boy.
- **Daily Menu Manager**: Toggle items Available/Unavailable daily with one click, highlight Today's Specials, set optional daily stock limits, add/edit/delete dishes and prices.
- **Regular Customers Directory**: Automatically tracks repeat daily customers by phone with order counts, total spent, and last saved delivery address/map pin.
- **Dynamic Shop Settings**: Update Shop Name, WhatsApp Number, Display Phone, Minimum Order Amount, Delivery Fee, Delivery Area, Opening Hours, Daily Notice, and Shop Open/Closed status—with zero code edits.

## Running Locally

1. Copy `.env.example` to `.env` and customize if desired:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run development servers (API on `:4000` + Vite React on `:5173`):
   ```bash
   npm run dev
   ```
4. Or build and run as a single production server:
   ```bash
   npm run build
   npm start
   ```
5. Run automated security & API tests:
   ```bash
   npm test
   ```
