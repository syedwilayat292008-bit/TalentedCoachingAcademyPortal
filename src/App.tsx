import { useEffect, useState, useMemo, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import {
  ShieldAlert,
  ArrowLeft,
  LogOut,
  Phone,
  CalendarOff,
  Eye,
  Lock,
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import { Layout } from './components/Layout';
import { PinLock } from './components/PinLock';
import { Button, Badge } from './components/ui';
import { StoreProvider, useStore } from './lib/store';
import type { DeskScope } from './lib/types';
import { CAMPUS, prettyDate } from './lib/utils';

// Page Views
import { Admissions } from './pages/Admissions';
import { Attendance } from './pages/Attendance';
import { Dashboard } from './pages/Dashboard';
import { Diary } from './pages/Diary';
import { Examinations } from './pages/Examinations';
import { Expenses } from './pages/Expenses';
import { Finance } from './pages/Finance';
import { Payroll } from './pages/Payroll';
import { Settings } from './pages/Settings';
import { Students } from './pages/Students';
import { Verify } from './pages/Verify';

// ============================================================================
// 1. SUNDAY ACADEMY LOCKDOWN VIEW-MODE BANNER
// ============================================================================
function SundayLockdownBanner() {
  const [isSunday, setIsSunday] = useState(new Date().getDay() === 0);
  const { state } = useStore();

  useEffect(() => {
    const timer = setInterval(() => {
      setIsSunday(new Date().getDay() === 0);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  if (!isSunday && !state.isReadOnly) return null;

  return (
    <div className="bg-amber-600 text-white px-4 py-2 text-xs font-bold shadow-md sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 border-b border-amber-700">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-lg bg-amber-700 flex items-center justify-center shrink-0">
          {isSunday ? <CalendarOff size={14} /> : <Eye size={14} />}
        </div>
        <div>
          <span className="uppercase tracking-wider font-extrabold text-[10px] bg-amber-800 px-1.5 py-0.5 rounded mr-1.5">
            {isSunday ? 'Sunday Academy Lockdown' : 'Read-Only Shift Lock'}
          </span>
          <span className="font-semibold">
            {isSunday
              ? 'Academy is closed today. View-Only Mode is enforced across all desks. New writes & mutations are disabled.'
              : 'Outside active shift hours (02:00 PM – 08:00 PM PKT). Terminal operating in View-Only Mode.'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 text-[11px] font-mono text-amber-100">
        <span>Resumes Monday @ 02:00 PM PKT</span>
      </div>
    </div>
  );
}

// ============================================================================
// 2. UNAUTHORIZED DESK ACCESS RESTRICTION SCREEN
// ============================================================================
function NoAccess() {
  const { desk, logout } = useStore();
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-3xl bg-rose-50 text-rose-600 flex items-center justify-center mb-5 border border-rose-100 shadow-sm">
        <ShieldAlert size={32} />
      </div>

      <h2 className="font-display font-extrabold text-ink-900 text-xl md:text-2xl tracking-tight">
        Desk Module Access Restricted
      </h2>

      <p className="text-sm text-slate-500 mt-2 max-w-md leading-relaxed">
        Your current terminal session (<span className="font-bold text-ink-900">{desk?.name || 'Staff Desk'}</span>) is not authorized for this departmental module.
      </p>

      <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 max-w-md space-y-1">
        <div className="font-bold text-slate-800 flex items-center justify-center gap-1.5">
          <Lock size={13} className="text-royal-600" /> Insufficient Desk Scope
        </div>
        <p className="text-[11px] text-slate-500">
          To obtain scope authorization, please consult <b>Sir Hammad (Director & Principal)</b>.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
        <Button variant="white" onClick={() => navigate('/')}>
          <ArrowLeft size={14} /> Back to Dashboard
        </Button>
        <Button variant="danger" onClick={logout}>
          <LogOut size={14} /> Switch Terminal Desk
        </Button>
      </div>

      <div className="mt-8 text-xs text-slate-400 flex items-center gap-1.5 font-medium">
        <Phone size={13} className="text-royal-500" /> Official Desk Helpline: {CAMPUS.helpline}
      </div>
    </div>
  );
}

// ============================================================================
// 3. SCOPE-GUARDED ROUTE WRAPPER
// ============================================================================
function Guarded({ scope, children }: { scope: DeskScope; children: ReactNode }) {
  const { can } = useStore();
  return can(scope) ? <>{children}</> : <NoAccess />;
}

// ============================================================================
// 4. AUTHENTICATED PORTAL ROUTER
// ============================================================================
function Portal() {
  const { desk, state } = useStore();

  // If no terminal desk session is unlocked, present the 6-digit PIN pad
  if (!desk) {
    return <PinLock />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-100/60">
      {/* Dynamic Sunday View Mode Notification Bar */}
      <SundayLockdownBanner />

      <Layout>
        <Routes>
          <Route
            path="/"
            element={
              <Guarded scope="dashboard">
                <Dashboard />
              </Guarded>
            }
          />
          <Route
            path="/admissions"
            element={
              <Guarded scope="admissions">
                <Admissions />
              </Guarded>
            }
          />
          <Route
            path="/students"
            element={
              <Guarded scope="students">
                <Students />
              </Guarded>
            }
          />
          <Route
            path="/finance"
            element={
              <Guarded scope="finance">
                <Finance />
              </Guarded>
            }
          />
          <Route
            path="/attendance"
            element={
              <Guarded scope="attendance">
                <Attendance />
              </Guarded>
            }
          />
          <Route
            path="/examinations"
            element={
              <Guarded scope="examinations">
                <Examinations />
              </Guarded>
            }
          />
          <Route
            path="/diary"
            element={
              <Guarded scope="diary">
                <Diary />
              </Guarded>
            }
          />
          <Route
            path="/expenses"
            element={
              <Guarded scope="expenses">
                <Expenses />
              </Guarded>
            }
          />
          <Route
            path="/payroll"
            element={
              <Guarded scope="payroll">
                <Payroll />
              </Guarded>
            }
          />
          <Route
            path="/settings"
            element={
              <Guarded scope="settings">
                <Settings />
              </Guarded>
            }
          />
          {/* Fallback to Dashboard */}
          <Route
            path="*"
            element={
              <Guarded scope="dashboard">
                <Dashboard />
              </Guarded>
            }
          />
        </Routes>
      </Layout>
    </div>
  );
}

// ============================================================================
// 5. ROOT APPLICATION COMPONENT
// ============================================================================
export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Verification Route for external QR Scanners (24/7 Access) */}
          <Route path="/verify/:kind/:id" element={<Verify />} />

          {/* Master Management Portal (Locked behind 6-Digit Token & Shift Control) */}
          <Route path="/*" element={<Portal />} />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}