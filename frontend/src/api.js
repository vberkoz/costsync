import { getToken } from './auth.js';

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

async function getCosts() {
  return request('/sync', {
    method: 'GET'
  });
}

function init(config) {
  Object.assign(CONFIG, config);
}

export { init, syncCosts, getCosts };
