import { AlertTriangle, CheckCircle2, MessageCircle, Printer, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Field, Input, SectionTitle, Select, statusTone } from '../components/ui';
import { useStore } from '../lib/store';
import type { FeePayment, PayMethod } from '../lib/types';
import { printHtml, receiptHtml, RECEIPT_CSS } from '../lib/print';
import { CAMPUS, formatPKR, isoDate, prettyDate, receiptSerial, SESSION_MONTHS, studentWaMessage } from '../lib/utils';

const METHODS: PayMethod[] = ['Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa'];

export function Finance() {
  const { state, setState, pushToast, logAudit, desk } = useStore();
  const today = isoDate();

  const activeStudents = state.students.filter((s) => s.status === 'Active');
  const [studentId, setStudentId] = useState(activeStudents[0]?.id ?? '');
  const [months, setMonths] = useState<string[]>(['December']);
  const [method, setMethod] = useState<PayMethod>('Cash');
  const [concessionOverride, setConcessionOverride] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [lastPayment, setLastPayment] = useState<{ payment: FeePayment; studentName: string; whatsapp: string } | null>(null);

  const student = state.students.find((s) => s.id === studentId) ?? null;
  const visibleMonths = SESSION_MONTHS.slice(0, 9); // April – December of current session
  const concession = concessionOverride ?? student?.concession ?? 0;
  const amount = student ? months.length * (student.monthlyFee - concession) : 0;

  const todayPayments = state.payments.filter((p) => p.date === today);
  const todayTotal = todayPayments.reduce((s, p) => s + p.amount, 0);
  const byMethod = METHODS.map((m) => ({ m, total: todayPayments.filter((p) => p.method === m).reduce((s, p) => s + p.amount, 0) }));

  const defaulters = useMemo(
    () => state.students.filter((s) => s.status === 'Active' && s.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding),
    [state.students],
  );

  const toggleMonth = (m: string) => {
    setMonths((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const collect = async () => {
    if (!student) return;
    if (months.length === 0) {
      pushToast('Select at least one fee month.', 'error');
      return;
    }
    const seq = state.counters.receipt;
    const payment: FeePayment = {
      id: `PAY-${seq}`,
      receiptNo: receiptSerial(new Date().getFullYear(), seq),
      studentId: student.id,
      date: today,
      months: [...months],
      amount,
      concession: concession * months.length,
      method,
      cashier: desk?.name ?? 'Front Desk',
      notes,
      whatsappSent: false,
    };
    setState((prev) => ({
      ...prev,
      payments: [payment, ...prev.payments],
      students: prev.students.map((s) => (s.id === student.id ? { ...s, outstanding: Math.max(0, s.outstanding - amount) } : s)),
      counters: { ...prev.counters, receipt: seq + 1 },
    }));
    logAudit('Fee collected', `${formatPKR(amount)} — ${student.name} (${months.join(', ')}) via ${method}`);
    pushToast(`Receipt ${payment.receiptNo} issued for ${formatPKR(amount)}.`);

    const waMsg = `*${CAMPUS.name} — Fee Receipt*\nReceipt: ${payment.receiptNo}\nStudent: ${student.name} (${student.id})\nMonths: ${months.join(', ')}\nAmount Paid: ${formatPKR(amount)}\nMethod: ${method}\n\nJazakAllah! Helpline & WhatsApp: ${CAMPUS.helpline}`;
    setLastPayment({ payment, studentName: student.name, whatsapp: studentWaMessage(student, waMsg) });

    const html = await receiptHtml(payment, student);
    printHtml(`Receipt ${payment.receiptNo}`, html, RECEIPT_CSS);
  };

  const markWaSent = (receiptNo: string) => {
    setState((prev) => ({ ...prev, payments: prev.payments.map((p) => (p.receiptNo === receiptNo ? { ...p, whatsappSent: true } : p)) }));
    pushToast('Receipt marked as sent on WhatsApp.', 'info');
  };

  const reminder = (id: string) => {
    const s = state.students.find((x) => x.id === id);
    if (!s) return;
    const msg = `*${CAMPUS.name} — Overdue Fee Reminder*\n\nDear parent of ${s.name} (${s.id}),\n\nOur records show outstanding dues of *${formatPKR(s.outstanding)}*. Kindly clear them at the front desk (Cash / Bank / JazzCash / EasyPaisa) to avoid gate-entry blocks.\n\nHelpline & WhatsApp: ${CAMPUS.helpline}\nCampus: ${CAMPUS.address}`;
    window.open(studentWaMessage(s, msg), '_blank');
    logAudit('Overdue reminder', `WhatsApp reminder sent to ${s.name} (${formatPKR(s.outstanding)})`);
  };

  return (
    <div className="grid xl:grid-cols-5 gap-4">
      {/* Cashier terminal */}
      <Card className="p-4 xl:col-span-2">
        <SectionTitle icon={<Wallet size={17} />} title="Cashier Terminal" sub="Single & multi-month collections • 80mm thermal POS receipts" />
        <div className="space-y-3">
          <Field label="Student">
            <Select value={studentId} onChange={(e) => { setStudentId(e.target.value); setConcessionOverride(null); }}>
              {activeStudents.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.id} ({s.program})</option>)}
            </Select>
          </Field>
          {student && (
            <div className="rounded-xl bg-mist border border-slate-100 p-3 flex justify-between text-xs">
              <span className="text-slate-500">Monthly fee: <b className="text-ink-900">{formatPKR(student.monthlyFee)}</b></span>
              <span className="text-slate-500">Dues: <b className={student.outstanding > 0 ? 'text-rose-600' : 'text-emerald-600'}>{formatPKR(student.outstanding)}</b></span>
            </div>
          )}
          <Field label="Fee Months (multi-select)">
            <div className="flex flex-wrap gap-1.5">
              {visibleMonths.map((m) => (
                <button
                  key={m}
                  onClick={() => toggleMonth(m)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                    months.includes(m) ? 'bg-royal-500 border-royal-500 text-white shadow-sm' : 'bg-white border-slate-200 text-slate-500 hover:border-royal-300'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Concession / month">
              <Input type="number" min={0} value={concession} onChange={(e) => setConcessionOverride(Number(e.target.value))} />
            </Field>
            <Field label="Method">
              <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
                {METHODS.map((m) => <option key={m}>{m}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Notes (optional)"><Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. partial advance for January" /></Field>

          <div className="rounded-2xl bg-ink-900 text-white p-4 flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Payable Now</div>
              <div className="font-display text-2xl font-extrabold tabular-nums">{formatPKR(amount)}</div>
              <div className="text-[10px] text-slate-400">{months.length || 0} month(s) × {student ? formatPKR(student.monthlyFee - concession) : '—'}</div>
            </div>
            <Button onClick={collect} disabled={!student || months.length === 0} className="!bg-emerald-500 hover:!bg-emerald-600 !shadow-emerald-500/30">
              <Printer size={15} /> Collect & Print
            </Button>
          </div>

          {lastPayment && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex items-center gap-3">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              <div className="flex-1 text-xs">
                <div className="font-bold text-emerald-800">Receipt {lastPayment.payment.receiptNo} — {formatPKR(lastPayment.payment.amount)}</div>
                <div className="text-emerald-700">{lastPayment.studentName} • {lastPayment.payment.months.join(', ')}</div>
              </div>
              <a href={lastPayment.whatsapp} target="_blank" rel="noreferrer" onClick={() => markWaSent(lastPayment.payment.receiptNo)}>
                <Button size="sm" className="!bg-emerald-600 hover:!bg-emerald-700"><MessageCircle size={13} /> WhatsApp Receipt</Button>
              </a>
            </div>
          )}
        </div>
      </Card>

      <div className="xl:col-span-3 space-y-4">
        {/* Today's summary */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Card className="p-3.5 col-span-2 lg:col-span-1 bg-gradient-to-br from-royal-500 to-royal-600 !border-0 text-white">
            <div className="text-[10px] uppercase tracking-widest font-bold text-royal-100">Today</div>
            <div className="font-display text-xl font-extrabold mt-1">{formatPKR(todayTotal)}</div>
            <div className="text-[10px] text-royal-100 mt-0.5">{todayPayments.length} receipts</div>
          </Card>
          {byMethod.map(({ m, total }) => (
            <Card key={m} className="p-3.5">
              <div className="text-[10px] uppercase tracking-wide font-bold text-slate-400">{m}</div>
              <div className="font-display text-lg font-extrabold text-ink-900 mt-1">{formatPKR(total)}</div>
            </Card>
          ))}
        </div>

        {/* Defaulter tracker */}
        <Card className="p-4">
          <SectionTitle
            icon={<AlertTriangle size={17} />}
            title="Defaulter Tracker"
            sub="Overdue balances with one-tap WhatsApp reminders — gate scanner flags these at entry"
            right={<Badge tone="red">{formatPKR(defaulters.reduce((s, d) => s + d.outstanding, 0))} total</Badge>}
          />
          {defaulters.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={20} />} title="No defaulters" sub="Every active student is clear. Well managed!" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <th className="py-2 pr-3">Student</th><th className="py-2 pr-3">Program</th><th className="py-2 pr-3">Outstanding</th><th className="py-2 text-right">Reminder</th>
                  </tr>
                </thead>
                <tbody>
                  {defaulters.map((s) => (
                    <tr key={s.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-ink-900 text-xs">{s.name}</div>
                        <div className="text-[10px] font-mono text-slate-400">{s.id}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">{s.program}</td>
                      <td className="py-2.5 pr-3"><Badge tone="red">{formatPKR(s.outstanding)}</Badge></td>
                      <td className="py-2.5 text-right">
                        <Button size="sm" variant="outline" onClick={() => reminder(s.id)}><MessageCircle size={13} /> Remind</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Audit trail */}
        <Card className="p-4">
          <SectionTitle icon={<Wallet size={17} />} title="Cashier Audit Trail" sub="Every collection is logged with cashier, method and WhatsApp delivery" />
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {state.payments.slice(0, 14).map((p) => {
              const s = state.students.find((x) => x.id === p.studentId);
              return (
                <div key={p.id} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-2.5 hover:bg-mist/60 transition">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-ink-900">{s?.name ?? p.studentId} <span className="text-slate-400 font-medium">• {p.months.join(', ')}</span></div>
                    <div className="text-[10px] text-slate-400 font-mono">{p.receiptNo} • {prettyDate(p.date)} • cashier {p.cashier}</div>
                  </div>
                  <Badge tone="slate">{p.method}</Badge>
                  <Badge tone={p.whatsappSent ? 'green' : 'amber'}>{p.whatsappSent ? 'WA sent' : 'WA pending'}</Badge>
                  <span className="font-display font-extrabold text-ink-900 text-sm w-20 text-right">{formatPKR(p.amount)}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
