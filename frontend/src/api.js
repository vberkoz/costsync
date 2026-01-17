import { getToken } from './auth.js';
import * as auth from './auth.js';

const CONFIG = {
  apiEndpoint: 'https://v44f8zgo6a.execute-api.us-east-1.amazonaws.com/prod' // Set from CloudFormation outputs
};

async function request(endpoint, options = {}) {
  const token = getToken();
  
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
    
    // If unauthorized, try to refresh token
    if (response.status === 401) {
      const refreshResult = await auth.refreshSession();
      if (refreshResult.success) {
        // Retry request with new token
        config.headers.Authorization = auth.getToken();
        const retryResponse = await fetch(url, config);
        if (!retryResponse.ok) {
          throw new Error(`HTTP ${retryResponse.status}: ${retryResponse.statusText}`);
        }
        return await retryResponse.json();
      } else {
        // Refresh failed, redirect to login
        window.location.reload();
        throw new Error('Session expired');
      }
    }
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('API request failed:', error);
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
  const sixMonthsAgo = Date.now() - (6 * 30 * 24 * 60 * 60 * 1000);
  const params = new URLSearchParams({
    since: lastSyncTime.toString(),
    from: sixMonthsAgo.toString()
  });
  return request(`/sync?${params.toString()}`, {
    method: 'GET'
  });
}

function init(config) {
  Object.assign(CONFIG, config);
}

export { init, syncCosts, getCosts };
