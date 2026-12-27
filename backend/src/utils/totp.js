// TOTP (RFC 6238) — autenticação de dois fatores
// Implementação sem dependências externas (usa apenas crypto nativo).
const crypto = require('crypto');

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(input) {
  const bytes = Buffer.from(input);
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = value * 256 + bytes[i];
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += B32[Math.floor(value / Math.pow(2, bits)) % 32];
      value = value % Math.pow(2, bits);
    }
  }
  if (bits !== 0) {
    out += B32[(value * Math.pow(2, 5 - bits)) % 32];
  }
  return out;
}

function base32Decode(str) {
  const clean = String(str).toUpperCase().replace(/=+$/, '').replace(/\s/g, '');
  const bytes = [];
  let bits = 0;
  let value = 0;
  for (let i = 0; i < clean.length; i++) {
    const idx = B32.indexOf(clean[i]);
    if (idx === -1) continue;
    value = value * 32 + idx;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push(Math.floor(value / Math.pow(2, bits)) % 256);
      value = value % Math.pow(2, bits);
    }
  }
  return Buffer.from(bytes);
}

function generateSecret() {
  return base32Encode(crypto.randomBytes(20));
}

function totp(secret, time) {
  const key = base32Decode(secret);
  const ts = time || Date.now();
  const counter = Math.floor(ts / 30000);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 4294967296), 0);
  buf.writeUInt32BE(counter % 4294967296, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const bin = (hmac[offset] & 127) * 16777216 + (hmac[offset + 1] & 255) * 65536 + (hmac[offset + 2] & 255) * 256 + (hmac[offset + 3] & 255);
  return String(bin % 1000000).padStart(6, '0');
}

function verifyTOTP(secret, code, window) {
  const w = window || 1;
  const now = Date.now();
  for (let i = -w; i <= w; i++) {
    if (totp(secret, now + i * 30000) === String(code).trim()) return true;
  }
  return false;
}

module.exports = { generateSecret, totp, verifyTOTP, base32Decode };