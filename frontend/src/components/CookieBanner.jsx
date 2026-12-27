import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { APP_ROUTES } from '../constants/routes';

const STORAGE_KEY = 'abota_cookie_consent';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) setVisible(true);
    else {
      try {
        setAnalytics(JSON.parse(saved).analytics === true);
      } catch {
        setVisible(true);
      }
    }

    const reopen = () => setVisible(true);
    window.addEventListener('abota-open-cookie-settings', reopen);
    return () => window.removeEventListener('abota-open-cookie-settings', reopen);
  }, []);

  const save = (value) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...value, updatedAt: new Date().toISOString() }));
    setAnalytics(value.analytics);
    setVisible(false);
    setSettings(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[100] mx-auto max-w-3xl rounded-2xl border border-[#d9c9a3] bg-[#f4ecd8] p-4 text-[#0d0d0d] shadow-2xl dark:border-white/10 dark:bg-[#1a1a1a] dark:text-[#f4ecd8] sm:left-auto sm:right-6 sm:mx-0">
      {!settings ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-semibold">Respeitamos a sua privacidade</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Usamos cookies necessários e, apenas com autorização, cookies opcionais. Consulte a <Link to={APP_ROUTES.cookies} className="underline">Política de cookies</Link>.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setSettings(true)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Preferências</button>
            <button type="button" onClick={() => save({ necessary: true, analytics: false })} className="rounded-lg border px-3 py-2 text-xs font-semibold">Rejeitar opcionais</button>
            <button type="button" onClick={() => save({ necessary: true, analytics: true })} className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white">Aceitar todos</button>
          </div>
        </div>
      ) : (
        <div>
          <p className="font-semibold">Preferências de cookies</p>
          <label className="mt-3 flex items-start justify-between gap-4 rounded-xl bg-brand-50 p-3">
            <span><span className="block text-sm font-medium">Necessários</span><span className="block text-xs text-slate-500">Essenciais para sessão e segurança.</span></span>
            <input type="checkbox" checked disabled />
          </label>
          <label className="mt-2 flex items-start justify-between gap-4 rounded-xl border p-3">
            <span><span className="block text-sm font-medium">Analíticos</span><span className="block text-xs text-slate-500">Estatísticas opcionais de utilização.</span></span>
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          </label>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => setSettings(false)} className="text-xs font-semibold px-3 py-2">Voltar</button>
            <button type="button" onClick={() => save({ necessary: true, analytics })} className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white">Guardar preferência</button>
          </div>
        </div>
      )}
    </div>
  );
}
