import { ShieldAlert } from 'lucide-react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PinLock } from './components/PinLock';
import { StoreProvider, useStore } from './lib/store';
import type { DeskScope } from './lib/types';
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

function NoAccess() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mb-4">
        <ShieldAlert size={26} />
      </div>
      <h2 className="font-display font-extrabold text-ink-900 text-lg">Desk access restricted</h2>
      <p className="text-sm text-slate-500 mt-1 max-w-sm">
        Your executive desk does not have authorization for this module. Please sign in with a desk that holds the
        required scope, or contact Sir Hammad (Director & Principal).
      </p>
    </div>
  );
}

function Guarded({ scope, children }: { scope: DeskScope; children: React.ReactNode }) {
  const { can } = useStore();
  return can(scope) ? <>{children}</> : <NoAccess />;
}

function Portal() {
  const { desk } = useStore();
  if (!desk) return <PinLock />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Guarded scope="dashboard"><Dashboard /></Guarded>} />
        <Route path="/admissions" element={<Guarded scope="admissions"><Admissions /></Guarded>} />
        <Route path="/students" element={<Guarded scope="students"><Students /></Guarded>} />
        <Route path="/finance" element={<Guarded scope="finance"><Finance /></Guarded>} />
        <Route path="/attendance" element={<Guarded scope="attendance"><Attendance /></Guarded>} />
        <Route path="/examinations" element={<Guarded scope="examinations"><Examinations /></Guarded>} />
        <Route path="/diary" element={<Guarded scope="diary"><Diary /></Guarded>} />
        <Route path="/expenses" element={<Guarded scope="expenses"><Expenses /></Guarded>} />
        <Route path="/payroll" element={<Guarded scope="payroll"><Payroll /></Guarded>} />
        <Route path="/settings" element={<Guarded scope="settings"><Settings /></Guarded>} />
        <Route path="*" element={<Guarded scope="dashboard"><Dashboard /></Guarded>} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/verify/:kind/:id" element={<Verify />} />
          <Route path="/*" element={<Portal />} />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
