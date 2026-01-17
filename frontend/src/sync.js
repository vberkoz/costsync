import { add, getAll, remove, update, get } from './db.js';
import { syncCosts, getCosts } from './api.js';

let syncInProgress = false;
let syncPending = false;

async function queueOperation(operation, data) {
  const queueItem = {
    id: `${Date.now()}-${Math.random()}`,
    operation,
    data,
    timestamp: Date.now(),
    retries: 0
  };
  await add('syncQueue', queueItem);
  
  // Trigger sync immediately if online to push changes to server
  if (navigator.onLine) {
    if (syncInProgress) {
      syncPending = true;
    } else {
      setTimeout(() => bidirectionalSync(), 100);
    }
  } else {
    registerBackgroundSync();
  }
}

async function registerBackgroundSync() {
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if ('sync' in registration) {
        await registration.sync.register('sync-costs');
      }
    } catch (error) {
      console.error('Background sync registration failed:', error);
    }
  }
}

async function bidirectionalSync() {
  if (syncInProgress || !navigator.onLine) return;
  
  syncInProgress = true;
  window.dispatchEvent(new CustomEvent('costsync:status-change', { detail: { status: 'syncing' } }));
  
  let syncError = false;
  try {
    const localCosts = await getAll('costs');
    const syncQueue = await getAll('syncQueue');
    
    // Push local changes (including deleted items) if any in queue
    if (syncQueue.length > 0) {
      try {
        await syncCosts(localCosts, []);
      } catch (error) {
        console.error('Push failed:', error);
        throw error;
      }
      
      // Clear sync queue after successful push
      for (const item of syncQueue) {
        await remove('syncQueue', item.id);
      }
      
      // Remove deleted items from IndexedDB after successful push
      const deletedItems = localCosts.filter(c => c.deleted);
      for (const item of deletedItems) {
        await remove('costs', item.id);
      }
    }
    
    // Pull server data (already filtered, no deleted items)
    const lastSyncTime = (await get('syncMeta', 'lastSyncTime'))?.value || 0;
    const serverCosts = await getCosts(lastSyncTime);
    
    // Merge server data with local data
    for (const cost of serverCosts.costs || []) {
      if (!cost.deleted) {
        await update('costs', cost);
      }
    }
    
    // Update last sync time
    await update('syncMeta', { id: 'lastSyncTime', value: Date.now() });
    
    // Dispatch event to notify UI
    const event = new CustomEvent('costsync:data-updated', {
      detail: { source: 'bidirectional-sync', count: serverCosts.costs?.length || 0 }
    });
    window.dispatchEvent(event);
    
    return serverCosts.costs || [];
  } catch (error) {
    syncError = true;
    console.error('Sync failed:', error);
    throw error;
  } finally {
    syncInProgress = false;
    window.dispatchEvent(new CustomEvent('costsync:status-change', { 
      detail: { status: syncError ? 'error' : 'synced' } 
    }));
    
    // If operations were queued during sync, trigger another sync
    if (syncPending) {
      syncPending = false;
      setTimeout(() => bidirectionalSync(), 100);
    }
  }
}

function resolveConflict(local, remote) {
  return local.timestamp > remote.timestamp ? local : remote;
}

window.addEventListener('online', bidirectionalSync);

export { queueOperation, bidirectionalSync, resolveConflict, registerBackgroundSync };
