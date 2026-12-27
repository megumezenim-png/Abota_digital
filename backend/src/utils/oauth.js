// Verificação de tokens de identidade OAuth (Google / Apple)
// Usa apenas crypto + jsonwebtoken + fetch (sem dependências novas).
const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Converte uma JWK RSA (n/e) numa chave PEM para verificação de assinatura
function jwkToPem(jwk) {
  const key = crypto.createPublicKey({
    key: { kty: 'RSA', n: jwk.n, e: jwk.e },
    format: 'jwk'
  });
  return key.export({ type: 'spki', format: 'pem' });
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Falha ao obter chaves de assinatura.');
  return res.json();
}

// Valida o ID token do Google e devolve os claims
async function verifyGoogleIdToken(token) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error('Google login não configurado.');
  const header = jwt.decode(token, { complete: true });
  const jwks = await fetchJson('https://www.googleapis.com/oauth2/v3/certs');
  const jwk = (jwks.keys || []).find((k) => k.kid === header?.header?.kid);
  if (!jwk) throw new Error('Chave de assinatura do Google não encontrada.');
  return jwt.verify(token, jwkToPem(jwk), {
    algorithms: ['RS256'],
    audience: clientId,
    issuer: ['https://accounts.google.com', 'accounts.google.com']
  });
}

// Valida o ID token da Apple e devolve os claims
async function verifyAppleIdToken(token) {
  const clientId = process.env.APPLE_CLIENT_ID;
  if (!clientId) throw new Error('Apple login não configurado.');
  const header = jwt.decode(token, { complete: true });
  const jwks = await fetchJson('https://appleid.apple.com/auth/keys');
  const jwk = (jwks.keys || []).find((k) => k.kid === header?.header?.kid);
  if (!jwk) throw new Error('Chave de assinatura da Apple não encontrada.');
  return jwt.verify(token, jwkToPem(jwk), {
    algorithms: ['RS256'],
    audience: clientId,
    issuer: 'https://appleid.apple.com'
  });
}

module.exports = { verifyGoogleIdToken, verifyAppleIdToken };