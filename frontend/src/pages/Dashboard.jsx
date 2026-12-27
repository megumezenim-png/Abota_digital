import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useCurrentGroup, formatFCFA } from '../hooks/useCurrentGroup';
import { API, buildPath } from '../constants/endpoints';
import { APP_ROUTES } from '../constants/routes';
import { Loading } from '../components/ui';
import { Users, Wallet, CalendarCheck, TrendingUp, AlertTriangle } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  PieChart, Pie, Cell
} from 'recharts';

const COLORS = ['#3BE38B', '#f59e0b', '#10b981', '#94a3b8'];

export default function Dashboard() {
  const { group, loading: groupLoading } = useCurrentGroup();
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!group) return;
    api
      .get(buildPath(API.groups.overview, { groupId: group.id }))
      .then((res) => setOverview(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar resumo.'));
  }, [group]);

  if (groupLoading) return <Loading />;

  if (!group) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="h-16 w-16 rounded-2xl bg-brand-100 flex items-center justify-center mb-4">
          <Users className="text-accent-600" size={32} />
        </div>
        <h2 className="text-xl font-bold">Bem-vindo ao ABOTA Digital</h2>
        <p className="text-sm text-slate-500 mt-2 max-w-md">
          Ainda não pertence a nenhum grupo. Crie a sua primeira abota para começar a gerir
          contribuições, pagamentos e beneficiários.
        </p>
        <Link
          to={APP_ROUTES.administration}
          className="mt-5 bg-brand-600 text-white rounded-xl px-5 py-2.5 font-medium hover:bg-brand-700"
        >
          Criar o meu grupo
        </Link>
      </div>
    );
  }

  if (error) return <p className="text-red-600">{error}</p>;
  if (!overview) return <Loading text="A carregar resumo..." />;

  const { cycle, current_month, payment_stats, beneficiaries, overdue, progress, monthly } = overview;

  const pieData = payment_stats
    ? [
        { name: 'Pago', value: Number(payment_stats.paid_count || 0) },
        { name: 'Pendente', value: Number(payment_stats.pending_count || 0) },
        { name: 'Parcial', value: Number(payment_stats.partial_count || 0) },
        { name: 'Não registado', value: Math.max(0, Number(payment_stats.total_members || 0) - Number(payment_stats.paid_count || 0) - Number(payment_stats.pending_count || 0) - Number(payment_stats.partial_count || 0)) }
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-brand-600 to-brand-800 text-white p-6 shadow-lg">
        <p className="text-sm text-white/70">{cycle?.name}</p>
        <h2 className="text-2xl font-bold mt-1">{group.name}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="bg-white/15 rounded-full px-3 py-1 text-sm">{group.active_members} participantes</span>
          <span className="bg-white/15 rounded-full px-3 py-1 text-sm">Contribuição {formatFCFA(group.contribution_amount)}</span>
          <span className="bg-white/15 rounded-full px-3 py-1 text-sm">{group.beneficiaries_per_month} beneficiário(s)/mês</span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={<Users size={20} />} color="bg-blue-100 text-blue-700" label="Participantes" value={group.active_members} />
        <StatCard icon={<Wallet size={20} />} color="bg-emerald-100 text-emerald-700" label="Arrecadado no mês" value={payment_stats ? formatFCFA(payment_stats.total_collected) : '—'} />
        <StatCard icon={<CalendarCheck size={20} />} color="bg-violet-100 text-violet-700" label="Pagamentos pagos" value={payment_stats ? `${payment_stats.paid_count}/${payment_stats.total_members}` : '—'} />
        <StatCard icon={<TrendingUp size={20} />} color="bg-amber-100 text-amber-700" label="Progresso" value={`${progress.completed}/${progress.total} meses`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass rounded-2xl p-5">
          <h3 className="font-semibold mb-4">Arrecadação mensal</h3>
          {monthly && monthly.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} width={70} />
                <Tooltip formatter={(v) => formatFCFA(v)} />
                <Legend />
                <Bar dataKey="coletado" name="Coletado" fill="#3BE38B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="esperado" name="Esperado" fill="#e8dcc0" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-slate-400">Sem dados para o gráfico.</p>
          )}
        </div>

        <div className="glass rounded-2xl p-5">
          <h3 className="font-semibold mb-4">Estado dos pagamentos</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={20} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-slate-400">Sem pagamentos registados.</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {current_month && (
          <div className="glass rounded-2xl p-5">
            <h3 className="font-semibold mb-3">Mês atual: {current_month.month_name} {current_month.year}</h3>
            {beneficiaries.length ? (
              <ul className="space-y-2">
                {beneficiaries.map((b) => (
                  <li key={b.id} className="flex justify-between text-sm bg-brand-50 rounded-lg p-3">
                    <span className="font-medium">{b.full_name}</span>
                    <span className="text-slate-500">{formatFCFA(b.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">Ainda não definidos.</p>
            )}
          </div>
        )}

        {overdue && overdue.length > 0 && (
          <div className="glass rounded-2xl p-5">
            <h3 className="font-semibold mb-3 flex items-center gap-2 text-amber-700">
              <AlertTriangle size={18} /> Membros em atraso
            </h3>
            <ul className="space-y-2">
              {overdue.map((o) => (
                <li key={o.group_member_id} className="flex justify-between text-sm">
                  <span className="font-medium">{o.full_name}</span>
                  <span className="text-slate-500">{o.months_late} mês(es) · {formatFCFA(o.owed)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, color, label, value }) {
  return (
    <div className="glass rounded-2xl p-4 flex items-center gap-3">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${color}`}>{icon}</div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-bold mt-0.5">{value}</p>
      </div>
    </div>
  );
}
