// Prevent browser auto scroll on page load
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);

// Register service worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js');
}

import * as auth from './auth.js';
import * as api from './api.js';
import { openDB, add, getAll, update, remove } from './db.js';
import { queueOperation, bidirectionalSync } from './sync.js';
import { getSettings, updateSettings, DEFAULT_SETTINGS } from './settings.js';
import { Button } from './components/Button.js';
import { Input } from './components/Input.js';
import { CostItem } from './components/CostItem.js';
import { Layout } from './components/Layout.js';
import { showConfirmDialog } from './components/ConfirmDialog.js';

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

// Authentication
const app = document.getElementById('app');

let authPage = 'login';
let userSettings = null;

async function loadUserSettings() {
  userSettings = await getSettings();
  console.log('[App] Loaded settings:', userSettings);
  return userSettings;
}

function renderAuth() {
  let content = '';
  
  const installInstructions = `
    <div class="install-instructions">
      <h3>Install as App</h3>
      <p><strong>iOS (Safari):</strong> Tap Share → Add to Home Screen</p>
      <p><strong>Android (Chrome):</strong> Tap Menu → Install App</p>
      <p><strong>Desktop (Chrome/Edge):</strong> Click Install button in address bar</p>
    </div>
  `;
  
  if (authPage === 'login') {
    const buildDate = new Date().toISOString();
    content = `
      <div class="auth-container">
        <p style="font-size: 12px; color: #999; text-align: center; margin-bottom: 24px;">Build: ${buildDate}</p>
        <h2>Log in</h2>
        <p class="auth-subtitle">New user? <a href="#" id="go-register">Create an account</a></p>
        <form id="login-form">
          <input type="email" id="login-email" placeholder="Email" required>
          <input type="password" id="login-password" placeholder="Password" required>
          <button type="submit" class="btn-primary btn-full">Log in</button>
        </form>
        <p class="auth-subtitle" style="margin-top: 16px;"><a href="#" id="go-forgot">Forgot password?</a></p>
        ${installInstructions}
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
        ${installInstructions}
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
        ${installInstructions}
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
        ${installInstructions}
      </div>
    `;
  }
  
  app.innerHTML = `<section id="auth-section">${content}</section>`;
  attachAuthListeners();
}

// Check if running as PWA
const isPWA = true; // window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

if (isPWA) {
  document.body.classList.add('pwa');
}

function renderApp() {
  const categories = userSettings?.categories || DEFAULT_SETTINGS.categories;
  const categoryOptions = categories.map(cat => 
    `<button type="button" class="custom-select-option" data-value="${cat}">${cat}</button>`
  ).join('');
  const categorySelectOptions = categories.map(cat => 
    `<option value="${cat}">${cat}</option>`
  ).join('');
  
  app.innerHTML = Layout(`
    <div class="analytics-toolbar" style="display:none;">
    </div>
    <section id="analytics-section" style="display:none;">
      <div class="analytics-cards">
        <div class="analytics-card">
          <div class="analytics-card-label">Total Spent This Month</div>
          <div class="analytics-card-value" id="total-spent">0.00</div>
        </div>
        <div class="analytics-card">
          <div class="analytics-card-label">Top Category</div>
          <div class="analytics-card-value" id="top-category">—</div>
          <div class="analytics-card-subtitle" id="top-category-amount"></div>
        </div>
        <div class="analytics-card">
          <div class="analytics-card-label">Savings Rate</div>
          <div class="analytics-card-value" id="savings-rate">0%</div>
          <div class="analytics-card-subtitle" id="savings-detail"></div>
        </div>
        <div class="analytics-card">
          <div class="analytics-card-label">Insights</div>
          <div id="insights-feed" class="insights-feed"></div>
        </div>
        <div class="analytics-card">
          <div class="analytics-card-label">Spending by Category</div>
          <div id="category-breakdown" class="category-breakdown"></div>
        </div>
        <div class="analytics-card">
          <div class="analytics-card-label">Daily Spending Trend</div>
          <canvas id="trend-chart" width="300" height="220"></canvas>
          <div class="chart-legend">
            <div class="legend-item"><span class="legend-color" style="background:#0f62fe"></span><span>Current Month</span></div>
            <div class="legend-item"><span class="legend-color" style="background:#d0d0d0"></span><span>Previous Month</span></div>
          </div>
        </div>
      </div>
    </section>
    <section id="costs-section">
      <form id="cost-form" style="display:none;">
        <input type="text" id="title" placeholder="Title" required>
        <input type="text" id="description" placeholder="Description">
        <div class="custom-select">
          <input type="text" id="category-input" name="category" placeholder="Search or create category" autocomplete="off" required>
          <div class="custom-select-dropdown" id="category-dropdown">
            ${categoryOptions}
          </div>
        </div>
        <input type="number" id="amount" placeholder="Amount" step="0.01" min="0" required>
        <label class="checkbox-label">
          <input type="checkbox" id="income">
          <span class="checkbox-custom"></span>
          <span>Income</span>
        </label>
        <input type="time" id="time" required>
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
      <div class="settings-item">
        <label>Categories</label>
        <div id="categories-list" class="categories-list"></div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <input type="text" id="new-category" placeholder="New category" style="flex:1;">
          <button id="add-category-btn" class="btn-primary">Add</button>
        </div>
      </div>
      <div class="settings-item">
        <label>Install as App</label>
        <p style="font-size: 14px; color: #666; margin-top: 8px; line-height: 1.6;">
          <strong style="color: #1a1a1a;">iOS (Safari):</strong> Tap Share → Add to Home Screen<br>
          <strong style="color: #1a1a1a;">Android (Chrome):</strong> Tap Menu → Install App<br>
          <strong style="color: #1a1a1a;">Desktop (Chrome/Edge):</strong> Click Install button in address bar
        </p>
      </div>
      <button id="logout-btn">Logout</button>
    </section>
  `, isPWA);
  updateStatus();
  attachAppListeners();
  attachNavListeners();
  attachSyncButton();
}

let pendingEmail = '';
let currentEmail = '';

if (auth.isAuthenticated()) {
  currentEmail = auth.getCurrentUser() || '';
  await loadUserSettings();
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
      const submitBtn = e.target.querySelector('button[type="submit"]');
      submitBtn.textContent = 'Logging in...';
      submitBtn.disabled = true;
      submitBtn.style.opacity = '0.6';
      
      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      
      const result = await auth.signIn(email, password);
      if (result.success) {
        currentEmail = email;
        await loadUserSettings();
        renderApp();
        showApp();
        requestAnimationFrame(() => {
          window.scrollTo(0, 0);
        });
        bidirectionalSync().catch(() => {});
      } else {
        submitBtn.textContent = 'Log in';
        submitBtn.disabled = false;
        submitBtn.style.opacity = '1';
        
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
  const prevDayBtn = document.getElementById('prev-day-btn');
  const nextDayBtn = document.getElementById('next-day-btn');
  
  // Set default date to today
  dateFilter.value = new Date().toISOString().split('T')[0];
  dateFilter.addEventListener('change', () => {
    loadCosts();
  });
  
  // Previous day button
  prevDayBtn.addEventListener('click', () => {
    const currentDate = new Date(dateFilter.value);
    currentDate.setDate(currentDate.getDate() - 1);
    dateFilter.value = currentDate.toISOString().split('T')[0];
    loadCosts();
  });
  
  // Next day button
  nextDayBtn.addEventListener('click', () => {
    const currentDate = new Date(dateFilter.value);
    currentDate.setDate(currentDate.getDate() + 1);
    dateFilter.value = currentDate.toISOString().split('T')[0];
    loadCosts();
  });
  
  logoutBtn.addEventListener('click', () => {
    auth.signOut();
    currentEmail = '';
    renderAuth();
  });
  
  addCostBtn.addEventListener('click', () => {
    if (costForm.style.display === 'flex') {
      // Close form
      costForm.style.display = 'none';
      addCostBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5v14m-7-7h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      addCostBtn.classList.remove('btn-secondary');
      addCostBtn.classList.add('btn-primary');
      costForm.reset();
      resetCustomSelect();
    } else {
      // Open form
      editingCostId = null;
      const now = new Date();
      document.getElementById('time').value = now.toTimeString().slice(0, 5);
      costForm.style.display = 'flex';
      addCostBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      addCostBtn.classList.remove('btn-primary');
      addCostBtn.classList.add('btn-secondary');
      setupCustomSelect();
    }
  });

  cancelBtn.addEventListener('click', () => {
    costForm.style.display = 'none';
    addCostBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5v14m-7-7h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    addCostBtn.classList.remove('btn-secondary');
    addCostBtn.classList.add('btn-primary');
    costForm.reset();
    resetCustomSelect();
  });
  
  costForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('title').value;
    const description = document.getElementById('description').value;
    const category = document.getElementById('category-input').value.trim();
    const amount = Math.abs(parseFloat(document.getElementById('amount').value));
    const isIncome = document.getElementById('income').checked;
    const time = document.getElementById('time').value;
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const editId = submitBtn.dataset.editId;
    
    if (!category) {
      alert('Please enter a category');
      return;
    }
    
    // Save new category if it doesn't exist
    const categories = userSettings?.categories || DEFAULT_SETTINGS.categories;
    if (!categories.includes(category)) {
      const newSettings = { ...userSettings, categories: [...categories, category] };
      await updateSettings(newSettings);
      userSettings = newSettings;
    }
    
    const dateFilter = document.getElementById('date-filter');
    const filterDate = dateFilter ? dateFilter.value : new Date().toISOString().split('T')[0];
    const [year, month, day] = filterDate.split('-').map(Number);
    const now = new Date(year, month - 1, day);
    const [hours, minutes] = time.split(':');
    now.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    const timestamp = now.getTime();
    const finalAmount = isIncome ? amount : -amount;
    
    try {
      if (editId) {
        const cost = {
          id: editId,
          title,
          description,
          category,
          amount: finalAmount,
          timestamp,
          version: Date.now(),
          deleted: false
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
          timestamp,
          version: Date.now(),
          deleted: false
        };
        await add('costs', cost);
        await queueOperation('create', cost);
      }
      
      costForm.reset();
      costForm.style.display = 'none';
      addCostBtn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5v14m-7-7h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      addCostBtn.classList.remove('btn-secondary');
      addCostBtn.classList.add('btn-primary');
      resetCustomSelect();
      loadCosts();
    } catch (error) {
      alert('Failed to save cost');
    }
  });
}



function showApp() {
  const userEmailEl = document.getElementById('user-email');
  
  if (currentEmail) {
    userEmailEl.textContent = currentEmail;
  }
  
  setupSyncListener();
  showPage('costs');
  
  // Trigger sync in background - DO NOT await
  if (navigator.onLine && auth.isAuthenticated()) {
    bidirectionalSync().catch(() => {});
  }
  
  // Sync when page becomes visible (user returns to tab)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && navigator.onLine && auth.isAuthenticated()) {
      bidirectionalSync().catch(() => {});
    }
  });
  
  // Sync when window regains focus
  window.addEventListener('focus', () => {
    if (navigator.onLine && auth.isAuthenticated()) {
      bidirectionalSync().catch(() => {});
    }
  });
}

function setupSyncListener() {
  window.addEventListener('costsync:data-updated', (e) => {
    if (e.detail && typeof e.detail === 'object') {
      loadCosts();
    }
  });
  
  window.addEventListener('costsync:status-change', (e) => {
    if (e.detail && e.detail.status) {
      updateStatus(e.detail.status);
    }
  });
}

// Bottom navigation
function attachNavListeners() {
  const menuBtn = document.getElementById('menu-btn');
  const overlayMenu = document.getElementById('overlay-menu');
  
  if (menuBtn && overlayMenu) {
    menuBtn.addEventListener('click', () => {
      overlayMenu.classList.toggle('active');
    });
    
    overlayMenu.addEventListener('click', (e) => {
      if (e.target === overlayMenu) {
        overlayMenu.classList.remove('active');
      }
    });
    
    document.querySelectorAll('.menu-item').forEach(item => {
      item.addEventListener('click', () => {
        const page = item.dataset.page;
        showPage(page);
        overlayMenu.classList.remove('active');
        requestAnimationFrame(() => {
          window.scrollTo(0, 0);
        });
      });
    });
  }
  
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      showPage(page);
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
      });
    });
  });
}

function showPage(page) {
  const analyticsToolbar = document.querySelector('.analytics-toolbar');
  const analyticsSection = document.getElementById('analytics-section');
  const costsSection = document.getElementById('costs-section');
  const settingsSection = document.getElementById('settings-section');
  const headerDateFilter = document.getElementById('header-date-filter');
  const headerMonthFilter = document.getElementById('header-month-filter');
  const filterToggleBtn = document.getElementById('filter-toggle-btn');
  const addCostBtn = document.getElementById('add-cost-btn');
  const main = document.querySelector('main');
  
  const isFilterVisible = main.classList.contains('filter-visible');
  
  document.querySelectorAll('.nav-item, .menu-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
  
  if (page === 'analytics') {
    if (analyticsToolbar) analyticsToolbar.style.display = 'none';
    if (costsSection) costsSection.style.display = 'none';
    if (settingsSection) settingsSection.style.display = 'none';
    if (headerDateFilter) headerDateFilter.style.display = 'none';
    if (headerMonthFilter) headerMonthFilter.style.display = isFilterVisible ? 'flex' : 'none';
    if (filterToggleBtn) filterToggleBtn.style.display = 'flex';
    if (addCostBtn) addCostBtn.style.display = 'none';
    if (analyticsSection) {
      analyticsSection.style.display = 'flex';
      attachAnalyticsListeners();
      loadAnalytics();
    }
  } else if (page === 'costs') {
    if (analyticsToolbar) analyticsToolbar.style.display = 'none';
    if (analyticsSection) analyticsSection.style.display = 'none';
    if (settingsSection) settingsSection.style.display = 'none';
    if (headerDateFilter) headerDateFilter.style.display = isFilterVisible ? 'flex' : 'none';
    if (headerMonthFilter) headerMonthFilter.style.display = 'none';
    if (filterToggleBtn) filterToggleBtn.style.display = 'flex';
    if (addCostBtn) addCostBtn.style.display = 'flex';
    if (costsSection) {
      costsSection.style.display = 'flex';
    }
    loadCosts();
  } else if (page === 'settings') {
    if (analyticsToolbar) analyticsToolbar.style.display = 'none';
    if (analyticsSection) analyticsSection.style.display = 'none';
    if (costsSection) costsSection.style.display = 'none';
    if (headerDateFilter) headerDateFilter.style.display = 'none';
    if (headerMonthFilter) headerMonthFilter.style.display = 'none';
    if (filterToggleBtn) filterToggleBtn.style.display = 'none';
    if (addCostBtn) addCostBtn.style.display = 'none';
    if (settingsSection) {
      settingsSection.style.display = 'flex';
      renderCategoriesSettings();
      attachSettingsListeners();
    }
  }
}

// Online/offline status
function updateStatus(status) {
  const statusEl = document.getElementById('sync-btn');
  if (!statusEl) return;
  
  if (status === 'syncing') {
    statusEl.innerHTML = '<img src="icons/renew.svg" alt="" width="20" height="20" class="spin">';
    statusEl.disabled = true;
  } else if (status === 'synced' || navigator.onLine) {
    statusEl.innerHTML = '<img src="icons/renew.svg" alt="" width="20" height="20">';
    statusEl.disabled = false;
  } else {
    statusEl.innerHTML = '<img src="icons/cloud--offline.svg" alt="" width="20" height="20">';
    statusEl.disabled = true;
  }
}

function attachSyncButton() {
  const syncBtn = document.getElementById('sync-btn');
  if (syncBtn) {
    syncBtn.addEventListener('click', () => {
      if (navigator.onLine && auth.isAuthenticated()) {
        bidirectionalSync().catch(() => {});
      }
    });
  }
  
  const filterToggleBtn = document.getElementById('filter-toggle-btn');
  if (filterToggleBtn && !filterToggleBtn.dataset.attached) {
    filterToggleBtn.dataset.attached = 'true';
    filterToggleBtn.addEventListener('click', () => {
      const main = document.querySelector('main');
      const isVisible = main.classList.contains('filter-visible');
      main.classList.toggle('filter-visible', !isVisible);
      
      // Update visibility based on current page
      const currentPage = document.querySelector('.nav-item.active')?.dataset.page;
      const headerDateFilter = document.getElementById('header-date-filter');
      const headerMonthFilter = document.getElementById('header-month-filter');
      
      if (currentPage === 'costs') {
        if (headerDateFilter) headerDateFilter.style.display = !isVisible ? 'flex' : 'none';
        if (headerMonthFilter) headerMonthFilter.style.display = 'none';
      } else if (currentPage === 'analytics') {
        if (headerMonthFilter) headerMonthFilter.style.display = !isVisible ? 'flex' : 'none';
        if (headerDateFilter) headerDateFilter.style.display = 'none';
      }
    });
  }
}

window.addEventListener('online', () => updateStatus('synced'));
window.addEventListener('offline', () => updateStatus('offline'));

// Cost form handler
let editingCostId = null;
let allCosts = [];
let analyticsMonth = new Date();

async function loadCosts() {
  const costsList = document.getElementById('costs-list');
  const dateFilter = document.getElementById('date-filter');
  const filterDate = dateFilter ? dateFilter.value : new Date().toISOString().split('T')[0];
  
  allCosts = await getAll('costs');
  // Filter out deleted items and settings from display
  allCosts = allCosts.filter(cost => !cost.deleted && !cost.isSettings);
  
  // Parse date in local timezone
  const [year, month, day] = filterDate.split('-').map(Number);
  const startOfDay = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
  const endOfDay = new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
  const filtered = allCosts.filter(cost => cost.timestamp >= startOfDay && cost.timestamp <= endOfDay);
  
  if (filtered.length === 0) {
    costsList.innerHTML = '<li style="text-align:center;color:#666;padding:40px 20px;background:none;border:none;">No costs for this date</li>';
  } else {
    renderCosts(filtered);
  }
}

function setupCustomSelect() {
  const input = document.getElementById('category-input');
  const dropdown = document.getElementById('category-dropdown');
  
  input.addEventListener('focus', () => {
    const hasVisible = filterCategories(input.value);
    if (hasVisible) dropdown.classList.add('active');
  });
  
  input.addEventListener('input', () => {
    const hasVisible = filterCategories(input.value);
    if (hasVisible) {
      dropdown.classList.add('active');
    } else {
      dropdown.classList.remove('active');
    }
  });
  
  dropdown.querySelectorAll('.custom-select-option').forEach(btn => {
    btn.onclick = () => {
      input.value = btn.dataset.value;
      dropdown.classList.remove('active');
    };
  });
  
  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) {
      dropdown.classList.remove('active');
    }
  });
  
  function filterCategories(search) {
    const options = dropdown.querySelectorAll('.custom-select-option');
    const searchLower = search.toLowerCase();
    let hasVisible = false;
    options.forEach(opt => {
      const text = opt.textContent.toLowerCase();
      const visible = text.includes(searchLower);
      opt.style.display = visible ? 'flex' : 'none';
      if (visible) hasVisible = true;
    });
    return hasVisible;
  }
}

function resetCustomSelect() {
  const input = document.getElementById('category-input');
  const dropdown = document.getElementById('category-dropdown');
  if (input && dropdown) {
    input.value = '';
    dropdown.classList.remove('active');
  }
}

async function loadAnalytics() {
  const costs = await getAll('costs');
  const validCosts = costs.filter(c => !c.deleted && !c.isSettings);
  window.allAnalyticsCosts = validCosts;
  
  const startOfMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth(), 1).getTime();
  const endOfMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth() + 1, 0, 23, 59, 59, 999).getTime();
  const monthCosts = validCosts.filter(c => c.timestamp >= startOfMonth && c.timestamp <= endOfMonth);
  
  const totalSpent = monthCosts.filter(c => c.amount < 0).reduce((sum, c) => sum + Math.abs(c.amount), 0);
  const totalIncome = monthCosts.filter(c => c.amount > 0).reduce((sum, c) => sum + c.amount, 0);
  
  const categoryTotals = {};
  monthCosts.filter(c => c.amount < 0).forEach(c => {
    categoryTotals[c.category] = (categoryTotals[c.category] || 0) + Math.abs(c.amount);
  });
  
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
  const savingsRate = totalIncome > 0 ? ((totalIncome - totalSpent) / totalIncome * 100) : 0;
  
  document.getElementById('total-spent').textContent = totalSpent.toFixed(2);
  document.getElementById('top-category').textContent = topCategory ? topCategory[0] : '—';
  document.getElementById('top-category-amount').textContent = topCategory ? topCategory[1].toFixed(2) : '';
  document.getElementById('savings-rate').textContent = `${savingsRate.toFixed(0)}%`;
  document.getElementById('savings-detail').textContent = totalIncome > 0 ? `${(totalIncome - totalSpent).toFixed(2)} saved` : '';
  
  generateInsights(validCosts, monthCosts, totalSpent, totalIncome, categoryTotals);
  renderCategoryBreakdown(categoryTotals, totalSpent);
  drawTrendChart(monthCosts);
}

function attachAnalyticsListeners() {
  const prevBtn = document.getElementById('prev-month-btn');
  const nextBtn = document.getElementById('next-month-btn');
  const monthFilter = document.getElementById('month-filter');
  
  if (monthFilter && !monthFilter.dataset.attached) {
    monthFilter.dataset.attached = 'true';
    const year = analyticsMonth.getFullYear();
    const month = String(analyticsMonth.getMonth() + 1).padStart(2, '0');
    monthFilter.value = `${year}-${month}`;
    
    monthFilter.addEventListener('change', () => {
      const [y, m] = monthFilter.value.split('-');
      analyticsMonth = new Date(parseInt(y), parseInt(m) - 1, 1);
      loadAnalytics();
    });
  }
  
  if (prevBtn && !prevBtn.dataset.attached) {
    prevBtn.dataset.attached = 'true';
    prevBtn.addEventListener('click', () => {
      analyticsMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth() - 1, 1);
      const year = analyticsMonth.getFullYear();
      const month = String(analyticsMonth.getMonth() + 1).padStart(2, '0');
      monthFilter.value = `${year}-${month}`;
      loadAnalytics();
    });
  }
  
  if (nextBtn && !nextBtn.dataset.attached) {
    nextBtn.dataset.attached = 'true';
    nextBtn.addEventListener('click', () => {
      analyticsMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth() + 1, 1);
      const year = analyticsMonth.getFullYear();
      const month = String(analyticsMonth.getMonth() + 1).padStart(2, '0');
      monthFilter.value = `${year}-${month}`;
      loadAnalytics();
    });
  }
}

function renderCategoryBreakdown(categoryTotals, totalSpent) {
  const entries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  
  if (entries.length === 0) {
    document.getElementById('category-breakdown').innerHTML = '<div style="color:#666;font-size:14px;">No expenses this month</div>';
    return;
  }
  
  const html = entries.map(([cat, amt]) => {
    const pct = ((amt / totalSpent) * 100).toFixed(1);
    return `
      <div class="breakdown-item">
        <div class="breakdown-header">
          <span class="breakdown-category">${cat}</span>
          <span class="breakdown-amount">${amt.toFixed(2)}</span>
        </div>
        <div class="breakdown-bar">
          <div class="breakdown-fill" style="width:${pct}%"></div>
        </div>
        <div class="breakdown-percent">${pct}%</div>
      </div>
    `;
  }).join('');
  
  document.getElementById('category-breakdown').innerHTML = html;
}

function generateInsights(allCosts, monthCosts, totalSpent, totalIncome, categoryTotals) {
  const insights = [];
  const now = new Date();
  
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).getTime();
  const lastMonthCosts = allCosts.filter(c => c.timestamp >= lastMonth && c.timestamp <= lastMonthEnd && c.amount < 0);
  const lastMonthSpent = lastMonthCosts.reduce((sum, c) => sum + Math.abs(c.amount), 0);
  
  if (lastMonthSpent > 0 && totalSpent > 0) {
    const change = ((totalSpent - lastMonthSpent) / lastMonthSpent * 100);
    if (Math.abs(change) > 5) {
      insights.push(change > 0 
        ? `You spent ${change.toFixed(0)}% more this month compared to last month`
        : `You spent ${Math.abs(change).toFixed(0)}% less this month compared to last month`);
    }
  }
  
  if (totalIncome === 0 && monthCosts.length > 0) {
    insights.push("You haven't logged any income this month");
  }
  
  const expenses = monthCosts.filter(c => c.amount < 0);
  if (expenses.length > 0) {
    const avgDaily = totalSpent / now.getDate();
    insights.push(`Your average daily spending is ${avgDaily.toFixed(2)}`);
    
    const dailyAmounts = {};
    expenses.forEach(c => {
      const day = new Date(c.timestamp).getDate();
      dailyAmounts[day] = (dailyAmounts[day] || 0) + Math.abs(c.amount);
    });
    const maxDay = Object.entries(dailyAmounts).sort((a, b) => b[1] - a[1])[0];
    if (maxDay) {
      insights.push(`Your highest spending day was day ${maxDay[0]} with ${maxDay[1].toFixed(2)}`);
    }
  }
  
  const topCat = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
  if (topCat && totalSpent > 0) {
    const pct = (topCat[1] / totalSpent * 100).toFixed(0);
    insights.push(`${topCat[0]} is ${pct}% of your total spending`);
  }
  
  if (totalIncome > 0 && totalSpent > 0) {
    const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
    const projectedSpend = totalSpent + (totalSpent / now.getDate() * daysLeft);
    const projectedSavings = totalIncome - projectedSpend;
    if (projectedSavings > 0) {
      insights.push(`On track to save ${projectedSavings.toFixed(2)} by month end`);
    } else {
      insights.push(`Projected to exceed income by ${Math.abs(projectedSavings).toFixed(2)}`);
    }
  }
  
  const feed = insights.length > 0 
    ? insights.map(i => `<div class="insight-item">• ${i}</div>`).join('')
    : '<div class="insight-item">No insights yet. Add more expenses to see patterns.</div>';
  document.getElementById('insights-feed').innerHTML = feed;
}

function drawPieChart(categoryTotals) {
  const canvas = document.getElementById('category-chart');
  const ctx = canvas.getContext('2d');
  const entries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  
  if (entries.length === 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#666';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No data', canvas.width / 2, canvas.height / 2);
    document.getElementById('category-legend').innerHTML = '';
    return;
  }
  
  const total = entries.reduce((sum, [, val]) => sum + val, 0);
  const colors = ['#0f62fe', '#24a148', '#da1e28', '#8a3ffc', '#ff832b', '#0072c3', '#198038', '#a2191f', '#6929c4', '#fa4d56', '#002d9c', '#004144'];
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  let startAngle = -Math.PI / 2;
  entries.forEach(([category, value], i) => {
    const sliceAngle = (value / total) * 2 * Math.PI;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(150, 150);
    ctx.arc(150, 150, 120, startAngle, startAngle + sliceAngle);
    ctx.closePath();
    ctx.fill();
    startAngle += sliceAngle;
  });
  
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(150, 150, 60, 0, 2 * Math.PI);
  ctx.fill();
  
  ctx.fillStyle = '#1a1a1a';
  ctx.font = '600 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(total.toFixed(0), 150, 150);
  
  const legend = entries.map(([cat, val], i) => 
    `<div class="legend-item"><span class="legend-color" style="background:${colors[i % colors.length]}"></span><span>${cat}: ${val.toFixed(0)}</span></div>`
  ).join('');
  document.getElementById('category-legend').innerHTML = legend;
}

function drawTrendChart(monthCosts) {
  const canvas = document.getElementById('trend-chart');
  const ctx = canvas.getContext('2d');
  
  const now = new Date();
  const daysInMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth() + 1, 0).getDate();
  const dailyTotals = Array(daysInMonth).fill(0);
  
  monthCosts.filter(c => c.amount < 0).forEach(c => {
    const day = new Date(c.timestamp).getDate() - 1;
    dailyTotals[day] += Math.abs(c.amount);
  });
  
  // Get previous month data
  const prevMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth() - 1, 1);
  const prevMonthStart = prevMonth.getTime();
  const prevMonthEnd = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth(), 0, 23, 59, 59, 999).getTime();
  const daysInPrevMonth = new Date(analyticsMonth.getFullYear(), analyticsMonth.getMonth(), 0).getDate();
  const prevMonthTotals = Array(daysInPrevMonth).fill(0);
  
  const allCosts = monthCosts.concat(window.allAnalyticsCosts || []);
  allCosts.filter(c => c.amount < 0 && c.timestamp >= prevMonthStart && c.timestamp <= prevMonthEnd).forEach(c => {
    const day = new Date(c.timestamp).getDate() - 1;
    prevMonthTotals[day] += Math.abs(c.amount);
  });
  
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  if (dailyTotals.every(v => v === 0) && prevMonthTotals.every(v => v === 0)) {
    ctx.fillStyle = '#666';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No data', canvas.width / 2, canvas.height / 2);
    return;
  }
  
  const maxValue = Math.max(...dailyTotals, ...prevMonthTotals, 1);
  const padding = 40;
  const chartWidth = canvas.width - padding * 2;
  const chartHeight = canvas.height - padding * 2;
  const maxDays = Math.max(daysInMonth, daysInPrevMonth);
  const stepX = chartWidth / (maxDays - 1);
  
  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = padding + (chartHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(canvas.width - padding, y);
    ctx.stroke();
  }
  
  ctx.fillStyle = '#666';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const y = padding + (chartHeight / 4) * i;
    const val = maxValue - (maxValue / 4) * i;
    ctx.fillText(val.toFixed(0), padding - 8, y);
  }
  
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('1', padding, canvas.height - padding + 4);
  ctx.fillText(maxDays.toString(), canvas.width - padding, canvas.height - padding + 4);
  
  // Draw previous month line
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  prevMonthTotals.forEach((value, i) => {
    const x = padding + i * stepX;
    const y = padding + chartHeight - (value / maxValue) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  // Draw current month line
  ctx.strokeStyle = '#0f62fe';
  ctx.lineWidth = 2;
  ctx.beginPath();
  dailyTotals.forEach((value, i) => {
    const x = padding + i * stepX;
    const y = padding + chartHeight - (value / maxValue) * chartHeight;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  
  ctx.fillStyle = '#0f62fe';
  dailyTotals.forEach((value, i) => {
    if (value > 0) {
      const x = padding + i * stepX;
      const y = padding + chartHeight - (value / maxValue) * chartHeight;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
    }
  });
}

function renderCosts(costs) {
  const costsList = document.getElementById('costs-list');
  if (!costsList) {
    return;
  }
  
  costsList.innerHTML = costs.map(cost => CostItem(cost, cost.id === editingCostId, userSettings?.categories || DEFAULT_SETTINGS.categories)).join('');
  
  // Setup custom selects for edit forms
  costsList.querySelectorAll('.cost-edit-form').forEach(form => {
    const editId = form.dataset.id;
    const input = form.querySelector(`.category-edit-input[data-edit-id="${editId}"]`);
    const dropdown = form.querySelector(`.custom-select-dropdown[data-edit-id="${editId}"]`);
    
    if (input && dropdown) {
      input.addEventListener('focus', () => {
        const hasVisible = filterEditCategories(dropdown, input.value);
        if (hasVisible) dropdown.classList.add('active');
      });
      
      input.addEventListener('input', () => {
        const hasVisible = filterEditCategories(dropdown, input.value);
        if (hasVisible) {
          dropdown.classList.add('active');
        } else {
          dropdown.classList.remove('active');
        }
      });
      
      dropdown.querySelectorAll('.custom-select-option').forEach(btn => {
        btn.onclick = () => {
          input.value = btn.dataset.value;
          dropdown.classList.remove('active');
        };
      });
      
      document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !dropdown.contains(e.target)) {
          dropdown.classList.remove('active');
        }
      });
    }
  });
  
  function filterEditCategories(dropdown, search) {
    const options = dropdown.querySelectorAll('.custom-select-option');
    const searchLower = search.toLowerCase();
    let hasVisible = false;
    options.forEach(opt => {
      const text = opt.textContent.toLowerCase();
      const visible = text.includes(searchLower);
      opt.style.display = visible ? 'flex' : 'none';
      if (visible) hasVisible = true;
    });
    return hasVisible;
  }
  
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
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const cost = allCosts.find(c => c.id === id);
      const title = cost?.title || cost?.description || 'this cost';
      const confirmed = await showConfirmDialog(`Delete ${title}?`);
      if (!confirmed) return;
      
      try {
        // Soft delete: mark as deleted with new version
        const cost = allCosts.find(c => c.id === id);
        if (cost) {
          cost.deleted = true;
          cost.version = Date.now();
          await update('costs', cost);
          await queueOperation('delete', cost);
        }
        loadCosts();
      } catch (error) {
        alert('Failed to delete cost');
      }
    });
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
      const time = formData.get('time');
      const amount = Math.abs(parseFloat(formData.get('amount')));
      const isIncome = formData.get('income') === 'on';
      const category = formData.get('category').trim();
      
      if (!category) {
        alert('Please enter a category');
        return;
      }
      
      // Save new category if it doesn't exist
      const categories = userSettings?.categories || DEFAULT_SETTINGS.categories;
      if (!categories.includes(category)) {
        const newSettings = { ...userSettings, categories: [...categories, category] };
        await updateSettings(newSettings);
        userSettings = newSettings;
      }
      
      const originalCost = allCosts.find(c => c.id === id);
      const originalDate = new Date(originalCost.timestamp);
      const [hours, minutes] = time.split(':');
      originalDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
      const timestamp = originalDate.getTime();
      
      const cost = {
        id,
        title: formData.get('title'),
        description: formData.get('description'),
        category: formData.get('category'),
        amount: isIncome ? amount : -amount,
        timestamp,
        version: Date.now(),
        deleted: false
      };
      
      await update('costs', cost);
      await queueOperation('update', cost);
      editingCostId = null;
      loadCosts();
    });
  });
}





function renderCategoriesSettings() {
  const categoriesList = document.getElementById('categories-list');
  if (!categoriesList) return;
  
  const categories = userSettings?.categories || DEFAULT_SETTINGS.categories;
  categoriesList.innerHTML = categories.map(cat => `
    <div class="category-item">
      <span>${cat}</span>
      <button class="btn-icon" data-action="delete-category" data-category="${cat}">
        <img src="icons/trash-can.svg" alt="Delete" width="16" height="16">
      </button>
    </div>
  `).join('');
  
  categoriesList.querySelectorAll('[data-action="delete-category"]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const category = btn.dataset.category;
      const confirmed = await showConfirmDialog(`Delete category "${category}"?`);
      if (!confirmed) return;
      
      const newCategories = categories.filter(c => c !== category);
      if (newCategories.length === 0) {
        alert('You must have at least one category');
        return;
      }
      
      const newSettings = { ...userSettings, categories: newCategories };
      await updateSettings(newSettings);
      userSettings = newSettings;
      renderCategoriesSettings();
    });
  });
}

function attachSettingsListeners() {
  const addCategoryBtn = document.getElementById('add-category-btn');
  const newCategoryInput = document.getElementById('new-category');
  
  if (addCategoryBtn && !addCategoryBtn.dataset.attached) {
    addCategoryBtn.dataset.attached = 'true';
    addCategoryBtn.addEventListener('click', async () => {
      const newCategory = newCategoryInput.value.trim();
      if (!newCategory) return;
      
      const categories = userSettings?.categories || DEFAULT_SETTINGS.categories;
      if (categories.includes(newCategory)) {
        alert('Category already exists');
        return;
      }
      
      const newSettings = { ...userSettings, categories: [...categories, newCategory] };
      await updateSettings(newSettings);
      userSettings = newSettings;
      newCategoryInput.value = '';
      renderCategoriesSettings();
    });
  }
  
  if (newCategoryInput && !newCategoryInput.dataset.attached) {
    newCategoryInput.dataset.attached = 'true';
    newCategoryInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        addCategoryBtn.click();
      }
    });
  }
}

window.addEventListener('costsync:settings-updated', async (e) => {
  console.log('[App] Settings updated event received:', e.detail);
  userSettings = e.detail;
  // Re-render app to update category dropdowns
  renderApp();
  const currentPage = document.querySelector('.nav-item.active')?.dataset.page || 'costs';
  showPage(currentPage);
});
