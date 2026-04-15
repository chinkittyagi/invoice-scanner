const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'invoices.db');

let db = null;
let SQL = null;

async function initDb() {
  if (db) return db;
  SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      invoice_number TEXT,
      transaction_type TEXT NOT NULL,
      total_amount REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'accepted',
      image_path TEXT,
      raw_response TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      description TEXT NOT NULL,
      quantity REAL DEFAULT 1,
      unit_price REAL DEFAULT 0,
      amount REAL DEFAULT 0,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_name TEXT NOT NULL,
      quantity REAL DEFAULT 0,
      unit TEXT DEFAULT 'pcs',
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  save();
  return db;
}

function save() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDb() first.');
  return db;
}

function insertInvoice(data) {
  const d = getDb();
  d.run(
    `INSERT INTO invoices (company_name, invoice_number, transaction_type, total_amount, status, image_path, raw_response)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.company_name,
      data.invoice_number,
      data.transaction_type,
      data.total_amount || 0,
      data.status || 'accepted',
      data.image_path || null,
      data.raw_response || null
    ]
  );
  const result = d.exec('SELECT last_insert_rowid() as id');
  const id = result[0].values[0][0];
  save();
  return id;
}

function insertInvoiceItems(invoiceId, items) {
  const d = getDb();
  for (const item of items) {
    d.run(
      `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, amount)
       VALUES (?, ?, ?, ?, ?)`,
      [
        invoiceId,
        item.description || item.name || 'Unknown Item',
        item.quantity || 1,
        item.unit_price || 0,
        item.amount || 0
      ]
    );
  }
  save();
}

function updateInventory(items, transactionType) {
  const d = getDb();

  for (const item of items) {
    const name = item.description || item.name || 'Unknown';
    const qty = item.quantity || 1;

    const existing = d.exec('SELECT * FROM inventory WHERE LOWER(item_name) = LOWER(?)', [name]);

    if (existing.length > 0 && existing[0].values.length > 0) {
      const row = existing[0].values[0];
      const existingId = row[0];
      const existingQty = row[2];
      const newQty = transactionType === 'CREDIT'
        ? existingQty + qty
        : Math.max(0, existingQty - qty);
      d.run('UPDATE inventory SET quantity = ?, last_updated = CURRENT_TIMESTAMP WHERE id = ?', [newQty, existingId]);
    } else {
      d.run(
        'INSERT INTO inventory (item_name, quantity, unit, last_updated) VALUES (?, ?, ?, CURRENT_TIMESTAMP)',
        [name, transactionType === 'CREDIT' ? qty : 0, item.unit || 'pcs']
      );
    }
  }
  save();
}

function queryAll(sql, params = []) {
  const d = getDb();
  const result = d.exec(sql, params);
  if (result.length === 0) return [];
  const columns = result[0].columns;
  return result[0].values.map(row => {
    const obj = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj;
  });
}

function getTransactions(limit = 50, offset = 0) {
  const invoices = queryAll(
    'SELECT * FROM invoices ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [limit, offset]
  );

  return invoices.map(inv => ({
    ...inv,
    items: queryAll('SELECT * FROM invoice_items WHERE invoice_id = ?', [inv.id])
  }));
}

function getInventory() {
  return queryAll('SELECT * FROM inventory ORDER BY item_name ASC');
}

function getStats() {
  const d = getDb();
  const total = d.exec('SELECT COUNT(*) as count FROM invoices');
  const credit = d.exec("SELECT COUNT(*) as count FROM invoices WHERE transaction_type = 'CREDIT'");
  const debit = d.exec("SELECT COUNT(*) as count FROM invoices WHERE transaction_type = 'DEBIT'");
  const items = d.exec('SELECT COUNT(*) as count FROM inventory');

  return {
    totalInvoices: total[0]?.values[0]?.[0] || 0,
    creditCount: credit[0]?.values[0]?.[0] || 0,
    debitCount: debit[0]?.values[0]?.[0] || 0,
    totalItems: items[0]?.values[0]?.[0] || 0
  };
}

module.exports = {
  initDb,
  getDb,
  insertInvoice,
  insertInvoiceItems,
  updateInventory,
  getTransactions,
  getInventory,
  getStats
};
