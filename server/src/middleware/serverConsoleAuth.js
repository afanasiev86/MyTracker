import { createRemoteJWKSet, errors, jwtVerify } from 'jose';

const issuer = 'https://afanasev.tech/realms/afanasev-tech';
const clientId = 'server-console';
const keys = createRemoteJWKSet(new URL(`${issuer}/protocol/openid-connect/certs`));

function unauthorized(res) {
  return res.set('WWW-Authenticate', 'Bearer realm="server-console"')
    .status(401).json({ error: 'Войдите в приложение «Сервер».' });
}

export async function requireServerAdministrator(req, res, next) {
  const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '')?.[1];
  if (!token) return unauthorized(res);

  let payload;
  try {
    ({ payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer,
      audience: clientId,
      requiredClaims: ['sub', 'exp', 'azp', 'typ'],
    }));
  } catch (error) {
    // Недоступность ключей отличается от просроченного или недействительного токена.
    if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout)
      && !(error instanceof errors.JWKSInvalid) && error.code !== 'ERR_JOSE_GENERIC') {
      return unauthorized(res);
    }
    return res.status(503).json({ error: 'Сервис проверки входа временно недоступен.' });
  }

  if (payload.azp !== clientId || payload.typ !== 'Bearer' || typeof payload.sub !== 'string' || !payload.sub) {
    return unauthorized(res);
  }
  const roles = payload.resource_access?.[clientId]?.roles;
  if (!Array.isArray(roles) || !roles.includes('administrator')) {
    return res.status(403).json({ error: 'Для доступа нужна роль «Администратор» приложения «Сервер».' });
  }
  return next();
}
