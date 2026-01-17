export const Layout = (content) => `
  <header>
    <div class="header-content">
      <h1>CostSync</h1>
      <div class="header-controls">
        <button id="sync-btn" class="sync-btn synced">
          <img src="icons/renew.svg" alt="" width="16" height="16">
          <span>Synced</span>
        </button>
      </div>
    </div>
  </header>
  <main><div class="main-content">${content}</div></main>
  <nav id="bottom-nav">
    <button class="nav-item active" data-page="costs">
      <img src="icons/money.svg" alt="Costs" width="24" height="24">
      <span>Costs</span>
    </button>
    <button class="nav-item" data-page="settings">
      <img src="icons/settings.svg" alt="Settings" width="24" height="24">
      <span>Settings</span>
    </button>
  </nav>
`;
