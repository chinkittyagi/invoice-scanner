# Invoice Scanner - Complete Setup Guide

## Project Structure

```
invoice_scan_project/
├── backend/                    # Node.js Backend + Admin Panel
│   ├── server.js              # Express server
│   ├── claude-service.js      # Claude Vision integration
│   ├── config.json            # Admin credentials & settings
│   ├── package.json
│   ├── db/
│   │   └── database.js        # SQLite database layer
│   └── public/                # Admin panel web UI
│       ├── index.html
│       ├── css/style.css
│       └── js/admin.js
│
└── android-app/               # Android App (Kotlin)
    └── app/src/main/
        ├── java/com/invoicescanner/
        │   ├── api/           # Retrofit API client
        │   ├── model/         # Data models
        │   └── ui/            # Activities
        └── res/               # XML layouts & resources
```

---

## 1. Backend Setup

### Prerequisites
- Node.js 18+ installed
- Anthropic API key

### Steps

```bash
cd backend

# Install dependencies
npm install

# Set your Anthropic API key
export ANTHROPIC_API_KEY="sk-ant-your-key-here"

# Start server
npm start
```

Server starts on http://localhost:3000

### Admin Panel
- Open http://localhost:3000 in browser
- Login: **admin** / **invoice@123**
- (Change credentials in config.json)

### Deploy to AWS t3.micro

```bash
# On EC2 instance
sudo yum install -y nodejs npm    # Amazon Linux
# OR: sudo apt install -y nodejs npm  # Ubuntu

cd backend
npm install
export ANTHROPIC_API_KEY="your-key"

# Run with nohup
nohup node server.js > server.log 2>&1 &

# Or use pm2
npm install -g pm2
pm2 start server.js --name invoice-scanner
pm2 save
```

---

## 2. Android App Setup

### Prerequisites
- Android Studio (latest)
- Android SDK 34
- Kotlin 1.9+

### Steps

1. Open `android-app/` folder in Android Studio
2. Wait for Gradle sync
3. Update server URL in `app/build.gradle`:

```groovy
// For emulator connecting to local backend:
buildConfigField "String", "BASE_URL", "\"http://10.0.2.2:3000\""

// For real device on same WiFi:
buildConfigField "String", "BASE_URL", "\"http://YOUR_PC_IP:3000\""

// For production (EC2):
buildConfigField "String", "BASE_URL", "\"http://YOUR_EC2_IP:3000\""
```

4. Build & Run on device/emulator

### Permissions
The app requests:
- **Camera** - to capture invoice photos
- **Storage** - to pick images from gallery

---

## 3. API Reference

### POST /upload-invoice
Upload invoice image for processing.

**Request:** Multipart form data with field `invoice` (image file)

**Response (accepted):**
```json
{
  "status": "accepted",
  "transaction_type": "CREDIT",
  "company_name": "ABC Pvt Ltd",
  "invoice_number": "INV-123",
  "total_amount": 5000.00,
  "items": [
    { "description": "Item 1", "quantity": 2, "unit_price": 500, "amount": 1000 }
  ]
}
```

**Response (rejected):**
```json
{
  "status": "rejected",
  "message": "Invoice is not clear. Please upload a clearer image."
}
```

### GET /transactions
Returns all processed invoices with items.

### GET /inventory
Returns current inventory state.

### GET /stats
Returns dashboard statistics.

### POST /admin/login
Admin panel authentication.

---

## 4. Business Logic

- **SKN Industries** invoices → transaction_type = `DEBIT`
- **All other companies** → transaction_type = `CREDIT`
- Inventory automatically updates based on transaction type
- Images compressed to <1MB before Claude processing

---

## 5. Performance Notes (t3.micro)

- Images auto-compressed server-side via `sharp`
- Max upload size: 1MB
- SQLite with WAL mode for concurrent reads
- No heavy dependencies
- Claude API calls are async (don't block server)
