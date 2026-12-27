// Validação e sanitização de entrada
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;

function isEmail(value) {
  return EMAIL_RE.test(String(value || ''));
}

function isUsername(value) {
  return USERNAME_RE.test(String(value || ''));
}

function isName(value) {
  const v = String(value || '').trim();
  return v.length >= 2 && v.length <= 100;
}

function isPhone(value) {
  if (value === null || value === undefined || value === '') return true;
  return /^[0-9+()\-\s]{6,20}$/.test(String(value));
}

// Sanitiza texto: remove espaços nas pontas e limita o comprimento
function cleanText(value, max) {
  const cap = max || 255;
  return String(value || '').trim().slice(0, cap);
}

// Valida o corpo do registo; devolve mensagem de erro ou null
function validateRegistration(body) {
  if (!isName(body.full_name)) return 'O nome deve ter entre 2 e 100 caracteres.';
  if (!isUsername(body.username)) return 'O utilizador deve ter 3 a 30 caracteres (letras, números e _).';
  if (!isEmail(body.email)) return 'Indique um email válido.';
  if (!isPhone(body.phone)) return 'Indique um telefone válido.';
  return null;
}

module.exports = { isEmail, isUsername, isName, isPhone, cleanText, validateRegistration };