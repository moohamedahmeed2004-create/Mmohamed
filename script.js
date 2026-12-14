const CLOUD_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxIFtySzKg3uGdQ-1nra1yREfltIiFpCESyg5AKEQX4bs-huHbO5zaFykNwu3Bp5Rbq/exec';
const DEFAULT_EMP_PASS = '1234';

const STORAGE_KEYS = {
  employees: 'office_employees',
  attendance: 'office_attendance',
  transactions: 'office_transactions',
  customers: 'office_customers',
  monthlyClosings: 'office_monthly_closings',
  shiftConfig: 'office_shift_config',
  qrToken: 'office_qr_token'
};

let employees = [];
let attendanceLogs = [];
let transactions = [];
let customersList = [];
let monthlyClosings = [];

function isSheetCloudReady() {
  return Boolean(CLOUD_SCRIPT_URL && CLOUD_SCRIPT_URL.startsWith('https://'));
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

function getDefaultEmployees() {
  return [
    { id: 1, name: 'Ahmed', password: '1111', pin: '1111', salary: 5000, phone: '' },
    { id: 2, name: 'Mohamed', password: '2222', pin: '2222', salary: 5000, phone: '' }
  ];
}

function getDefaultShiftConfig() {
  return { startTime: '12:00', lateTime: '12:30' };
}

function normalizeEmployee(emp, idx = 0) {
  const pass = String(emp?.password ?? emp?.pin ?? DEFAULT_EMP_PASS).trim() || DEFAULT_EMP_PASS;
  return {
    id: emp?.id ?? (Date.now() + idx),
    name: String(emp?.name ?? '').trim() || `موظف ${idx + 1}`,
    password: pass,
    pin: pass,
    salary: Number(emp?.salary ?? 0) || 0,
    phone: String(emp?.phone ?? '').trim()
  };
}

function loadSalesData() {
  try {
    const rawEmp = JSON.parse(localStorage.getItem(STORAGE_KEYS.employees));
    employees = Array.isArray(rawEmp) && rawEmp.length > 0
      ? rawEmp.map((e, i) => normalizeEmployee(e, i))
      : getDefaultEmployees();
  } catch {
    employees = getDefaultEmployees();
  }

  try {
    const rawAtt = JSON.parse(localStorage.getItem(STORAGE_KEYS.attendance));
    attendanceLogs = Array.isArray(rawAtt) ? rawAtt : [];
  } catch {
    attendanceLogs = [];
  }

  try {
    const rawTx = JSON.parse(localStorage.getItem(STORAGE_KEYS.transactions));
    transactions = Array.isArray(rawTx) ? rawTx : [];
  } catch {
    transactions = [];
  }

  try {
    const rawCust = JSON.parse(localStorage.getItem(STORAGE_KEYS.customers));
    customersList = Array.isArray(rawCust) ? rawCust : [];
  } catch {
    customersList = [];
  }

  try {
    const rawClosings = JSON.parse(localStorage.getItem(STORAGE_KEYS.monthlyClosings));
    monthlyClosings = Array.isArray(rawClosings) ? rawClosings : [];
  } catch {
    monthlyClosings = [];
  }
}

async function syncSheetUp() {
  if (!isSheetCloudReady()) return;
  try {
    let shiftConfig = getDefaultShiftConfig();
    try {
      const savedShift = JSON.parse(localStorage.getItem(STORAGE_KEYS.shiftConfig));
      if (savedShift && typeof savedShift === 'object') {
        shiftConfig = { ...shiftConfig, ...savedShift };
      }
    } catch {}

    await fetch(CLOUD_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'full_sync',
        employees,
        transactions,
        attendance: attendanceLogs,
        customers: customersList,
        monthlyClosings,
        shift_config: shiftConfig
      })
    });
  } catch (err) {
    console.error('Sync up error:', err);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEYS.employees, JSON.stringify(employees));
  localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceLogs));
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
  localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customersList));
  localStorage.setItem(STORAGE_KEYS.monthlyClosings, JSON.stringify(monthlyClosings));
  syncSheetUp();
}

async function syncSheetDown() {
  if (!isSheetCloudReady()) return;
  try {
    const res = await fetch(`${CLOUD_SCRIPT_URL}?t=${Date.now()}`);
    if (!res.ok) return;
    const json = await res.json();
    const data = json && json.ok ? json.data : null;
    if (!data) return;

    if (Array.isArray(data.employees) && data.employees.length > 0) {
      employees = data.employees.map((e, i) => normalizeEmployee(e, i));
      localStorage.setItem(STORAGE_KEYS.employees, JSON.stringify(employees));
    }
    if (Array.isArray(data.attendance)) {
      attendanceLogs = data.attendance;
      localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceLogs));
    }
    if (Array.isArray(data.transactions)) {
      transactions = data.transactions;
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    }
    if (Array.isArray(data.customers)) {
      customersList = data.customers;
      localStorage.setItem(STORAGE_KEYS.customers, JSON.stringify(customersList));
    }
    if (Array.isArray(data.monthlyClosings)) {
      monthlyClosings = data.monthlyClosings;
      localStorage.setItem(STORAGE_KEYS.monthlyClosings, JSON.stringify(monthlyClosings));
    }
    if (data.shift_config && typeof data.shift_config === 'object') {
      localStorage.setItem(STORAGE_KEYS.shiftConfig, JSON.stringify(data.shift_config));
    }

    renderAllViews();
  } catch (err) {
    console.error('Sync down error:', err);
  }
}

// --- إدارة الموظفين والباسوردات ---
function addEmployee(event) {
  if (event) event.preventDefault();
  const nameInput = document.getElementById('empName') || document.getElementById('employeeName');
  const passInput = document.getElementById('empPassword') || document.getElementById('empPin') || document.getElementById('employeePassword');
  const salaryInput = document.getElementById('empSalary') || document.getElementById('employeeSalary');
  const phoneInput = document.getElementById('empPhone') || document.getElementById('employeePhone');

  const name = String(nameInput?.value ?? '').trim();
  const password = String(passInput?.value ?? DEFAULT_EMP_PASS).trim() || DEFAULT_EMP_PASS;
  const salary = Number(salaryInput?.value ?? 0) || 0;
  const phone = String(phoneInput?.value ?? '').trim();

  if (!name) return;

  employees.push({
    id: Date.now(),
    name,
    password,
    pin: password,
    salary,
    phone
  });

  saveData();
  if (nameInput) nameInput.value = '';
  if (passInput) passInput.value = '';
  if (salaryInput) salaryInput.value = '';
  if (phoneInput) phoneInput.value = '';
  renderEmployees();
}

function updateEmployeePassword(empId, newPass) {
  const emp = employees.find(e => String(e.id) === String(empId));
  if (!emp) return;
  const cleaned = String(newPass ?? '').trim() || DEFAULT_EMP_PASS;
  emp.password = cleaned;
  emp.pin = cleaned;
  saveData();
  renderEmployees();
}

function deleteEmployee(empId) {
  employees = employees.filter(e => String(e.id) !== String(empId));
  saveData();
  renderEmployees();
}

function renderEmployees() {
  const tbody = document.querySelector('#employeesTable tbody') || document.getElementById('employeesList');
  if (!tbody) return;

  if (!employees.length) {
    tbody.innerHTML = '<tr><td colspan="5">لا يوجد موظفون مسجلون</td></tr>';
    return;
  }

  tbody.innerHTML = employees.map(emp => {
    const passVal = escapeHtml(emp.password ?? emp.pin ?? DEFAULT_EMP_PASS);
    return `
      <tr>
        <td>${escapeHtml(emp.name)}</td>
        <td>${escapeHtml(emp.phone || '-')}</td>
        <td>${Number(emp.salary || 0).toLocaleString('ar-EG')}</td>
        <td>
          <input
            type="text"
            value="${passVal}"
            onchange="updateEmployeePassword('${emp.id}', this.value)"
            style="width:100px;text-align:center;"
          >
        </td>
        <td>
          <button type="button" onclick="deleteEmployee('${emp.id}')">حذف</button>
        </td>
      </tr>
    `;
  }).join('');
}

// --- سجل الحضور والانصراف ---
function recordAttendance(empName, type = 'in') {
  const cleanName = String(empName ?? '').trim();
  if (!cleanName) return;

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

  let shiftCfg = getDefaultShiftConfig();
  try {
    const savedShift = JSON.parse(localStorage.getItem(STORAGE_KEYS.shiftConfig));
    if (savedShift && typeof savedShift === 'object') {
      shiftCfg = { ...shiftCfg, ...savedShift };
    }
  } catch {}

  const [lateH, lateM] = String(shiftCfg.lateTime || '12:30').split(':').map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const isLate = currentMins > ((lateH || 12) * 60 + (lateM || 30));

  let todayLog = attendanceLogs.find(l => l.empName === cleanName && l.date === dateStr);

  if (type === 'in') {
    if (todayLog) {
      todayLog.checkIn = timeStr;
      todayLog.isLate = isLate;
    } else {
      todayLog = {
        id: Date.now(),
        empName: cleanName,
        date: dateStr,
        checkIn: timeStr,
        checkOut: '-',
        isLate
      };
      attendanceLogs.unshift(todayLog);
    }
  } else {
    if (todayLog) {
      todayLog.checkOut = timeStr;
    } else {
      todayLog = {
        id: Date.now(),
        empName: cleanName,
        date: dateStr,
        checkIn: '-',
        checkOut: timeStr,
        isLate: false
      };
      attendanceLogs.unshift(todayLog);
    }
  }

  saveData();
  renderAttendanceLogs();
}

function renderAttendanceLogs() {
  const tbody = document.querySelector('#attendanceTable tbody') || document.getElementById('attendanceLogs');
  if (!tbody) return;

  if (!attendanceLogs.length) {
    tbody.innerHTML = '<tr><td colspan="5">لا توجد سجلات حضور اليوم</td></tr>';
    return;
  }

  tbody.innerHTML = attendanceLogs.map(log => `
    <tr>
      <td>${escapeHtml(log.empName)}</td>
      <td>${escapeHtml(log.date)}</td>
      <td>${escapeHtml(log.checkIn || '-')}</td>
      <td>${escapeHtml(log.checkOut || '-')}</td>
      <td>${log.isLate ? 'متأخر' : 'منتظم'}</td>
    </tr>
  `).join('');
}

// --- أدوات QR Code ---
function getScanUrl() {
  let token = localStorage.getItem(STORAGE_KEYS.qrToken);
  if (!token) {
    token = String(Date.now());
    localStorage.setItem(STORAGE_KEYS.qrToken, token);
  }
  const baseUrl = window.location.href.replace(/[^/]*$/, '');
  return `${baseUrl}scan.html?qr=${encodeURIComponent(token)}`;
}

function regenerateQrCode() {
  const newToken = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  localStorage.setItem(STORAGE_KEYS.qrToken, newToken);
  generateQrCode();
}

function copyScanLink() {
  const url = getScanUrl();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).catch(() => {});
  }
  const linkBox = document.getElementById('qrLinkText') || document.getElementById('scanLinkInput');
  if (linkBox) {
    if ('value' in linkBox) linkBox.value = url;
    else linkBox.textContent = url;
  }
}

function printQrCode() {
  const container = document.getElementById('qrCodeContainer') || document.getElementById('qrcode');
  const url = getScanUrl();
  const win = window.open('', '_blank', 'width=420,height=520');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(`
    <html dir="rtl" lang="ar">
      <head><title>طباعة QR Code</title></head>
      <body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;font-family:Tahoma,sans-serif;">
        <h2>امسح الكود لتسجيل الحضور والانصراف</h2>
        <div>${container ? container.innerHTML : ''}</div>
        <p style="margin-top:12px;font-size:12px;direction:ltr;">${escapeHtml(url)}</p>
        <script>window.onload = function(){ window.print(); };<\/script>
      </body>
    </html>
  `);
  win.document.close();
}

function generateQrCode() {
  const url = getScanUrl();
  const linkBox = document.getElementById('qrLinkText') || document.getElementById('scanLinkInput');
  if (linkBox) {
    if ('value' in linkBox) linkBox.value = url;
    else linkBox.textContent = url;
  }

  const container = document.getElementById('qrCodeContainer') || document.getElementById('qrcode');
  if (!container) return;

  container.innerHTML = '';
  if (typeof QRCode === 'function') {
    new QRCode(container, {
      text: url,
      width: 200,
      height: 200
    });
  } else {
    const img = document.createElement('img');
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
    img.alt = 'QR Code';
    img.width = 200;
    img.height = 200;
    container.appendChild(img);
  }
}

// --- المعاملات والعملاء والإحصائيات ---
function renderTransactions() {
  const tbody = document.querySelector('#transactionsTable tbody') || document.getElementById('transactionsList');
  if (!tbody) return;
  if (!transactions.length) {
    tbody.innerHTML = '<tr><td colspan="4">لا توجد معاملات</td></tr>';
    return;
  }
  tbody.innerHTML = transactions.map(tx => `
    <tr>
      <td>${escapeHtml(tx.customer || tx.name || '-')}</td>
      <td>${Number(tx.amount || 0).toLocaleString('ar-EG')}</td>
      <td>${escapeHtml(tx.type || '-')}</td>
      <td>${escapeHtml(tx.date || '-')}</td>
    </tr>
  `).join('');
}

function renderCustomers() {
  const tbody = document.querySelector('#customersTable tbody') || document.getElementById('customersList');
  if (!tbody) return;
  if (!customersList.length) {
    tbody.innerHTML = '<tr><td colspan="3">لا يوجد عملاء</td></tr>';
    return;
  }
  tbody.innerHTML = customersList.map(c => `
    <tr>
      <td>${escapeHtml(c.name || '-')}</td>
      <td>${escapeHtml(c.phone || '-')}</td>
      <td>${Number(c.balance || 0).toLocaleString('ar-EG')}</td>
    </tr>
  `).join('');
}

function renderStats() {
  const empCountEl = document.getElementById('totalEmployees') || document.getElementById('empCount');
  const attCountEl = document.getElementById('todayAttendanceCount') || document.getElementById('attCount');
  const txCountEl = document.getElementById('totalTransactions') || document.getElementById('txCount');

  const todayStr = new Date().toISOString().split('T')[0];
  const todayAtt = attendanceLogs.filter(l => l.date === todayStr).length;

  if (empCountEl) empCountEl.textContent = employees.length;
  if (attCountEl) attCountEl.textContent = todayAtt;
  if (txCountEl) txCountEl.textContent = transactions.length;
}

function renderAllViews() {
  renderEmployees();
  renderAttendanceLogs();
  renderTransactions();
  renderCustomers();
  renderStats();
  if (document.getElementById('qrCodeContainer') || document.getElementById('qrcode')) {
    generateQrCode();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadSalesData();
  renderAllViews();

  const empForm = document.getElementById('employeeForm') || document.getElementById('addEmployeeForm');
  if (empForm) {
    empForm.addEventListener('submit', addEmployee);
  }

  const regenBtn = document.getElementById('regenQrBtn') || document.getElementById('changeQrBtn');
  if (regenBtn) regenBtn.addEventListener('click', regenerateQrCode);

  const copyBtn = document.getElementById('copyQrLinkBtn') || document.getElementById('copyLinkBtn');
  if (copyBtn) copyBtn.addEventListener('click', copyScanLink);

  const printBtn = document.getElementById('printQrBtn');
  if (printBtn) printBtn.addEventListener('click', printQrCode);

  syncSheetDown();
  setInterval(syncSheetDown, 8000);
});