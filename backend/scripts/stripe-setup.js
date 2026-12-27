require('dotenv').config();
const mysql = require('mysql2/promise');
const Stripe = require('stripe');

// Cria os produtos/prices no Stripe e associa aos planos na BD.
// Uso: npm run stripe:setup   (depois de definir STRIPE_SECRET_KEY no .env)
(async () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    console.log('Defina STRIPE_SECRET_KEY no .env antes de executar este script.');
    process.exit(1);
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: +process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true
  });

  const [plans] = await c.query('SELECT * FROM plans ORDER BY sort_order');
  for (const plan of plans) {
    if (Number(plan.price) === 0) continue; // plano grátis não precisa de price
    if (plan.stripe_price_id) {
      console.log(`Plano "${plan.name}" já tem price_id ${plan.stripe_price_id}`);
      continue;
    }

    const product = await stripe.products.create({
      name: `ABOTA Digital — ${plan.name}`,
      description: `Assinatura mensal do plano ${plan.name}`
    });
    const price = await stripe.prices.create({
      product: product.id,
      unit_amount: Math.round(Number(plan.price) * 100),
      currency: 'xof',
      recurring: { interval: 'month' }
    });

    await c.query('UPDATE plans SET stripe_price_id = ? WHERE id = ?', [price.id, plan.id]);
    console.log(`Criado price ${price.id} para o plano "${plan.name}" (${plan.price}/mês)`);
  }

  await c.end();
  console.log('STRIPE_SETUP_OK');
})().catch((e) => {
  console.error('ERR: ' + e.message);
  process.exit(1);
});
