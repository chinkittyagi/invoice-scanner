const API_BASE = window.location.origin;
let isLoggedIn = false;

// Login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('loginError');
  errorEl.style.display = 'none';

  try {
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (data.status === 'success') {
      isLoggedIn = true;
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('dashboard').style.display = 'block';
      loadDashboard();
    } else {
      errorEl.textContent = data.message || 'Invalid credentials';
      errorEl.style.display = 'block';
    }
  } catch {
    errorEl.textContent = 'Connection error';
    errorEl.style.display = 'block';
  }
});

function logout() {
  isLoggedIn = false;
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('username').value = '';
  document.getElementById('password').value = '';
}

async function loadDashboard() {
  await Promise.all([loadStats(), loadTransactions(), loadInventory()]);
}

async function loadStats() {
  try {
    const res = await fetch(`${API_BASE}/stats`);
    const { data } = await res.json();
    document.getElementById('statTotal').textContent = data.totalInvoices;
    document.getElementById('statCredit').textContent = data.creditCount;
    document.getElementById('statDebit').textContent = data.debitCount;
    document.getElementById('statItems').textContent = data.totalItems;
  } catch { /* ignore */ }
}

async function loadTransactions() {
  try {
    const res = await fetch(`${API_BASE}/transactions`);
    const { data } = await res.json();
    const tbody = document.getElementById('transactionsBody');
    const noData = document.getElementById('noTransactions');

    if (!data || data.length === 0) {
      tbody.innerHTML = '';
      noData.style.display = 'block';
      return;
    }

    noData.style.display = 'none';
    tbody.innerHTML = data.map(t => {
      const date = new Date(t.created_at).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      const badgeClass = t.transaction_type === 'CREDIT' ? 'badge-credit' : 'badge-debit';
      const itemsStr = (t.items || [])
        .map(i => `${i.description} x${i.quantity}`)
        .join(', ');

      return `<tr>
        <td>${date}</td>
        <td><strong>${t.company_name}</strong></td>
        <td>${t.invoice_number || '-'}</td>
        <td><span class="badge ${badgeClass}">${t.transaction_type}</span></td>
        <td>${t.total_amount ? '₹' + t.total_amount.toLocaleString() : '-'}</td>
        <td><span class="items-list">${itemsStr || '-'}</span></td>
      </tr>`;
    }).join('');
  } catch { /* ignore */ }
}

async function loadInventory() {
  try {
    const res = await fetch(`${API_BASE}/inventory`);
    const { data } = await res.json();
    const tbody = document.getElementById('inventoryBody');
    const noData = document.getElementById('noInventory');

    if (!data || data.length === 0) {
      tbody.innerHTML = '';
      noData.style.display = 'block';
      return;
    }

    noData.style.display = 'none';
    tbody.innerHTML = data.map(i => {
      const date = i.last_updated
        ? new Date(i.last_updated).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
        : '-';
      return `<tr>
        <td><strong>${i.item_name}</strong></td>
        <td>${i.quantity}</td>
        <td>${i.unit}</td>
        <td>${date}</td>
      </tr>`;
    }).join('');
  } catch { /* ignore */ }
}

function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');

  if (tab === 'transactions') {
    document.querySelector('.tab:first-child').classList.add('active');
    document.getElementById('transactionsTab').style.display = 'block';
  } else {
    document.querySelector('.tab:last-child').classList.add('active');
    document.getElementById('inventoryTab').style.display = 'block';
  }
}
