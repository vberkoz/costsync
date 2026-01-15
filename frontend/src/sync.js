import { add, getAll, remove, update } from './db.js';
import { syncCosts, getCosts } from './api.js';

let syncInProgress = false;

async function queueOperation(operation, data) {
  const queueItem = {
    id: `${Date.now()}-${Math.random()}`,
    operation,
    data,
    timestamp: Date.now(),
    retries: 0
  };
  await add('syncQueue', queueItem);
  if (navigator.onLine) {
    bidirectionalSync();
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
  
  try {
    // Push local changes
    const localCosts = await getAll('costs');
    const result = await syncCosts(localCosts);
    
    // Pull server data
    const serverCosts = await getCosts();
    
    // Merge with conflict resolution
    const localMap = new Map(localCosts.map(c => [c.id, c]));
    const merged = [];
    
    for (const serverCost of serverCosts.costs || []) {
      const localCost = localMap.get(serverCost.id);
      if (localCost) {
        merged.push(resolveConflict(localCost, serverCost));
        localMap.delete(serverCost.id);
      } else {
        merged.push(serverCost);
      }
    }
    
    // Add remaining local-only items
    merged.push(...localMap.values());
    
    // Update IndexedDB with merged data
    for (const cost of merged) {
      await update('costs', cost);
    }
    
    // Clear sync queue
    const queue = await getAll('syncQueue');
    for (const item of queue) {
      await remove('syncQueue', item.id);
    }
    
    console.log('Bidirectional sync complete');
    return merged;
  } catch (error) {
    console.error('Sync failed:', error);
    throw error;
  } finally {
    syncInProgress = false;
  }
}

function resolveConflict(local, remote) {
  return local.timestamp > remote.timestamp ? local : remote;
}

window.addEventListener('online', bidirectionalSync);

export { queueOperation, bidirectionalSync, resolveConflict, registerBackgroundSync };
