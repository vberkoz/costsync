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
      registerBackgroundSync();
    }
  }
}

async function bidirectionalSync() {
  if (syncInProgress || !navigator.onLine) return;
  
  syncInProgress = true;
  window.dispatchEvent(new CustomEvent('costsync:status-change', { detail: { status: 'syncing' } }));
  
  let syncError = false;
  try {
    const syncQueue = await getAll('syncQueue');
    console.log('[Sync] Queue length:', syncQueue.length);
    
    // Pull server data BEFORE pushing to get latest changes
    const lastSyncTime = (await get('syncMeta', 'lastSyncTime'))?.value || 0;
    console.log('[Sync] Last sync time:', lastSyncTime, new Date(lastSyncTime));
    const serverCosts = await getCosts(lastSyncTime);
    console.log('[Sync] Received', serverCosts.costs?.length, 'costs from server');
    
    // Push only changed items if any in queue
    if (syncQueue.length > 0) {
      const changedIds = new Set(syncQueue.map(q => q.data.id));
      const localCosts = await getAll('costs');
      const costsToSync = localCosts.filter(c => changedIds.has(c.id));
      
      // Update version to current time before syncing to ensure server accepts them
      costsToSync.forEach(c => c.version = Date.now());
      
      const result = await syncCosts(costsToSync);
      console.log('[Sync] Pushed', costsToSync.length, 'costs');
      
      // Clear sync queue after successful push
      for (const item of syncQueue) {
        await remove('syncQueue', item.id);
      }
      
      // Remove deleted items from IndexedDB after successful push
      const deletedItems = costsToSync.filter(c => c.deleted);
      for (const item of deletedItems) {
        await remove('costs', item.id);
      }
    }
    
    // Merge server data
    for (const cost of serverCosts.costs || []) {
      const localCost = await get('costs', cost.id);
      console.log('[Sync] Processing cost:', cost.id, 'deleted:', cost.deleted, 'local exists:', !!localCost, 'isSettings:', cost.isSettings);
      if (cost.deleted) {
        // Remove deleted items from local
        if (localCost) {
          console.log('[Sync] Removing deleted cost:', cost.id);
          await remove('costs', cost.id);
        }
      } else {
        // Only update if server version is newer or local doesn't exist
        if (!localCost || cost.version > localCost.version) {
          await update('costs', cost);
          if (cost.isSettings) {
            console.log('[Sync] Settings updated from server:', cost);
            window.dispatchEvent(new CustomEvent('costsync:settings-updated', { detail: cost }));
          }
        }
      }
    }
    
    // Remove any local costs that are deleted on server but not in response
    const localCosts = await getAll('costs');
    console.log('[Sync] Local costs count:', localCosts.length);
    const serverCostIds = new Set((serverCosts.costs || []).filter(c => !c.deleted).map(c => c.id));
    const deletedServerIds = new Set((serverCosts.costs || []).filter(c => c.deleted).map(c => c.id));
    console.log('[Sync] Deleted server IDs:', Array.from(deletedServerIds));
    
    for (const localCost of localCosts) {
      if (deletedServerIds.has(localCost.id)) {
        console.log('[Sync] Removing local cost that is deleted on server:', localCost.id);
        await remove('costs', localCost.id);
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
    console.error('[Sync] Error:', error);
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
