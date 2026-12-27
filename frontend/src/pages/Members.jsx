import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCurrentGroup, formatFCFA } from '../hooks/useCurrentGroup';
import { API, buildPath } from '../constants/endpoints';
import { Loading, Avatar } from '../components/ui';

export default function Members() {
  const { user } = useAuth();
  const { group, loading: groupLoading } = useCurrentGroup();
  const [members, setMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState('');
  const [memberNumber, setMemberNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const isAdmin = user?.role === 'admin' || group?.role_in_group === 'admin';

  const loadMembers = () => {
    if (!group) return;
    api
      .get(buildPath(API.groups.members, { groupId: group.id }))
      .then((res) => setMembers(res.data))
      .catch(() => {});
  };

  useEffect(() => {
    if (!group) return;
    setLoading(true);
    Promise.all([api.get(buildPath(API.groups.members, { groupId: group.id })), api.get(API.users.list)])
      .then(([m, u]) => {
        setMembers(m.data);
        setUsers(u.data);
      })
      .catch((e) => setError(e.response?.data?.message || 'Erro ao carregar.'))
      .finally(() => setLoading(false));
  }, [group]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await api.post(buildPath(API.groups.members, { groupId: group.id }), {
        user_id: selectedUser,
        member_number: memberNumber || null
      });
      setSelectedUser('');
      setMemberNumber('');
      setMessage('Membro adicionado com sucesso.');
      loadMembers();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao adicionar membro.');
    }
  };

  const handleToggle = async (member) => {
    setError('');
    try {
      if (member.status === 'active') {
        // Desativar: mostra o acerto antes de confirmar
        const { data } = await api.get(buildPath(API.members.summary, { id: member.group_member_id }));
        const msg =
          `Acerto do membro ${member.full_name}:\n` +
          `• Contribuiu: ${formatFCFA(data.total_paid)}\n` +
          `• Recebeu: ${formatFCFA(data.total_received)}\n` +
          `• Saldo (a devolver/receber): ${formatFCFA(data.settlement)}\n\n` +
          `Desativar este membro?`;
        if (!window.confirm(msg)) return;
        const reason = window.prompt('Motivo da saída (opcional):');
        await api.delete(buildPath(API.members.remove, { id: member.group_member_id }), {
          data: { exit_reason: reason || null }
        });
        setMessage('Membro desativado.');
      } else {
        await api.put(buildPath(API.members.update, { id: member.group_member_id }), { status: 'active' });
      }
      loadMembers();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao atualizar membro.');
    }
  };

  if (groupLoading) return <Loading />;
  if (!group) return <p className="text-slate-500 py-12 text-center">Nenhum grupo associado. Crie um grupo em Administração.</p>;
  if (loading) return <Loading />;

  const availableUsers = users.filter((u) => !members.some((m) => m.user_id === u.id));

  const filtered = members.filter(
    (m) =>
      (m.full_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (m.username || '').toLowerCase().includes(search.toLowerCase()) ||
      (m.member_number || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Membros</h2>

      <div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar membro por nome, utilizador ou nº..."
          className="border rounded-lg px-3 py-2 text-sm w-full md:w-80 bg-white"
        />
      </div>

      {message && <div className="bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}

      {isAdmin && (
        <form onSubmit={handleAdd} className="glass rounded-lg p-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-sm font-medium mb-1">Utilizador</label>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="border rounded px-3 py-2 bg-white"
              required
            >
              <option value="">Selecionar...</option>
              {availableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} (@{u.username})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Nº de membro (opcional)</label>
            <input
              type="text"
              value={memberNumber}
              onChange={(e) => setMemberNumber(e.target.value)}
              className="border rounded px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="bg-brand-600 text-white rounded px-4 py-2 hover:bg-brand-700"
          >
            Adicionar
          </button>
        </form>
      )}

      <div className="glass rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-100 text-left">
            <tr>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3">Nº</th>
              <th className="px-4 py-3">Função</th>
              <th className="px-4 py-3">Estado</th>
              {isAdmin && <th className="px-4 py-3">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 5 : 4} className="px-4 py-12 text-center text-slate-400">Sem membros neste grupo.</td>
              </tr>
            ) : (
              filtered.map((m) => (
              <tr key={m.group_member_id} className="border-t">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={m.full_name} size={36} />
                    <div>
                      <p className="font-medium">{m.full_name}</p>
                      <p className="text-xs text-slate-500">@{m.username}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{m.member_number || '—'}</td>
                <td className="px-4 py-3 capitalize">
                  {m.role_in_group === 'admin' ? 'Administrador' : 'Participante'}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-1 rounded text-xs ${
                      m.status === 'active'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-brand-200 text-slate-600'
                    }`}
                  >
                    {m.status === 'active' ? 'Ativo' : 'Inativo'}
                  </span>
                </td>
                {isAdmin && (
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggle(m)}
                      className="text-xs text-slate-600 underline hover:text-slate-900"
                    >
                      {m.status === 'active' ? 'Desativar' : 'Reativar'}
                    </button>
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
