import { BadgeCheck, Building2, MessageCircle, Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { CAMPUS, formatPKR, prettyDate, resultSummary, sigFor, waLink } from '../lib/utils';

const KIND_LABELS: Record<string, string> = {
  pvc: 'Student PVC ID Card',
  receipt: 'Fee Receipt',
  transcript: 'Official Exam Transcript',
  voucher: 'Payroll Disbursement Voucher',
};

export function Verify() {
  const { kind = '', id = '' } = useParams();
  const [params] = useSearchParams();
  const sig = params.get('sig') ?? '';
  const { state } = useStore();

  const expected = sigFor(kind, id);
  const valid = sig.length > 0 && sig === expected;
  const label = KIND_LABELS[kind] ?? 'Document';

  const student = state.students.find((s) => s.id === id);
  const payment = state.payments.find((p) => p.receiptNo === id);
  const result = state.results.find((r) => r.id === id);
  const voucher = state.payroll.find((p) => p.voucherNo === id);

  const rows: [string, string][] = [];
  if (kind === 'pvc' && student) {
    rows.push(
      ['Student', student.name],
      ['Father / Guardian', student.fatherName],
      ['Program', student.program],
      ['Status', student.status],
      ['Admission Date', prettyDate(student.admissionDate)],
      ['Shift', `Evening — ${CAMPUS.shift.label}`],
    );
  } else if (kind === 'receipt' && payment) {
    const s = state.students.find((x) => x.id === payment.studentId);
    rows.push(
      ['Receipt No', payment.receiptNo],
      ['Student', s?.name ?? payment.studentId],
      ['Fee Months', payment.months.join(', ')],
      ['Amount', formatPKR(payment.amount)],
      ['Method', payment.method],
      ['Date', prettyDate(payment.date)],
      ['Cashier', payment.cashier],
    );
  } else if (kind === 'transcript' && result) {
    const s = state.students.find((x) => x.id === result.studentId);
    const sum = resultSummary(result);
    rows.push(
      ['Student', s?.name ?? result.studentId],
      ['Program', s?.program ?? '—'],
      ['Term', result.term],
      ['Score', result.kind === 'english' ? `${sum.pct}/100 weighted` : `${sum.obtained} / ${sum.total}`],
      ['Grade', `${sum.grade.grade} (${sum.pct}%)`],
      ['Mobile Published', result.published ? 'Yes' : 'No'],
    );
  } else if (kind === 'voucher' && voucher) {
    const t = state.teachers.find((x) => x.id === voucher.teacherId);
    rows.push(
      ['Voucher No', voucher.voucherNo ?? voucher.id],
      ['Faculty', t?.name ?? voucher.teacherId],
      ['Pay Month', voucher.month],
      ['Net Amount', formatPKR(voucher.basic + voucher.allowances - voucher.deductions)],
      ['Status', voucher.status],
      ['Disbursed', voucher.paidDate ? prettyDate(voucher.paidDate) : '—'],
    );
  }

  const found = rows.length > 0;

  return (
    <div className="min-h-screen bg-ink-900 relative flex items-center justify-center p-4">
      <div className="absolute inset-0">
        <img src="/images/students.jpg" alt="" className="w-full h-full object-cover opacity-15" />
        <div className="absolute inset-0 bg-gradient-to-br from-ink-900 via-ink-900/90 to-royal-700/60" />
      </div>

      <div className="relative z-10 w-full max-w-lg">
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-royal-500 to-royal-600 flex items-center justify-center font-display font-extrabold text-white shadow-lg shadow-royal-500/40">TCA</div>
            <div className="text-left">
              <div className="font-display font-extrabold text-white leading-tight">Talented Coaching Academy</div>
              <div className="text-[10px] text-royal-300 font-bold tracking-widest uppercase">Public Document Verification</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
          <div className={`px-6 py-5 flex items-center gap-4 ${valid && found ? 'bg-emerald-600' : 'bg-rose-600'}`}>
            {valid && found ? <ShieldCheck size={40} className="text-white shrink-0" /> : <ShieldAlert size={40} className="text-white shrink-0" />}
            <div>
              <div className="font-display font-extrabold text-white text-xl leading-tight">
                {valid && found ? 'VERIFIED — Authentic Document' : 'Verification Failed'}
              </div>
              <div className="text-white/85 text-xs mt-0.5">
                {valid && found
                  ? `This ${label.toLowerCase()} was issued by TCA and matches the campus register.`
                  : !found
                    ? 'No matching record was found in the campus register.'
                    : 'The security signature does not match. This document may be tampered with.'}
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span>
              <span className="font-mono text-xs font-bold text-royal-600 bg-royal-50 px-2 py-1 rounded-lg">{id}</span>
            </div>

            {found ? (
              <div className="space-y-2">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-slate-50 pb-2 text-sm">
                    <span className="text-slate-400 font-semibold text-xs">{k}</span>
                    <span className="font-bold text-ink-900 text-xs text-right">{v}</span>
                  </div>
                ))}
                {valid && (
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-bold pt-1">
                    <BadgeCheck size={13} /> Signature {expected} matched against session {CAMPUS.session}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                We could not locate this document in our records. If you believe this is an error, please contact the
                front desk with the document reference number.
              </p>
            )}

            <div className="mt-6 rounded-2xl bg-mist border border-slate-100 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-ink-900 mb-1.5">
                <Building2 size={14} className="text-royal-500" /> {CAMPUS.campusName}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">{CAMPUS.address} • Evening Shift {CAMPUS.shift.label}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <a
                  href={waLink(`Assalam-o-Alaikum! I scanned a ${label} (${id}) and need front-desk assistance with verification.`)}
                  target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition"
                >
                  <MessageCircle size={13} /> WhatsApp Front Desk
                </a>
                <a
                  href={`tel:${CAMPUS.helplineRaw}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-ink-900 text-xs font-bold transition"
                >
                  <Phone size={13} className="text-royal-500" /> {CAMPUS.helpline}
                </a>
              </div>
            </div>

            <div className="text-center mt-5">
              <Link to="/" className="text-[11px] font-bold text-royal-600 hover:text-royal-700">← Back to TCA Master Portal</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
