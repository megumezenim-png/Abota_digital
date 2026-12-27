import { useEffect, useState } from 'react';
import api from '../api/client';
import { API, buildPath } from '../constants/endpoints';
import { APP_ROUTES } from '../constants/routes';
import { Loading, Button } from '../components/ui';
import { Check } from 'lucide-react';

export default function Plans() {
  const [plans, setPlans] = useState([]);
  const [currentPlan, setCurrentPlan] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [subscribing, setSubscribing] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([api.get(API.plans.list), api.get(API.auth.me), api.get(API.invoices.list)])
      .then(([p, m, i]) => {
        setPlans(p.data);
        setCurrentPlan(m.data.user);
        setInvoices(i.data);
      })
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar planos.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === '1') {
      setMessage('Pagamento confirmado! O seu plano foi ativado.');
      load();
    } else if (params.get('canceled') === '1') {
      setError('Pagamento cancelado.');
    }
    if (params.get('success') || params.get('canceled')) {
      window.history.replaceState({}, '', APP_ROUTES.plans);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subscribe = async (plan) => {
    setError('');
    setMessage('');
    setSubscribing(plan.id);
    try {
      const { data } = await api.post(buildPath(API.plans.checkout, { id: plan.id }));
      if (data.url) {
        window.location.href = data.url; // redireciona para o checkout do Stripe
      } else {
        setMessage(data.message || 'Plano ativado com sucesso.');
        load();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao iniciar o pagamento.');
    } finally {
      setSubscribing(null);
    }
  };

  const cancelSubscription = async () => {
    if (!window.confirm('Cancelar a subscrição? Será reativado o plano Grátis.')) return;
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(API.subscription.cancel);
      setMessage(data.message || 'Subscrição cancelada.');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao cancelar.');
    }
  };

  const openPortal = async () => {
    setError('');
    try {
      const { data } = await api.post(API.subscription.portal);
      if (data.url) window.location.href = data.url;
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao abrir o portal.');
    }
  };

  if (loading) return <Loading />;

  const formatPrice = (p) => (p.price > 0 ? `${p.currency} ${Number(p.price).toFixed(2)}/mês` : 'Grátis');
  const parseFeatures = (f) => {
    try {
      return typeof f === 'string' ? JSON.parse(f) : f || [];
    } catch {
      return [];
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Planos de assinatura</h2>
        <p className="text-sm text-slate-500">Escolha o plano que melhor se adapta ao seu grupo.</p>
      </div>

      {message && <div className="bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}

      {currentPlan?.plan_name && (
        <div className="glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Plano atual</p>
            <p className="font-semibold flex items-center gap-2">
              {currentPlan.plan_name}
              {currentPlan.subscription_status === 'active' ? (
                <span className="text-xs bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5">Ativa</span>
              ) : currentPlan.subscription_status === 'canceled' ? (
                <span className="text-xs bg-red-100 text-red-700 rounded-full px-2 py-0.5">Cancelada</span>
              ) : (
                <span className="text-xs bg-slate-200 text-slate-600 rounded-full px-2 py-0.5">Trial</span>
              )}
            </p>
            {currentPlan.subscription_ends_at && (
              <p className="text-xs text-slate-500 mt-1">
                Próxima renovação: {new Date(currentPlan.subscription_ends_at).toLocaleDateString('pt-PT')}
              </p>
            )}
            {currentPlan.plan_code !== 'free' && (
              <p className="mt-1 text-sm font-semibold text-slate-700">
                Renovação: {Number(currentPlan.price).toLocaleString('pt-PT', { minimumFractionDigits: 2 })} {currentPlan.currency}/mês
              </p>
            )}
          </div>
          {currentPlan.plan_code !== 'free' && (
            <div className="flex flex-wrap items-center gap-2">
              {currentPlan.subscription_status === 'active' && (
                <Button variant="secondary" onClick={openPortal}>Gerir pagamento</Button>
              )}
              {currentPlan.subscription_status !== 'canceled' && (
                <Button variant="danger" onClick={cancelSubscription}>Cancelar subscrição</Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => {
          const features = parseFeatures(plan.features);
          const isCurrent = currentPlan?.plan_id === plan.id;
          return (
            <div key={plan.id} className={`glass rounded-2xl p-6 flex flex-col ${plan.popular ? 'ring-2 ring-accent-500' : ''}`}>
              {plan.popular && (
                <span className="self-start mb-3 bg-brand-600 text-white text-xs font-semibold rounded-full px-3 py-1">Mais popular</span>
              )}
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold">{plan.name}</h3>
                {isCurrent && <span className="text-xs bg-emerald-100 text-emerald-700 rounded-full px-2 py-0.5">Atual</span>}
              </div>
              <p className="text-2xl font-bold mt-2">{formatPrice(plan)}</p>
              <ul className="mt-4 space-y-2 flex-1">
                {features.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                    <Check size={15} className="text-accent-600" /> {f}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => subscribe(plan)}
                disabled={isCurrent || subscribing === plan.id}
                variant={plan.popular ? 'primary' : 'secondary'}
                className="mt-5 w-full"
              >
                {isCurrent ? 'Plano atual' : subscribing === plan.id ? 'A processar...' : 'Assinar'}
              </Button>
            </div>
          );
        })}
      </div>

      {invoices.length > 0 && (
        <div className="glass rounded-2xl p-5">
          <h3 className="font-semibold mb-3">Faturas</h3>
          <div className="space-y-2">
            {invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between text-sm border-b border-brand-50 pb-2">
                <div>
                  <p className="font-medium">{inv.plan_name}</p>
                  <p className="text-xs text-slate-500">{new Date(inv.created_at).toLocaleDateString('pt-PT')}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">
                    {Number(inv.amount).toLocaleString('pt-PT', { minimumFractionDigits: 2 })} {inv.currency}
                  </span>
                  {inv.invoice_url && (
                    <a href={inv.invoice_url} target="_blank" rel="noreferrer" className="text-xs text-accent-600 underline">
                      Ver
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}