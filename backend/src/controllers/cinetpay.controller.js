const pool = require('../config/db');
const { decrypt } = require('../utils/crypto');

const CINETPAY_API = 'https://api-checkout.cinetpay.com/v2';

function configured() {
  return !!(process.env.CINETPAY_API_KEY && process.env.CINETPAY_SITE_ID);
}

async function activatePlan(userId, planId) {
  await pool.query(
    "UPDATE users SET plan_id = ?, subscription_status = 'active', subscription_ends_at = DATE_ADD(CURDATE(), INTERVAL 1 MONTH) WHERE id = ?",
    [planId, userId]
  );
  await pool.query(
    'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
    [userId, 'subscribe_plan', 'plans', planId]
  );
}

// Inicia um pagamento via CinetPay (Orange Money / Mobile Money)
exports.checkout = async (req, res, next) => {
  try {
    if (!configured()) {
      return res.status(503).json({ message: 'Pagamentos não configurados. Defina CINETPAY_API_KEY e CINETPAY_SITE_ID no .env.' });
    }

    const { id } = req.params;
    const [plans] = await pool.query('SELECT * FROM plans WHERE id = ?', [id]);
    if (!plans.length) return res.status(404).json({ message: 'Plano não encontrado.' });
    const plan = plans[0];

    if (Number(plan.price) === 0) {
      await activatePlan(req.user.id, plan.id);
      return res.json({ message: 'Plano Grátis ativado.', url: null });
    }

    const [users] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const user = users[0];
    const transactionId = `ABOTA-${Date.now()}-${user.id}`;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:4000';

    const body = {
      apikey: process.env.CINETPAY_API_KEY,
      site_id: process.env.CINETPAY_SITE_ID,
      transaction_id: transactionId,
      amount: Number(plan.price),
      currency: 'XOF',
      description: `Assinatura ${plan.name}`,
      customer_name: user.full_name || 'Cliente',
      customer_surname: '',
      customer_email: user.email ? decrypt(user.email) : '',
      customer_phone_number: '',
      customer_address: '',
      customer_city: '',
      customer_country: process.env.CINETPAY_COUNTRY || 'CI',
      customer_state: '',
      customer_zip_code: '',
      notify_url: `${backendUrl}/api/webhooks/cinetpay`,
      return_url: `${frontendUrl}/planos?success=1`,
      cancel_url: `${frontendUrl}/planos?canceled=1`,
      channels: 'ALL',
      metadata: `user_id=${user.id}&plan_id=${plan.id}`
    };

    const resp = await fetch(`${CINETPAY_API}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await resp.json();

    if (data.code === '201' && data.data?.payment_url) {
      res.json({ url: data.data.payment_url });
    } else {
      res.status(400).json({ message: data.message || 'Erro ao iniciar o pagamento.' });
    }
  } catch (err) {
    next(err);
  }
};

// IPN do CinetPay (confirmação do pagamento)
exports.notify = async (req, res) => {
  try {
    const { transaction_id, metadata } = req.body;
    if (!transaction_id) return res.status(400).json({ message: 'transação em falta' });

    let accepted = req.body.status === 'ACCEPTED';
    if (configured()) {
      try {
        const checkResp = await fetch(`${CINETPAY_API}/payment/check`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apikey: process.env.CINETPAY_API_KEY,
            site_id: process.env.CINETPAY_SITE_ID,
            transaction_id
          })
        });
        const check = await checkResp.json();
        accepted = check.code === '00' && check.data?.status === 'ACCEPTED';
      } catch (e) { /* usa o status recebido */ }
    }

    if (!accepted) return res.json({ message: 'não confirmado' });

    const params = new URLSearchParams(metadata || '');
    const userId = params.get('user_id');
    const planId = params.get('plan_id');
    if (userId && planId) {
      await activatePlan(userId, planId);
      const [planRows] = await pool.query('SELECT name, price FROM plans WHERE id = ?', [planId]);
      if (planRows.length) {
        await pool.query(
          `INSERT INTO invoices (user_id, plan_name, amount, currency, status) VALUES (?, ?, ?, 'FCFA', 'paid')`,
          [userId, `Assinatura ${planRows[0].name}`, planRows[0].price]
        );
      }
    }

    res.json({ message: 'ok' });
  } catch (err) {
    console.error('CinetPay notify error:', err);
    res.status(500).json({ message: 'erro' });
  }
};

// Cancela a subscrição (downgrade para o plano grátis)
exports.cancel = async (req, res, next) => {
  try {
    const [free] = await pool.query("SELECT id FROM plans WHERE code = 'free'");
    await pool.query(
      "UPDATE users SET subscription_status = 'canceled', subscription_ends_at = NULL, plan_id = ? WHERE id = ?",
      [free.length ? free[0].id : null, req.user.id]
    );
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
      [req.user.id, 'cancel_subscription', 'users', req.user.id]
    );
    res.json({ message: 'Subscrição cancelada. Foi reativado o plano Grátis.' });
  } catch (err) {
    next(err);
  }
};
