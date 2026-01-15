// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}

import * as auth from './auth.js';
import * as api from './api.js';
import { openDB, add, getAll, update, remove } from './db.js';
import { queueOperation, bidirectionalSync } from './sync.js';
import { Button } from './components/Button.js';
import { Input } from './components/Input.js';
import { CostItem } from './components/CostItem.js';
import { Layout } from './components/Layout.js';

// Initialize
auth.init({
  userPoolId: 'us-east-1_OjkaJFTlj',
  clientId: '7mja29jf9teg91hkr89t2vi7dc',
  region: 'us-east-1'
});

api.init({
  apiEndpoint: 'https://v44f8zgo6a.execute-api.us-east-1.amazonaws.com/prod'
});

await openDB();

// Install prompt
let deferredPrompt;

function initInstallPrompt() {
  const installBtn = document.getElementById('install-btn');
  if (!installBtn) return;
  
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'block';
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.style.display = 'none';
  });
}

// Authentication
const app = document.getElementById('app');

let authPage = 'login';

function renderAuth() {
  let content = '';
  
  if (authPage === 'login') {
    content = `
      <div class="auth-container">
        <h2>Log in</h2>
        <p class="auth-subtitle">New user? <a href="#" id="go-register">Create an account</a></p>
        <form id="login-form">
          <input type="email" id="login-email" placeholder="Email" required>
          <input type="password" id="login-password" placeholder="Password" required>
          <button type="submit" class="btn-primary btn-full">Log in</button>
        </form>
        <p class="auth-subtitle" style="margin-top: 16px;"><a href="#" id="go-forgot">Forgot password?</a></p>
      </div>
    `;
  } else if (authPage === 'register') {
    content = `
      <div class="auth-container">
        <h2>Create account</h2>
        <p class="auth-subtitle">Already have an account? <a href="#" id="go-login">Log in</a></p>
        <form id="register-form">
          <input type="email" id="register-email" placeholder="Email" required>
          <input type="password" id="register-password" placeholder="Password" required>
          <button type="submit" class="btn-primary btn-full">Create account</button>
        </form>
      </div>
    `;
  } else if (authPage === 'confirm') {
    content = `
      <div class="auth-container">
        <h2>Confirm email</h2>
        <p class="auth-subtitle">Enter the code sent to ${pendingEmail}</p>
        <form id="confirm-form">
          <input type="text" id="confirm-code" placeholder="Confirmation code" required>
          <button type="submit" class="btn-primary btn-full">Confirm</button>
        </form>
        <p class="auth-subtitle" style="margin-top: 16px;"><a href="#" id="go-login">Back to login</a></p>
      </div>
    `;
  } else if (authPage === 'forgot') {
    content = `
      <div class="auth-container">
        <h2>Reset password</h2>
        <p class="auth-subtitle"><a href="#" id="go-login">Back to login</a></p>
        <form id="forgot-form">
          <input type="email" id="forgot-email" placeholder="Email" required>
          <button type="submit" class="btn-primary btn-full">Send reset code</button>
        </form>
      </div>
    `;
  }
  
  app.innerHTML = `<section id="auth-section">${content}</section>`;
  attachAuthListeners();
}

function renderApp() {
  app.innerHTML = Layout(`
    <section id="costs-section" style="display:none;">
      <div class="costs-header">
        <input type="date" id="date-filter" />
        <button id="add-cost-btn" class="btn-primary">
          <img src="icons/add.svg" alt="Add" width="20" height="20">
          <span>Add Cost</span>
        </button>
      </div>
      <form id="cost-form" style="display:none;">
        <input type="text" id="title" placeholder="Title" required>
        <input type="text" id="description" placeholder="Description">
        <select id="category" required>
          <option value="">Select Category</option>
          <option value="Development">Development</option>
          <option value="Investing">Investing</option>
          <option value="Reserving">Reserving</option>
          <option value="Service">Service</option>
          <option value="Utilities">Utilities</option>
          <option value="Charity">Charity</option>
          <option value="Health">Health</option>
          <option value="Travel">Travel</option>
          <option value="Food">Food</option>
          <option value="Wants">Wants</option>
          <option value="Clothes">Clothes</option>
          <option value="Education">Education</option>
          <option value="Household">Household</option>
        </select>
        <input type="number" id="amount" placeholder="Amount" step="0.01" min="0" required>
        <label class="checkbox-label">
          <input type="checkbox" id="income">
          <span>Income</span>
        </label>
        <input type="datetime-local" id="datetime" required>
        <div class="form-actions">
          <button type="submit" class="btn-primary">Add Cost</button>
          <button type="button" id="cancel-btn" class="btn-secondary">Cancel</button>
        </div>
      </form>
      <ul id="costs-list"></ul>
    </section>
    <section id="settings-section" style="display:none;">
      <div class="settings-item">
        <label>Email</label>
        <div id="user-email"></div>
      </div>
      <button id="logout-btn">Logout</button>
    </section>
  `);
  initInstallPrompt();
  updateStatus();
  attachAppListeners();
  attachNavListeners();
}

let pendingEmail = '';
let currentEmail = '';

if (auth.isAuthenticated()) {
  renderApp();
  showApp();
} else {
  renderAuth();
}

function attachAuthListeners() {
  const goLogin = document.getElementById('go-login');
  const goRegister = document.getElementById('go-register');
  const goForgot = document.getElementById('go-forgot');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const confirmForm = document.getElementById('confirm-form');
  const forgotForm = document.getElementById('forgot-form');
  
  if (goLogin) {
    goLogin.addEventListener('click', (e) => {
      e.preventDefault();
      authPage = 'login';
      renderAuth();
    });
  }
  
  if (goRegister) {
    goRegister.addEventListener('click', (e) => {
      e.preventDefault();
      authPage = 'register';
      renderAuth();
    });
  }
  
  if (goForgot) {
    goForgot.addEventListener('click', (e) => {
      e.preventDefault();
      authPage = 'forgot';
      renderAuth();
    });
  }
  
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      
      const result = await auth.signIn(email, password);
      if (result.success) {
        currentEmail = email;
        renderApp();
        showApp();
        bidirectionalSync().catch(console.error);
      } else {
        if (result.error && result.error.includes('not confirmed')) {
          pendingEmail = email;
          authPage = 'confirm';
          renderAuth();
        } else {
          alert('Login failed: ' + result.error);
        }
      }
    });
  }
  
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('register-email').value;
      const password = document.getElementById('register-password').value;
      
      const result = await auth.signUp(email, password);
      if (result.UserConfirmed === false) {
        pendingEmail = email;
        currentEmail = email;
        authPage = 'confirm';
        renderAuth();
      } else {
        alert('Sign up successful! Please login.');
        authPage = 'login';
        renderAuth();
      }
    });
  }
  
  if (confirmForm) {
    confirmForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('confirm-code').value;
      
      const result = await auth.confirmSignUp(pendingEmail, code);
      if (result.success) {
        alert('Email confirmed! Please login.');
        authPage = 'login';
        renderAuth();
      } else {
        alert('Confirmation failed: ' + result.error);
      }
    });
  }
  
  if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email').value;
      alert('Password reset functionality coming soon');
    });
  }
}

function attachAppListeners() {
  const logoutBtn = document.getElementById('logout-btn');
  const addCostBtn = document.getElementById('add-cost-btn');
  const cancelBtn = document.getElementById('cancel-btn');
  const costForm = document.getElementById('cost-form');
  const dateFilter = document.getElementById('date-filter');
  
  dateFilter.value = new Date().toISOString().split('T')[0];
  dateFilter.addEventListener('change', () => loadCosts());
  
  logoutBtn.addEventListener('click', () => {
    auth.signOut();
    currentEmail = '';
    renderAuth();
  });
  
  addCostBtn.addEventListener('click', () => {
    editingCostId = null;
    const costs = getAll('costs');
    costs.then(c => renderCosts(c));
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    document.getElementById('datetime').value = now.toISOString().slice(0, 16);
    costForm.style.display = 'flex';
    addCostBtn.style.display = 'none';
  });

  cancelBtn.addEventListener('click', () => {
    costForm.style.display = 'none';
    addCostBtn.style.display = '';
    costForm.reset();
  });
  
  costForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('title').value;
    const description = document.getElementById('description').value;
    const category = document.getElementById('category').value;
    const amount = Math.abs(parseFloat(document.getElementById('amount').value));
    const isIncome = document.getElementById('income').checked;
    const datetime = document.getElementById('datetime').value;
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const editId = submitBtn.dataset.editId;
    
    const timestamp = datetime ? new Date(datetime).getTime() : Date.now();
    const finalAmount = isIncome ? amount : -amount;
    
    try {
      if (editId) {
        const cost = {
          id: editId,
          title,
          description,
          category,
          amount: finalAmount,
          timestamp
        };
        await update('costs', cost);
        await queueOperation('update', cost);
        delete submitBtn.dataset.editId;
        submitBtn.textContent = 'Add Cost';
      } else {
        const cost = {
          id: Date.now().toString(),
          title,
          description,
          category,
          amount: finalAmount,
          timestamp
        };
        await add('costs', cost);
        await queueOperation('create', cost);
      }
      
      costForm.reset();
      costForm.style.display = 'none';
      addCostBtn.style.display = '';
      loadCosts();
    } catch (error) {
      console.error('Failed to save cost:', error);
      alert('Failed to save cost');
    }
  });
}



function showApp() {
  const costsSection = document.getElementById('costs-section');
  const userEmailEl = document.getElementById('user-email');
  
  showPage('costs');
  if (currentEmail) {
    userEmailEl.textContent = currentEmail;
  }
}

// Bottom navigation
function attachNavListeners() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      showPage(page);
    });
  });
}

function showPage(page) {
  const costsSection = document.getElementById('costs-section');
  const settingsSection = document.getElementById('settings-section');
  
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
  
  if (page === 'costs') {
    costsSection.style.display = 'block';
    settingsSection.style.display = 'none';
    loadCosts();
  } else if (page === 'settings') {
    costsSection.style.display = 'none';
    settingsSection.style.display = 'block';
  }
}

// Online/offline status
function updateStatus() {
  const statusEl = document.getElementById('status');
  if (!statusEl) return;
  statusEl.textContent = navigator.onLine ? 'Online' : 'Offline';
  statusEl.className = navigator.onLine ? 'online' : 'offline';
}

window.addEventListener('online', updateStatus);
window.addEventListener('offline', updateStatus);

// Cost form handler
let editingCostId = null;
let allCosts = [];

async function loadCosts() {
  const costsList = document.getElementById('costs-list');
  allCosts = await getAll('costs');
  const dateFilter = document.getElementById('date-filter');
  const filterDate = dateFilter ? dateFilter.value : null;
  
  let filtered = allCosts;
  if (filterDate) {
    const startOfDay = new Date(filterDate).setHours(0, 0, 0, 0);
    const endOfDay = new Date(filterDate).setHours(23, 59, 59, 999);
    filtered = allCosts.filter(cost => cost.timestamp >= startOfDay && cost.timestamp <= endOfDay);
  }
  
  costsList.innerHTML = '';
  renderCosts(filtered);
  
  // Sync in background if online
  if (navigator.onLine && auth.isAuthenticated()) {
    bidirectionalSync().then(merged => {
      if (merged) {
        allCosts = merged;
        const startOfDay = new Date(filterDate).setHours(0, 0, 0, 0);
        const endOfDay = new Date(filterDate).setHours(23, 59, 59, 999);
        const filteredMerged = filterDate ? merged.filter(cost => cost.timestamp >= startOfDay && cost.timestamp <= endOfDay) : merged;
        renderCosts(filteredMerged);
      }
    }).catch(console.error);
  }
}

function renderCosts(costs) {
  const costsList = document.getElementById('costs-list');
  costsList.innerHTML = costs.map(cost => CostItem(cost, cost.id === editingCostId)).join('');
  
  // Attach event listeners
  costsList.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const costForm = document.getElementById('cost-form');
      const addCostBtn = document.getElementById('add-cost-btn');
      costForm.style.display = 'none';
      addCostBtn.style.display = '';
      editingCostId = btn.dataset.id;
      renderCosts(costs);
    });
  });
  
  costsList.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => deleteCost(btn.dataset.id));
  });
  
  costsList.querySelectorAll('[data-action="cancel-edit"]').forEach(btn => {
    btn.addEventListener('click', () => {
      editingCostId = null;
      renderCosts(costs);
    });
  });
  
  costsList.querySelectorAll('.cost-edit-form').forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const id = form.dataset.id;
      const datetime = formData.get('datetime');
      const amount = Math.abs(parseFloat(formData.get('amount')));
      const isIncome = formData.get('income') === 'on';
      
      const cost = {
        id,
        title: formData.get('title'),
        description: formData.get('description'),
        category: formData.get('category'),
        amount: isIncome ? amount : -amount,
        timestamp: datetime ? new Date(datetime).getTime() : Date.now()
      };
      
      await update('costs', cost);
      await queueOperation('update', cost);
      editingCostId = null;
      loadCosts();
    });
  });
}



async function deleteCost(id) {
  if (!confirm('Delete this cost?')) return;
  
  try {
    await remove('costs', id);
    await queueOperation('delete', { id });
    loadCosts();
  } catch (error) {
    console.error('Failed to delete cost:', error);
    alert('Failed to delete cost');
  }
};
