import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrentGroup, formatFCFA } from '../hooks/useCurrentGroup';
import { API, buildPath } from '../constants/endpoints';
import { Loading, ErrorBanner, SuccessBanner, Button, Avatar } from '../components/ui';
import { Dices, Check } from 'lucide-react';

const statusLabels = { upcoming: 'Programado', in_progress: 'Em andamento', completed: 'Concluído' };
const statusColors = {
  completed: 'bg-emerald-100 text-emerald-700',
  in_progress: 'bg-blue-100 text-blue-700',
  upcoming: 'bg-brand-200 text-slate-600'
};

export default function Calendar() {
  const { user } = useAuth();
  const { group, loading: groupLoading } = useCurrentGroup();
  const [cycle, setCycle] = useState(null);
  const [months, setMonths] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [assigning, setAssigning] = useState(null);
  const [selected, setSelected] = useState([]);

  const isAdmin = user?.role === 'admin' || group?.role_in_group === 'admin';
  const required = Number(group?.beneficiaries_per_month || 1);

  const loadData = () => {
    if (!group) return;
    setLoading(true);
    api
      .get(buildPath(API.groups.cycles, { groupId: group.id }))
      .then(async (res) => {
        const openCycle = res.data.find((c) => c.status === 'open') || res.data[0];
        if (!openCycle) { setMonths([]); return; }
        const detail = await api.get(buildPath(API.cycles.get, { id: openCycle.id }));
        setCycle(detail.data.cycle);
        const monthsWithBens = await Promise.all(
          detail.data.months.map(async (m) => {
            const bens = await api.get(buildPath(API.months.beneficiaries, { cycleMonthId: m.id }));
            return { ...m, beneficiaries: bens.data };
          })
        );
        setMonths(monthsWithBens);
      })
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [group]);

  useEffect(() => {
    if (!group || !isAdmin) return;
    api
      .get(buildPath(API.groups.members, { groupId: group.id }))
      .then((res) => setMembers(res.data.filter((m) => m.status === 'active')))
      .catch(() => {});
  }, [group, isAdmin]);

  const openAssign = (month) => { setAssigning(month); setSelected([]); setError(''); };
  const toggle = (id) => setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const saveAssign = async () => {
    if (selected.length !== required) { setError(`Selecione exatamente ${required} beneficiário(s).`); return; }
    try {
      await api.post(buildPath(API.months.beneficiaries, { cycleMonthId: assigning.id }), { member_ids: selected });
      setMessage('Beneficiários definidos com sucesso.');
      setAssigning(null);
      loadData();
    } catch (err) { setError(err.response?.data?.message || 'Erro ao definir beneficiários.'); }
  };

  const confirmMonth = async (month) => {
    const pending = month.beneficiaries.filter((b) => b.status === 'pending');
    try {
      await Promise.all(pending.map((b) => api.patch(buildPath(API.beneficiaries.confirm, { id: b.id }))));
      setMessage('Recebimentos confirmados.');
      loadData();
    } catch (err) { setError(err.response?.data?.message || 'Erro ao confirmar.'); }
  };

  const runAutoAssign = async () => {
    if (!cycle) return;
    if (!window.confirm('Isto vai gerar uma ordem aleatória de beneficiários e substituir a ordem atual. Continuar?')) return;
    try {
      await api.post(buildPath(API.cycles.autoAssign, { id: cycle.id }));
      setMessage('Ordem automática gerada com sucesso.');
      loadData();
    } catch (err) { setError(err.response?.data?.message || 'Erro ao gerar ordem.'); }
  };

  if (groupLoading) return <Loading />;
  if (!group) return <p className="text-slate-500 py-12 text-center">Nenhum grupo associado. Crie um grupo em Administração.</p>;
  if (loading) return <Loading />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Calendário de beneficiários</h2>
          <p className="text-sm text-slate-500">{cycle?.name}</p>
        </div>
        {isAdmin && (
          <Button onClick={runAutoAssign} className="inline-flex items-center gap-1.5"><Dices size={15} /> Gerar ordem automática</Button>
        )}
      </div>

      <SuccessBanner>{message}</SuccessBanner>
      <ErrorBanner>{error}</ErrorBanner>

      <div className="glass rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-100 text-left">
            <tr>
              <th className="px-4 py-3">Mês</th>
              <th className="px-4 py-3">Beneficiários</th>
              <th className="px-4 py-3">Estado</th>
              {isAdmin && <th className="px-4 py-3">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="px-4 py-3 font-medium">{m.month_name} {m.year}</td>
                <td className="px-4 py-3">
                  {m.beneficiaries.length ? (
                    <div className="space-y-1">
                      {m.beneficiaries.map((b) => (
                        <div key={b.id} className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-2">
                            <Avatar name={b.full_name} size={24} />
                            {b.full_name}
                            {b.status === 'paid' && <span className="text-emerald-600" title="Recebido"><Check size={14} /></span>}
                          </span>
                          <span className="text-xs text-slate-500">{formatFCFA(b.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 rounded text-xs ${statusColors[m.status]}`}>{statusLabels[m.status]}</span>
                </td>
                {isAdmin && (
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {m.status !== 'completed' && (
                        <Button onClick={() => openAssign(m)} className="text-xs px-2 py-1">
                          {m.beneficiaries.length ? 'Alterar' : 'Definir'}
                        </Button>
                      )}
                      {m.beneficiaries.some((b) => b.status === 'pending') && (
                        <Button variant="success" onClick={() => confirmMonth(m)} className="text-xs px-2 py-1">Confirmar</Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {assigning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="glass-float rounded-2xl w-full max-w-md p-6">
            <h3 className="font-semibold mb-1">Definir beneficiários</h3>
            <p className="text-sm text-slate-500 mb-4">
              {assigning.month_name} {assigning.year} — selecione {required} beneficiário(s)
            </p>
            <div className="max-h-72 overflow-auto space-y-1">
              {members.map((m) => (
                <label key={m.group_member_id} className="flex items-center gap-3 p-2 rounded hover:bg-brand-50 cursor-pointer">
                  <input type="checkbox" className="h-4 w-4" checked={selected.includes(m.group_member_id)} onChange={() => toggle(m.group_member_id)} />
                  <span className="text-sm">{m.full_name} <span className="text-xs text-slate-400">@{m.username}</span></span>
                </label>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAssigning(null)}>Cancelar</Button>
              <Button onClick={saveAssign}>Guardar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
