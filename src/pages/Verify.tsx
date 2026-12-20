import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MessageCircle,
  Phone,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useStore } from '../lib/store';
import { CAMPUS, formatPKR, prettyDate, resultSummary, sigFor, waLink } from '../lib/utils';

const KIND_LABELS: Record<string, string> = {
  pvc: 'Student PVC ID Card',
  receipt: 'Official Fee Receipt',
  transcript: 'Academic Exam Transcript',
  examschedule: 'Official Examination Schedule',
  voucher: 'Payroll Disbursement Voucher',
};

export function Verify() {
  const { kind = '', id = '' } = useParams();
  const [params] = useSearchParams();
  const sig = params.get('sig') ?? '';
  const { state } = useStore();

  const [directDoc, setDirectDoc] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Validate Cryptographic Signature
  const expectedSig = sigFor(kind, id);
  const isSignatureValid = Boolean(sig && sig.length > 0 && sig.toUpperCase() === expectedSig.toUpperCase());
  const documentLabel = KIND_LABELS[kind] ?? 'Document';

  // Fallback direct Firestore lookup if state is still synchronizing on a cold public QR scan
  useEffect(() => {
    let isMounted = true;

    async function resolveDocument() {
      setIsLoading(true);
      try {
        if (kind === 'pvc') {
          const inState = state.students.find((s) => s.id === id || s.grNo === id);
          if (inState) {
            if (isMounted) setDirectDoc(inState);
            return;
          }
          const snap = await getDoc(doc(db, 'students', id));
          if (snap.exists() && isMounted) {
            setDirectDoc({ id: snap.id, ...snap.data() });
          }
        } else if (kind === 'receipt') {
          const inState = state.payments.find((p) => p.receiptNo === id || p.id === id);
          if (inState) {
            if (isMounted) setDirectDoc(inState);
            return;
          }
          const snap = await getDoc(doc(db, 'fees', id));
          if (snap.exists() && isMounted) {
            setDirectDoc({ id: snap.id, ...snap.data() });
          }
        } else if (kind === 'transcript' || kind === 'examschedule') {
          const inState = state.results.find((r) => r.id === id);
          if (inState) {
            if (isMounted) setDirectDoc(inState);
            return;
          }
          const snap = await getDoc(doc(db, 'exams', id));
          if (snap.exists() && isMounted) {
            setDirectDoc({ id: snap.id, ...snap.data() });
          }
        } else if (kind === 'voucher') {
          const inState = state.payroll.find((p) => p.voucherNo === id || p.id === id);
          if (inState) {
            if (isMounted) setDirectDoc(inState);
            return;
          }
          const snap = await getDoc(doc(db, 'salaries', id));
          if (snap.exists() && isMounted) {
            setDirectDoc({ id: snap.id, ...snap.data() });
          }
        }
      } catch (err) {
        console.warn('[Public Document Resolution Warning]:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    resolveDocument();

    return () => {
      isMounted = false;
    };
  }, [kind, id, state.students, state.payments, state.results, state.payroll]);

  // Extract relevant details for display
  const rows: [string, string][] = [];

  if (kind === 'pvc' && directDoc) {
    rows.push(
      ['Student Name', directDoc.fullName || directDoc.name || '—'],
      ['GR / Roll No', directDoc.grNo || directDoc.id],
      ['Father / Guardian', directDoc.fatherName || '—'],
      ['Campus & Program', `${(directDoc.branch || 'coaching').toUpperCase()} — ${directDoc.program || '—'}`],
      ['Enrollment Status', directDoc.status || 'Active'],
      ['Admission Date', directDoc.admissionDate ? prettyDate(directDoc.admissionDate) : '—'],
      ['Campus Shift', `Evening — ${CAMPUS.shift.label}`]
    );
  } else if (kind === 'receipt' && directDoc) {
    const s = state.students.find((x) => x.id === directDoc.studentId);
    rows.push(
      ['Receipt Number', directDoc.receiptNo || directDoc.id],
      ['Student Name', directDoc.studentName || s?.fullName || s?.name || directDoc.studentId],
      ['Fee Months', Array.isArray(directDoc.months) ? directDoc.months.join(', ') : 'Current Month'],
      ['Amount Paid', formatPKR(directDoc.amount || 0)],
      ['Concession Granted', directDoc.concession ? formatPKR(directDoc.concession) : 'PKR 0'],
      ['Payment Method', directDoc.method || 'Cash Desk'],
      ['Issue Date', directDoc.date ? prettyDate(directDoc.date) : '—'],
      ['Authorized Cashier', directDoc.cashier || 'Campus POS']
    );
  } else if (kind === 'transcript' && directDoc) {
    const s = state.students.find((x) => x.id === directDoc.studentId);
    const sum = resultSummary(directDoc);
    rows.push(
      ['Student Name', directDoc.studentName || s?.fullName || s?.name || directDoc.studentId],
      ['Academic Term', directDoc.term || 'Term Examination'],
      ['Campus Stream', `${(directDoc.kind || 'coaching').toUpperCase()} Division`],
      ['Total Score', directDoc.kind === 'english' ? `${sum.pct}/100 weighted` : `${sum.obtained} / ${sum.total}`],
      ['Final Grade', `${sum.grade.grade} (${sum.pct}%)`],
      ['Mobile Portal Status', directDoc.published ? 'Published to Student App' : 'Internal Staff Verification']
    );
  } else if (kind === 'examschedule' && directDoc) {
    rows.push(
      ['Exam Title', directDoc.title || 'Scheduled Exam'],
      ['Subject', directDoc.subject || '—'],
      ['Target Program / Batch', `${(directDoc.branch || 'coaching').toUpperCase()} — ${directDoc.program} (${directDoc.batch || 'All Batches'})`],
      ['Exam Date', directDoc.examDate ? prettyDate(directDoc.examDate) : '—'],
      ['Exam Timings', `${directDoc.startTime || '—'} to ${directDoc.endTime || '—'}`],
      ['Venue / Room', directDoc.venue || 'Main Examination Hall'],
      ['Marks Breakdown', `${directDoc.totalMarks || 100} Marks (Passing: ${directDoc.passingMarks || 40})`],
      ['Expected Result Date', directDoc.resultDate ? prettyDate(directDoc.resultDate) : '—'],
      ['Syllabus Scope', directDoc.syllabusScope || 'Standard Term Scope']
    );
  } else if (kind === 'voucher' && directDoc) {
    const t = state.teachers.find((x) => x.id === directDoc.teacherId);
    rows.push(
      ['Voucher Number', directDoc.voucherNo || directDoc.id],
      ['Faculty Member', directDoc.teacherName || t?.name || directDoc.teacherId],
      ['Payroll Month', directDoc.month || '—'],
      ['Gross Pay', formatPKR((directDoc.basic || 0) + (directDoc.allowances || 0))],
      ['Deductions', formatPKR(directDoc.deductions || 0)],
      ['Net Disbursed', formatPKR(directDoc.netSalary || ((directDoc.basic || 0) + (directDoc.allowances || 0) - (directDoc.deductions || 0)))],
      ['Disbursement Status', directDoc.status || 'Paid'],
      ['Payment Mode', directDoc.method || 'Cash / Desk'],
      ['Disbursement Date', directDoc.paidDate ? prettyDate(directDoc.paidDate) : '—']
    );
  }

  const isFound = rows.length > 0;
  const isVerified = isSignatureValid && isFound;

  return (
    <div className="min-h-screen bg-ink-950 relative flex items-center justify-center p-4 selection:bg-royal-500 selection:text-white">
      {/* Background Graphic */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-royal-900/30 via-ink-950 to-ink-950" />

      <div className="relative z-10 w-full max-w-lg my-8">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-royal-500 to-royal-700 flex items-center justify-center font-display font-extrabold text-white text-xl shadow-xl shadow-royal-600/30 border border-white/10">
              TCA
            </div>
            <div className="text-left">
              <div className="font-display font-extrabold text-white text-lg leading-tight">
                Talented Coaching Academy
              </div>
              <div className="text-[11px] text-royal-300 font-bold tracking-widest uppercase">
                Public Document Verification Gateway
              </div>
            </div>
          </div>
        </div>

        {/* Verification Card */}
        <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
          {isLoading ? (
            <div className="p-12 text-center">
              <Loader2 size={36} className="animate-spin text-royal-600 mx-auto mb-3" />
              <div className="text-sm font-bold text-ink-900">Validating Cryptographic Security Seal...</div>
              <div className="text-xs text-slate-400 mt-1">Connecting to TCA Firestore master register</div>
            </div>
          ) : (
            <>
              {/* Status Header Banner */}
              <div
                className={`px-6 py-5 flex items-center gap-4 text-white transition-colors ${
                  isVerified ? 'bg-emerald-600' : 'bg-rose-600'
                }`}
              >
                {isVerified ? (
                  <ShieldCheck size={42} className="shrink-0" />
                ) : (
                  <ShieldAlert size={42} className="shrink-0" />
                )}
                <div>
                  <div className="font-display font-black text-xl leading-tight">
                    {isVerified ? 'VERIFIED — Authentic Record' : 'Verification Failed'}
                  </div>
                  <div className="text-white/90 text-xs mt-0.5 leading-snug">
                    {isVerified
                      ? `This ${documentLabel.toLowerCase()} was officially issued by TCA and matches the active campus database.`
                      : !isFound
                      ? 'No matching document was found in the official campus database.'
                      : 'Security signature mismatch. This document may be invalid, expired, or modified.'}
                  </div>
                </div>
              </div>

              {/* Record Metadata Rows */}
              <div className="p-6">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    {documentLabel}
                  </span>
                  <span className="font-mono text-xs font-bold text-royal-700 bg-royal-50 px-2.5 py-1 rounded-lg border border-royal-100">
                    {id}
                  </span>
                </div>

                {isFound ? (
                  <div className="space-y-2.5">
                    {rows.map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4 border-b border-slate-50 pb-2 text-sm">
                        <span className="text-slate-500 font-semibold text-xs">{k}</span>
                        <span className="font-bold text-ink-900 text-xs text-right max-w-[65%]">{v}</span>
                      </div>
                    ))}

                    {isVerified && (
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold pt-2">
                        <BadgeCheck size={14} className="text-emerald-600" />
                        Signature valid: <span className="font-mono text-[10px]">{expectedSig}</span> (Session {CAMPUS.session})
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-6 text-center">
                    <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                      We could not locate this document in our master register. If you believe this is an administrative discrepancy, please present this reference to the admissions desk.
                    </p>
                  </div>
                )}

                {/* Campus & Verification Helpline Box */}
                <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-ink-900 mb-1">
                    <Building2 size={14} className="text-royal-600" /> {CAMPUS.campusName}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {CAMPUS.address} • Evening Shift ({CAMPUS.shift.label})
                  </p>

                  <div className="flex flex-wrap gap-2 mt-3.5">
                    <a
                      href={waLink(`Assalam-o-Alaikum! I scanned ${documentLabel} (${id}) and request front-desk verification assistance.`)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-sm"
                    >
                      <MessageCircle size={14} /> WhatsApp Front Desk
                    </a>
                    <a
                      href={`tel:${CAMPUS.helplineRaw}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-ink-900 text-xs font-bold transition"
                    >
                      <Phone size={14} className="text-royal-600" /> {CAMPUS.helpline}
                    </a>
                  </div>
                </div>

                <div className="text-center mt-5">
                  <Link
                    to="/"
                    className="text-xs font-bold text-royal-600 hover:text-royal-700 transition"
                  >
                    ← Return to Management Portal
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}