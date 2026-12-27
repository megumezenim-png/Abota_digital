import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrentGroup } from '../hooks/useCurrentGroup';
import { useGroup } from '../context/GroupContext';
import { API, buildPath } from '../constants/endpoints';
import { Download } from 'lucide-react';
import { Loading } from '../components/ui';

export default function Administration() {
  const { user } = useAuth();
  const { group, loading: groupLoading } = useCurrentGroup();
  const isAdmin = user?.role === 'admin' || group?.role_in_group === 'admin';

  const exportCSV = async () => {
    if (!group) return;
    try {
      const res = await api.get(buildPath(API.groups.export, { groupId: group.id }), { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'abota-membros.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      window.alert('Erro ao exportar.');
    }
  };

  if (groupLoading) return <Loading />;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Administração</h2>
        {group && isAdmin && (
          <button onClick={exportCSV} className="text-sm bg-brand-600 text-white rounded px-4 py-2 hover:bg-brand-700 inline-flex items-center gap-1.5">
            <Download size={15} /> Exportar CSV
          </button>
        )}
      </div>
      {group && isAdmin && <GroupSettings group={group} />}
      {group && <CyclesManagement group={group} />}
      <CreateGroup />
    </div>
  );
}

function GroupSettings({ group }) {
  const [form, setForm] = useState({
    name: group.name,
    description: group.description || '',
    contribution_amount: group.contribution_amount,
    beneficiaries_per_month: group.beneficiaries_per_month,
    rules: group.rules || ''
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await api.put(buildPath(API.groups.update, { id: group.id }), {
        ...form,
        contribution_amount: Number(form.contribution_amount),
        beneficiaries_per_month: Number(form.beneficiaries_per_month)
      });
      setMessage('Configurações guardadas.');
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao guardar.');
    }
  };

  return (
    <section className="glass rounded-lg p-5">
      <h3 className="font-semibold mb-4">Configuração do grupo</h3>
      {message && <div className="mb-3 bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="mb-3 bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}
      <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Nome" value={form.name} onChange={set('name')} />
        <Field
          label="Contribuição individual (FCFA)"
          value={form.contribution_amount}
          onChange={set('contribution_amount')}
          type="number"
        />
        <Field
          label="Beneficiários por mês"
          value={form.beneficiaries_per_month}
          onChange={set('beneficiaries_per_month')}
          type="number"
        />
        <Field label="Descrição" value={form.description} onChange={set('description')} />
        <div className="md:col-span-2">
          <Field label="Regras do grupo" value={form.rules} onChange={set('rules')} />
        </div>
        <button
          type="submit"
          className="md:col-span-2 bg-brand-600 text-white rounded px-4 py-2 hover:bg-brand-700"
        >
          Guardar
        </button>
      </form>
    </section>
  );
}

function CyclesManagement({ group }) {
  const [cycles, setCycles] = useState([]);
  const [error, setError] = useState('');

  const load = () => {
    api
      .get(buildPath(API.groups.cycles, { groupId: group.id }))
      .then((res) => setCycles(res.data))
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar ciclos.'));
  };

  useEffect(load, [group.id]);

  const setStatus = async (id, status) => {
    setError('');
    try {
      await api.patch(buildPath(API.cycles.status, { id }), { status });
      load();
    } catch (err) {
      if (err.response?.status === 409 && status === 'closed') {
        const d = err.response.data;
        const ok = window.confirm(
          `${d.message}\nPagamentos pendentes: ${d.pending_payments}\nBeneficiários pendentes: ${d.pending_beneficiaries}\n\nDeseja forçar o encerramento?`
        );
        if (ok) {
          try {
            await api.patch(buildPath(API.cycles.status, { id }), { status, force: true });
            load();
          } catch (e2) {
            setError(e2.response?.data?.message || 'Erro ao encerrar.');
          }
        }
      } else {
        setError(err.response?.data?.message || 'Erro ao atualizar ciclo.');
      }
    }
  };

  return (
    <section className="glass rounded-lg p-5">
      <h3 className="font-semibold mb-4">Ciclos</h3>
      {error && <div className="mb-3 bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}
      <div className="space-y-2">
        {cycles.map((c) => (
          <div key={c.id} className="flex items-center justify-between border rounded p-3">
            <div>
              <p className="font-medium">{c.name}</p>
              <p className="text-xs text-slate-500">
                {c.total_months} meses · {c.start_year}–{c.end_year}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs capitalize text-slate-500">{c.status}</span>
              {c.status === 'open' && (
                <button
                  onClick={() => setStatus(c.id, 'closed')}
                  className="text-xs bg-brand-600 text-white rounded px-3 py-1 hover:bg-brand-700"
                >
                  Encerrar
                </button>
              )}
              {c.status === 'closed' && (
                <button
                  onClick={() => setStatus(c.id, 'archived')}
                  className="text-xs bg-brand-700 text-white rounded px-3 py-1 hover:bg-brand-600"
                >
                  Arquivar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function CreateGroup() {
  const { reload } = useGroup();
  const year = new Date().getFullYear().toString();
  const empty = {
    name: '',
    description: '',
    contribution_amount: '',
    beneficiaries_per_month: '1',
    start_month: '1',
    start_year: year,
    end_month: '12',
    end_year: year,
    rules: ''
  };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleCreate = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await api.post(API.groups.create, {
        ...form,
        contribution_amount: Number(form.contribution_amount),
        beneficiaries_per_month: Number(form.beneficiaries_per_month),
        start_month: Number(form.start_month),
        start_year: Number(form.start_year),
        end_month: Number(form.end_month),
        end_year: Number(form.end_year)
      });
      setMessage(`Grupo criado com sucesso (ID ${res.data.id}, ${res.data.total_months} meses).`);
      setForm(empty);
      reload();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao criar grupo.');
    }
  };

  return (
    <section className="glass rounded-lg p-5">
      <h3 className="font-semibold mb-4">Criar novo grupo</h3>
      {message && <div className="mb-3 bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="mb-3 bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}
      <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field label="Nome" value={form.name} onChange={set('name')} required />
        <Field label="Contribuição (FCFA)" value={form.contribution_amount} onChange={set('contribution_amount')} type="number" required />
        <Field label="Beneficiários/mês" value={form.beneficiaries_per_month} onChange={set('beneficiaries_per_month')} type="number" required />
        <Field label="Mês início" value={form.start_month} onChange={set('start_month')} type="number" required />
        <Field label="Ano início" value={form.start_year} onChange={set('start_year')} type="number" required />
        <Field label="Mês fim" value={form.end_month} onChange={set('end_month')} type="number" required />
        <Field label="Ano fim" value={form.end_year} onChange={set('end_year')} type="number" required />
        <div className="md:col-span-2">
          <Field label="Descrição" value={form.description} onChange={set('description')} />
        </div>
        <div className="md:col-span-3">
          <Field label="Regras" value={form.rules} onChange={set('rules')} />
        </div>
        <button
          type="submit"
          className="md:col-span-3 bg-brand-600 text-white rounded px-4 py-2 hover:bg-brand-700"
        >
          Criar grupo
        </button>
      </form>
    </section>
  );
}

function Field({ label, value, onChange, type = 'text', required = false }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        className="w-full border rounded px-3 py-2"
      />
    </div>
  );
}
