# Invoice Scanner

Full-stack invoice scanning system powered by Claude Vision API.

## Components

- **Android App** (Kotlin) — Camera capture + gallery upload + result display
- **Backend** (Node.js + Express + SQLite) — Claude Vision integration + inventory/transaction management
- **Admin Panel** (Web) — Dashboard for transactions and inventory

## Business Logic

- Invoices from **SKN Industries** → `DEBIT`
- All other companies → `CREDIT`
- Inventory auto-updates based on transaction type

## Tech Stack

| Layer | Tech |
|-------|------|
| Mobile | Kotlin, Retrofit, OkHttp, Coroutines |
| Backend | Node.js, Express, sql.js, Sharp, Multer |
| AI | Anthropic Claude Vision (claude-sonnet-4) |
| Database | SQLite |
| Admin UI | Vanilla HTML/CSS/JS |

## Quick Start

### Backend
```bash
cd backend
npm install
export ANTHROPIC_API_KEY="sk-ant-..."
npm start
# -> http://localhost:3000
```

### Android
1. Open `android-app/` in Android Studio
2. Update `BASE_URL` in `app/build.gradle` to your server IP
3. Build & run

### Admin Panel
- Open `http://localhost:3000` in browser
- Default login: `admin` / `invoice@123`

## API Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/upload-invoice` | Process invoice image (multipart) |
| GET | `/transactions` | List all processed invoices |
| GET | `/inventory` | Current inventory state |
| GET | `/stats` | Dashboard statistics |
| POST | `/admin/login` | Admin authentication |

See [SETUP.md](SETUP.md) for detailed setup instructions.

## Project Structure

```
invoice_scan_project/
├── backend/           # Node.js server + admin panel
│   ├── server.js
│   ├── claude-service.js
│   ├── db/database.js
│   └── public/        # Admin panel
├── android-app/       # Kotlin Android app
│   └── app/src/main/
└── SETUP.md           # Detailed setup guide
```
