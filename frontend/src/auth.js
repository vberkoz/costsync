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
    return { success: true };
  }
  
  return { success: false, error: data.message };
}

async function signOut() {
  currentUser = null;
  idToken = null;
  localStorage.removeItem('idToken');
  localStorage.removeItem('refreshToken');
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

function getToken() {
  return idToken || localStorage.getItem('idToken');
}

function isAuthenticated() {
  return !!getToken();
}

function init(config) {
  Object.assign(CONFIG, config);
  idToken = localStorage.getItem('idToken');
}

export { init, signUp, signIn, signOut, getToken, isAuthenticated, confirmSignUp };
