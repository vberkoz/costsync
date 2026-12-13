export const Layout = (content, isPWA = false) => `
  <header>
    <div class="header-content">
      <button id="sync-btn" class="btn-circular">
        <img src="icons/renew.svg" alt="" width="20" height="20">
      </button>
      <button id="filter-toggle-btn" class="btn-circular" title="Toggle Filter" style="display:none;">
        <img src="icons/filter.svg" alt="" width="20" height="20">
      </button>
      <button id="add-cost-btn" class="btn-circular btn-primary" title="Add Cost" style="display:none;">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5v14m-7-7h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      </button>
    </div>
    <div class="header-filter-row" id="header-date-filter" style="display:none;">
      <button id="prev-day-btn" class="btn-circular" title="Previous day">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12 16L6 10L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <input type="date" id="date-filter" placeholder="Select date" />
      <button id="next-day-btn" class="btn-circular" title="Next day">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M8 4L14 10L8 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
    <div class="header-filter-row" id="header-month-filter" style="display:none;">
      <button id="prev-month-btn" class="btn-circular" title="Previous month">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M12 16L6 10L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <input type="month" id="month-filter" placeholder="Select month" />
      <button id="next-month-btn" class="btn-circular" title="Next month">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M8 4L14 10L8 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
  </header>
  <main><div class="main-content">${content}</div></main>
  ${isPWA ? `<nav id="bottom-nav">
    <button class="nav-item" data-page="analytics">
      <img src="icons/analytics.svg" alt="Analytics" width="24" height="24">
      <span>Analytics</span>
    </button>
    <button class="nav-item active" data-page="costs">
      <img src="icons/money.svg" alt="Costs" width="24" height="24">
      <span>Costs</span>
    </button>
    <button class="nav-item" data-page="settings">
      <img src="icons/settings.svg" alt="Settings" width="24" height="24">
      <span>Settings</span>
    </button>
  </nav>` : ''}
  <div id="overlay-menu" class="overlay-menu">
    <button class="menu-item" data-page="analytics">
      <img src="icons/analytics.svg" alt="" width="24" height="24">
      <span>Analytics</span>
    </button>
    <button class="menu-item" data-page="costs">
      <img src="icons/money.svg" alt="" width="24" height="24">
      <span>Costs</span>
    </button>
    <button class="menu-item" data-page="settings">
      <img src="icons/settings.svg" alt="" width="24" height="24">
      <span>Settings</span>
    </button>
  </div>
`;
