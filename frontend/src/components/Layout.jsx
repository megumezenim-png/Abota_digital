import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGroup } from '../context/GroupContext';
import { APP_ROUTES } from '../constants/routes';
import logo from '../assets/logo.png';
import { Home, Users, CalendarDays, CreditCard, User, Settings, Moon, Sun, Crown } from 'lucide-react';
import { Avatar } from './ui';

const navItems = [
	{ to: APP_ROUTES.home, label: 'Início', icon: Home, end: true },
	{ to: APP_ROUTES.members, label: 'Membros', icon: Users },
	{ to: APP_ROUTES.calendar, label: 'Calendário', icon: CalendarDays },
	{ to: APP_ROUTES.payments, label: 'Pagamentos', icon: CreditCard },
	{ to: APP_ROUTES.plans, label: 'Planos', icon: Crown },
	{ to: APP_ROUTES.profile, label: 'Perfil', icon: User },
	{ to: APP_ROUTES.administration, label: 'Administração', icon: Settings }
];

export default function Layout() {
	const { user, logout } = useAuth();
	const { groups, selectedGroup, selectGroup } = useGroup();
	const navigate = useNavigate();

	const [dark, setDark] = useState(() => localStorage.getItem('abota_theme') === 'dark');
	useEffect(() => {
		document.documentElement.classList.toggle('dark', dark);
		localStorage.setItem('abota_theme', dark ? 'dark' : 'light');
	}, [dark]);

	const handleLogout = () => {
		logout();
		navigate(APP_ROUTES.login);
	};

	return (
		<div className="min-h-screen flex relative">
			<aside className="w-64 text-white flex flex-col glass-sidebar">
				<div className="p-5 flex items-center gap-3 border-b border-white/10">
					<img src={logo} alt="ABOTA Digital" className="h-11 w-11 rounded-xl bg-white/10 p-1 object-contain" />
					<div>
						<h1 className="text-lg font-bold leading-tight">ABOTA Digital</h1>
						<p className="text-[11px] text-white/60">Gestão de contribuições</p>
					</div>
				</div>
				<nav className="flex-1 py-4">
					{navItems.map((item) => (
						<NavLink
							key={item.to}
							to={item.to}
							end={item.end}
							className={({ isActive }) =>
								`flex items-center gap-3 px-5 py-3 text-sm transition ${
									isActive ? 'bg-accent-500/20 text-white font-semibold' : 'text-white/75 hover:bg-white/10 hover:text-white'
								}`
							}
						>
							<span className="shrink-0"><item.icon size={18} /></span>
							{item.label}
						</NavLink>
					))}
				</nav>
				<div className="p-4 border-t border-white/10">
					<div className="flex items-center gap-3 mb-3">
						{user?.avatar_data ? (
							<img src={user.avatar_data} alt={user.full_name} className="h-10 w-10 rounded-full object-cover shrink-0" />
						) : (
							<Avatar name={user?.full_name} size={40} />
						)}
						<div>
							<p className="text-sm font-medium">{user?.full_name}</p>
							<p className="text-xs text-white/60 capitalize">
								{user?.role === 'admin' ? 'Administrador' : 'Participante'}
							</p>
						</div>
					</div>
					<button
						onClick={handleLogout}
						className="mt-3 w-full text-sm bg-white/15 hover:bg-white/25 rounded-xl px-3 py-2 transition"
					>
						Sair
					</button>
				</div>
			</aside>
			<div className="flex-1 flex flex-col min-w-0">
				<header className="glass-strong px-6 py-3 flex items-center justify-between border-b border-black/10">
					<div className="flex items-center gap-2">
						<span className="text-sm text-slate-500">Grupo:</span>
						<select
							value={selectedGroup?.id || ''}
							onChange={(e) => {
								const g = groups.find((x) => String(x.id) === e.target.value);
								selectGroup(g || null);
							}}
							className="border rounded-lg px-3 py-1.5 text-sm bg-white"
						>
							{groups.length === 0 && <option value="">Sem grupos</option>}
							{groups.map((g) => (
								<option key={g.id} value={g.id}>
									{g.name}
								</option>
							))}
						</select>
					</div>
					<div className="flex items-center gap-3">
						{user?.avatar_data ? (
							<img src={user.avatar_data} alt={user.full_name} className="h-8 w-8 rounded-full object-cover shrink-0" />
						) : (
							<Avatar name={user?.full_name} size={32} />
						)}
						<span className="text-xs text-slate-400">{user?.full_name}</span>
						<button onClick={() => setDark(!dark)} aria-label="Alternar tema" className="p-2 rounded-lg hover:bg-brand-50 text-slate-500">
							{dark ? <Sun size={18} /> : <Moon size={18} />}
						</button>
					</div>
				</header>
				<main className="flex-1 p-6 overflow-auto">
					<Outlet />
				</main>
				<footer className="border-t border-black/10 px-6 py-4 text-xs text-slate-500">
					<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
						<div className="flex flex-wrap gap-x-4 gap-y-2">
							<Link to={APP_ROUTES.privacy} className="underline">Privacidade</Link>
							<Link to={APP_ROUTES.terms} className="underline">Termos de uso</Link>
							<Link to={APP_ROUTES.cookies} className="underline">Cookies</Link>
							<Link to={APP_ROUTES.mydata} className="underline">Meus dados</Link>
							<button type="button" onClick={() => window.dispatchEvent(new Event('abota-open-cookie-settings'))} className="underline">Preferências de cookies</button>
						</div>
					</div>
				</footer>
			</div>
		</div>
	);
}


