# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the App

Two separate processes must run concurrently:

```bash
# Terminal 1 — Backend (port 4000)
cd backend && node server.js

# Terminal 2 — Frontend (port 5173)
cd frontend && npm run dev
```

Seed the database (resets all data and creates demo user `alex`):
```bash
cd backend && node seed.js
```

## Architecture

### Backend (`backend/`)
- **`server.js`** — Express entry point, mounts all routes under `/api/`
- **`db.js`** — File-based JSON store (`data.json`). Reads/writes the entire file on every operation. No SQLite — native compilation was unavailable. All DB logic lives here; routes import `db` directly.
- **`routes/`** — One file per resource: `users`, `availability`, `slots`, `bookings`
- **`seed.js`** — Resets `data.json` and creates user `alex` with Mon–Fri 09:00–17:00 availability and two pre-booked slots for today

### Frontend (`frontend/src/`)
- **`App.jsx`** — React Router setup: `/` → Dashboard, `/book/:username` → BookingPage, `/confirmation` → Confirmation
- **`pages/Dashboard.jsx`** — Hardcoded to username `alex`. Loads availability + bookings on mount, saves via `POST /api/availability/:username`
- **`pages/BookingPage.jsx`** — Public page. Renders a 14-day date grid, fetches free slots per date from `GET /api/slots/:username?date=YYYY-MM-DD`, then shows booking form
- **`pages/Confirmation.jsx`** — Reads booking details from React Router `location.state` (passed by BookingPage on success)
- Vite proxies all `/api/*` requests to `http://localhost:4000`

### Data Flow — Booking
1. `GET /api/slots/:username?date=` → server generates all slots from availability, filters out existing bookings, returns free slots
2. `POST /api/bookings` → server checks `hasConflict()` before inserting; returns 409 if slot is taken
3. On success, frontend navigates to `/confirmation` with booking data in router state

### Data Model (`data.json`)
```
users[]        — id, username, name, email, meeting_duration (minutes)
availability[] — id, user_id, day_of_week (0=Sun…6=Sat), start_time, end_time ("HH:MM")
bookings[]     — id, user_id, booker_name, booker_email, booking_date ("YYYY-MM-DD"), start_time, end_time
_seq{}         — auto-increment counters per table
```

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/:username` | User info |
| GET | `/api/availability/:username` | Weekly availability |
| POST | `/api/availability/:username` | Save availability + duration |
| GET | `/api/slots/:username?date=YYYY-MM-DD` | Available (unbooked) slots |
| POST | `/api/bookings` | Create booking (409 on conflict) |
| GET | `/api/bookings/:username` | All bookings for user |
