import {
  BookOpenText, Banknote, GraduationCap, LayoutDashboard, LogOut, MessageCircle,
  Phone, ReceiptText, ScanLine, Settings2, UserPlus, Users, Wallet,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useStore } from '../lib/store';
import type { DeskScope } from '../lib/types';
import { CAMPUS, formatTime12, shiftProgress, waLink } from '../lib/utils';
import { Avatar } from './ui';

interface NavItem { to: string; label: string; icon: ReactNode; scope: DeskScope; end?: boolean }

const NAV: NavItem[] = [
  { to: '/', label: 'Executive Dashboard', icon: <LayoutDashboard size={17} />, scope: 'dashboard', end: true },
  { to: '/admissions', label: 'Admissions Pipeline', icon: <UserPlus size={17} />, scope: 'admissions' },
  { to: '/students', label: 'Student Directory', icon: <Users size={17} />, scope: 'students' },
  { to: '/finance', label: 'Fees & Cashier', icon: <Wallet size={17} />, scope: 'finance' },
  { to: '/attendance', label: 'Gate Attendance', icon: <ScanLine size={17} />, scope: 'attendance' },
  { to: '/examinations', label: 'Examinations & Grading', icon: <GraduationCap size={17} />, scope: 'examinations' },
  { to: '/diary', label: 'Homework & Syllabus', icon: <BookOpenText size={17} />, scope: 'diary' },
  { to: '/expenses', label: 'Expense Journal', icon: <ReceiptText size={17} />, scope: 'expenses' },
  { to: '/payroll', label: 'Faculty Payroll', icon: <Banknote size={17} />, scope: 'payroll' },
  { to: '/settings', label: 'Admin & Desk Control', icon: <Settings2 size={17} />, scope: 'settings' },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'Executive Dashboard',
  '/admissions': 'Admissions Pipeline',
  '/students': 'Student Master Directory',
  '/finance': 'Fees & Cashier Terminal',
  '/attendance': 'Gate QR & Biometric Scanner',
  '/examinations': 'Examinations & Grading',
  '/diary': 'Homework & Syllabus Hub',
  '/expenses': 'Campus Expense Journal',
  '/payroll': 'Faculty Payroll Desk',
  '/settings': 'Admin & Desk Control',
};

function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const shift = shiftProgress(now);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const live = shift.state === 'Shift Live';
  return (
    <div className="hidden lg:flex items-center gap-3">
      <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
        <span className={`w-2 h-2 rounded-full ${live ? 'bg-emerald-500 pulse-ring' : shift.state === 'Before Shift' ? 'bg-amber-400' : 'bg-slate-400'}`} />
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-none">Evening Shift {CAMPUS.shift.label}</div>
          <div className="text-xs font-bold text-ink-900 leading-tight">
            {shift.state}{live ? ` • ${Math.round(shift.remainingMin)} min left` : ''}
          </div>
        </div>
        <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden ml-1">
          <div className="h-full bg-royal-500 rounded-full transition-all" style={{ width: `${shift.pct}%` }} />
        </div>
      </div>
      <div className="font-mono text-sm font-semibold text-ink-900 bg-white border border-slate-200 rounded-xl px-3 py-2 tabular-nums">
        {formatTime12(`${hh}:${mm}`)}<span className="text-slate-400">:{ss}</span>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { desk, logout, can, state, toasts, dismissToast } = useStore();
  const location = useLocation();
  const title = PAGE_TITLES[location.pathname] ?? 'Talented Coaching Academy';
  const syncLive = state.sync.status === 'Live';

  return (
    <div className="min-h-screen flex bg-mist">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-ink-900 text-slate-300 shrink-0 sticky top-0 h-screen dark-scroll">
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-royal-500 to-royal-600 flex items-center justify-center font-display font-extrabold text-white text-sm shadow-lg shadow-royal-500/30">
              TCA
            </div>
            <div>
              <div className="font-display font-bold text-white leading-tight text-sm">Talented Coaching</div>
              <div className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">Master System</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5 dark-scroll">
          {NAV.filter((n) => can(n.scope)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                  isActive ? 'bg-royal-500 text-white shadow-md shadow-royal-500/25' : 'hover:bg-white/5 hover:text-white text-slate-400'
                }`
              }
            >
              {n.icon}
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2 text-[11px]">
            <span className={`w-2 h-2 rounded-full ${syncLive ? 'bg-emerald-400 pulse-ring' : 'bg-amber-400'}`} />
            <span className="text-slate-400">
              Firebase {syncLive ? 'sync live' : 'sync paused'}
              {state.sync.pending > 0 && syncLive ? ` • ${state.sync.pending} queued` : ''}
            </span>
          </div>
          {desk && (
            <div className="flex items-center gap-2.5">
              <Avatar name={desk.name} tone={desk.id === 'desk-hammad' ? 0 : desk.id === 'desk-fawad' ? 1 : 2} size={36} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">{desk.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{desk.title}</div>
              </div>
              <button onClick={logout} className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition" title="Lock portal">
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur border-b border-slate-200 px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display font-bold text-ink-900 text-base md:text-lg leading-tight truncate">{title}</h1>
            <p className="text-[11px] text-slate-500 truncate">{CAMPUS.campusName}, {CAMPUS.address}</p>
          </div>
          <div className="flex items-center gap-2">
            <LiveClock />
            <a
              href={waLink(`Assalam-o-Alaikum! I need assistance from the ${CAMPUS.name} front desk.`)}
              target="_blank" rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition shadow-sm shadow-emerald-500/30"
            >
              <MessageCircle size={14} /> WhatsApp
            </a>
            <a
              href={`tel:${CAMPUS.helplineRaw}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-ink-900 text-xs font-bold transition"
            >
              <Phone size={14} className="text-royal-500" /> {CAMPUS.helpline}
            </a>
          </div>
        </header>

        {/* Mobile nav */}
        <div className="md:hidden overflow-x-auto bg-ink-900 px-2 py-2 flex gap-1 no-print">
          {NAV.filter((n) => can(n.scope)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold ${isActive ? 'bg-royal-500 text-white' : 'text-slate-400'}`
              }
            >
              {n.icon}
              {n.label}
            </NavLink>
          ))}
        </div>

        <main className="flex-1 p-4 md:p-6">{children}</main>

        <footer className="px-6 py-4 text-[11px] text-slate-400 border-t border-slate-200 flex flex-wrap gap-x-4 gap-y-1 justify-between">
          <span>© {new Date().getFullYear()} {CAMPUS.name} • {CAMPUS.address}</span>
          <span>Helpline & WhatsApp: {CAMPUS.helpline} • Session {CAMPUS.session}</span>
        </footer>
      </div>

      {/* Toasts */}
      <div className="fixed bottom-5 right-5 z-[80] space-y-2 w-80 max-w-[calc(100vw-2rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white flex items-start gap-2 animate-[tca-shake_0s] ${
              t.tone === 'success' ? 'bg-emerald-600' : t.tone === 'error' ? 'bg-rose-600' : 'bg-ink-900'
            }`}
          >
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss">
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
