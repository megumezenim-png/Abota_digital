const pool = require('../config/db');

// Rate limiter em memória (rápido, para o limite geral)
const hits = new Map();

function rateLimiter({ windowMs = 60000, max = 120, name = 'geral' } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const now = Date.now();
    const key = name + ':' + ip;
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      res.setHeader('Retry-After', Math.ceil(windowMs / 1000));
      return res.status(429).json({ message: 'Demasiados pedidos. Tente novamente mais tarde.' });
    }
    recent.push(now);
    hits.set(key, recent);

    if (hits.size >= 10001) {
      for (const [k, arr] of hits) {
        if (arr.every((t) => windowMs < now - t)) hits.delete(k);
      }
    }
    next();
  };
}

// Rate limiter persistente na BD (partilhado entre instâncias e sobrevive a reinícios)
function dbRateLimiter({ windowMs = 60000, max = 10, name = 'auth' } = {}) {
  return async (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const bucket = name + ':' + ip;
    const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
    try {
      await pool.query(
        'INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE count = count + 1',
        [bucket, windowStart]
      );
      const [rows] = await pool.query(
        'SELECT count FROM rate_limits WHERE bucket = ? AND window_start = ?',
        [bucket, windowStart]
      );
      const count = Number((rows[0] && rows[0].count) || 1);
      if (max < count) {
        res.setHeader('Retry-After', Math.ceil(windowMs / 1000));
        return res.status(429).json({ message: 'Demasiados pedidos. Tente novamente mais tarde.' });
      }
      next();
    } catch (e) {
      next(); // fail-open: não bloqueia o serviço se a BD falhar
    }
  };
}

// Limpeza periódica das janelas antigas
setInterval(() => {
  const cutoff = Date.now() - 3600000;
  pool.query('DELETE FROM rate_limits WHERE window_start < ?', [cutoff]).catch(() => {});
}, 3600000);

function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  if (process.env.NODE_ENV === 'production' || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'");
  next();
}

module.exports = { rateLimiter, dbRateLimiter, securityHeaders };