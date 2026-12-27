import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import logo from "./assets/logo.png";
import "./login.css";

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

const EyeIcon = ({ off }: { off: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

const MoonIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
  </svg>
);

const SunIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

const GoogleIcon = () => (
  <svg width="28" height="28" viewBox="0 0 48 48">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

const DiscordIcon = () => (
  <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px]" style={{ background: "#5865F2" }}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .079.009c.12.1.245.199.372.293a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.04.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .031-.055c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.028zM8.02 15.331c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.419 0 1.333-.956 2.419-2.157 2.419zm7.975 0c-1.183 0-2.157-1.086-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.419 0 1.333-.946 2.419-2.157 2.419z" />
    </svg>
  </span>
);

const FacebookIcon = () => (
  <svg width="34" height="34" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="12" fill="#1877F2" />
    <path fill="#fff" d="M16.67 15.47 17.2 12h-3.33V9.75c0-.95.47-1.88 1.96-1.88h1.52V4.92s-1.38-.23-2.69-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.05v8.38a12.1 12.1 0 0 0 3.74 0v-8.38h2.8z" />
  </svg>
);

/* ---------- Peças menores ---------- */

function SocialButton({ label, children }: { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="neo neo-sm flex h-[62px] w-[62px] items-center justify-center rounded-[20px]"
    >
      {children}
    </button>
  );
}

function Decoration() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="deco-ring absolute -left-[120px] -top-[130px] h-[290px] w-[290px] rounded-full" />
      <div className="deco-disc absolute -left-[128px] -top-[140px] h-[270px] w-[270px] rounded-full" />
      <div className="deco-blue absolute -right-[46px] top-[140px] h-[112px] w-[112px] rounded-full" />
      <div className="deco-ring absolute -bottom-[96px] -right-[96px] h-[250px] w-[250px] rounded-full" />
      <div className="deco-disc absolute -bottom-[104px] -right-[84px] h-[245px] w-[245px] rounded-full" />
      <div className="deco-ring absolute -bottom-[46px] -left-[44px] h-[110px] w-[110px] rounded-full" />
      <div className="deco-disc absolute -bottom-[52px] -left-[48px] h-[104px] w-[104px] rounded-full" />
    </div>
  );
}

/* ---------- Página ---------- */

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [dark, setDark] = useState(false);

  // Tema: lê preferência salva ou a do sistema
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("theme");
    } catch {
      /* ignora */
    }
    const isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
  }, []);

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    setDark(!dark);
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* ignora */
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    // TODO: ligar ao seu backend
    console.log({ user: data.get("user"), password: data.get("password"), remember });
  };

  return (
    <main className="login-app relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col items-center justify-center overflow-hidden px-12 py-10 font-sans md:my-6 md:min-h-[820px] md:rounded-[44px]">
      <Decoration />

      {/* Alternar tema */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Alternar tema"
        className="neo neo-sm t-text absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-[14px]"
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </button>

      <div className="relative z-10 flex w-full flex-col items-center">
        {/* Logo (imagem enviada) */}
        <img
          src={logo}
          alt="Logo"
          width={230}
          height={221}
          className="-mb-4 -mt-4 h-auto w-[230px] select-none"
          draggable={false}
        />

        <h1 className="t-text mt-6 text-[32px] font-extrabold leading-none tracking-tight">Welcome Back</h1>
        <p className="t-muted mt-3 text-[13px] font-medium tracking-[0.3em]">Sign in to continue</p>

        <form onSubmit={handleSubmit} className="mt-8 w-full" noValidate>
          <label className="neo neo-field flex h-[54px] w-full items-center gap-4 rounded-[20px] px-5">
            <UserIcon />
            <input
              type="text"
              name="user"
              autoComplete="username"
              placeholder="Username or Email"
              className="h-full w-full text-[14px] font-medium"
            />
          </label>

          <label className="neo neo-field mt-4 flex h-[54px] w-full items-center gap-4 rounded-[20px] px-5">
            <LockIcon />
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Password"
              className="h-full w-full text-[14px] font-medium"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
              className="t-muted shrink-0"
            >
              <EyeIcon off={!showPassword} />
            </button>
          </label>

          <div className="mt-4 flex items-center justify-between">
            <label className="flex cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="sr-only"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
              />
              <span className="chk flex h-6 w-6 items-center justify-center rounded-lg">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </span>
              <span className="t-text text-[13px] font-medium">Remember Me</span>
            </label>
            <a href="#" className="t-accent text-[13px] font-semibold">
              Forgot Password?
            </a>
          </div>

          <button
            type="submit"
            className="btn-login mt-5 flex h-[54px] w-full items-center justify-center rounded-full px-2 text-[#0d0d0d]"
          >
            <span className="flex-1 pl-9 text-[17px] font-bold">Login</span>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20"
              style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,.3)" }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0d0d0d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </button>
        </form>

        {/* Divisor */}
        <div className="mt-6 flex w-full items-center gap-3">
          <span className="h-px flex-1 opacity-45" style={{ background: "var(--accent)" }} />
          <span className="t-muted text-[10px] font-semibold uppercase tracking-[0.3em]">or continue with</span>
          <span className="h-px flex-1 opacity-45" style={{ background: "var(--accent)" }} />
        </div>

        <div className="mt-5 flex items-center justify-center gap-5">
          <SocialButton label="Google"><GoogleIcon /></SocialButton>
          <SocialButton label="Discord"><DiscordIcon /></SocialButton>
          <SocialButton label="Facebook"><FacebookIcon /></SocialButton>
        </div>

        <p className="t-muted mt-8 text-[10px] font-medium uppercase tracking-[0.28em]">
          Play &bull; Compete &bull; Grow Together
        </p>
      </div>

      <div
        aria-hidden="true"
        className="t-muted absolute bottom-6 right-6 z-10 text-[8px] font-semibold uppercase leading-[1.6] tracking-[0.2em]"
      >
        More<br />Than<br />A Game
        <span className="mt-1 block h-px w-4" style={{ background: "var(--muted)" }} />
      </div>
    </main>
  );
}
