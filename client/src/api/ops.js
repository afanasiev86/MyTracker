import { getAccessToken, reportDenied } from '../server-console/auth.js';

async function request(path = '', method = 'GET') {
  const token = await getAccessToken();
  let response;
  try {
    response = await fetch(`/server/api/ops${path}`, {
      method, credentials: 'omit', cache: 'no-store', redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
  } catch {
    throw new Error('Нет связи с сервером. Проверьте соединение и попробуйте ещё раз.');
  }
  if (!response.ok) {
    reportDenied(response.status);
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Ошибка ${response.status}`);
  }
  return response.json();
}

export const fetchOps = () => request();
export const controlService = (id, action) => request(`/services/${encodeURIComponent(id)}/${encodeURIComponent(action)}`, 'POST');
export const fetchServiceLogs = (id, lines) => request(`/services/${encodeURIComponent(id)}/logs?lines=${encodeURIComponent(lines)}`);
export const startDeploy = () => request('/deploy', 'POST');
