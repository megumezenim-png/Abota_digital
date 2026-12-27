// Encriptação de dados sensíveis (AES-256-GCM)
const crypto = require('crypto');

const PREFIX = 'enc:v1:';

function getKey() {
  const secret = process.env.ENCRYPTION_KEY || process.env.JWT_SECRET || 'abota_digital_dev_key';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

function encrypt(value) {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (str.startsWith(PREFIX)) return str;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const enc = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, enc]).toString('base64');
}

function decrypt(value) {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (!str.startsWith(PREFIX)) return str;
  try {
    const buf = Buffer.from(str.slice(PREFIX.length), 'base64');
    const iv = buf.slice(0, 12);
    const tag = buf.slice(12, 28);
    const enc = buf.slice(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch (err) {
    return str;
  }
}

// Hash determinístico (SHA-256) para pesquisa de email encriptado
function hash(value) {
  return crypto.createHash('sha256').update(String(value || '').toLowerCase().trim()).digest('hex');
}

module.exports = { encrypt, decrypt, hash };