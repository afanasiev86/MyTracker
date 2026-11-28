import Keycloak from 'keycloak-js';

const clientId = 'server-console';
const keycloak = new Keycloak({ url: 'https://afanasev.tech', realm: 'afanasev-tech', clientId });
const redirectUri = new URL('/server/', window.location.origin).href;
const listeners = new Set();
let status = 'loading';
let initialization;

function setStatus(next) {
  status = next;
  listeners.forEach((listener) => listener());
}

function checkRole() {
  setStatus(keycloak.hasResourceRole('administrator', clientId) ? 'ready' : 'forbidden');
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getStatus = () => status;

export function initialize() {
  if (!initialization) {
    keycloak.onAuthRefreshSuccess = checkRole;
    keycloak.onAuthLogout = () => setStatus('signed-out');
    initialization = keycloak.init({
      onLoad: 'login-required', flow: 'standard', pkceMethod: 'S256',
      redirectUri, checkLoginIframe: false,
    }).then((authenticated) => {
      if (authenticated) checkRole();
      else setStatus('signed-out');
    }).catch(() => setStatus('error'));
  }
  return initialization;
}

export const logout = () => keycloak.logout({ redirectUri });

export function reportDenied(statusCode) {
  if (statusCode === 401) setStatus('signed-out');
  if (statusCode === 403) setStatus('forbidden');
}

export async function getAccessToken() {
  try {
    await keycloak.updateToken(30);
  } catch {
    setStatus('signed-out');
    throw new Error('Сеанс завершён. Войдите ещё раз.');
  }
  if (status !== 'ready' || !keycloak.token) throw new Error('Требуется роль «Администратор».');
  return keycloak.token;
}
