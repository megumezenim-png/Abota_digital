import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrentGroup, formatFCFA } from '../hooks/useCurrentGroup';
import { API, buildPath } from '../constants/endpoints';
import { Avatar } from '../components/ui';
import { Loading } from '../components/ui';

const statusLabels = {
  paid: 'Pago',
  pending: 'Pendente',
  partial: 'Parcial',
  unregistered: 'Não registado'
};

const statusColors = {
  paid: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-amber-100 text-amber-700',
  partial: 'bg-blue-100 text-blue-700',
  unregistered: 'bg-brand-200 text-slate-600'
};

export default function Payments() {
  const { user } = useAuth();
  const { group, loading: groupLoading } = useCurrentGroup();
  const [months, setMonths] = useState([]);
  const [selectedMonthId, setSelectedMonthId] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin' || group?.role_in_group === 'admin';

  useEffect(() => {
    if (!group) return;
    api
      .get(buildPath(API.groups.cycles, { groupId: group.id }))
      .then(async (res) => {
        const open = res.data.find((c) => c.status === 'open') || res.data[0];
        if (!open) return;
        const detail = await api.get(buildPath(API.cycles.get, { id: open.id }));
        const ms = detail.data.months;
        setMonths(ms);
        const current =
          ms.find((m) => m.status === 'in_progress') ||
          ms.find((m) => m.status === 'upcoming') ||
          ms[0];
        if (current) setSelectedMonthId(current.id);
      })
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar.'))
      .finally(() => setLoading(false));
  }, [group]);

  useEffect(() => {
    if (!selectedMonthId) return;
    api
      .get(buildPath(API.months.payments, { cycleMonthId: selectedMonthId }))
      .then((res) => setPayments(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar pagamentos.'));
  }, [selectedMonthId]);

  const handleStatus = async (payment, status) => {
    setError('');
    try {
      await api.post(API.payments.create, {
        group_member_id: payment.group_member_id,
        cycle_month_id: selectedMonthId,
        status,
        amount_paid: status === 'paid' ? payment.amount_expected : payment.amount_paid
      });
      const res = await api.get(buildPath(API.months.payments, { cycleMonthId: selectedMonthId }));
      setPayments(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao registar pagamento.');
    }
  };

  if (groupLoading) return <Loading />;
  if (!group) return <p className="text-slate-500 py-12 text-center">Nenhum grupo associado. Crie um grupo em Administração.</p>;
  if (loading) return <Loading />;
  if (error) return <p className="text-red-600">{error}</p>;

  const paidCount = payments.filter((p) => p.status === 'paid').length;
  const pendingCount = payments.filter((p) => p.status === 'pending').length;
  const partialCount = payments.filter((p) => p.status === 'partial').length;
  const totalCollected = payments.reduce((a, p) => a + Number(p.amount_paid || 0), 0);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Pagamentos</h2>

      <div className="flex items-center gap-3">
        <label className="text-sm font-medium">Mês:</label>
        <select
          value={selectedMonthId || ''}
          onChange={(e) => setSelectedMonthId(Number(e.target.value))}
          className="border rounded px-3 py-2 bg-white"
        >
          {months.map((m) => (
            <option key={m.id} value={m.id}>
              {m.month_name} {m.year}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MiniStat label="Pagos" value={paidCount} color="text-emerald-600" />
        <MiniStat label="Pendentes" value={pendingCount} color="text-amber-600" />
        <MiniStat label="Parciais" value={partialCount} color="text-blue-600" />
        <MiniStat label="Arrecadado" value={formatFCFA(totalCollected)} color="text-accent-600" />
      </div>

      <div className="glass rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-100 text-left">
            <tr>
              <th className="px-4 py-3">Participante</th>
              <th className="px-4 py-3">Valor</th>
              <th className="px-4 py-3">Estado</th>
              {isAdmin && <th className="px-4 py-3">Ação</th>}
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 4 : 3} className="px-4 py-12 text-center text-slate-400">Sem pagamentos registados neste mês.</td>
              </tr>
            ) : (
              payments.map((p) => (
              <tr key={p.group_member_id} className="border-t">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={p.full_name} size={36} />
                    <div>
                      <p className="font-medium">{p.full_name}</p>
                      <p className="text-xs text-slate-500">{p.member_number || p.username}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{formatFCFA(p.amount_expected)}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs ${statusColors[p.status]}`}>
                    {statusLabels[p.status]}
                  </span>
                </td>
                {isAdmin && (
                  <td className="px-4 py-3">
                    <select
                      value={p.status}
                      onChange={(e) => handleStatus(p, e.target.value)}
                      className="border rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="paid">Pago</option>
                      <option value="pending">Pendente</option>
                      <option value="partial">Parcial</option>
                      <option value="unregistered">Não registado</option>
                    </select>
                  </td>
                )}
              </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MiniStat({ label, value, color }) {
  return (
    <div className="glass rounded-xl p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}
