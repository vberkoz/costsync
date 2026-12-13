import { getToken } from './auth.js';
import * as auth from './auth.js';

const CONFIG = {
  apiEndpoint: 'https://v44f8zgo6a.execute-api.us-east-1.amazonaws.com/prod' // Set from CloudFormation outputs
};

async function request(endpoint, options = {}) {
  const token = getToken();
  console.log('[API] Request:', endpoint, 'Token:', !!token);
  
  const config = {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token,
      ...options.headers
    }
  };
  
  const url = `${CONFIG.apiEndpoint}${endpoint}`;
  
  try {
    const response = await fetch(url, config);
    console.log('[API] Response:', response.status);
    
    // If unauthorized, try to refresh token
    if (response.status === 401) {
      const refreshResult = await auth.refreshSession();
      if (refreshResult.success) {
        // Retry request with new token
        config.headers.Authorization = auth.getToken();
        const retryResponse = await fetch(url, config);
        if (retryResponse.status === 401) {
          auth.signOut();
          window.location.reload();
          throw new Error('Session expired');
        }
        if (!retryResponse.ok) {
          throw new Error(`HTTP ${retryResponse.status}: ${retryResponse.statusText}`);
        }
        return await retryResponse.json();
      } else {
        auth.signOut();
        window.location.reload();
        throw new Error('Session expired');
      }
    }
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('[API] Data:', data);
    return data;
  } catch (error) {
    // If fetch fails due to CORS/network (likely 401 without CORS headers), sign out
    if (error.message === 'Failed to fetch') {
      auth.signOut();
      window.location.reload();
    }
    throw error;
  }
}

async function syncCosts(costs) {
  return request('/sync', {
    method: 'POST',
    body: JSON.stringify({ costs })
  });
}

async function getCosts(lastSyncTime = 0) {
  const params = new URLSearchParams({
    since: lastSyncTime.toString()
  });
  return request(`/sync?${params.toString()}`, {
    method: 'GET'
  });
}

function init(config) {
  Object.assign(CONFIG, config);
}

export { init, syncCosts, getCosts };
