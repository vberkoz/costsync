# CostSync - Technical Documentation

## What This App Does
CostSync is an **offline-first Progressive Web App** for personal expense and income tracking. Users can:
- Add/edit/delete cost entries with title, description, category, amount, and datetime
- Mark entries as income or expense (checkbox toggles sign)
- Filter costs by date with prev/next day navigation
- Work offline - all data stored locally in IndexedDB
- Auto-sync with AWS backend when online (with visual status indicator)
- Manual sync via sync button in header
- Install as PWA on mobile/desktop (instructions provided in-app)
- Authenticate via AWS Cognito (email/password)

**Live URL:** https://costsync.vberkoz.com

## Quick Start

### Local Development
```bash
cd frontend
python3 -m http.server 8000
# Open http://localhost:8000
```

### Build
```bash
cd frontend
npm run build          # Builds both JS and CSS to dist/
npm run build:js       # JS only
npm run build:css      # CSS only
npm run dev            # Watch mode
```

### Deploy
```bash
# Full deployment (from project root)
cd frontend && npm run build:css && aws s3 cp dist/styles.css s3://costsync-website-653268860643/dist/styles.css --profile basil && aws cloudfront create-invalidation --distribution-id EPPPG3ABVHHDO --paths "/dist/styles.css" --profile basil

# Or manually:
cd frontend
npm run build
aws s3 sync dist/ s3://costsync-website-653268860643/dist/ --profile basil
aws s3 cp index.html s3://costsync-website-653268860643/index.html --profile basil
aws s3 sync icons/ s3://costsync-website-653268860643/icons/ --profile basil
aws cloudfront create-invalidation --distribution-id EPPPG3ABVHHDO --paths "/*" --profile basil
```

## Architecture

### Frontend Stack
- **Language:** Vanilla JavaScript (ES6 modules)
- **Build:** esbuild (bundles, minifies, handles fonts/SVGs)
- **Storage:** IndexedDB (costs + syncQueue stores)
- **Offline:** Service Worker (caches assets)
- **Styling:** Custom CSS, IBM Plex Sans font
- **PWA:** manifest.json, installable

### Backend Stack
- **API:** AWS API Gateway (REST) with Cognito authorizer
- **Compute:** AWS Lambda (Node.js 20.x, ES modules)
- **Database:** DynamoDB (single table, userId partition key)
- **Auth:** AWS Cognito User Pool
- **Hosting:** S3 + CloudFront CDN

### AWS Resources
- **Profile:** basil
- **Region:** us-east-1
- **S3 Bucket:** costsync-website-653268860643
- **CloudFront:** EPPPG3ABVHHDO
- **Cognito Pool:** us-east-1_OjkaJFTlj
- **Cognito Client:** 7mja29jf9teg91hkr89t2vi7dc
- **API:** https://v44f8zgo6a.execute-api.us-east-1.amazonaws.com/prod

## File Locations

### Frontend Files
```
frontend/
├── src/
│   ├── app.js              # Main app: auth pages, costs page, settings, event handlers
│   ├── auth.js             # Cognito: signIn, signUp, confirmSignUp, signOut, getCurrentUser
│   ├── api.js              # API client: syncCosts, getCosts (with optional since param)
│   ├── db.js               # IndexedDB: openDB, add, getAll, get, update, remove
│   ├── sync.js             # Sync logic: queueOperation, bidirectionalSync, status events
│   └── components/
│       ├── Layout.js       # Header (with sync button) + main + bottom nav wrapper
│       ├── CostItem.js     # Cost list item with inline edit
│       ├── Button.js       # Reusable button component
│       └── Input.js        # Reusable input component
├── css/
│   └── styles.css          # All styles (auth, costs, settings, design system)
├── icons/                  # SVG icons: add, arrow-left, arrow-right, calendar, close,
│                           # cloud--offline, edit, money, renew, settings, trash-can
├── fonts/                  # IBM Plex Sans: Regular, Medium, SemiBold (.otf files)
├── dist/                   # Build output (git ignored)
├── index.html              # Entry point, loads dist/app.js and dist/styles.css
├── manifest.json           # PWA manifest
├── sw.js                   # Service worker
├── icon-192.png, icon-512.png, favicon.ico
└── package.json            # esbuild scripts
```

### Backend Files
```
lambda/
└── sync/
    ├── index.js            # Lambda handler: POST /sync (upload), GET /sync (download with ?since param)
    └── package.json        # AWS SDK dependencies

scripts/
├── update-amounts.js       # DynamoDB migration script (convert amounts to negative)
└── migrate-from-fintime.js # Migration script from FinTime app to CostSync
```

## Data Schema

### DynamoDB Table: `costsync-costs`
```javascript
{
  userId: String,        // Partition key (Cognito sub)
  id: String,            // Sort key (timestamp-based)
  title: String,         // e.g., "Grocery shopping"
  description: String,   // Optional details
  category: String,      // One of 13 predefined categories
  amount: Number,        // Negative = expense, Positive = income
  timestamp: Number      // Unix milliseconds
}
```

### IndexedDB Database: `costsync`
**Store: costs**
```javascript
{
  id: String,            // Primary key
  title: String,
  description: String,
  category: String,
  amount: Number,
  timestamp: Number
}
// Index: timestamp
```

**Store: syncQueue**
```javascript
{
  id: String,            // Primary key
  operation: String,     // 'create' | 'update' | 'delete'
  data: Object,          // Cost object
  timestamp: Number,     // Queue timestamp
  retries: Number        // Retry count
}
```

**Store: syncMeta**
```javascript
{
  id: String,            // Primary key (e.g., 'lastSyncTime')
  value: Number          // Metadata value
}
```

## Pages & Navigation

### Auth Pages (no header/nav shown)
1. **Login** - Email/password inputs, links to register and forgot password
2. **Register** - Email/password inputs, link to login
3. **Confirm** - Confirmation code input, link to login
4. **Forgot** - Email input (placeholder), link to login

Navigation: `authPage` variable controls which form renders

### App Pages (header + bottom nav shown)
1. **Costs** - Date filter with prev/next day buttons, add button, cost list with inline edit, sync button in header
2. **Settings** - User email display, install instructions, logout button

Navigation: Bottom nav buttons toggle between pages

## UI Components

### Layout (components/Layout.js)
```javascript
Layout(content) // Returns HTML string
// Structure: header (title, sync button) + main + bottom nav
// Sync button shows: "Synced" (green), "Syncing..." (blue), or "Offline" (gray)
// Clicking sync button triggers manual sync
```

### CostItem (components/CostItem.js)
```javascript
CostItem(cost, isEditing) // Returns HTML string
// Display: title, description, amount (colored), date, edit/delete icons
// Edit: inline form with all fields (title, description, category, amount, income checkbox, datetime)
```

### Categories (hardcoded in app.js)
Development, Investing, Reserving, Service, Utilities, Charity, Health, Travel, Food, Wants, Clothes, Education, Household

### Icons (frontend/icons/)
- add.svg - Plus icon for add button
- arrow-left.svg - Left arrow for previous day navigation
- arrow-right.svg - Right arrow for next day navigation
- calendar.svg - Calendar icon for date pickers
- close.svg - X icon (unused currently)
- cloud--offline.svg - Cloud offline icon for sync status
- edit.svg - Pencil icon for edit button
- money.svg - Dollar icon for costs nav
- renew.svg - Refresh/sync icon for sync button
- settings.svg - Gear icon for settings nav
- trash-can.svg - Trash icon for delete button

## Design System

### Colors
```css
--primary: #1a1a1a        /* Black - buttons, text */
--background: #f5f5f5     /* Light gray - body */
--border: #d0d0d0         /* Input borders */
--border-light: #e0e0e0   /* Card borders */
--text: #1a1a1a           /* Primary text */
--text-secondary: #666    /* Secondary text */
--text-tertiary: #525252  /* Tertiary text */
--link: #0f62fe           /* Blue - links */
--income: #24a148         /* Green - positive amounts */
--expense: #da1e28        /* Red - negative amounts */
```

### Typography
```css
font-family: 'IBM Plex Sans', sans-serif
font-weights: 400 (Regular), 500 (Medium), 600 (SemiBold)
font-sizes: 12px, 14px, 16px, 18px, 24px, 32px
```

### Button Classes
```css
.btn-primary     /* Black bg, white text, 8px radius, inline-flex */
.btn-secondary   /* White bg, black border, 8px radius, inline-flex */
.btn-icon        /* Transparent, 6px padding, opacity hover */
.btn-full        /* width: 100% */
```

### Input Styling
```css
padding: 12px 16px
border: 1px solid #d0d0d0
border-radius: 8px
font-size: 14px
focus: border-color #1a1a1a
```

### Custom UI
- **Select dropdowns:** Custom chevron SVG, `appearance: none`
- **Date/datetime pickers:** Custom calendar icon (20x20px), native picker hidden with `opacity: 0` but clickable
- **Scrollbar:** Always visible (`overflow-y: scroll`)
- **Zoom prevention:** `maximum-scale=1.0, user-scalable=no` in viewport meta

## API Endpoints

### POST /sync
Upload local costs to backend
```javascript
// Request
{
  "costs": [
    {
      "id": "1234567890",
      "title": "Grocery",
      "description": "Weekly shopping",
      "category": "Food",
      "amount": -50.00,
      "timestamp": 1234567890000,
      "deleted": false  // Optional, marks item as deleted
    }
  ]
}

// Response
{ "synced": 1 }
```

### GET /sync
Download costs from backend (optionally since last sync)
```javascript
// Request (optional query param)
// ?since=1234567890000

// Response
{
  "costs": [
    { "id": "...", "title": "...", ... }
  ]
}
// Note: Deleted items are filtered out on server
```

**Auth:** Both endpoints require Cognito JWT in Authorization header

## Key Behaviors

### Amount Handling
- User enters **absolute value** in amount field (min="0")
- "Income" checkbox determines sign
- Stored as: **negative = expense, positive = income**
- Display: absolute value with color (red for negative, green for positive)

### Date Filtering
- Date picker at top of costs page with prev/next day navigation buttons
- Filters costs by selected day (00:00:00 to 23:59:59)
- Uses timestamp comparison: `cost.timestamp >= startOfDay && cost.timestamp <= endOfDay`
- Arrow buttons navigate to previous/next day
- Default date set to today on page load

### Offline-First Sync
1. User performs CRUD → saved to IndexedDB + added to syncQueue
2. When online → automatic sync triggered after 100ms delay
3. Sync process:
   - Push: Local costs sent to backend via POST /sync
   - Clear: syncQueue cleared after successful push
   - Delete: Items marked as deleted removed from IndexedDB
   - Pull: Server data fetched via GET /sync
   - Merge: Server data merged into local IndexedDB
4. Sync status events dispatched: 'syncing', 'synced', 'error'
5. Manual sync available via sync button in header
6. Pending sync flag prevents concurrent syncs
7. Last sync timestamp tracked in syncMeta store

### Layout Visibility
- Header and bottom nav **hidden** on auth pages (login, register, confirm, forgot)
- Header and bottom nav **shown** on app pages (costs, settings)
- Implemented via CSS: `#app:has(#auth-section) main { padding: 0; max-width: none; }`
- Install instructions shown on all auth pages (iOS, Android, Desktop)
- Build date displayed on login page footer

### Datetime Handling
- User selects datetime in local timezone
- Converted to Unix milliseconds for storage
- Displayed as formatted date string

## Build Configuration

### esbuild (package.json)
```json
{
  "scripts": {
    "build": "npm run build:js && npm run build:css",
    "build:js": "esbuild src/app.js --bundle --minify --sourcemap --outfile=dist/app.js --format=esm",
    "build:css": "esbuild css/styles.css --bundle --minify --outfile=dist/styles.css --loader:.otf=file --loader:.svg=file --asset-names=fonts/[name]-[hash]",
    "dev": "npm run dev:js & npm run dev:css",
    "dev:js": "esbuild src/app.js --bundle --sourcemap --outfile=dist/app.js --format=esm --watch",
    "dev:css": "esbuild css/styles.css --bundle --outfile=dist/styles.css --loader:.otf=file --loader:.svg=file --asset-names=fonts/[name]-[hash] --watch"
  }
}
```

### Build Output
- `dist/app.js` - Bundled, minified JS
- `dist/app.js.map` - Source map
- `dist/styles.css` - Bundled, minified CSS
- `dist/fonts/IBMPlexSans-*-[hash].otf` - Fonts with content hash
- `dist/fonts/calendar-[hash].svg` - Calendar icon with content hash

### S3 Deployment Structure
```
s3://costsync-website-653268860643/
├── index.html
├── manifest.json
├── sw.js
├── icon-192.png
├── icon-512.png
├── favicon.ico
├── dist/
│   ├── app.js
│   ├── app.js.map
│   ├── styles.css
│   └── fonts/
│       ├── IBMPlexSans-Regular-[hash].otf
│       ├── IBMPlexSans-Medium-[hash].otf
│       ├── IBMPlexSans-SemiBold-[hash].otf
│       └── calendar-[hash].svg
├── icons/
│   ├── add.svg
│   ├── calendar.svg
│   ├── close.svg
│   ├── edit.svg
│   ├── money.svg
│   ├── settings.svg
│   └── trash-can.svg
└── fonts/
    ├── IBMPlexSans-Regular.otf
    ├── IBMPlexSans-Medium.otf
    └── IBMPlexSans-SemiBold.otf
```

## Sync Events

The app dispatches custom events for sync status and data updates:

### costsync:status-change
```javascript
window.addEventListener('costsync:status-change', (e) => {
  console.log(e.detail.status); // 'syncing' | 'synced' | 'error'
});
```

### costsync:data-updated
```javascript
window.addEventListener('costsync:data-updated', (e) => {
  console.log(e.detail.source); // 'bidirectional-sync'
  console.log(e.detail.count);  // Number of items synced
});
```

## Common Tasks

### Add a new category
1. Edit `frontend/src/app.js` - find category `<select>` in `renderApp()` and `CostItem()`
2. Add `<option value="NewCategory">NewCategory</option>`
3. Build and deploy

### Change styling
1. Edit `frontend/css/styles.css`
2. Run `npm run build:css`
3. Deploy: `aws s3 cp dist/styles.css s3://costsync-website-653268860643/dist/styles.css --profile basil`
4. Invalidate: `aws cloudfront create-invalidation --distribution-id EPPPG3ABVHHDO --paths "/dist/styles.css" --profile basil`

### Add a new icon
1. Add SVG file to `frontend/icons/`
2. Deploy: `aws s3 sync icons/ s3://costsync-website-653268860643/icons/ --profile basil`
3. Use in HTML: `<img src="icons/your-icon.svg" alt="..." width="20" height="20">`

### Update Lambda function
1. Edit `lambda/sync/index.js`
2. Run `./deploy.sh` (handles Lambda deployment)

### Debug sync issues
1. Open browser DevTools → Application → IndexedDB → costsync
2. Check `syncQueue` store for pending operations
3. Check `costs` store for local data
4. Check Network tab for API calls to `/sync`

## Important Notes
- **Always use AWS profile "basil"** for all AWS CLI commands
- **Timestamps are in milliseconds** (Unix epoch)
- **Content hashing:** esbuild adds hash to font/SVG filenames for cache busting
- **S3 sync excludes:** node_modules/*, src/css/fonts/*
- **CloudFront invalidation required** after deployment for immediate updates
- **Auth pages hide layout:** Controlled by `#app:has(#auth-section)` CSS selector
- **Inline editing:** `editingCostId` variable tracks which cost is being edited
- **Date filter default:** Set to today's date on page load
- **Scroll restoration:** Disabled via `history.scrollRestoration = 'manual'` to prevent auto-scroll
- **Sync button:** Shows real-time sync status with visual feedback
- **Soft delete:** Items marked as `deleted: true` are removed after successful sync
- **Concurrent sync prevention:** `syncInProgress` and `syncPending` flags prevent race conditions
- **User email storage:** Email stored in localStorage on login for display in settings
