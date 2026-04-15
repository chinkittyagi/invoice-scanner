const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const config = require('./config.json');
const { processInvoice } = require('./claude-service');
const db = require('./db/database');

const app = express();
const PORT = process.env.PORT || config.server.port;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Multer config for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `invoice-${unique}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: config.upload.max_size_mb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (config.upload.allowed_types.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP allowed.'));
    }
  }
});

// ==================== API ROUTES ====================

// POST /upload-invoice - Main invoice processing endpoint
app.post('/upload-invoice', upload.single('invoice'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'rejected', message: 'No image file provided' });
  }

  const originalPath = req.file.path;
  let processPath = originalPath;

  try {
    // Compress image with sharp for performance
    const compressedPath = originalPath.replace(/\.\w+$/, '-compressed.jpg');
    await sharp(originalPath)
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toFile(compressedPath);

    processPath = compressedPath;

    // Remove original, keep compressed
    fs.unlinkSync(originalPath);

    console.log(`Processing invoice: ${processPath}`);
    const result = await processInvoice(processPath);

    if (result.status === 'rejected') {
      // Clean up image on rejection
      if (fs.existsSync(processPath)) fs.unlinkSync(processPath);
      return res.json(result);
    }

    // Save to database
    const invoiceId = db.insertInvoice({
      company_name: result.company_name,
      invoice_number: result.invoice_number,
      transaction_type: result.transaction_type,
      total_amount: result.total_amount || 0,
      status: 'accepted',
      image_path: processPath,
      raw_response: JSON.stringify(result)
    });

    if (result.items && result.items.length > 0) {
      db.insertInvoiceItems(invoiceId, result.items);
      db.updateInventory(result.items, result.transaction_type);
    }

    console.log(`Invoice processed: ${result.company_name} - ${result.transaction_type}`);

    res.json({
      status: 'accepted',
      transaction_type: result.transaction_type,
      company_name: result.company_name,
      invoice_number: result.invoice_number,
      total_amount: result.total_amount,
      items: result.items || []
    });

  } catch (err) {
    console.error('Invoice processing error:', err.message);

    // Clean up files on error
    for (const p of [originalPath, processPath]) {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }

    if (err.message.includes('JSON')) {
      return res.status(422).json({ status: 'rejected', message: 'Could not extract invoice data. Please try a clearer image.' });
    }

    res.status(500).json({ status: 'error', message: 'Server error processing invoice' });
  }
});

// GET /inventory
app.get('/inventory', (req, res) => {
  try {
    const inventory = db.getInventory();
    res.json({ status: 'success', data: inventory });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /transactions
app.get('/transactions', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const transactions = db.getTransactions(limit, offset);
    res.json({ status: 'success', data: transactions });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /stats
app.get('/stats', (req, res) => {
  try {
    const stats = db.getStats();
    res.json({ status: 'success', data: stats });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /admin/login
app.post('/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === config.admin.username && password === config.admin.password) {
    res.json({ status: 'success', message: 'Login successful' });
  } else {
    res.status(401).json({ status: 'error', message: 'Invalid credentials' });
  }
});

// Serve admin panel
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handling for multer
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ status: 'rejected', message: 'File too large. Max 1MB allowed.' });
    }
    return res.status(400).json({ status: 'rejected', message: err.message });
  }
  if (err) {
    return res.status(400).json({ status: 'rejected', message: err.message });
  }
  next();
});

async function start() {
  await db.initDb();
  console.log('Database initialized');
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Invoice Scan Server running on http://0.0.0.0:${PORT}`);
    console.log(`Admin panel: http://localhost:${PORT}`);
  });
}

start().catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
