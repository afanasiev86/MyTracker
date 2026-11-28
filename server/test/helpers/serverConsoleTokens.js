import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';

const issuer = 'https://afanasev.tech/realms/afanasev-tech';
const clientId = 'server-console';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

export function serveTestKeys(url) {
  if (String(url) !== `${issuer}/protocol/openid-connect/certs`) throw new Error('Unexpected JWKS URL');
  const key = { ...publicKey.export({ format: 'jwk' }), kid: 'test-key', use: 'sig', alg: 'RS256' };
  return Promise.resolve(Response.json({ keys: [key] }));
}

export function accessToken(overrides = {}) {
  const payload = {
    iss: issuer, sub: 'operator', aud: clientId, azp: clientId,
    exp: Math.floor(Date.now() / 1000) + 300, typ: 'Bearer',
    resource_access: { [clientId]: { roles: ['administrator'] } },
    ...overrides,
  };
  if (payload.exp === undefined) delete payload.exp;
  return jwt.sign(payload, privateKey, { algorithm: 'RS256', keyid: 'test-key' });
}
