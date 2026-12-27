import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { APP_ROUTES } from '../constants/routes';
import { Loader } from '../components/ui';
import logo from '../assets/logo.png';
import fundo from '../assets/fundo.jpg';
import { Check, Circle } from 'lucide-react';

/* ---------- Ícones ---------- */
const UserIcon = () => (
  <svg className="t-muted shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </svg>
);

const LockIcon = () => (
  <svg className="t-muted shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1" fill="currentColor" />
  </svg>
);

const EyeIcon = ({ off }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

const MailIcon = () => (
  <svg className="t-muted shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M3.5 7l8.5 6 8.5-6" />
  </svg>
);

const AtIcon = () => (
  <svg className="t-muted shrink-0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M16 12v1a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
  </svg>
);

const GoogleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M23.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.28 1.48-1.14 2.73-2.4 3.58v2.98h3.88c2.26-2.09 3.55-5.16 3.55-8.8z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-2.98c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.6H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.4l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.73c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.6l3.98 3.09C6.22 6.84 8.87 4.73 12 4.73z" />
  </svg>
);

const AppleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.05 12.54c-.03-2.89 2.36-4.27 2.47-4.34-1.34-1.96-3.43-2.23-4.18-2.26-1.78-.18-3.47 1.05-4.37 1.05-.9 0-2.29-1.02-3.76-1-1.94.03-3.72 1.13-4.72 2.86-2.01 3.49-.51 8.66 1.45 11.49.96 1.39 2.1 2.95 3.6 2.89 1.44-.06 1.99-.93 3.73-.93 1.74 0 2.23.93 3.76.9 1.55-.03 2.53-1.42 3.48-2.81 1.09-1.6 1.54-3.15 1.57-3.23-.03-.02-3.01-1.16-3.03-4.62zM14.26 3.98c.8-.97 1.34-2.32 1.19-3.67-1.15.05-2.55.77-3.37 1.74-.74.86-1.39 2.23-1.21 3.55 1.28.1 2.59-.65 3.39-1.62z" />
  </svg>
);

function passwordChecks(pw) {
  return {
    length: (pw || '').length >= 8,
    letter: /[A-Za-z]/.test(pw || ''),
    number: /[0-9]/.test(pw || ''),
    special: /[^A-Za-z0-9]/.test(pw || '')
  };
}

export default function Login() {
  const { login, register, verify2FA, googleLogin, appleLogin } = useAuth();
  const navigate = useNavigate();

  const hasGoogle = !!import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const hasApple = !!import.meta.env.VITE_APPLE_CLIENT_ID;

  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [form, setForm] = useState({ identifier: '', password: '', full_name: '', username: '', email: '' });
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [twoFactorStep, setTwoFactorStep] = useState(false);
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [lastMethod, setLastMethod] = useState(() => localStorage.getItem('abota_last_login_method'));

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const rememberMethod = (method) => { localStorage.setItem("abota_last_login_method", method); setLastMethod(method); };

  const handleGoogleResponse = async (response) => {
    const credential = response?.credential;
    if (!credential) return;
    setSocialLoading('google');
    setError('');
    try {
      const res = await googleLogin(credential);
    rememberMethod("google");
      if (res && res.two_factor_required) {
        setTwoFactorToken(res.two_factor_token);
        setTwoFactorStep(true);
        return;
      }
      navigate(APP_ROUTES.home);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro no login com Google.');
    } finally {
      setSocialLoading('');
    }
  };

  const handleAppleResponse = async (detail) => {
    const idToken = detail?.authorization?.id_token;
    if (!idToken) return;
    const userName = detail?.user?.name
      ? `${detail.user.name.firstName || ''} ${detail.user.name.lastName || ''}`.trim()
      : undefined;
    setSocialLoading('apple');
    setError('');
    try {
      const res = await appleLogin({ id_token: idToken, code: detail.authorization.code, name: userName, email: detail.user?.email });
    rememberMethod("apple");
      if (res && res.two_factor_required) {
        setTwoFactorToken(res.two_factor_token);
        setTwoFactorStep(true);
        return;
      }
      navigate(APP_ROUTES.home);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro no login com Apple.');
    } finally {
      setSocialLoading('');
    }
  };

  useEffect(() => {
    if (hasGoogle) {
      const initGoogle = () => {
        if (!window.google?.accounts) return;
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse
        });
        const el = document.getElementById('google-btn');
        if (el) {
          window.google.accounts.id.renderButton(el, {
            theme: 'outline', size: 'large', width: 300, text: 'continue_with', shape: 'pill'
          });
        }
      };
      if (window.google?.accounts) initGoogle();
      else {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.onload = initGoogle;
        document.head.appendChild(s);
      }
    }
    if (hasApple) {
      const initApple = () => {
        if (!window.AppleID) return;
        window.AppleID.auth.init({
          clientId: import.meta.env.VITE_APPLE_CLIENT_ID,
          scope: 'name email',
          redirectURI: import.meta.env.VITE_APPLE_REDIRECT_URI || window.location.origin,
          usePopup: true
        });
        document.addEventListener('AppleIDSignInOnSuccess', (event) => handleAppleResponse(event.detail));
        const el = document.getElementById('apple-btn');
        if (el) {
          window.AppleID.auth.renderButton(el, {
            type: 'sign-in', theme: 'black', height: 44, width: 300, border_radius: 100
          });
        }
      };
      if (window.AppleID) initApple();
      else {
        const s = document.createElement('script');
        s.src = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
        s.async = true;
        s.onload = initApple;
        document.head.appendChild(s);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (mode === 'register') {
      const c = passwordChecks(form.password);
      if (!c.length || !c.letter || !c.number || !c.special) {
        setError('A palavra-passe deve ter pelo menos 8 caracteres, letras, um número e um caracter especial.');
        return;
      }
    }
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await login(form.identifier, form.password);
        rememberMethod("email");
        if (res && res.two_factor_required) {
          setTwoFactorToken(res.two_factor_token);
          setTwoFactorStep(true);
          return;
        }
      } else {
        await register({ full_name: form.full_name, username: form.username, email: form.email, password: form.password });
        rememberMethod("email");
      }
      navigate(APP_ROUTES.home);
    } catch (err) {
      setError(err.response?.data?.message || 'Erro ao submeter.');
    } finally {
      setLoading(false);
    }
  };

  const handle2FA = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await verify2FA(twoFactorToken, twoFactorCode);
      navigate(APP_ROUTES.home);
    } catch (err) {
      setError(err.response?.data?.message || 'Código inválido.');
    } finally {
      setLoading(false);
    }
  };

  const checks = passwordChecks(form.password);

  return (
    <main className="relative min-h-[100dvh] w-full flex items-center justify-center p-4 sm:p-6">
            <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${fundo})` }} />
      <div className="absolute inset-0 bg-[#0d0d0d]/10" />
      <div className="relative w-full max-w-md rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/20">
        {(loading || socialLoading) && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/40 backdrop-blur-sm">
            <Loader text={socialLoading ? 'A entrar...' : mode === 'login' ? 'A entrar...' : 'A criar conta...'} />
          </div>
        )}

        <div className="p-6 sm:p-10 bg-white/30 backdrop-blur-xl">
          <div className="md:hidden flex justify-center mb-6">
            <img src={logo} alt="ABOTA Digital" className="h-16 w-16 rounded-xl bg-white/60 p-1 object-contain" />
          </div>

          <h1 className="t-text text-2xl font-bold leading-tight">
            {twoFactorStep ? 'Verificação em dois passos' : showEmailForm ? (mode === 'login' ? 'Bem-vindo de volta' : 'Criar conta') : 'Bem-vindo'}
          </h1>
          <p className="t-muted mt-2 text-[13px] font-medium">
            {twoFactorStep
              ? 'Introduza o código de 6 dígitos da sua app de autenticação.'
              : showEmailForm
                ? (mode === 'login' ? 'Inicie sessão para continuar' : 'Crie a sua conta para começar')
                : 'Crie a sua conta ou inicie sessão'}
          </p>

          {error && (
            <div className="mt-4 w-full rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
          )}
          {info && (
            <div className="mt-4 w-full rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">{info}</div>
          )}

                    {lastMethod && !twoFactorStep && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/25 px-4 py-3 text-[13px] text-slate-700 ring-1 ring-white/20">
              {lastMethod === 'google' ? <GoogleIcon /> : lastMethod === 'apple' ? <AppleIcon /> : <MailIcon />}
              <span>Última vez que entrou com <strong>{lastMethod === 'google' ? 'Google' : lastMethod === 'apple' ? 'Apple' : 'email'}</strong></span>
            </div>
          )}

          {twoFactorStep ? (
            <form onSubmit={handle2FA} className="mt-6 w-full" noValidate>
              <label className="field flex h-[54px] w-full items-center gap-4 rounded-[20px] px-5">
                <LockIcon />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  placeholder="Código de 6 dígitos"
                  className="h-full w-full text-[16px] font-semibold tracking-[0.3em]"
                  autoFocus
                  required
                />
              </label>
              <button type="submit" disabled={loading} className="btn-login mt-5 flex h-[54px] w-full items-center justify-center rounded-full px-2 text-[#0d0d0d] disabled:opacity-60">
                <span className="flex-1 text-[16px] font-bold">{loading ? 'A verificar...' : 'Verificar'}</span>
              </button>
              <button
                type="button"
                onClick={() => { setTwoFactorStep(false); setTwoFactorToken(''); setTwoFactorCode(''); }}
                className="t-accent mt-4 text-[13px] font-semibold"
              >
                Voltar
              </button>
            </form>
          ) : showEmailForm ? (
            <>
              <form onSubmit={handleSubmit} className="mt-6 w-full" noValidate>
                {mode === 'register' ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <Field icon={<UserIcon />} placeholder="Nome completo" autoComplete="name" value={form.full_name} onChange={set('full_name')} />
                      <Field icon={<AtIcon />} placeholder="Utilizador" autoComplete="username" value={form.username} onChange={set('username')} />
                    </div>
                    <Field icon={<MailIcon />} type="email" placeholder="Email" autoComplete="email" value={form.email} onChange={set('email')} className="mt-3" />
                  </>
                ) : (
                  <Field icon={<UserIcon />} placeholder="Utilizador ou email" autoComplete="username" value={form.identifier} onChange={set('identifier')} />
                )}

                <label className="field mt-4 flex h-[54px] w-full items-center gap-4 rounded-[20px] px-5">
                  <LockIcon />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={set('password')}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Palavra-passe"
                    className="h-full w-full text-[14px] font-medium"
                    required
                  />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} className="t-muted shrink-0">
                    <EyeIcon off={!showPassword} />
                  </button>
                </label>

                {mode === 'register' && (
                  <div className="mt-3 w-full rounded-xl bg-white/40 px-3 py-2">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Requisitos da palavra-passe:</p>
                    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                      {[
                        ['length', 'Mínimo 8 caracteres'],
                        ['letter', 'Pelo menos uma letra'],
                        ['number', 'Pelo menos um número'],
                        ['special', 'Pelo menos um caracter especial']
                      ].map(([key, label]) => (
                        <li key={key} className={`flex items-center gap-1.5 ${checks[key] ? 'text-emerald-600' : 'text-slate-400'}`}>
                          {checks[key] ? <Check size={13} /> : <Circle size={13} />} {label}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {mode === 'login' && (
                  <div className="mt-4 flex items-center justify-between">
                    <label className="flex cursor-pointer items-center gap-3">
                      <input type="checkbox" className="sr-only" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                      <span className="chk flex h-6 w-6 items-center justify-center rounded-lg">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                      <span className="t-text text-[13px] font-medium">Lembrar-me</span>
                    </label>
                    <a href="#" onClick={(e) => { e.preventDefault(); setInfo('Contacte o administrador do grupo para repor a sua palavra-passe.'); }} className="t-accent text-[13px] font-semibold">
                      Esqueci a senha?
                    </a>
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn-login mt-5 flex h-[54px] w-full items-center justify-center rounded-full px-2 text-[#0d0d0d] disabled:opacity-60">
                  <span className="flex-1 pl-9 text-[17px] font-bold">{loading ? 'A processar...' : mode === 'login' ? 'Entrar' : 'Registar'}</span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/10" style={{ boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.08)' }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </button>
              </form>

              <button
                onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setInfo(''); setShowPassword(false); }}
                className="t-accent mt-6 text-[13px] font-semibold"
              >
                {mode === 'login' ? 'Não tem conta? Registar' : 'Já tem conta? Entrar'}
              </button>

              {(hasGoogle || hasApple) && (
                <button
                  onClick={() => { setShowEmailForm(false); setError(''); }}
                  className="t-muted block mt-3 text-[12px] font-medium underline"
                >
                  Voltar às opções de início de sessão
                </button>
              )}
            </>
          ) : (
            <div className="mt-6 w-full space-y-3">
              {hasGoogle ? (
                <div id="google-btn" className="flex justify-center overflow-hidden" />
              ) : (
                <button type="button" disabled title="Configure VITE_GOOGLE_CLIENT_ID para ativar" className="flex h-[54px] w-full items-center justify-center gap-3 rounded-full border border-[#0d0d0d]/15 bg-white text-[#0d0d0d] opacity-50 cursor-not-allowed text-[15px] font-semibold">
                  <GoogleIcon /> Continuar com Google
                </button>
              )}

              {hasApple ? (
                <div id="apple-btn" className="flex justify-center overflow-hidden" />
              ) : (
                <button type="button" disabled title="Configure VITE_APPLE_CLIENT_ID para ativar" className="flex h-[54px] w-full items-center justify-center gap-3 rounded-full border border-[#0d0d0d]/15 bg-white text-[#0d0d0d] opacity-50 cursor-not-allowed text-[15px] font-semibold">
                  <AppleIcon /> Continuar com Apple
                </button>
              )}

              <p className="text-center text-[11px] text-slate-500">Com Google ou Apple, a conta é criada automaticamente na primeira utilização.</p>
              <div className="flex items-center gap-3 py-1 text-slate-400">
                <span className="h-px flex-1 bg-current opacity-30" />
                <span className="text-[11px] font-semibold uppercase tracking-widest">ou</span>
                <span className="h-px flex-1 bg-current opacity-30" />
              </div>

              <button
                type="button"
                onClick={() => { setShowEmailForm(true); setError(''); }}
                className="btn-login flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[#0d0d0d] text-[15px] font-bold"
              >
                <MailIcon /> Continuar com email
              </button>

              <p className="text-center text-[12px] text-slate-500">
                Ainda não tem conta?{' '}
                <button type="button" onClick={() => { setShowEmailForm(true); setMode('register'); setError(''); }} className="t-accent font-semibold">
                  Registar
                </button>
              </p>
            </div>
          )}

          <p className="t-muted mt-8 text-[10px] font-medium uppercase tracking-[0.28em]">
            Gestão de contribuições coletivas
          </p>
          <p className="t-muted mt-3 text-[10px]">
            ABOTA Digital · A configurar · São Tomé e Príncipe · NIF/ID: A configurar
          </p>
          <div className="t-muted mt-4 grid grid-cols-2 gap-4 text-[11px]">
            <Link to={APP_ROUTES.terms} className="hover:underline">Termos de uso</Link>
            <Link to={APP_ROUTES.privacy} className="hover:underline">Privacidade</Link>
            <Link to={APP_ROUTES.cookies} className="hover:underline">Cookies</Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event('abota-open-cookie-settings'))} className="text-left hover:underline">Preferências de cookies</button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Field({ icon, type = 'text', value, onChange, placeholder, autoComplete, className = '' }) {
  return (
    <label className={`field flex h-[54px] w-full items-center gap-4 rounded-[20px] px-5 ${className}`}>
      {icon}
      <input
        type={type}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="h-full w-full text-[14px] font-medium"
        required
      />
    </label>
  );
}