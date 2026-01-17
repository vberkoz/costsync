const CONFIG = {
  userPoolId: 'us-east-1_OjkaJFTlj', // Set from CloudFormation outputs
  clientId: '7mja29jf9teg91hkr89t2vi7dc', // Set from CloudFormation outputs
  region: 'us-east-1'
};

let currentUser = null;
let idToken = null;

async function signUp(email, password) {
  const url = `https://cognito-idp.${CONFIG.region}.amazonaws.com/`;
  const body = {
    ClientId: CONFIG.clientId,
    Username: email,
    Password: password,
    UserAttributes: [{ Name: 'email', Value: email }]
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.SignUp'
    },
    body: JSON.stringify(body)
  });
  
  return response.json();
}

async function signIn(email, password) {
  const url = `https://cognito-idp.${CONFIG.region}.amazonaws.com/`;
  const body = {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: CONFIG.clientId,
    AuthParameters: {
      USERNAME: email,
      PASSWORD: password
    }
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth'
    },
    body: JSON.stringify(body)
  });
  
  const data = await response.json();
  
  if (data.AuthenticationResult) {
    idToken = data.AuthenticationResult.IdToken;
    currentUser = email;
    localStorage.setItem('idToken', idToken);
    localStorage.setItem('refreshToken', data.AuthenticationResult.RefreshToken);
    localStorage.setItem('userEmail', email);
    return { success: true, email };
  }
  
  return { success: false, error: data.message };
}

async function signOut() {
  currentUser = null;
  idToken = null;
  localStorage.removeItem('idToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('userEmail');
}

async function confirmSignUp(email, code) {
  const url = `https://cognito-idp.${CONFIG.region}.amazonaws.com/`;
  const body = {
    ClientId: CONFIG.clientId,
    Username: email,
    ConfirmationCode: code
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.ConfirmSignUp'
    },
    body: JSON.stringify(body)
  });
  
  const data = await response.json();
  return data.__type ? { success: false, error: data.message } : { success: true };
}

async function refreshSession() {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return { success: false };
  
  const url = `https://cognito-idp.${CONFIG.region}.amazonaws.com/`;
  const body = {
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: CONFIG.clientId,
    AuthParameters: {
      REFRESH_TOKEN: refreshToken
    }
  };
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth'
    },
    body: JSON.stringify(body)
  });
  
  const data = await response.json();
  
  if (data.AuthenticationResult) {
    idToken = data.AuthenticationResult.IdToken;
    // Note: localStorage used for offline-first PWA. Ensure CSP headers prevent XSS.
    localStorage.setItem('idToken', idToken);
    return { success: true };
  }
  
  // Refresh token expired or invalid, clear auth
  await signOut();
  return { success: false };
}

function getToken() {
  return idToken || localStorage.getItem('idToken');
}

function getCurrentUser() {
  return currentUser || localStorage.getItem('userEmail');
}

function isAuthenticated() {
  return !!getToken();
}

function init(config) {
  Object.assign(CONFIG, config);
  idToken = localStorage.getItem('idToken');
  currentUser = localStorage.getItem('userEmail');
}

export { init, signUp, signIn, signOut, getToken, getCurrentUser, isAuthenticated, confirmSignUp, refreshSession };
