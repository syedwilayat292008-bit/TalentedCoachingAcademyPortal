import { FileText, MessageCircle, Plus, Printer, Search, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, SectionTitle, Select, statusTone, Textarea } from '../components/ui';
import { useStore } from '../lib/store';
import type { AdmissionLead, BranchKey, LeadStatus } from '../lib/types';
import { A5_CSS, admissionSlipHtml, printHtml } from '../lib/print';
import {
  BRANCH_LABEL, CAMPUS, COACHING_PROGRAMS, ENGLISH_LEVELS, feeForProgram,
  grSerial, isoDate, prettyDate, studentWaMessage, uid,
} from '../lib/utils';

const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Test Scheduled', 'Admitted', 'Deferred', 'Closed'];

export function Admissions() {
  const { state, setState, pushToast, logAudit, desk } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [showNew, setShowNew] = useState(false);
  const [admitting, setAdmitting] = useState<AdmissionLead | null>(null);

  const [form, setForm] = useState({ name: '', fatherName: '', phone: '', branch: 'english' as BranchKey, program: ENGLISH_LEVELS[0], source: 'Walk-in (Front Desk)', notes: '' });

  const filtered = useMemo(() => state.leads.filter((l) => {
    const q = search.toLowerCase();
    const matchQ = !q || l.name.toLowerCase().includes(q) || l.fatherName.toLowerCase().includes(q) || l.phone.includes(q);
    const matchS = statusFilter === 'All' || l.status === statusFilter;
    return matchQ && matchS;
  }), [state.leads, search, statusFilter]);

  const pipelineValue = (status: LeadStatus) => state.leads.filter((l) => l.status === status).length;

  const saveLead = () => {
    if (!form.name.trim() || !form.phone.trim()) {
      pushToast('Student name and phone number are required.', 'error');
      return;
    }
    const lead: AdmissionLead = {
      id: uid('ADM'),
      date: isoDate(),
      name: form.name.trim(),
      fatherName: form.fatherName.trim(),
      phone: form.phone.trim(),
      branch: form.branch,
      program: form.program,
      source: form.source,
      status: 'New',
      notes: form.notes,
      desk: desk?.name ?? 'Front Desk',
    };
    setState((prev) => ({ ...prev, leads: [lead, ...prev.leads] }));
    logAudit('Admission enquiry', `${lead.name} — ${lead.program} (${lead.source})`);
    pushToast('Enquiry added to the admissions pipeline.');
    setShowNew(false);
    setForm({ name: '', fatherName: '', phone: '', branch: 'english', program: ENGLISH_LEVELS[0], source: 'Walk-in (Front Desk)', notes: '' });
  };

  const setLeadStatus = (id: string, status: LeadStatus) => {
    setState((prev) => ({ ...prev, leads: prev.leads.map((l) => (l.id === id ? { ...l, status } : l)) }));
  };

  const admitLead = async (sendWhatsApp: boolean, printSlip: boolean) => {
    if (!admitting) return;
    const lead = admitting;
    const seq = state.counters.gr;
    const gr = grSerial(new Date().getFullYear(), seq);
    const fee = feeForProgram(lead.branch, lead.program);
    const phoneDigits = lead.phone.replace(/\D/g, '');
    const student = {
      id: gr,
      name: lead.name,
      fatherName: lead.fatherName || '—',
      branch: lead.branch,
      program: lead.program,
      section: lead.branch === 'coaching' ? 'A' : 'EL',
      gender: 'Male' as const,
      dob: '2010-01-01',
      phone: lead.phone,
      whatsapp: phoneDigits.startsWith('0') ? `92${phoneDigits.slice(1)}` : phoneDigits,
      address: CAMPUS.city,
      guardianCnic: '—',
      status: 'Active' as const,
      admissionDate: isoDate(),
      monthlyFee: fee,
      concession: 0,
      outstanding: 0,
      tone: seq,
    };
    setState((prev) => ({
      ...prev,
      students: [...prev.students, student],
      leads: prev.leads.map((l) => (l.id === lead.id ? { ...l, status: 'Admitted', grNo: gr } : l)),
      counters: { ...prev.counters, gr: seq + 1 },
    }));
    logAudit('Admission approved', `${lead.name} enrolled as ${gr} — ${lead.program}`);
    pushToast(`${lead.name} admitted. GR serial ${gr} generated.`);
    if (printSlip) {
      const html = await admissionSlipHtml(student);
      printHtml(`Admission Slip ${gr}`, html, A5_CSS);
    }
    if (sendWhatsApp) {
      const msg = `*${CAMPUS.name} — Welcome!*\n\nDear ${lead.name}, your admission is CONFIRMED.\n\nGR Serial: ${gr}\nProgram: ${lead.program}\nMonthly Fee: Rs ${fee.toLocaleString()}\nShift: Evening ${CAMPUS.shift.label}\nCampus: ${CAMPUS.address}\n\nPlease arrive 10 minutes early and bring this admission slip. Helpline & WhatsApp: ${CAMPUS.helpline}`;
      window.open(studentWaMessage(student, msg), '_blank');
    }
    setAdmitting(null);
  };

  return (
    <div className="space-y-4">
      {/* Pipeline summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {LEAD_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(statusFilter === s ? 'All' : s)}
            className={`rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
              statusFilter === s ? 'border-royal-400 bg-royal-50 shadow-md' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="text-xl font-display font-extrabold text-ink-900">{pipelineValue(s)}</div>
            <Badge tone={statusTone(s)} className="mt-1">{s}</Badge>
          </button>
        ))}
      </div>

      <Card className="p-4">
        <SectionTitle
          icon={<UserPlus size={17} />}
          title="Online & Front-Desk Enquiries"
          sub="Automated GR serials (TCA-YYYY-XXXX), printable slips and WhatsApp welcome notifications"
          right={
            <div className="flex gap-2">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name / phone…" className="pl-8 w-48" />
              </div>
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36">
                <option>All</option>
                {LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </Select>
              <Button onClick={() => setShowNew(true)}><Plus size={15} /> New Enquiry</Button>
            </div>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState icon={<UserPlus size={20} />} title="No enquiries match" sub="Add a new enquiry or clear the filters." />
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">Enquiry</th>
                  <th className="py-2 pr-3">Program</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">GR</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => (
                  <tr key={l.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-ink-900">{l.name}</div>
                      <div className="text-[11px] text-slate-400">S/O {l.fatherName} • {l.phone}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-semibold text-slate-700">{l.program}</div>
                      <div className="text-[10px] text-slate-400">{BRANCH_LABEL[l.branch]}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{l.source}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{prettyDate(l.date)}</td>
                    <td className="py-2.5 pr-3">
                      <Select value={l.status} onChange={(e) => setLeadStatus(l.id, e.target.value as LeadStatus)} className="!py-1 !text-xs w-36">
                        {LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </Select>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{l.grNo ?? '—'}</td>
                    <td className="py-2.5 text-right">
                      {l.status !== 'Admitted' && l.status !== 'Closed' ? (
                        <Button size="sm" onClick={() => setAdmitting(l)}><UserPlus size={13} /> Admit</Button>
                      ) : l.status === 'Admitted' && l.grNo ? (
                        <Badge tone="green">{l.grNo}</Badge>
                      ) : (
                        <Badge tone="slate">Closed</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* New enquiry modal */}
      <Modal open={showNew} onClose={() => setShowNew(false)} title="New Admission Enquiry">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Student Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Yaseen Khan" /></Field>
          <Field label="Father / Guardian"><Input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} placeholder="Guardian name" /></Field>
          <Field label="Phone / WhatsApp"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="03XX XXXXXXX" /></Field>
          <Field label="Source">
            <Select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
              {['Walk-in (Front Desk)', 'WhatsApp Enquiry', 'Facebook Ad', 'Referral', 'School Banner'].map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Branch">
            <Select
              value={form.branch}
              onChange={(e) => {
                const branch = e.target.value as BranchKey;
                setForm({ ...form, branch, program: branch === 'english' ? ENGLISH_LEVELS[0] : COACHING_PROGRAMS[0] });
              }}
            >
              <option value="english">English Language Academy</option>
              <option value="coaching">Academic Coaching (Classes 1–12)</option>
            </Select>
          </Field>
          <Field label="Program / Level">
            <Select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })}>
              {(form.branch === 'english' ? ENGLISH_LEVELS : COACHING_PROGRAMS).map((p) => <option key={p}>{p}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Fee negotiation, preferred batch, entry test…" /></Field>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="white" onClick={() => setShowNew(false)}>Cancel</Button>
          <Button onClick={saveLead}><Plus size={15} /> Add to Pipeline</Button>
        </div>
      </Modal>

      {/* Admit modal */}
      <Modal open={!!admitting} onClose={() => setAdmitting(null)} title="Confirm Admission">
        {admitting && (
          <div className="space-y-4">
            <div className="rounded-xl bg-royal-50 border border-royal-100 p-4">
              <div className="text-sm font-bold text-ink-900">{admitting.name} <span className="text-slate-400 font-medium">S/O {admitting.fatherName}</span></div>
              <div className="text-xs text-slate-500 mt-1">{admitting.program} • {BRANCH_LABEL[admitting.branch]}</div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white rounded-lg p-2.5 border border-royal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Auto GR Serial</div>
                  <div className="font-mono font-bold text-royal-600">{grSerial(new Date().getFullYear(), state.counters.gr)}</div>
                </div>
                <div className="bg-white rounded-lg p-2.5 border border-royal-100">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Monthly Fee</div>
                  <div className="font-bold text-ink-900">Rs {feeForProgram(admitting.branch, admitting.program).toLocaleString()}</div>
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              On confirmation the student is added to the master directory, the admissions pipeline is updated, and you can
              instantly print the admission slip and fire the WhatsApp welcome notification to the family.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="white" onClick={() => setAdmitting(null)}>Cancel</Button>
              <Button variant="outline" onClick={() => admitLead(false, false)}>Admit Only</Button>
              <Button variant="dark" onClick={() => admitLead(false, true)}><Printer size={14} /> Admit + Slip</Button>
              <Button onClick={() => admitLead(true, true)}><MessageCircle size={14} /> Admit + Slip + WhatsApp</Button>
            </div>
          </div>
        )}
      </Modal>

      <div className="flex items-center gap-2 text-[11px] text-slate-400">
        <FileText size={12} />
        GR serial format: <span className="font-mono font-bold">TCA-YYYY-XXXX</span> • next serial <span className="font-mono font-bold text-royal-600">{grSerial(new Date().getFullYear(), state.counters.gr)}</span>
      </div>
    </div>
  );
}
