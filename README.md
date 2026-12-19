# LifeLink — Smart Blood Donor Finder & Emergency Response System

A full-stack web application implementing the **LifeLink** mini-project architecture:
- **Frontend**: React.js (Vite) + Leaflet & OpenStreetMap
- **Backend**: Python Flask + SQLAlchemy
- **Database**: MySQL schema (`backend/schema.sql`) with PyMySQL support and automatic SQLite fallback (`lifelink_demo.db`) for zero-setup local demonstration and testing.

---

## Implemented Modules

1. **Home Page & Quick Search (`/`)** — Introduces LifeLink, displays live data source status/timestamp, and provides direct blood-group + location search and emergency request actions.
2. **Blood Group Search & Nearby Finder (`/search`)** — Searches across all 8 ABO/Rh blood groups (`A+`, `A-`, `B+`, `B-`, `O+`, `O-`, `AB+`, `AB-`) by city, area, or PIN code; renders timestamped stock, source badge, directions link, and an interactive **Leaflet + OpenStreetMap** map with required location/availability disclaimers.
3. **Emergency Blood Request (`/emergency`)** — Validated form generating a unique `REQ-YYYYMMDD-XXXX` tracking ID, clinical direct-contact warning, and initial request status (`Submitted`).
4. **Request Tracker & Smart Backup Donor Chain (`/track`)** — Tracks request lifecycle (`Submitted` → `Under Review` → `Contacting Facilities` → `Fulfilled` / `Closed`) and anonymized staged donor notifications (`Group 1`, `Group 2`, ...), automatically escalating on timeout and stopping when closed/fulfilled or disabled.
5. **Donation Camps (`/camps`)** — Displays upcoming donation drives with city filtering and organizer verification notice.
6. **Ethics, Privacy & e-RaktKosh Access Plan (`/about`)** — Documents approved API requirements, anti-scraping policy, consent rules, and clinical limitations.
7. **Admin Dashboard (`/admin`)** — Token-authenticated staff portal to manage requests, inspect/simulate the Smart Backup Donor Chain, edit blood-bank stock freshness, manage camps, toggle data source modes (including simulated external outage fallback), and review import logs.

---

## Setup & Running Locally

### Start it with one click (after setup)

Run `start-lifelink.bat` from the project folder. It opens the backend and frontend in separate windows and opens the app at `http://localhost:5173`. Keep those windows open while using the app; close them to stop the services.

On the first run, install the backend and frontend dependencies using the steps below. You only need to do that once unless dependencies change.

### 1. Backend (Flask API)

```powershell
cd backend
if (-not (Test-Path .venv)) { py -m venv .venv }
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

By default, the backend starts on `http://127.0.0.1:5000` using a local SQLite demo database (`backend/lifelink_demo.db`) pre-seeded with labelled sample data.

#### Optional: Connecting to MySQL

1. Create the schema using [backend/schema.sql](backend/schema.sql):
   ```sql
   SOURCE backend/schema.sql;
   ```
2. Copy `backend/.env.example` to `backend/.env` and configure:
   ```env
   USE_MYSQL=true
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_password
   MYSQL_DATABASE=lifelink
   ```

Default demo Admin credentials (created automatically on initial seed):
- **Username**: `admin`
- **Password**: `LifeLink@Admin2026`

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API requests to `/api/*` are proxied to `http://127.0.0.1:5000`.

---

## Running Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
