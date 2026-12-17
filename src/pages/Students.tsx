import { CreditCard, Download, FileText, Printer, QrCode, Search, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, Modal, QRImage, SectionTitle, Select, statusTone, Tabs } from '../components/ui';
import { useStore } from '../lib/store';
import type { Student, StudentStatus } from '../lib/types';
import { A4_CSS, A5_CSS, admissionSlipHtml, idCardHtml, printHtml, transcriptHtml } from '../lib/print';
import {
  BRANCH_LABEL, CAMPUS, downloadCSV, formatPKR, prettyDate, resultSummary,
  studentWaMessage, verifyPath,
} from '../lib/utils';

const STATUSES: StudentStatus[] = ['Active', 'Inactive', 'Graduated', 'Left'];

export function Students() {
  const { state, setState, pushToast, logAudit } = useStore();
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('All');
  const [status, setStatus] = useState('All');
  const [profile, setProfile] = useState<Student | null>(null);
  const [tab, setTab] = useState('Bio / PVC');

  const filtered = useMemo(() => state.students.filter((s) => {
    const q = search.toLowerCase();
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || s.fatherName.toLowerCase().includes(q);
    const matchB = branch === 'All' || s.branch === branch;
    const matchS = status === 'All' || s.status === status;
    return matchQ && matchB && matchS;
  }), [state.students, search, branch, status]);

  const exportCSV = () => {
    const rows: (string | number)[][] = [
      ['GR Serial', 'Name', 'Father Name', 'Branch', 'Program', 'Status', 'Phone', 'Monthly Fee', 'Outstanding', 'Admission Date', 'Address'],
      ...filtered.map((s) => [s.id, s.name, s.fatherName, BRANCH_LABEL[s.branch], s.program, s.status, s.phone, s.monthlyFee, s.outstanding, s.admissionDate, s.address]),
    ];
    downloadCSV(`tca-students-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    pushToast(`CSV exported — ${filtered.length} student records.`);
    logAudit('CSV export', `${filtered.length} student records exported`);
  };

  const setStatusOf = (id: string, newStatus: StudentStatus) => {
    setState((prev) => ({ ...prev, students: prev.students.map((s) => (s.id === id ? { ...s, status: newStatus } : s)) }));
    if (profile?.id === id) setProfile({ ...profile, status: newStatus });
    logAudit('Status change', `${id} marked ${newStatus}`);
    pushToast(`Record ${id} set to ${newStatus}.`, 'info');
  };

  const printCard = async (s: Student) => {
    const html = await idCardHtml(s);
    printHtml(`PVC Card ${s.id}`, html, A4_CSS);
    logAudit('PVC card printed', `${s.name} (${s.id})`);
  };

  const printSlip = async (s: Student) => {
    const html = await admissionSlipHtml(s);
    printHtml(`Admission Slip ${s.id}`, html, A5_CSS);
  };

  const printTranscript = async (s: Student) => {
    const result = state.results.find((r) => r.studentId === s.id);
    if (!result) {
      pushToast('No exam result recorded for this student yet.', 'error');
      return;
    }
    const html = await transcriptHtml(s, result);
    printHtml(`Transcript ${s.id}`, html, A4_CSS);
    logAudit('Transcript printed', `${s.name} — ${result.term}`);
  };

  const paymentsOf = (id: string) => state.payments.filter((p) => p.studentId === id);
  const resultOf = (id: string) => state.results.find((r) => r.studentId === id);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <SectionTitle
          icon={<Users size={17} />}
          title="Student Master Directory"
          sub={`${state.students.length} total records • ${state.students.filter((s) => s.status === 'Active').length} active • commercial PVC ID cards with encrypted QR verification`}
          right={
            <div className="flex flex-wrap gap-2 justify-end">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name / GR…" className="pl-8 w-48" />
              </div>
              <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-44">
                <option value="All">All Branches</option>
                <option value="english">English Language Academy</option>
                <option value="coaching">Academic Coaching</option>
              </Select>
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-32">
                <option value="All">All Status</option>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </Select>
              <Button variant="dark" onClick={exportCSV}><Download size={14} /> CSV</Button>
            </div>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState icon={<Users size={20} />} title="No students found" sub="Adjust your search or filters." />
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[860px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Program</th>
                  <th className="py-2 pr-3">Contact</th>
                  <th className="py-2 pr-3">Fee</th>
                  <th className="py-2 pr-3">Dues</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-slate-50 hover:bg-mist/70 transition cursor-pointer" onClick={() => { setProfile(s); setTab('Bio / PVC'); }}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={s.name} tone={s.tone} size={34} />
                        <div>
                          <div className="font-bold text-ink-900 leading-tight">{s.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{s.id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-semibold text-slate-700">{s.program}</div>
                      <div className="text-[10px] text-slate-400">{BRANCH_LABEL[s.branch]}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{s.phone}</td>
                    <td className="py-2.5 pr-3 text-xs font-semibold text-ink-900">{formatPKR(s.monthlyFee)}</td>
                    <td className="py-2.5 pr-3">{s.outstanding > 0 ? <Badge tone="red">{formatPKR(s.outstanding)}</Badge> : <Badge tone="green">Clear</Badge>}</td>
                    <td className="py-2.5 pr-3"><Badge tone={statusTone(s.status)}>{s.status}</Badge></td>
                    <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="white" onClick={() => { setProfile(s); setTab('Bio / PVC'); }}><QrCode size={13} /> Card</Button>
                        <Button size="sm" variant="outline" onClick={() => printCard(s)}><CreditCard size={13} /> Print PVC</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Profile modal */}
      <Modal open={!!profile} onClose={() => setProfile(null)} title="Student Profile" wide>
        {profile && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={profile.name} tone={profile.tone} size={56} />
              <div className="flex-1 min-w-[180px]">
                <div className="font-display font-extrabold text-lg text-ink-900">{profile.name}</div>
                <div className="text-xs text-slate-500">S/O {profile.fatherName} • <span className="font-mono">{profile.id}</span></div>
                <div className="flex gap-1.5 mt-1.5">
                  <Badge tone={statusTone(profile.status)}>{profile.status}</Badge>
                  <Badge tone="blue">{BRANCH_LABEL[profile.branch]}</Badge>
                </div>
              </div>
              <Field label="Status">
                <Select value={profile.status} onChange={(e) => setStatusOf(profile.id, e.target.value as StudentStatus)} className="w-32">
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              </Field>
            </div>

            <Tabs tabs={['Bio / PVC', 'Fees', 'Exams']} active={tab} onChange={setTab} />

            {tab === 'Bio / PVC' && (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2 text-xs">
                  {[
                    ['Program', profile.program],
                    ['Gender', profile.gender],
                    ['Date of Birth', prettyDate(profile.dob)],
                    ['Phone', profile.phone],
                    ['WhatsApp', `+${profile.whatsapp}`],
                    ['Address', profile.address],
                    ['Guardian CNIC', profile.guardianCnic],
                    ['Admission Date', prettyDate(profile.admissionDate)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-slate-50 pb-1.5">
                      <span className="text-slate-400 font-semibold">{k}</span>
                      <span className="font-semibold text-ink-900 text-right">{v}</span>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button size="sm" variant="outline" onClick={() => printSlip(profile)}><Printer size={13} /> Admission Slip</Button>
                    <Button size="sm" variant="outline" onClick={() => printCard(profile)}><CreditCard size={13} /> Print PVC Card</Button>
                    <Button size="sm" variant="white" onClick={() => { navigator.clipboard?.writeText(window.location.origin + verifyPath('pvc', profile.id)); pushToast('Public verification link copied.'); }}>
                      Copy Verify Link
                    </Button>
                  </div>
                </div>
                <div>
                  <div className="rounded-2xl p-4 text-white relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#1E40AF,#2563EB 60%,#3B82F6)' }}>
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[9px] font-bold tracking-widest opacity-80">TALENTED COACHING ACADEMY</div>
                        <div className="text-[8px] opacity-70">{CAMPUS.address}</div>
                      </div>
                      <span className="text-[9px] font-extrabold border border-white/60 rounded-full px-2 py-0.5">TCA</span>
                    </div>
                    <div className="flex items-center gap-3 mt-3">
                      <Avatar name={profile.name} tone={profile.tone} size={52} />
                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold text-sm truncate">{profile.name}</div>
                        <div className="text-[9px] opacity-80">S/O {profile.fatherName}</div>
                        <div className="text-[9px] font-bold bg-white/20 inline-block px-1.5 py-0.5 rounded mt-1">{profile.program}</div>
                      </div>
                      <div className="bg-white p-1 rounded-lg"><QRImage value={window.location.origin + verifyPath('pvc', profile.id)} size={62} /></div>
                    </div>
                    <div className="flex justify-between text-[8px] opacity-80 mt-2">
                      <span>GR: {profile.id}</span><span>Shift {CAMPUS.shift.label}</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">
                    Commercial PVC card preview. The QR payload is encrypted: <span className="font-mono">{verifyPath('pvc', profile.id)}</span>
                  </p>
                </div>
              </div>
            )}

            {tab === 'Fees' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-mist border border-slate-100 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Monthly Fee</div>
                    <div className="font-display font-extrabold text-ink-900">{formatPKR(profile.monthlyFee)}</div>
                  </div>
                  <div className="rounded-xl bg-mist border border-slate-100 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Concession</div>
                    <div className="font-display font-extrabold text-ink-900">{formatPKR(profile.concession)}</div>
                  </div>
                  <div className={`rounded-xl p-3 border ${profile.outstanding > 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Outstanding</div>
                    <div className={`font-display font-extrabold ${profile.outstanding > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{formatPKR(profile.outstanding)}</div>
                  </div>
                </div>
                {profile.outstanding > 0 && (
                  <a
                    href={studentWaMessage(profile, `*${CAMPUS.name} — Fee Reminder*\n\nDear parent of ${profile.name} (${profile.id}),\n\nOutstanding dues: ${formatPKR(profile.outstanding)}\nPlease clear at the front desk or via Bank/JazzCash/EasyPaisa.\n\nHelpline & WhatsApp: ${CAMPUS.helpline}`)}
                    target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-xl transition"
                  >
                    Send WhatsApp Fee Reminder
                  </a>
                )}
                <div className="border border-slate-100 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-mist">
                      <tr className="text-left text-[10px] uppercase text-slate-400">
                        <th className="p-2.5">Receipt</th><th className="p-2.5">Date</th><th className="p-2.5">Months</th><th className="p-2.5">Method</th><th className="p-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paymentsOf(profile.id).map((p) => (
                        <tr key={p.id} className="border-t border-slate-50">
                          <td className="p-2.5 font-mono text-[11px]">{p.receiptNo}</td>
                          <td className="p-2.5">{prettyDate(p.date)}</td>
                          <td className="p-2.5">{p.months.join(', ')}</td>
                          <td className="p-2.5">{p.method}</td>
                          <td className="p-2.5 text-right font-bold">{formatPKR(p.amount)}</td>
                        </tr>
                      ))}
                      {paymentsOf(profile.id).length === 0 && (
                        <tr><td colSpan={5} className="p-4 text-center text-slate-400">No receipts yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'Exams' && (() => {
              const result = resultOf(profile.id);
              if (!result) return <EmptyState icon={<FileText size={20} />} title="No exam record" sub="Marks will appear after the exam cell enters them." />;
              const sum = resultSummary(result);
              return (
                <div className="space-y-3">
                  <div className="flex items-center gap-4 rounded-xl bg-mist border border-slate-100 p-4">
                    <div className="w-16 h-16 rounded-full flex items-center justify-center text-white font-display font-extrabold text-xl" style={{ background: sum.grade.color }}>
                      {sum.grade.grade}
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-ink-900">{result.term}</div>
                      <div className="text-xs text-slate-500">
                        {result.kind === 'english' ? 'Weighted 40/30/20/10 assessment' : 'Board-style subject marks'} • {sum.obtained}/{sum.total} • {sum.pct}%
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{sum.grade.remark} • GPA {sum.grade.gpa.toFixed(1)}</div>
                    </div>
                    <Badge tone={result.published ? 'green' : 'amber'}>{result.published ? 'Published to Mobile' : 'Not Published'}</Badge>
                  </div>
                  <Button variant="outline" onClick={() => printTranscript(profile)}><Printer size={14} /> Print A4 Official Transcript</Button>
                </div>
              );
            })()}
          </div>
        )}
      </Modal>
    </div>
  );
}
