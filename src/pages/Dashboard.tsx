import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowRight, BookOpenText, CalendarCheck, GraduationCap,
  MessageCircle, ReceiptText, ScanLine, TrendingUp, UserPlus, Users, Wallet,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Card, ProgressBar, SectionTitle } from '../components/ui';
import { useStore } from '../lib/store';
import { CAMPUS, compactPKR, formatPKR, isoDate, isoShift, prettyDate, shiftProgress } from '../lib/utils';

function KpiCard({ icon, label, value, sub, tone, delay }: { icon: React.ReactNode; label: string; value: string; sub: React.ReactNode; tone: string; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.35 }}>
      <Card className="p-4 h-full">
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md" style={{ background: tone }}>{icon}</div>
        </div>
        <div className="mt-3 text-2xl font-display font-extrabold text-ink-900 tabular-nums leading-none">{value}</div>
        <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mt-1.5">{label}</div>
        <div className="text-[11px] text-slate-500 mt-1">{sub}</div>
      </Card>
    </motion.div>
  );
}

export function Dashboard() {
  const { state, can } = useStore();
  const navigate = useNavigate();
  const today = isoDate();

  const activeStudents = state.students.filter((s) => s.status === 'Active');
  const todayPayments = state.payments.filter((p) => p.date === today);
  const todayCollection = todayPayments.reduce((s, p) => s + p.amount, 0);

  const todayScans = state.scans.filter((s) => s.date === today);
  const presentIds = new Set(todayScans.filter((s) => s.result === 'Valid Entry' || s.result === 'Late Entry').map((s) => s.studentId));
  const attendancePct = activeStudents.length ? Math.round((presentIds.size / activeStudents.length) * 100) : 0;

  const defaulters = state.students.filter((s) => s.status === 'Active' && s.outstanding > 0);
  const defaulterTotal = defaulters.reduce((s, x) => s + x.outstanding, 0);

  const shift = shiftProgress();

  const englishCount = activeStudents.filter((s) => s.branch === 'english').length;
  const coachingCount = activeStudents.length - englishCount;
  const englishPct = activeStudents.length ? Math.round((englishCount / activeStudents.length) * 100) : 0;

  // Last 7 days collections
  const days = Array.from({ length: 7 }, (_, i) => isoShift(i - 6));
  const dailyTotals = days.map((d) => ({
    date: d,
    total: state.payments.filter((p) => p.date === d).reduce((s, p) => s + p.amount, 0),
  }));
  const maxDaily = Math.max(...dailyTotals.map((d) => d.total), 1);

  const actions = [
    { label: 'New Admission', icon: <UserPlus size={17} />, to: '/admissions', scope: 'admissions' as const, tone: 'bg-royal-500' },
    { label: 'Collect Fee', icon: <Wallet size={17} />, to: '/finance', scope: 'finance' as const, tone: 'bg-emerald-500' },
    { label: 'Gate Scan', icon: <ScanLine size={17} />, to: '/attendance', scope: 'attendance' as const, tone: 'bg-sky-500' },
    { label: 'Publish Results', icon: <GraduationCap size={17} />, to: '/examinations', scope: 'examinations' as const, tone: 'bg-violet-500' },
    { label: 'Broadcast Homework', icon: <BookOpenText size={17} />, to: '/diary', scope: 'diary' as const, tone: 'bg-amber-500' },
    { label: 'Log Expense', icon: <ReceiptText size={17} />, to: '/expenses', scope: 'expenses' as const, tone: 'bg-rose-500' },
  ].filter((a) => can(a.scope));

  return (
    <div className="space-y-5">
      {/* Shift banner */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-gradient-to-r from-ink-900 via-royal-700 to-royal-500 text-white p-5 md:p-6 relative overflow-hidden">
        <div className="absolute inset-0 grid-paper opacity-20" />
        <div className="relative flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-royal-200">Active Shift Tracker</div>
            <div className="font-display text-xl md:text-2xl font-extrabold mt-1">
              Evening Shift — {CAMPUS.shift.label}
            </div>
            <div className="text-royal-100 text-xs mt-1">
              {shift.state === 'Shift Live'
                ? `Shift is live • ${shift.remainingMin} minutes remaining • ${presentIds.size} students scanned in`
                : shift.state === 'Before Shift'
                  ? `Opens in ${Math.floor(shift.remainingMin / 60)}h ${shift.remainingMin % 60}m • gate scanner armed`
                  : 'Shift closed • gate scanner in standby • reports archived'}
            </div>
          </div>
          <div className="w-full md:w-72">
            <div className="flex justify-between text-[11px] font-bold text-royal-100 mb-1.5">
              <span>02:00 PM</span><span>{shift.pct}%</span><span>08:00 PM</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-sky-300 to-white" initial={{ width: 0 }} animate={{ width: `${shift.pct}%` }} transition={{ duration: 1 }} />
            </div>
          </div>
        </div>
      </motion.div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard delay={0} icon={<Users size={18} />} label="Active Students" value={String(activeStudents.length)} tone="#2563EB"
          sub={<>{englishCount} English Academy • {coachingCount} Coaching</>} />
        <KpiCard delay={0.06} icon={<Wallet size={18} />} label="Today's Collections" value={formatPKR(todayCollection)} tone="#059669"
          sub={<>{todayPayments.length} receipts issued today</>} />
        <KpiCard delay={0.12} icon={<CalendarCheck size={18} />} label="Gate Attendance" value={`${attendancePct}%`} tone="#0EA5E9"
          sub={<>{presentIds.size} of {activeStudents.length} students present</>} />
        <KpiCard delay={0.18} icon={<AlertTriangle size={18} />} label="Fee Defaulters" value={String(defaulters.length)} tone="#DC2626"
          sub={<>{formatPKR(defaulterTotal)} outstanding dues</>} />
      </div>

      {/* Quick actions */}
      <Card className="p-4">
        <SectionTitle icon={<TrendingUp size={17} />} title="Quick Actions" sub="One-tap shortcuts for the front desk and executive desks" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={() => navigate(a.to)}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 hover:border-royal-300 hover:shadow-lg hover:shadow-royal-500/10 hover:-translate-y-0.5 transition-all"
            >
              <span className={`w-10 h-10 rounded-xl ${a.tone} text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-transform`}>{a.icon}</span>
              <span className="text-xs font-bold text-ink-900 text-center">{a.label}</span>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Collections chart */}
        <Card className="p-4 lg:col-span-2">
          <SectionTitle
            icon={<Wallet size={17} />}
            title="Collections — Last 7 Days"
            sub={`${formatPKR(dailyTotals.reduce((s, d) => s + d.total, 0))} collected this week`}
            right={<Link to="/finance" className="text-xs font-bold text-royal-600 hover:text-royal-700 inline-flex items-center gap-1">Cashier <ArrowRight size={12} /></Link>}
          />
          <div className="flex items-end gap-2 md:gap-3 h-44 pt-2">
            {dailyTotals.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                <div className="text-[10px] font-bold text-slate-500 opacity-0 group-hover:opacity-100 transition">{compactPKR(d.total)}</div>
                <motion.div
                  className={`w-full rounded-t-lg ${d.date === today ? 'bg-gradient-to-t from-royal-600 to-royal-400' : 'bg-royal-200 group-hover:bg-royal-300'} transition-colors`}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, (d.total / maxDaily) * 100)}%` }}
                  transition={{ duration: 0.6 }}
                />
                <div className="text-[10px] font-semibold text-slate-400">{prettyDate(d.date).slice(0, 6)}</div>
              </div>
            ))}
          </div>
        </Card>

        {/* Branch split */}
        <Card className="p-4">
          <SectionTitle icon={<GraduationCap size={17} />} title="Academic Branches" sub="Active enrolment split" />
          <div className="flex items-center gap-5">
            <div
              className="w-28 h-28 rounded-full shrink-0 relative"
              style={{ background: `conic-gradient(#2563EB 0% ${englishPct}%, #0F172A ${englishPct}% 100%)` }}
            >
              <div className="absolute inset-3 rounded-full bg-white flex flex-col items-center justify-center">
                <span className="font-display font-extrabold text-ink-900 text-lg leading-none">{activeStudents.length}</span>
                <span className="text-[9px] font-bold text-slate-400 uppercase">Active</span>
              </div>
            </div>
            <div className="space-y-2.5 flex-1">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-slate-600"><span className="w-2.5 h-2.5 rounded-sm bg-royal-500" />English Academy</span>
                <span className="font-bold text-ink-900">{englishCount}</span>
              </div>
              <ProgressBar pct={englishPct} />
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-slate-600"><span className="w-2.5 h-2.5 rounded-sm bg-ink-900" />Academic Coaching</span>
                <span className="font-bold text-ink-900">{coachingCount}</span>
              </div>
              <ProgressBar pct={100 - englishPct} color="#0F172A" />
            </div>
          </div>
          <div className="mt-4 rounded-xl bg-mist border border-slate-100 p-3 text-[11px] text-slate-500 leading-relaxed">
            Assessment: English 40% written / 30% speaking / 20% listening / 10% attendance. Coaching: board-style marks per subject.
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Defaulters */}
        <Card className="p-4">
          <SectionTitle
            icon={<AlertTriangle size={17} />}
            title="Top Fee Defaulters"
            sub={`${formatPKR(defaulterTotal)} recoverable`}
            right={<Link to="/finance" className="text-xs font-bold text-royal-600">Tracker</Link>}
          />
          <div className="space-y-2.5">
            {[...defaulters].sort((a, b) => b.outstanding - a.outstanding).slice(0, 5).map((s) => (
              <div key={s.id} className="flex items-center gap-2.5">
                <Avatar name={s.name} tone={s.tone} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-ink-900 truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{s.id}</div>
                </div>
                <Badge tone="red">{formatPKR(s.outstanding)}</Badge>
              </div>
            ))}
            {defaulters.length === 0 && <p className="text-xs text-slate-400">No defaulters. MashaAllah — all dues cleared.</p>}
          </div>
        </Card>

        {/* Activity */}
        <Card className="p-4">
          <SectionTitle icon={<TrendingUp size={17} />} title="Live Activity" sub="Cashier & admin audit trail" />
          <div className="space-y-3">
            {state.audit.slice(0, 6).map((a) => (
              <div key={a.id} className="flex gap-2.5">
                <div className="w-1.5 rounded-full bg-royal-200 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-ink-900">{a.action} <span className="text-slate-400 font-medium">— {a.actor}</span></div>
                  <div className="text-[11px] text-slate-500 truncate">{a.detail}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{a.time}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Today's diary */}
        <Card className="p-4">
          <SectionTitle
            icon={<BookOpenText size={17} />}
            title="Today's Syllabus Diary"
            sub="Published to the mobile feed"
            right={<Link to="/diary" className="text-xs font-bold text-royal-600">Hub</Link>}
          />
          <div className="space-y-2.5">
            {state.diary.filter((d) => d.date === today).slice(0, 4).map((d) => (
              <div key={d.id} className="rounded-xl border border-slate-100 bg-mist p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink-900 truncate">{d.className}</span>
                  <Badge tone={d.status === 'Published' ? 'green' : d.status === 'Draft' ? 'slate' : 'amber'}>{d.status}</Badge>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{d.topic}</p>
                <div className="text-[10px] text-slate-400 mt-1">{d.teacher} • {d.mobileViews} mobile views</div>
              </div>
            ))}
            {state.diary.filter((d) => d.date === today).length === 0 && (
              <p className="text-xs text-slate-400">No diary entries yet today.</p>
            )}
          </div>
          <a
            href={`https://wa.me/${CAMPUS.whatsapp}`}
            target="_blank" rel="noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition"
          >
            <MessageCircle size={13} /> Official WhatsApp: {CAMPUS.helpline}
          </a>
        </Card>
      </div>
    </div>
  );
}
