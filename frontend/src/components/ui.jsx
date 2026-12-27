// Componentes de UI reutilizáveis (estados consistentes em toda a app)

// Loader (3 círculos giratórios)
// From Uiverse.io by Cobp - https://uiverse.io/Cobp/nice-bullfrog-68
// MIT License, Copyright (c) Cobp (Fabio Cobb)
export function Loader({ text = 'Loading...' }) {
  return (
    <div className="abota-loader">
      <div className="abota-loader-inner abota-loader-one" />
      <div className="abota-loader-inner abota-loader-two" />
      <div className="abota-loader-inner abota-loader-three" />
      <span className="abota-loader-text">{text}</span>
    </div>
  );
}

export function Loading({ text = 'A carregar...' }) {
  return (
    <div className="flex items-center justify-center py-10">
      <Loader text={text} />
    </div>
  );
}

export function EmptyState({ text = 'Sem dados para mostrar.' }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-400">{text}</div>
  );
}

export function ErrorBanner({ children }) {
  if (!children) return null;
  return <div className="bg-red-50 text-red-700 text-sm rounded p-3">{children}</div>;
}

export function SuccessBanner({ children }) {
  if (!children) return null;
  return <div className="bg-emerald-50 text-emerald-700 text-sm rounded p-3">{children}</div>;
}

export function Card({ children, className = '' }) {
  return <div className={`glass rounded-lg ${className}`}>{children}</div>;
}

export function Badge({ children, color = 'bg-brand-200 text-slate-600' }) {
  return <span className={`px-2 py-1 rounded text-xs ${color}`}>{children}</span>;
}

export function Button({ children, onClick, variant = 'primary', type = 'button', className = '', disabled = false }) {
  const variants = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700 shadow-lg shadow-brand-600/25',
    secondary: 'glass-float text-slate-700 hover:bg-white/70',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-600/25',
    danger: 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-600/25'
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`text-sm px-4 py-2 rounded transition disabled:opacity-50 ${variants[variant] || variants.primary} ${className}`}
    >
      {children}
    </button>
  );
}

// Avatar com iniciais (cor determinística baseada no nome)
const AVATAR_COLORS = ['bg-brand-600', 'bg-emerald-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-cyan-600'];
export function Avatar({ name = '?', size = 36 }) {
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const hash = (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const color = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  return (
    <div
      className={`flex items-center justify-center rounded-full text-white font-semibold shrink-0 ${color}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {initials}
    </div>
  );
}
