import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  Printer,
  Wallet,
  Search
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  SectionTitle,
  Select
} from '../components/ui';
import { useStore } from '../lib/store';
import type { FeePayment, PayMethod, Student } from '../lib/types';
import { printHtml, receiptHtml, RECEIPT_CSS } from '../lib/print';
import {
  CAMPUS,
  formatPKR,
  isoDate,
  prettyDate,
  SESSION_MONTHS,
  cleanPkPhone
} from '../lib/utils';

const METHODS: PayMethod[] = ['Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa'];

export const Finance: React.FC = () => {
  const { state, setState, queueMutation, logAudit, pushToast } = useStore();
  const today = isoDate();

  const allPayments = useMemo(
    () => state.payments || (state as any).fees || [],
    [state.payments, (state as any).fees]
  );

  const getBranchLabel = (b?: string) => {
    if (!b) return 'General Campus';
    return typeof b === 'string' ? b.replace(/_/g, ' ') : 'General Campus';
  };

  const getStudentName = (s: Student) =>
    (s.fullName || (s as any).studentName || s.name || 'Unknown Student').trim();
  const getStudentId = (s: Student) => s.grNumber || s.id || 'N/A';
  const getStudentDues = (s: Student) => s.balanceDue ?? (s as any).outstanding ?? 0;

  const activeStudents = useMemo(
    () => (state.students || []).filter((s) => (s.status || 'Active').toLowerCase() === 'active'),
    [state.students]
  );

  const [studentSearch, setStudentSearch] = useState('');
  const [studentId, setStudentId] = useState<string>(activeStudents[0]?.id ?? '');
  const [months, setMonths] = useState<string[]>(['December']);
  const [method, setMethod] = useState<PayMethod>('Cash');
  const [concessionOverride, setConcessionOverride] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [lastPayment, setLastPayment] = useState<{
    payment: FeePayment;
    studentName: string;
    whatsapp: string;
  } | null>(null);

  // Search Filter covering Name, GR, App ID, Phone, CNIC
  const searchedStudents = useMemo(() => {
    if (!studentSearch.trim()) return activeStudents;
    const q = studentSearch.toLowerCase().trim();
    return activeStudents.filter((s) => {
      const name = getStudentName(s).toLowerCase();
      const gr = getStudentId(s).toLowerCase();
      const appId = ((s as any).applicationId || '').toLowerCase();
      const appLogin = ((s as any).appLoginId || '').toLowerCase();
      const phone = (s.phone || s.guardianPhone || s.whatsapp || '').toLowerCase();
      const cnic = ((s as any).cnic || '').toLowerCase();
      const father = ((s as any).fatherName || '').toLowerCase();

      return (
        name.includes(q) ||
        gr.includes(q) ||
        appId.includes(q) ||
        appLogin.includes(q) ||
        phone.includes(q) ||
        cnic.includes(q) ||
        father.includes(q)
      );
    });
  }, [activeStudents, studentSearch]);

  // Auto-Select student on load or search change
  useEffect(() => {
    if (searchedStudents.length > 0) {
      const isCurrentInSearch = searchedStudents.some((s) => s.id === studentId);
      if (!isCurrentInSearch) {
        setStudentId(searchedStudents[0].id);
      }
    } else {
      setStudentId('');
    }
  }, [searchedStudents, studentId]);

  const student = useMemo(
    () => (state.students || []).find((s) => s.id === studentId) ?? null,
    [state.students, studentId]
  );

  const visibleMonths = SESSION_MONTHS.slice(0, 9);
  const studentMonthlyFee = student?.monthlyFee ?? 2500;
  const rawConcession = concessionOverride !== null ? concessionOverride : (student?.discount ?? 0);
  const concession = Math.max(0, Math.min(studentMonthlyFee, rawConcession));
  const perMonthPayable = Math.max(0, studentMonthlyFee - concession);
  const amount = months.length * perMonthPayable;

  const todayPayments = useMemo(
    () => allPayments.filter((p: any) => (p.paymentDate || p.date || '').startsWith(today)),
    [allPayments, today]
  );

  const todayTotal = todayPayments.reduce((s: number, p: any) => s + (p.amountPaid ?? p.amount ?? 0), 0);

  const byMethod = useMemo(
    () => METHODS.map((m) => ({
      m,
      total: todayPayments
        .filter((p: any) => (p.paymentMethod || p.method || '').toLowerCase() === m.toLowerCase())
        .reduce((s: number, p: any) => s + (p.amountPaid ?? p.amount ?? 0), 0)
    })),
    [todayPayments]
  );

  const defaulters = useMemo(
    () => (state.students || [])
      .filter((s) => (s.status || 'Active').toLowerCase() === 'active' && getStudentDues(s) > 0)
      .sort((a, b) => getStudentDues(b) - getStudentDues(a)),
    [state.students]
  );

  const toggleMonth = (m: string) => {
    setMonths((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const createStudentWaLink = (st: Student, msg: string) => {
    const rawNumber = st.guardianPhone || st.whatsapp || st.phone || '';
    const cleanNumber = cleanPkPhone(rawNumber);
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`;
  };

  const collect = async () => {
    if (!student) {
      pushToast('Please select a student from the directory.', 'danger');
      return;
    }
    if (months.length === 0) {
      pushToast('Please select at least one fee month.', 'danger');
      return;
    }

    const studentName = getStudentName(student);
    const grNumber = getStudentId(student);
    const dues = getStudentDues(student);

    const branchTag = ((state.session as any)?.branch || student.branch || 'C1').replace(/_/g, '');
    const timestampSeq = Date.now().toString().slice(-5);
    const receiptNo = `TCA-${branchTag}-${new Date().getFullYear()}-${timestampSeq}`;
    const paymentId = `PAY-${Date.now()}`;
    const newRemainingDues = Math.max(0, dues - amount);

    const paymentRecord: FeePayment = {
      id: paymentId,
      receiptNumber: receiptNo,
      receiptNo: receiptNo,
      studentId: student.id,
      studentName: studentName,
      grNumber: grNumber,
      branch: student.branch,
      batch: student.batch || '2026-2027',
      month: months.join(', '),
      months: months,
      tuitionFee: studentMonthlyFee * months.length,
      admissionFee: 0,
      examFee: 0,
      materialsFee: 0,
      discount: concession * months.length,
      totalPayable: amount,
      amountPaid: amount,
      amount: amount,
      balanceRemaining: newRemainingDues,
      paymentMethod: method,
      method: method,
      paymentDate: new Date().toISOString(),
      date: new Date().toISOString(),
      collectedBy: (state.session as any)?.operatorName || 'Cashier Terminal',
      status: 'COLLECTED',
      notes: notes.trim() || undefined
    };

    const updatedStudent: Student = {
      ...student,
      balanceDue: newRemainingDues,
      outstanding: newRemainingDues,
      lastFeePaidMonth: months[months.length - 1]
    };

    queueMutation('fees', paymentId, 'set', paymentRecord);
    queueMutation('students', student.id, 'set', updatedStudent);

    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === student.id ? updatedStudent : s)),
      payments: [paymentRecord, ...(prev.payments || [])],
      fees: [paymentRecord, ...((prev as any).fees || [])]
    }));

    logAudit('FEE_COLLECTION', `Fee collected: ${formatPKR(amount)} from ${studentName} (${grNumber}) via ${method}`);
    pushToast(`Fee collected for ${studentName} (${formatPKR(amount)})`, 'success');

    const waMsg =
      `*${CAMPUS.name} — OFFICIAL FEE RECEIPT*\n` +
      `Receipt No: *${paymentRecord.receiptNumber}*\n` +
      `Student Name: *${studentName}* (GR: *${grNumber}*)\n` +
      `Months Covered: *${months.join(', ')}*\n` +
      `Amount Paid: *${formatPKR(amount)}*\n` +
      `Payment Mode: *${method}*\n` +
      `Remaining Balance: *${formatPKR(newRemainingDues)}*\n\n` +
      `_JazakAllah! For queries, contact helpline: ${CAMPUS.helpline}_`;

    const waLink = createStudentWaLink(student, waMsg);

    setLastPayment({
      payment: paymentRecord,
      studentName: studentName,
      whatsapp: waLink
    });

    try {
      const html = await receiptHtml(paymentRecord, updatedStudent);
      printHtml(`Receipt ${paymentRecord.receiptNumber}`, html, RECEIPT_CSS);
    } catch (err) {
      console.warn('Print preview deferred:', err);
    }

    setNotes('');
    setConcessionOverride(null);
  };

  return (
    <div className="grid xl:grid-cols-5 gap-4">
      {/* Cashier POS Terminal */}
      <Card className="p-4 xl:col-span-2">
        <SectionTitle
          icon={<Wallet size={17} />}
          title="Cashier Terminal"
          sub="Single & multi-month collections • 80mm thermal POS receipts"
        />

        <div className="space-y-3 mt-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search student by name, App ID, GR, phone..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-royal-500 font-semibold"
            />
          </div>

          <Field label="Selected Student">
            <Select
              value={studentId}
              onChange={(e) => {
                setStudentId(e.target.value);
                setConcessionOverride(null);
              }}
            >
              {searchedStudents.length === 0 ? (
                <option value="">No matching student found</option>
              ) : (
                searchedStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getStudentName(s)} — {getStudentId(s)} ({(s as any).applicationId ? `App: ${(s as any).applicationId}` : s.batch || '2026-2027'})
                  </option>
                ))
              )}
            </Select>
          </Field>

          {student && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between text-xs">
              <span className="text-slate-500 font-semibold">
                Monthly fee: <b className="text-slate-900">{formatPKR(student.monthlyFee ?? 2500)}</b>
              </span>
              <span className="text-slate-500 font-semibold">
                Current Dues:{' '}
                <b className={getStudentDues(student) > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                  {formatPKR(getStudentDues(student))}
                </b>
              </span>
            </div>
          )}

          <Field label="Fee Months (Multi-Select)">
            <div className="flex flex-wrap gap-1.5">
              {visibleMonths.map((m) => {
                const isSelected = months.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMonth(m)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                      isSelected
                        ? 'bg-royal-500 border-royal-500 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-500 hover:border-royal-300'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Concession / Month">
              <Input
                type="number"
                min={0}
                max={studentMonthlyFee}
                value={concession}
                onChange={(e) => setConcessionOverride(Math.max(0, Number(e.target.value)))}
              />
            </Field>

            <Field label="Payment Method">
              <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Notes (Optional)">
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. advance payment, discount approved by director"
            />
          </Field>

          <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between shadow-lg">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">
                Payable Total
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-white">
                {formatPKR(amount)}
              </div>
              <div className="text-[10px] text-slate-400">
                {months.length} month(s) × {student ? formatPKR(perMonthPayable) : '—'}
              </div>
            </div>

            <Button
              onClick={collect}
              disabled={!student || months.length === 0}
              className="!bg-emerald-500 hover:!bg-emerald-600 text-white font-bold"
            >
              <Printer size={15} /> Collect & Print
            </Button>
          </div>

          {lastPayment && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-3 animate-fadeIn">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              <div className="flex-1 text-xs">
                <div className="font-bold text-emerald-800">
                  Receipt {lastPayment.payment.receiptNumber} — {formatPKR(lastPayment.payment.amountPaid || 0)}
                </div>
                <div className="text-emerald-700">
                  {lastPayment.studentName} • {lastPayment.payment.month}
                </div>
              </div>

              <a href={lastPayment.whatsapp} target="_blank" rel="noreferrer">
                <Button size="sm" className="!bg-emerald-600 hover:!bg-emerald-700 text-white">
                  <MessageCircle size={13} /> WhatsApp
                </Button>
              </a>
            </div>
          )}
        </div>
      </Card>

      {/* Analytics, Defaulters & Audit Trail */}
      <div className="xl:col-span-3 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="p-3.5 col-span-2 lg:col-span-1 bg-gradient-to-br from-royal-500 to-royal-600 !border-0 text-white shadow-md">
            <div className="text-[10px] uppercase tracking-widest font-bold text-royal-100">Today</div>
            <div className="font-display text-xl font-extrabold mt-1">{formatPKR(todayTotal)}</div>
            <div className="text-[10px] text-royal-100 mt-0.5">{todayPayments.length} receipts issued</div>
          </Card>

          {byMethod.map(({ m, total }) => (
            <Card key={m} className="p-3.5">
              <div className="text-[10px] uppercase tracking-wide font-bold text-slate-400">{m}</div>
              <div className="font-display text-lg font-extrabold text-slate-900 mt-1">{formatPKR(total)}</div>
            </Card>
          ))}
        </div>

        <Card className="p-4">
          <SectionTitle
            icon={<AlertTriangle size={17} />}
            title="Defaulter Tracker"
            sub="Outstanding balances with 1-tap WhatsApp reminders"
            right={
              <Badge tone="red">
                {formatPKR(defaulters.reduce((s, d) => s + getStudentDues(d), 0))} Total Due
              </Badge>
            }
          />

          {defaulters.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={20} />}
              title="Zero Overdue Balances"
              sub="Every active student is financially cleared across all campuses."
            />
          ) : (
            <div className="overflow-x-auto mt-2">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <th className="py-2 pr-3">Student & GR</th>
                    <th className="py-2 pr-3">Campus & Batch</th>
                    <th className="py-2 pr-3">Outstanding Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {defaulters.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900 text-xs">{getStudentName(s)}</div>
                        <div className="text-[10px] font-mono text-royal-600 font-bold">{getStudentId(s)}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">
                        {getBranchLabel(s.branch)} • {s.batch || '2026-2027'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge tone="red">{formatPKR(getStudentDues(s))}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};