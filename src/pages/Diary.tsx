import { BookOpenText, Eye, MessageCircle, PencilRuler, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Field, Input, SectionTitle, Select, statusTone, Textarea } from '../components/ui';
import { useStore } from '../lib/store';
import type { BranchKey, DiaryEntry } from '../lib/types';
import { BRANCH_LABEL, COACHING_PROGRAMS, ENGLISH_LEVELS, isoDate, prettyDate, uid, waLink } from '../lib/utils';

export function Diary() {
  const { state, setState, pushToast, logAudit, desk } = useStore();
  const [filterBranch, setFilterBranch] = useState('all');
  const [correctionFor, setCorrectionFor] = useState<string | null>(null);
  const [correctionText, setCorrectionText] = useState('');

  const [form, setForm] = useState({
    date: isoDate(),
    branch: 'coaching' as BranchKey,
    className: COACHING_PROGRAMS[8],
    teacher: state.teachers[3]?.name ?? '',
    subject: '',
    topic: '',
    textbook: '',
    pages: '',
    homework: '',
  });

  const entries = useMemo(
    () => [...state.diary]
      .filter((d) => filterBranch === 'all' || d.branch === filterBranch)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
    [state.diary, filterBranch],
  );

  const published = state.diary.filter((d) => d.status !== 'Draft');
  const totalViews = published.reduce((s, d) => s + d.mobileViews, 0);
  const broadcasts = state.diary.filter((d) => d.whatsappBroadcast).length;

  const save = (status: DiaryEntry['status'], broadcast: boolean) => {
    if (!form.topic.trim() || !form.subject.trim()) {
      pushToast('Subject and topic are required.', 'error');
      return;
    }
    const entry: DiaryEntry = {
      id: uid('DIARY'),
      date: form.date,
      branch: form.branch,
      className: form.className,
      teacher: form.teacher,
      subject: form.subject,
      topic: form.topic,
      textbook: form.textbook,
      pages: form.pages,
      homework: form.homework,
      status,
      whatsappBroadcast: broadcast,
      mobileViews: 0,
    };
    setState((prev) => ({ ...prev, diary: [entry, ...prev.diary] }));
    logAudit(status === 'Draft' ? 'Diary draft saved' : 'Diary published', `${entry.className} — ${entry.topic}`);
    pushToast(status === 'Draft' ? 'Draft saved to the syllabus hub.' : broadcast ? 'Published & broadcast to the WhatsApp group.' : 'Published to the mobile feed.');
    if (broadcast) {
      const msg = `*TCA Homework & Classwork — ${entry.className}*\nDate: ${prettyDate(entry.date)}\nSubject: ${entry.subject}\nTopic: ${entry.topic}\nTextbook: ${entry.textbook} ${entry.pages}\n\nHOMEWORK:\n${entry.homework || 'None'}\n\n— ${entry.teacher}, ${BRANCH_LABEL[entry.branch]}`;
      window.open(waLink(msg), '_blank');
    }
    setForm({ ...form, subject: '', topic: '', textbook: '', pages: '', homework: '' });
  };

  const applyCorrection = (id: string) => {
    if (!correctionText.trim()) return;
    setState((prev) => ({
      ...prev,
      diary: prev.diary.map((d) => (d.id === id ? { ...d, status: 'Corrected', correction: correctionText.trim() } : d)),
    }));
    logAudit('Admin correction', `Diary ${id} corrected by ${desk?.name ?? 'Admin'}`);
    pushToast('Correction applied and synced to the mobile feed.', 'info');
    setCorrectionFor(null);
    setCorrectionText('');
  };

  return (
    <div className="grid xl:grid-cols-5 gap-4">
      {/* Composer */}
      <div className="xl:col-span-2 space-y-4">
        <Card className="p-4">
          <SectionTitle icon={<PencilRuler size={17} />} title="Homework Broadcaster" sub="Daily classwork summaries with textbook references" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label="Teacher">
              <Select value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })}>
                {state.teachers.map((t) => <option key={t.id}>{t.name}</option>)}
              </Select>
            </Field>
            <Field label="Branch">
              <Select
                value={form.branch}
                onChange={(e) => {
                  const branch = e.target.value as BranchKey;
                  setForm({ ...form, branch, className: branch === 'english' ? ENGLISH_LEVELS[0] : COACHING_PROGRAMS[0] });
                }}
              >
                <option value="english">English Language Academy</option>
                <option value="coaching">Academic Coaching</option>
              </Select>
            </Field>
            <Field label="Class / Level">
              <Select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
                {(form.branch === 'english' ? ENGLISH_LEVELS : COACHING_PROGRAMS).map((p) => <option key={p}>{p}</option>)}
              </Select>
            </Field>
            <Field label="Subject"><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" /></Field>
            <Field label="Textbook & Pages">
              <div className="flex gap-2">
                <Input value={form.textbook} onChange={(e) => setForm({ ...form, textbook: e.target.value })} placeholder="Textbook" />
                <Input value={form.pages} onChange={(e) => setForm({ ...form, pages: e.target.value })} placeholder="pp." className="w-24" />
              </div>
            </Field>
          </div>
          <div className="mt-3 space-y-3">
            <Field label="Classwork Summary / Topic">
              <Textarea rows={2} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="What was taught today…" />
            </Field>
            <Field label="Homework">
              <Textarea rows={2} value={form.homework} onChange={(e) => setForm({ ...form, homework: e.target.value })} placeholder="Exercise, page numbers, deadlines…" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button variant="white" onClick={() => save('Draft', false)}>Save Draft</Button>
            <Button variant="dark" onClick={() => save('Published', false)}><Send size={14} /> Publish to Mobile</Button>
            <Button onClick={() => save('Published', true)}><MessageCircle size={14} /> Publish + WhatsApp Broadcast</Button>
          </div>
        </Card>

        {/* Mobile feed monitor */}
        <Card className="p-4">
          <SectionTitle icon={<Eye size={17} />} title="Mobile Feed Monitor" sub="Live consumption of the student & parent feed" />
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-royal-50 border border-royal-100 p-3 text-center">
              <div className="font-display text-2xl font-extrabold text-royal-600">{published.length}</div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Published</div>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
              <div className="font-display text-2xl font-extrabold text-emerald-600">{totalViews}</div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Mobile Views</div>
            </div>
            <div className="rounded-xl bg-violet-50 border border-violet-100 p-3 text-center">
              <div className="font-display text-2xl font-extrabold text-violet-600">{broadcasts}</div>
              <div className="text-[10px] font-bold uppercase text-slate-400">WA Broadcasts</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Feed */}
      <Card className="p-4 xl:col-span-3">
        <SectionTitle
          icon={<BookOpenText size={17} />}
          title="Syllabus Feed"
          sub="Admin corrections update the mobile feed instantly"
          right={
            <Select value={filterBranch} onChange={(e) => setFilterBranch(e.target.value)} className="w-44">
              <option value="all">All branches</option>
              <option value="english">English Academy</option>
              <option value="coaching">Academic Coaching</option>
            </Select>
          }
        />
        {entries.length === 0 ? (
          <EmptyState icon={<BookOpenText size={20} />} title="No diary entries" sub="Publish the first classwork summary." />
        ) : (
          <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
            {entries.map((d) => (
              <div key={d.id} className="rounded-2xl border border-slate-100 bg-white hover:border-royal-200 transition p-4">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge tone="blue">{d.className}</Badge>
                    <Badge tone="violet">{d.subject}</Badge>
                    <span className="text-[11px] text-slate-400">{prettyDate(d.date)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {d.whatsappBroadcast && <Badge tone="green"><MessageCircle size={10} /> Broadcast</Badge>}
                    <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                  </div>
                </div>
                <div className="mt-2 text-sm font-semibold text-ink-900">{d.topic}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {d.teacher}{d.textbook && <> • {d.textbook}{d.pages && ` (${d.pages})`}</>}
                </div>
                {d.homework && (
                  <div className="mt-2 rounded-xl bg-amber-50 border border-amber-100 p-2.5 text-xs text-amber-900">
                    <b>Homework:</b> {d.homework}
                  </div>
                )}
                {d.correction && (
                  <div className="mt-2 rounded-xl bg-rose-50 border border-rose-100 p-2.5 text-xs text-rose-800">
                    <b>Admin correction:</b> {d.correction}
                  </div>
                )}
                <div className="flex items-center justify-between mt-3">
                  <span className="text-[11px] text-slate-400 inline-flex items-center gap-1"><Eye size={12} /> {d.mobileViews} mobile views</span>
                  {correctionFor === d.id ? (
                    <div className="flex gap-2 flex-1 max-w-md ml-3">
                      <Input value={correctionText} onChange={(e) => setCorrectionText(e.target.value)} placeholder="Correction note…" className="!py-1.5 text-xs" />
                      <Button size="sm" onClick={() => applyCorrection(d.id)}>Apply</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => { setCorrectionFor(d.id); setCorrectionText(''); }}>
                      <PencilRuler size={12} /> Correct
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
