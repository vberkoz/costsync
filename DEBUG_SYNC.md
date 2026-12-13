# Sync Debugging Guide

## What I Added

I've added comprehensive logging throughout the sync pipeline to help diagnose why costs created on iPhone aren't appearing in DynamoDB and on Mac.

### Changes Made:

1. **Frontend Sync Logging** (`frontend/src/sync.js`):
   - Logs queue length and local costs count
   - Tracks push operations with success/failure
   - Logs sync queue clearing
   - Tracks deleted items removal
   - Logs pull operations with timestamps
   - Detailed error logging with stack traces

2. **Frontend API Logging** (`frontend/src/api.js`):
   - Logs every API request with token presence check
   - Tracks response status codes
   - Logs token refresh attempts
   - Captures error responses

3. **Lambda Logging** (`lambda/sync/index.js`):
   - Logs full event details
   - Tracks userId extraction
   - Logs request method, body, and query params
   - Tracks number of costs being synced
   - Logs each cost item being processed
   - Tracks DynamoDB query results

## How to Debug

### Step 1: Check iPhone Browser Console

1. On iPhone, open Safari
2. Go to https://costsync.vberkoz.com
3. Create a new cost entry
4. Open Safari Developer Tools on Mac:
   - Safari > Develop > [Your iPhone] > costsync.vberkoz.com
5. Look for logs starting with `[Sync]` and `[API]`

**What to look for:**
```
[Sync] Starting sync. Queue length: 1, Local costs: X
[API] syncCosts called with X costs
[API] Request: /sync Token present: true
[API] Response status: 200 OK
[Sync] Push successful: {synced: X}
[Sync] Cleared sync queue
```

### Step 2: Check Lambda Logs

1. Go to AWS CloudWatch Logs
2. Find log group: `/aws/lambda/costsync-sync`
3. Look for recent log streams
4. Search for your userId (Cognito sub)

**What to look for:**
```
[syncCosts] Syncing X costs for user <userId>
[syncCosts] Processing cost: {...}
[syncCosts] Successfully synced X costs
```

### Step 3: Check DynamoDB

1. Go to AWS DynamoDB Console
2. Open table: `costsync-costs`
3. Click "Explore table items"
4. Search for your userId
5. Verify the cost entries exist

### Step 4: Check Mac Browser

1. Open https://costsync.vberkoz.com on Mac
2. Open browser console (Cmd+Option+I)
3. Look for sync logs

**What to look for:**
```
[Sync] Pulling from server. Last sync: <timestamp>
[Sync] Received from server: X costs
[Sync] Merged server data
```

## Common Issues & Solutions

### Issue 1: Token Expired
**Symptoms:** `[API] Response status: 401 Unauthorized`
**Solution:** The app should auto-refresh. If not, log out and log back in.

### Issue 2: Sync Queue Not Processing
**Symptoms:** `[Sync] Starting sync. Queue length: 0` even after creating costs
**Solution:** Check if costs are being added to IndexedDB:
- Open DevTools > Application > IndexedDB > costsync > costs
- Check if the cost exists
- Check syncQueue store for pending operations

### Issue 3: Network Offline
**Symptoms:** Sync doesn't trigger at all
**Solution:** 
- Check network connectivity
- Verify `navigator.onLine` is true
- Try manual sync button

### Issue 4: Version Field Missing
**Symptoms:** Costs created but not syncing to server
**Solution:** Check if costs have `version` field in IndexedDB
- Should be set to `Date.now()` on creation

### Issue 5: Different User Accounts
**Symptoms:** Costs visible on iPhone but not Mac
**Solution:** 
- Verify you're logged in with the same email on both devices
- Check localStorage for `userEmail` in DevTools

## Quick Test Commands

### Check IndexedDB (Browser Console)
```javascript
// Open database
const request = indexedDB.open('costsync', 2);
request.onsuccess = (e) => {
  const db = e.target.result;
  const tx = db.transaction(['costs', 'syncQueue'], 'readonly');
  
  // Check costs
  tx.objectStore('costs').getAll().onsuccess = (e) => {
    console.log('Costs:', e.target.result);
  };
  
  // Check sync queue
  tx.objectStore('syncQueue').getAll().onsuccess = (e) => {
    console.log('Sync Queue:', e.target.result);
  };
};
```

### Force Manual Sync (Browser Console)
```javascript
// Import and run sync
import { bidirectionalSync } from './src/sync.js';
bidirectionalSync().then(() => console.log('Sync complete'));
```

### Check Auth Token (Browser Console)
```javascript
console.log('Token:', localStorage.getItem('idToken'));
console.log('Email:', localStorage.getItem('userEmail'));
```

## Next Steps

1. **Create a cost on iPhone** and immediately check the console logs
2. **Note the exact error messages** if any appear
3. **Check CloudWatch logs** for the Lambda function
4. **Verify DynamoDB** has the entry
5. **Open Mac browser** and check if sync pulls the data

If you see any errors, share the exact log messages and I can help diagnose further.

## Potential Root Causes

Based on the code analysis, here are the most likely issues:

1. **Token expiration** - JWT tokens expire after 1 hour by default
2. **Different Cognito users** - iPhone and Mac using different accounts
3. **Sync timing** - Sync might not trigger immediately after creation
4. **Network issues** - iPhone might be offline when creating costs
5. **Version filtering** - Server might be filtering out costs due to version mismatch
6. **Last sync time** - Mac might have a lastSyncTime that's too recent

The logging will help us identify which one it is!
