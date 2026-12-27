import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { API } from '../constants/endpoints';
import { APP_ROUTES } from '../constants/routes';
import { useAuth } from '../context/AuthContext';
import { Loading } from '../components/ui';
import { Download, Trash2 } from 'lucide-react';

export default function MyData() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    api
      .get(API.auth.me)
      .then((res) => setData(res.data.user))
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar.'))
      .finally(() => setLoading(false));
  }, []);

  const handleExport = async () => {
    setError('');
    setMessage('');
    try {
      const { data } = await api.post(API.auth.export);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'abota-meus-dados.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setMessage('Dados exportados com sucesso.');
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao exportar.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Tem a certeza que quer apagar a sua conta?\n\nOs seus dados pessoais serão removidos. Os registos financeiros dos grupos serão mantidos por motivos legais.\n\nEsta ação não pode ser desfeita.')) return;
    setDeleting(true);
    setError('');
    try {
      await api.post(API.auth.delete);
      logout();
      navigate(APP_ROUTES.login);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao apagar conta.');
      setDeleting(false);
    }
  };

  if (loading) return <Loading />;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold">Os meus dados</h2>
        <p className="text-sm text-slate-500 mt-1">
          Consulte, exporte e apague os dados pessoais associados à sua conta.
        </p>
      </div>

      {message && <div className="bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}

      <section className="glass rounded-2xl p-5">
        <h3 className="font-semibold mb-3">Dados do perfil</h3>
        {data ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <Item label="Nome" value={data.full_name} />
            <Item label="Utilizador" value={'@' + data.username} />
            <Item label="Email" value={data.email} />
            <Item label="Telefone" value={data.phone || '—'} />
            <Item label="Função" value={data.role === 'admin' ? 'Administrador' : 'Participante'} />
            <Item label="Conta criada" value={new Date(data.created_at).toLocaleDateString('pt-PT')} />
            <Item label="Plano" value={data.plan_name || '—'} />
            <Item label="2FA" value={data.two_factor_enabled ? 'Ativa' : 'Inativa'} />
          </dl>
        ) : (
          <p className="text-sm text-slate-500">Sem dados.</p>
        )}
      </section>

      <section className="glass rounded-2xl p-5 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[240px]">
          <h3 className="font-semibold">Exportar os meus dados</h3>
          <p className="text-sm text-slate-500 mt-1">Descarregue uma cópia dos seus dados em formato JSON.</p>
        </div>
        <button onClick={handleExport} className="inline-flex items-center gap-1.5 bg-brand-600 text-white rounded-lg px-4 py-2 text-sm hover:bg-brand-700">
          <Download size={15} /> Exportar
        </button>
      </section>

      <section className="glass rounded-2xl p-5 flex flex-wrap items-center gap-4 border border-red-200">
        <div className="flex-1 min-w-[240px]">
          <h3 className="font-semibold text-red-700">Apagar a minha conta</h3>
          <p className="text-sm text-slate-500 mt-1">
            Remove os dados pessoais e desativa a conta. Os registos financeiros dos grupos são mantidos por motivos legais.
          </p>
        </div>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-1.5 bg-red-600 text-white rounded-lg px-4 py-2 text-sm hover:bg-red-700 disabled:opacity-60">
          <Trash2 size={15} /> {deleting ? 'A apagar...' : 'Apagar conta'}
        </button>
      </section>
    </div>
  );
}

function Item({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="font-medium break-all">{value}</dd>
    </div>
  );
}