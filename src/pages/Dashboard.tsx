import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenText,
  CalendarCheck,
  GraduationCap,
  MessageCircle,
  ReceiptText,
  ScanLine,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Globe,
  RefreshCw,
  Smartphone
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Badge, Button, Card, ProgressBar, SectionTitle } from '../components/ui';
import { useStore } from '../lib/store';
import {
  CAMPUS,
  compactPKR,
  formatPKR,
  isoDate,
  isoShift,
  prettyDate,
  shiftProgress,
  studentWaMessage,
  cleanPkPhone
} from '../lib/utils';

function KpiCard({
  icon,
  label,
  value,
  sub,
  tone,
  delay,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: React.ReactNode;
  tone: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
    >
      <Card className="p-4 h-full border border-slate-200 shadow-xs hover:shadow-md transition">
        <div className="flex items-start justify-between">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-xs"
            style={{ background: tone }}
          >
            {icon}
          </div>
        </div>
        <div className="mt-3 text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
          {value}
        </div>
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mt-2">
          {label}
        </div>
        <div className="text-[11px] text-slate-500 mt-1 font-semibold">{sub}</div>
      </Card>
    </motion.div>
  );
}

export function Dashboard() {
  const { state, can, forceSyncNow } = useStore();
  const navigate = useNavigate();
  const today = isoDate();

  // Safe Student Resolvers
  const getStudentName = (s: any) => s.fullName || s.name || 'Unknown Student';
  const getStudentId = (s: any) => s.grNumber || s.id || 'N/A';
  const getStudentDues = (s: any) => s.balanceDue ?? s.outstanding ?? 0;

  // 1. Active Students computation (case-insensitive with fallback)
  const activeStudents = useMemo(
    () => (state.students || []).filter((s) => {
      const raw = (s.status || 'Active').toLowerCase();
      return raw === 'active';
    }),
    [state.students]
  );

  // 2. Pending Online Admissions
  const pendingOnlineApps = useMemo(
    () => (state.applications || []).filter((a) => !a.status || a.status.toLowerCase() === 'pending'),
    [state.applications]
  );

  // 3. Payments / Fees Unified Resolver (supports both ISO date strings & legacy date keys)
  const allPayments = useMemo(
    () => state.payments || (state as any).fees || [],
    [state.payments, (state as any).fees]
  );

  const todayPayments = useMemo(
    () => allPayments.filter((p: any) => {
      const dateStr = p.paymentDate || p.date || '';
      return dateStr.startsWith(today);
    }),
    [allPayments, today]
  );

  const todayCollection = useMemo(
    () => todayPayments.reduce((s: number, p: any) => s + (p.amountPaid ?? p.amount ?? 0), 0),
    [todayPayments]
  );

  // 4. Gate Scans & Real-Time Attendance
  const todayScans = useMemo(
    () => (state.scans || []).filter((s: any) => {
      const dateStr = s.date || s.time || '';
      return dateStr.startsWith(today);
    }),
    [state.scans, today]
  );

  const presentIds = useMemo(() => {
    return new Set(
      todayScans
        .filter((s) => s.result === 'Valid Entry' || s.result === 'Late Entry' || s.result === 'Fee Defaulter')
        .map((s) => s.studentId)
    );
  }, [todayScans]);

  const attendancePct = activeStudents.length
    ? Math.round((presentIds.size / activeStudents.length) * 100)
    : 0;

  // 5. Defaulters List
  const defaulters = useMemo(
    () => (state.students || [])
      .filter((s) => {
        const raw = (s.status || 'Active').toLowerCase();
        return raw === 'active' && getStudentDues(s) > 0;
      })
      .sort((a, b) => getStudentDues(b) - getStudentDues(a)),
    [state.students]
  );

  const defaulterTotal = useMemo(
    () => defaulters.reduce((s, x) => s + getStudentDues(x), 0),
    [defaulters]
  );

  const shift = shiftProgress();

  // Branch breakdown (English Academy vs Academic Coaching)
  const englishCount = activeStudents.filter((s) => {
    const prog = (s.program || s.branch || '').toLowerCase();
    return prog.includes('english') || prog.includes('beginner') || prog.includes('fluency');
  }).length;
  const coachingCount = Math.max(0, activeStudents.length - englishCount);
  const englishPct = activeStudents.length
    ? Math.round((englishCount / activeStudents.length) * 100)
    : 0;

  // Last 7 Days Rolling Collections
  const dailyTotals = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => isoShift(i - 6));
    return days.map((d) => ({
      date: d,
      total: allPayments
        .filter((p: any) => (p.paymentDate || p.date || '').startsWith(d))
        .reduce((s: number, p: any) => s + (p.amountPaid ?? p.amount ?? 0), 0),
    }));
  }, [allPayments]);

  const maxDaily = Math.max(...dailyTotals.map((d) => d.total), 1);

  // Audit Stream fallback
  const auditLogs = useMemo(
    () => state.audit || (state as any).audits || [],
    [state.audit, (state as any).audits]
  );

  // Today's Syllabus Feed fallback
  const todayDiary = useMemo(
    () => (state.diary || []).filter((d: any) => (d.date || '').startsWith(today)),
    [state.diary, today]
  );

  // Quick Action Capabilities
  const actions = [
    {
      label: 'New Admission',
      icon: <UserPlus size={18} />,
      to: '/admissions',
      scope: 'admissions' as const,
      tone: 'bg-blue-600',
      badge: pendingOnlineApps.length > 0 ? `${pendingOnlineApps.length} New` : null,
    },
    {
      label: 'Collect Fee',
      icon: <Wallet size={18} />,
      to: '/finance',
      scope: 'finance' as const,
      tone: 'bg-emerald-600',
    },
    {
      label: 'Gate Scanner',
      icon: <ScanLine size={18} />,
      to: '/attendance',
      scope: 'attendance' as const,
      tone: 'bg-sky-600',
    },
    {
      label: 'Publish Results',
      icon: <GraduationCap size={18} />,
      to: '/examinations',
      scope: 'examinations' as const,
      tone: 'bg-indigo-600',
    },
    {
      label: 'Post Homework',
      icon: <BookOpenText size={18} />,
      to: '/diary',
      scope: 'diary' as const,
      tone: 'bg-amber-600',
    },
    {
      label: 'Record Expense',
      icon: <ReceiptText size={18} />,
      to: '/expenses',
      scope: 'expenses' as const,
      tone: 'bg-rose-600',
    },
  ].filter((a) => can(a.scope));

  // Fee Recovery WhatsApp Generator
  const sendFeeRecoveryNotice = (student: any) => {
    const rawNumber = student.guardianPhone || student.whatsapp || student.phone || '';
    if (!rawNumber) return;
    const cleanNumber = cleanPkPhone(rawNumber);
    const dues = getStudentDues(student);

    const msg =
      `*${CAMPUS.name} — Fee Reminder Notice*\n\n` +
      `Respected Parent / Guardian of *${getStudentName(student)}* (GR: ${getStudentId(student)}),\n\n` +
      `This is a gentle reminder that tuition dues of *${formatPKR(dues)}* ` +
      `for the enrolled program (*${student.program || 'Academy Coaching'}*) are currently pending.\n\n` +
      `Kindly clear the outstanding dues at the academy accounts counter at your earliest convenience to avoid entry restrictions.\n\n` +
      `Campus Address: ${CAMPUS.address}\n` +
      `Helpline: ${CAMPUS.helpline}`;

    window.open(`https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="space-y-5">
      {/* 1. CLOUD SYNC & ONLINE ADMISSIONS TELEMETRY BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs">
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${
              state.sync.status === 'Live'
                ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]'
                : state.sync.status === 'Syncing'
                ? 'bg-blue-500 animate-spin'
                : 'bg-rose-500'
            }`}
          />
          <div className="text-xs">
            <span className="font-extrabold text-slate-800">Firestore Cloud Engine: </span>
            <span
              className={`font-bold ${
                state.sync.status === 'Live'
                  ? 'text-emerald-700'
                  : state.sync.status === 'Syncing'
                  ? 'text-blue-700'
                  : 'text-rose-700'
              }`}
            >
              {state.sync.status === 'Live'
                ? 'Live Real-Time Sync (10s Bulk Batched)'
                : state.sync.status === 'Syncing'
                ? 'Flushing Mutations to Cloud…'
                : 'Sync Paused / Network Error'}
            </span>
            {state.sync.pendingCount > 0 && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                {state.sync.pendingCount} pending queue operations
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pendingOnlineApps.length > 0 && (
            <Link
              to="/admissions"
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 transition animate-bounce"
            >
              <Globe size={13} />
              <span>{pendingOnlineApps.length} Online Applications Pending</span>
            </Link>
          )}

          <Button
            size="sm"
            variant="white"
            onClick={() => forceSyncNow()}
            disabled={state.sync.status === 'Syncing'}
            className="!py-1 !text-xs font-bold"
          >
            <RefreshCw size={12} className={state.sync.status === 'Syncing' ? 'animate-spin' : ''} />
            <span>Sync Now</span>
          </Button>
        </div>
      </div>

      {/* 2. ACTIVE SHIFT TRACKER BANNER */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-950 text-white p-5 md:p-6 relative overflow-hidden shadow-xl"
      >
        <div className="absolute inset-0 bg-blue-500/5 backdrop-blur-[1px]" />
        <div className="relative flex flex-col md:flex-row md:items-center gap-4 justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-blue-300">
              Campus Shift Controller
            </div>
            <div className="text-xl md:text-2xl font-extrabold mt-1 tracking-tight">
              Academic Shift — {CAMPUS.shift.label}
            </div>
            <div className="text-slate-300 text-xs mt-1.5 flex items-center gap-2 font-medium">
              <span>{CAMPUS.campusName}</span>
              <span>•</span>
              <span>
                {shift.state === 'Shift Live'
                  ? `Shift Active • ${shift.remainingMin}m remaining • ${presentIds.size} students clocked in`
                  : shift.state === 'Before Shift'
                  ? `Opens in ${Math.floor(shift.remainingMin / 60)}h ${shift.remainingMin % 60}m • Gates Armed`
                  : 'Shift Concluded • Gate scanners standby'}
              </span>
            </div>
          </div>

          <div className="w-full md:w-72 bg-white/10 p-3 rounded-xl border border-white/10 backdrop-blur-md">
            <div className="flex justify-between text-[11px] font-bold text-blue-200 mb-1.5">
              <span>02:00 PM</span>
              <span className="text-white">{shift.pct}% Completed</span>
              <span>08:00 PM</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800/80 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-blue-400 to-sky-300"
                initial={{ width: 0 }}
                animate={{ width: `${shift.pct}%` }}
                transition={{ duration: 1 }}
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* 3. CORE KPI TILES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          delay={0}
          icon={<Users size={18} />}
          label="Active Students"
          value={String(activeStudents.length)}
          tone="#2563EB"
          sub={<>{englishCount} English Academy • {coachingCount} Coaching</>}
        />
        <KpiCard
          delay={0.06}
          icon={<Wallet size={18} />}
          label="Today's Collections"
          value={formatPKR(todayCollection)}
          tone="#059669"
          sub={<>{todayPayments.length} receipts generated today</>}
        />
        <KpiCard
          delay={0.12}
          icon={<CalendarCheck size={18} />}
          label="Gate Attendance"
          value={`${attendancePct}%`}
          tone="#0EA5E9"
          sub={<>{presentIds.size} of {activeStudents.length} present at campus</>}
        />
        <KpiCard
          delay={0.18}
          icon={<AlertTriangle size={18} />}
          label="Fee Defaulters"
          value={String(defaulters.length)}
          tone="#DC2626"
          sub={<>{formatPKR(defaulterTotal)} recoverable dues</>}
        />
      </div>

      {/* 4. QUICK DISPATCH ACTIONS */}
      <Card className="p-4">
        <SectionTitle
          icon={<TrendingUp size={18} className="text-blue-600" />}
          title="Terminal Shortcuts"
          sub="Authorized operations for front desk and management"
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-3">
          {actions.map((a) => (
            <button
              key={a.label}
              onClick={() => navigate(a.to)}
              className="relative group flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 hover:border-blue-400 hover:shadow-lg hover:shadow-blue-500/5 hover:-translate-y-0.5 transition-all text-center"
            >
              {a.badge && (
                <span className="absolute -top-1.5 -right-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-xs">
                  {a.badge}
                </span>
              )}
              <span
                className={`w-10 h-10 rounded-xl ${a.tone} text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform`}
              >
                {a.icon}
              </span>
              <span className="text-xs font-bold text-slate-800">{a.label}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* 5. FINANCIAL VISUALIZATION & ACADEMIC BRANCH BREAKDOWN */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* REVENUE CHART */}
        <Card className="p-4 lg:col-span-2">
          <SectionTitle
            icon={<Wallet size={18} className="text-emerald-600" />}
            title="Weekly Revenue Flow"
            sub={`${formatPKR(dailyTotals.reduce((s, d) => s + d.total, 0))} recorded over the last 7 days`}
            right={
              <Link
                to="/finance"
                className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
              >
                <span>Accounts Hub</span>
                <ArrowRight size={13} />
              </Link>
            }
          />
          <div className="flex items-end gap-2 md:gap-4 h-48 pt-4">
            {dailyTotals.map((d) => (
              <div
                key={d.date}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
              >
                <div className="text-[10px] font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition tabular-nums">
                  {compactPKR(d.total)}
                </div>
                <motion.div
                  className={`w-full rounded-t-lg transition-colors ${
                    d.date === today
                      ? 'bg-gradient-to-t from-blue-700 to-blue-500 shadow-md shadow-blue-500/20'
                      : 'bg-slate-200 group-hover:bg-blue-300'
                  }`}
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(6, (d.total / maxDaily) * 100)}%` }}
                  transition={{ duration: 0.6 }}
                />
                <div className="text-[10px] font-semibold text-slate-500">
                  {prettyDate(d.date).slice(0, 6)}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* BRANCH SPLIT */}
        <Card className="p-4">
          <SectionTitle
            icon={<GraduationCap size={18} className="text-blue-600" />}
            title="Branch Register"
            sub="Active student enrollment distribution"
          />
          <div className="flex items-center gap-5 mt-4">
            <div
              className="w-28 h-28 rounded-full shrink-0 relative shadow-inner"
              style={{
                background: `conic-gradient(#2563EB 0% ${englishPct}%, #0F172A ${englishPct}% 100%)`,
              }}
            >
              <div className="absolute inset-3 rounded-full bg-white flex flex-col items-center justify-center">
                <span className="font-extrabold text-slate-900 text-xl leading-none">
                  {activeStudents.length}
                </span>
                <span className="text-[9px] font-bold text-slate-400 uppercase mt-0.5">
                  Students
                </span>
              </div>
            </div>

            <div className="space-y-3 flex-1">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
                    <span>English Academy</span>
                  </span>
                  <strong className="text-slate-900">{englishCount}</strong>
                </div>
                <ProgressBar pct={englishPct} color="#2563EB" />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-900" />
                    <span>Academic Coaching</span>
                  </span>
                  <strong className="text-slate-900">{coachingCount}</strong>
                </div>
                <ProgressBar pct={100 - englishPct} color="#0F172A" />
              </div>
            </div>
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-[11px] text-slate-600 leading-relaxed font-medium">
            Coaching covers Primary to Class 12 Boards. English covers Foundation to Mastery fluency modules.
          </div>
        </Card>
      </div>

      {/* 6. DEFAULTER RECOVERY, AUDIT TRAIL & TODAY'S DIARY */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* DEFAULTER RECOVERY DISPATCHER */}
        <Card className="p-4">
          <SectionTitle
            icon={<AlertTriangle size={18} className="text-rose-600" />}
            title="Fee Recovery Dispatcher"
            sub={`${formatPKR(defaulterTotal)} recoverable balance`}
            right={
              <Link to="/finance" className="text-xs font-bold text-rose-600 hover:underline">
                View All
              </Link>
            }
          />
          <div className="space-y-2.5 mt-3">
            {defaulters.slice(0, 5).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={getStudentName(s)} tone={s.tone ?? 1} size={32} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{getStudentName(s)}</div>
                    <div className="text-[10px] text-slate-500 font-mono font-semibold">
                      {getStudentId(s)} • {s.program || 'Coaching'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-rose-600 tabular-nums">
                    {formatPKR(getStudentDues(s))}
                  </span>
                  {(s.guardianPhone || s.whatsapp || s.phone) && (
                    <button
                      onClick={() => sendFeeRecoveryNotice(s)}
                      title="Send WhatsApp Fee Notice"
                      className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                    >
                      <MessageCircle size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {defaulters.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center font-medium">
                Zero fee defaulters. All student dues are cleared!
              </p>
            )}
          </div>
        </Card>

        {/* REAL-TIME AUDIT LOG */}
        <Card className="p-4">
          <SectionTitle
            icon={<TrendingUp size={18} className="text-slate-700" />}
            title="System Audit Stream"
            sub="Authenticated staff operation log"
          />
          <div className="space-y-2.5 mt-3 max-h-60 overflow-y-auto pr-1">
            {auditLogs.slice(0, 5).map((a: any) => (
              <div key={a.id || Math.random()} className="flex gap-2.5 text-xs">
                <div className="w-1.5 rounded-full bg-blue-500 shrink-0 my-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900">
                    {a.action}{' '}
                    <span className="text-slate-400 font-normal">• {a.actor || 'Terminal Staff'}</span>
                  </div>
                  <div className="text-[11px] text-slate-600 truncate font-medium">{a.detail}</div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">{a.time || 'Today'}</div>
                </div>
              </div>
            ))}
            {auditLogs.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                Audit stream active. Actions will log here.
              </p>
            )}
          </div>
        </Card>

        {/* TODAY'S DIARY SUMMARY */}
        <Card className="p-4">
          <SectionTitle
            icon={<BookOpenText size={18} className="text-blue-600" />}
            title="Today's Syllabus Feed"
            sub="Live homework stream on student app"
            right={
              <Link to="/diary" className="text-xs font-bold text-blue-600 hover:underline">
                Open Hub
              </Link>
            }
          />
          <div className="space-y-2.5 mt-3">
            {todayDiary.slice(0, 3).map((d: any) => (
              <div
                key={d.id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    {d.className} — {d.subject}
                  </span>
                  {d.source === 'mobile_app' ? (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                      <Smartphone size={9} /> Mobile
                    </span>
                  ) : (
                    <Badge tone={d.status === 'Published' ? 'green' : 'slate'} className="!text-[9px]">
                      {d.status || 'Published'}
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 line-clamp-1 font-medium">{d.topic}</p>
                <div className="text-[10px] text-slate-400">
                  {d.teacher || 'Faculty'} • {d.mobileViews || 0} app views
                </div>
              </div>
            ))}
            {todayDiary.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                No syllabus diary published today yet.
              </p>
            )}
          </div>
          <a
            href={`https://wa.me/923429132294`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition"
          >
            <MessageCircle size={14} /> Official Academy WhatsApp: {CAMPUS.helpline}
          </a>
        </Card>
      </div>
    </div>
  );
}