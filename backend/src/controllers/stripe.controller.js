const pool = require('../config/db');
const stripe = require('../config/stripe');
const { decrypt } = require('../utils/crypto');

// Ativa um plano para um utilizador (usado pelo plano grátis e pelo webhook)
async function activatePlan(userId, planId, subscriptionId = null) {
  await pool.query(
    "UPDATE users SET plan_id = ?, subscription_status = 'active', subscription_ends_at = DATE_ADD(CURDATE(), INTERVAL 1 MONTH), stripe_subscription_id = ? WHERE id = ?",
    [planId, subscriptionId, userId]
  );
  await pool.query(
    'INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES (?, ?, ?, ?)',
    [userId, 'subscribe_plan', 'plans', planId]
  );
}

// Cria uma sessão de checkout do Stripe para um plano
exports.checkout = async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(503).json({ message: 'Pagamentos não configurados. Defina STRIPE_SECRET_KEY no .env.' });
    }

    const { id } = req.params;
    const [plans] = await pool.query('SELECT * FROM plans WHERE id = ?', [id]);
    if (!plans.length) {
      return res.status(404).json({ message: 'Plano não encontrado.' });
    }
    const plan = plans[0];

    // Plano grátis: ativa diretamente, sem pagamento
    if (Number(plan.price) === 0) {
      await activatePlan(req.user.id, plan.id);
      return res.json({ message: 'Plano Grátis ativado.', url: null });
    }

    if (!plan.stripe_price_id) {
      return res.status(400).json({ message: 'Este plano ainda não tem preço configurado no Stripe.' });
    }

    const [userRows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const user = userRows[0];

    // Cria (ou reutiliza) o cliente no Stripe
    let customerId = user.stripe_customer_id;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email ? decrypt(user.email) : '',
        name: user.full_name,
        metadata: { user_id: String(user.id) }
      });
      customerId = customer.id;
      await pool.query('UPDATE users SET stripe_customer_id = ? WHERE id = ?', [customerId, user.id]);
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: plan.stripe_price_id, quantity: 1 }],
      mode: 'subscription',
      success_url: `${frontendUrl}/planos?success=1`,
      cancel_url: `${frontendUrl}/planos?canceled=1`,
      metadata: { user_id: String(user.id), plan_id: String(plan.id) }
    });

    res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
};

// Webhook do Stripe (recebe o corpo bruto para verificar a assinatura)
exports.webhook = async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ message: 'Stripe não configurado.' });
  }

  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.metadata?.user_id;
    const planId = session.metadata?.plan_id;
    if (userId && planId) {
      await activatePlan(userId, planId, session.subscription || null);
    }
  }

  if (event.type === 'invoice.paid') {
    const invoice = event.data.object;
    const [users] = await pool.query('SELECT id FROM users WHERE stripe_customer_id = ?', [invoice.customer]);
    if (users.length) {
      const amount = Number(invoice.amount_paid || 0) / 100;
      const planName = invoice.lines?.data?.[0]?.description || 'Assinatura';
      await pool.query(
        `INSERT INTO invoices (user_id, stripe_invoice_id, plan_name, amount, currency, status, invoice_url)
         VALUES (?, ?, ?, ?, 'FCFA', 'paid', ?)`,
        [users[0].id, invoice.id, planName, amount, invoice.hosted_invoice_url || null]
      );
    }
  }

  res.json({ received: true });
};

// Cancela a subscrição atual (downgrade para o plano grátis)
exports.cancel = async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(503).json({ message: 'Pagamentos não configurados.' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Utilizador não encontrado.' });
    const user = rows[0];

    if (user.stripe_subscription_id) {
      try {
        await stripe.subscriptions.cancel(user.stripe_subscription_id);
      } catch (e) { /* subscrição já cancelada */ }
    }

    const [free] = await pool.query("SELECT id FROM plans WHERE code = 'free'");
    await pool.query(
      "UPDATE users SET subscription_status = 'canceled', stripe_subscription_id = NULL, plan_id = ? WHERE id = ?",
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

// Cria uma sessão do Portal de Faturação do Stripe
exports.portal = async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(503).json({ message: 'Pagamentos não configurados.' });
    }

    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Utilizador não encontrado.' });
    const user = rows[0];

    if (!user.stripe_customer_id) {
      return res.status(400).json({ message: 'Sem cliente Stripe associado. Subscreva um plano primeiro.' });
    }

    const session = await stripe.billingPortal.sessions.create({
      customer: user.stripe_customer_id,
      return_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/planos`
    });

    res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
};
