import { useEffect, useState, useMemo, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Banknote,
  BookOpenText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Phone,
  ReceiptText,
  RefreshCw,
  ScanLine,
  Settings2,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  Eye,
  CalendarOff
} from 'lucide-react';
import { useStore } from '../lib/store';
import type { DeskScope } from '../lib/types';
import { CAMPUS, formatTime12, shiftProgress, waLink } from '../lib/utils';
import { Avatar } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  scope: DeskScope;
  badgeCount?: number;
  end?: boolean;
}

const PAGE_TITLES: Record<string, string> = {
  '/': 'Executive Dashboard',
  '/admissions': 'Admissions Pipeline & Applications',
  '/students': 'Student & Faculty Master Directory',
  '/finance': 'Fees & Cashier POS Terminal',
  '/attendance': 'Gate QR Turnstile & Attendance',
  '/examinations': 'Examinations, Schedules & Grading',
  '/diary': 'Daily Homework & Syllabus Hub',
  '/expenses': 'Operational & Payroll Expense Journal',
  '/payroll': 'Faculty Onboarding & Payroll Desk',
  '/settings': 'Security & Terminal Control',
};

// ============================================================================
// LIVE SHIFT & SUNDAY CLOCK COMPONENT
// ============================================================================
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
  const isLive = shift.state === 'Shift Live';
  const isSunday = now.getDay() === 0;

  return (
    <div className="hidden lg:flex items-center gap-2.5">
      <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 shadow-xs">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            isSunday
              ? 'bg-rose-500'
              : isLive
              ? 'bg-emerald-500 animate-pulse'
              : shift.state === 'Before Shift'
              ? 'bg-amber-400'
              : 'bg-slate-400'
          }`}
        />
        <div>
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 leading-none">
            {isSunday ? 'Sunday Closed' : `Evening Shift (${CAMPUS.shift.label})`}
          </div>
          <div className="text-xs font-extrabold text-slate-900 leading-tight mt-0.5">
            {isSunday
              ? 'Academy Lockdown'
              : `${shift.state} ${isLive ? `• ${Math.round(shift.remainingMin)}m left` : ''}`}
          </div>
        </div>
        {!isSunday && (
          <div className="w-14 h-1.5 rounded-full bg-slate-200 overflow-hidden ml-1">
            <div
              className="h-full bg-royal-600 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, shift.pct))}%` }}
            />
          </div>
        )}
      </div>

      <div className="font-mono text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 tabular-nums shadow-xs">
        {formatTime12(`${hh}:${mm}`)}
        <span className="text-slate-400 font-normal">:{ss}</span>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION LAYOUT
// ============================================================================
export function Layout({ children }: { children: ReactNode }) {
  const { desk, logout, can, state, toasts, dismissToast, forceSyncNow } = useStore();
  const location = useLocation();
  const [isSyncing, setIsSyncing] = useState(false);

  const title = PAGE_TITLES[location.pathname] ?? 'Talented Coaching Academy';

  // Real-time ecosystem live counters
  const pendingAdmissionsCount = useMemo(() => {
    return (state.applications || []).filter((a) => !a.status || a.status === 'Pending').length;
  }, [state.applications]);

  const navItems: NavItem[] = useMemo(
    () => [
      { to: '/', label: 'Executive Dashboard', icon: <LayoutDashboard size={17} />, scope: 'dashboard', end: true },
      { to: '/admissions', label: 'Admissions Pipeline', icon: <UserPlus size={17} />, scope: 'admissions', badgeCount: pendingAdmissionsCount },
      { to: '/students', label: 'Students & Faculty', icon: <Users size={17} />, scope: 'students' },
      { to: '/finance', label: 'Fees & Cashier POS', icon: <Wallet size={17} />, scope: 'finance' },
      { to: '/attendance', label: 'Gate Turnstile QR', icon: <ScanLine size={17} />, scope: 'attendance' },
      { to: '/examinations', label: 'Exams & Schedules', icon: <GraduationCap size={17} />, scope: 'examinations' },
      { to: '/diary', label: 'Daily Diary & Syllabus', icon: <BookOpenText size={17} />, scope: 'diary' },
      { to: '/expenses', label: 'Expense Journal', icon: <ReceiptText size={17} />, scope: 'expenses' },
      { to: '/payroll', label: 'Faculty & Payroll', icon: <Banknote size={17} />, scope: 'payroll' },
      { to: '/settings', label: 'Security & Desks', icon: <Settings2 size={17} />, scope: 'settings' },
    ],
    [pendingAdmissionsCount]
  );

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await forceSyncNow();
    } finally {
      window.setTimeout(() => setIsSyncing(false), 600);
    }
  };

  const isSunday = new Date().getDay() === 0;

  return (
    <div className="min-h-screen flex bg-slate-100/60 font-sans selection:bg-royal-500 selection:text-white">
      {/* ------------------------------------------------------------------ */}
      {/* DESKTOP SIDEBAR (LIGHT THEME) */}
      {/* ------------------------------------------------------------------ */}
      <aside className="hidden md:flex flex-col w-64 bg-white text-slate-700 shrink-0 sticky top-0 h-screen border-r border-slate-200 z-40 select-none shadow-xs">
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-royal-600 flex items-center justify-center font-display font-black text-white text-base shadow-md shadow-royal-600/20">
              TCA
            </div>
            <div className="min-w-0">
              <div className="font-display font-black text-slate-900 leading-tight text-sm tracking-tight truncate">
                Talented Academy
              </div>
              <div className="text-[10px] text-royal-600 font-extrabold tracking-wider uppercase truncate flex items-center gap-1 mt-0.5">
                <Sparkles size={11} className="text-royal-500" /> Management Portal
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-3.5 px-3 space-y-1">
          {navItems.filter((n) => can(n.scope)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                  isActive
                    ? 'bg-royal-600 text-white shadow-sm shadow-royal-600/30'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className="shrink-0">{n.icon}</span>
                <span className="truncate">{n.label}</span>
              </div>
              {Boolean(n.badgeCount && n.badgeCount > 0) && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white shadow-xs shrink-0">
                  {n.badgeCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Bottom Status & Active User Desk */}
        <div className="px-4 py-4 border-t border-slate-100 bg-slate-50/50 space-y-3">
          {/* Firestore Status */}
          <div className="flex items-center justify-between text-[11px] px-1 font-semibold">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  state.sync.status === 'Live' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="text-slate-600">
                {state.sync.status === 'Live' ? 'Firestore Live' : 'Batch Syncing'}
              </span>
            </div>
            {state.sync.pendingCount > 0 && (
              <span className="font-mono text-[10px] font-bold text-royal-700 bg-royal-50 px-2 py-0.5 rounded-md border border-royal-200">
                {state.sync.pendingCount} in buffer
              </span>
            )}
          </div>

          {/* Logged-In Terminal Profile */}
          {desk && (
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-slate-200 shadow-xs">
              <Avatar name={desk.name} tone={1} size={34} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 truncate">{desk.name}</div>
                <div className="text-[10px] text-slate-500 truncate font-semibold">{desk.title}</div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="w-8 h-8 rounded-lg hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center text-slate-400 transition"
                title="Lock Terminal"
              >
                <LogOut size={15} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ------------------------------------------------------------------ */}
      {/* MAIN CONTENT AREA */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Read-Only / Sunday Warning Bar if applicable */}
        {state.isReadOnly && (
          <div className="bg-amber-500 text-white text-xs font-bold px-4 py-2 flex items-center justify-center gap-2 shadow-inner">
            {isSunday ? <CalendarOff size={15} /> : <Eye size={15} />}
            <span>
              {isSunday
                ? 'Sunday Academy Lockdown Active — All desks are in View-Only mode. Mutations are blocked.'
                : 'Terminal is currently in Read-Only Mode (Outside 02:00 PM – 08:00 PM shift). New writes are disabled.'}
            </span>
          </div>
        )}

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 md:px-6 py-3 flex items-center justify-between gap-3 shadow-2xs">
          <div className="min-w-0">
            <h1 className="font-display font-black text-slate-900 text-base md:text-lg leading-tight truncate">
              {title}
            </h1>
            <p className="text-[11px] text-slate-500 font-semibold truncate">
              {CAMPUS.campusName} • {CAMPUS.address}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <LiveClock />

            {/* Offline/Online Indicator */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
              {state.sync.networkOnline ? (
                <>
                  <Wifi size={13} className="text-emerald-600" />
                  <span className="hidden xl:inline">Online</span>
                </>
              ) : (
                <>
                  <WifiOff size={13} className="text-rose-500" />
                  <span className="text-rose-600">Offline</span>
                </>
              )}
            </div>

            {/* Instant Batch Sync Trigger */}
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              title="Commit pending batch to Firestore"
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 active:scale-95 text-slate-600 transition disabled:opacity-50"
            >
              <RefreshCw size={15} className={isSyncing ? 'animate-spin text-royal-600' : ''} />
            </button>

            {/* Helpline Links */}
            <a
              href={waLink(`Assalam-o-Alaikum! Requesting administrative assistance from ${CAMPUS.name} front desk.`)}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
            >
              <MessageCircle size={14} /> WhatsApp
            </a>
            <a
              href={`tel:${CAMPUS.helplineRaw}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold transition shadow-xs"
            >
              <Phone size={14} className="text-royal-600" /> {CAMPUS.helpline}
            </a>
          </div>
        </header>

        {/* Mobile Horizontal Navigation */}
        <div className="md:hidden overflow-x-auto bg-white px-2 py-2 flex gap-1.5 border-b border-slate-200 no-print scrollbar-none">
          {navItems.filter((n) => can(n.scope)).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  isActive ? 'bg-royal-600 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {n.icon}
              {n.label}
              {Boolean(n.badgeCount && n.badgeCount > 0) && (
                <span className="w-2 h-2 rounded-full bg-rose-500" />
              )}
            </NavLink>
          ))}
        </div>

        {/* Page Content Viewport */}
        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>

        {/* Institutional Footer */}
        <footer className="px-6 py-4 text-[11px] text-slate-500 font-medium border-t border-slate-200 bg-white/80 flex flex-wrap gap-x-4 gap-y-1 justify-between items-center">
          <span>© {new Date().getFullYear()} {CAMPUS.name} • {CAMPUS.address}</span>
          <span>Helpline & Official Desk WhatsApp: {CAMPUS.helpline} • Academic Session {CAMPUS.session}</span>
        </footer>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* SYSTEM TOAST NOTIFICATIONS */}
      {/* ------------------------------------------------------------------ */}
      <div className="fixed bottom-5 right-5 z-[100] space-y-2 w-84 max-w-[calc(100vw-2rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-2xl shadow-xl text-xs font-bold text-white flex items-center justify-between gap-3 transition-all ${
              t.tone === 'success'
                ? 'bg-emerald-600 shadow-emerald-600/20'
                : t.tone === 'error'
                ? 'bg-rose-600 shadow-rose-600/20'
                : 'bg-slate-900 shadow-slate-900/20'
            }`}
          >
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="opacity-75 hover:opacity-100 p-1 text-sm font-black"
              aria-label="Dismiss Notification"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}