import { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { API, buildPath } from '../constants/endpoints';
import { Check, Camera } from 'lucide-react';
import { Loading, Avatar, Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [groups, setGroups] = useState([]);
  const [form, setForm] = useState({ full_name: '', username: '', email: '', phone: '' });
  const [avatarData, setAvatarData] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [twoFASecret, setTwoFASecret] = useState('');
  const [twoFACode, setTwoFACode] = useState('');
  const fileRef = useRef(null);

  const load = () => {
    api
      .get(API.auth.me)
      .then((res) => {
        const u = res.data.user;
        setProfile(u);
        setForm({ full_name: u.full_name || '', username: u.username || '', email: u.email || '', phone: u.phone || '' });
        setAvatarData(u.avatar_data || null);
      })
      .catch(() => {});
    api.get(API.groups.list).then((res) => setGroups(res.data)).catch(() => {});
  };

  useEffect(load, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('A imagem deve ter menos de 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setAvatarData(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const res = await api.put(API.auth.me, { ...form, avatar_data: avatarData });
      setProfile(res.data.user);
      updateUser(res.data.user);
      setMessage('Perfil atualizado com sucesso.');
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao atualizar perfil.');
    } finally {
      setSaving(false);
    }
  };

  const acceptRules = async (g) => {
    setError('');
    setMessage('');
    try {
      await api.post(buildPath(API.groups.acceptRules, { groupId: g.id }));
      setMessage(`Regras do grupo "${g.name}" aceites.`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao aceitar regras.');
    }
  };

  const handleSetup2FA = async () => {
    setError('');
    setMessage('');
    try {
      const res = await api.post(API.auth.setup2fa);
      setTwoFASecret(res.data.secret);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao configurar 2FA.');
    }
  };

  const handleEnable2FA = async () => {
    setError('');
    setMessage('');
    try {
      await api.post(API.auth.enable2fa, { code: twoFACode });
      setMessage('2FA ativado com sucesso.');
      setTwoFASecret('');
      setTwoFACode('');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Código inválido.');
    }
  };

  const handleDisable2FA = async () => {
    setError('');
    setMessage('');
    try {
      await api.post(API.auth.disable2fa);
      setMessage('2FA desativado.');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao desativar 2FA.');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Perfil</h2>

      {message && <div className="bg-emerald-50 text-emerald-700 text-sm rounded p-3">{message}</div>}
      {error && <div className="bg-red-50 text-red-700 text-sm rounded p-3">{error}</div>}

      <div className="glass rounded-2xl p-6">
        {profile ? (
          <div className="flex flex-col md:flex-row gap-6">
            <div className="flex flex-col items-center gap-3 shrink-0">
              {avatarData ? (
                <img src={avatarData} alt="Foto de perfil" className="h-24 w-24 rounded-full object-cover shadow shrink-0" />
              ) : (
                <Avatar name={profile.full_name} size={96} />
              )}
              <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              <Button variant="secondary" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5">
                <Camera size={15} /> Alterar foto
              </Button>
            </div>

            <form onSubmit={handleSave} className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Nome completo" value={form.full_name} onChange={set('full_name')} />
              <Field label="Nome de utilizador" value={form.username} onChange={set('username')} />
              <Field label="Email" type="email" value={form.email} onChange={set('email')} />
              <Field label="Telefone" value={form.phone} onChange={set('phone')} />
              <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={saving}>{saving ? 'A guardar...' : 'Guardar alterações'}</Button>
                <p className="text-xs text-slate-500">
                  Função: {profile.role === 'admin' ? 'Administrador' : 'Participante'} · Conta criada em {new Date(profile.created_at).toLocaleDateString('pt-PT')}
                </p>
              </div>
            </form>
          </div>
        ) : (
          <Loading />
        )}
      </div>

      <div className="glass rounded-2xl p-6">
        <h3 className="font-semibold mb-3">Autenticação em dois passos (2FA)</h3>
        {profile?.two_factor_enabled ? (
          <div className="flex items-center justify-between">
            <p className="text-sm text-emerald-600 font-medium inline-flex items-center gap-1.5">
              <Check size={16} /> 2FA ativo
            </p>
            <button onClick={handleDisable2FA} className="text-xs bg-red-600 text-white rounded px-3 py-1.5 hover:bg-red-700">Desativar 2FA</button>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-500 mb-3">Proteja a sua conta com um código de 6 dígitos.</p>
            {!twoFASecret ? (
              <Button variant="secondary" onClick={handleSetup2FA}>Configurar 2FA</Button>
            ) : (
              <div className="mt-2">
                <p className="text-xs font-semibold text-slate-500 mb-1">Segredo (adicione na sua app de autenticação):</p>
                <p className="text-sm font-mono break-all bg-brand-50 rounded p-2">{twoFASecret}</p>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    value={twoFACode}
                    onChange={(e) => setTwoFACode(e.target.value)}
                    placeholder="Código de 6 dígitos"
                    maxLength={6}
                    className="border rounded-lg px-3 py-2 text-sm flex-1"
                  />
                  <Button onClick={handleEnable2FA}>Ativar</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <h3 className="font-semibold mb-2">Os meus grupos e regras</h3>
        {groups.length ? (
          <ul className="space-y-3">
            {groups.map((g) => (
              <li key={g.id} className="glass rounded-2xl p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium">{g.name}</p>
                    <p className="text-xs text-slate-500">{g.active_members} membros ativos</p>
                  </div>
                  <span className="text-xs capitalize text-slate-500">
                    {g.role_in_group === 'admin' ? 'Administrador' : 'Participante'}
                  </span>
                </div>
                {g.rules && (
                  <div className="mt-3 text-sm">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Regras:</p>
                    <p className="text-slate-600 bg-brand-50 rounded p-3 whitespace-pre-line">{g.rules}</p>
                    <div className="mt-2">
                      {g.rules_accepted_at ? (
                        <span className="text-xs text-emerald-600 inline-flex items-center gap-1">
                          <Check size={13} /> Aceites em {new Date(g.rules_accepted_at).toLocaleDateString('pt-PT')}
                        </span>
                      ) : (
                        <button onClick={() => acceptRules(g)} className="text-xs bg-brand-600 text-white rounded px-3 py-1 hover:bg-brand-700">
                          Aceitar regras
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">Sem grupos.</p>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input type={type} value={value} onChange={onChange} className="w-full border rounded-lg px-3 py-2" />
    </div>
  );
}