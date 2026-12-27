require('dotenv').config();
const fs = require('fs');
const https = require('https');
const express = require('express');
const cors = require('cors');
const routes = require('./src/routes');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');
const { rateLimiter, securityHeaders } = require('./src/middleware/security');
const { notify } = require('./src/controllers/cinetpay.controller');

const app = express();

// Não expor a tecnologia utilizada
app.disable('x-powered-by');

app.use(securityHeaders);

// Webhook do CinetPay (IPN) — sem rate limit nem CORS apertado
app.post('/api/webhooks/cinetpay', express.urlencoded({ extended: true, limit: '1mb' }), notify);

// Rate limit geral
app.use(rateLimiter({ windowMs: 60000, max: 300 }));

// CORS restrito às origens permitidas
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: ALLOWED_ORIGINS, credentials: true }));

// Limites de tamanho do corpo (evita payloads gigantes / DoS)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Verificação de saúde
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'ABOTA Digital API', time: new Date().toISOString() });
});

app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 4000;

// HTTPS (produção) — ativa automaticamente se houver certificados configurados
const sslKey = process.env.SSL_KEY_PATH;
const sslCert = process.env.SSL_CERT_PATH;
if (sslKey && sslCert && fs.existsSync(sslKey) && fs.existsSync(sslCert)) {
  https
    .createServer({ key: fs.readFileSync(sslKey), cert: fs.readFileSync(sslCert) }, app)
    .listen(PORT, () => console.log(`ABOTA Digital API (HTTPS) em https://localhost:${PORT}`));
} else {
  app.listen(PORT, () => console.log(`ABOTA Digital API a correr em http://localhost:${PORT}`));
}