import React, { useMemo, useState } from 'react';
import {
  BookOpenText,
  Eye,
  MessageCircle,
  PencilRuler,
  Send,
  Smartphone,
  Globe,
  AlertTriangle,
  UserCheck,
  Search,
  Trash2,
  Calendar,
  Lock,
  Share2
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  SectionTitle,
  Select,
  statusTone,
  Textarea
} from '../components/ui';
import { useStore } from '../lib/store';
import type { BranchKey, DiaryEntry } from '../lib/types';
import {
  BRANCH_LABEL,
  COACHING_PROGRAMS,
  ENGLISH_LEVELS,
  isoDate,
  prettyDate,
  uid
} from '../lib/utils';

// Common subject quick-fill tags by branch
const QUICK_SUBJECTS: Record<string, string[]> = {
  coaching: [
    'Physics',
    'Chemistry',
    'Biology',
    'Mathematics',
    'English Compulsory',
    'Urdu',
    'Islamiat',
    'Pak Studies',
    'Computer Science'
  ],
  english: [
    'Spoken Fluency',
    'Grammar & Syntax',
    'Vocabulary & Idioms',
    'IELTS Prep',
    'Creative Writing',
    'Phonetics & Accent'
  ]
};

/**
 * Universal Diary Normalizer:
 * Bridges Firestore Teacher App schema (title, description, grade, teacherName, createdAt)
 * and Web Portal schema (topic, homework, className, teacher, date, branch).
 */
export function normalizeDiary(raw: any, fallbackId?: string): DiaryEntry {
  if (!raw) {
    return {
      id: fallbackId || uid('DIR'),
      date: isoDate(),
      branch: 'coaching',
      className: COACHING_PROGRAMS[8],
      teacher: 'Staff Instructor',
      subject: 'General',
      topic: 'Lesson Summary',
      status: 'Published',
      createdAt: new Date().toISOString()
    };
  }

  // 1. Resolve Date from Firestore Timestamp, ISO string, or date field
  let resolvedDate = isoDate();
  if (raw.date && typeof raw.date === 'string') {
    resolvedDate = raw.date.split('T')[0];
  } else if (raw.createdAt) {
    if (typeof raw.createdAt.toDate === 'function') {
      resolvedDate = raw.createdAt.toDate().toISOString().split('T')[0];
    } else if (typeof raw.createdAt === 'string') {
      resolvedDate = raw.createdAt.split('T')[0];
    } else if (raw.createdAt.seconds) {
      resolvedDate = new Date(raw.createdAt.seconds * 1000).toISOString().split('T')[0];
    }
  }

  // 2. Resolve Class Name and Branch
  const rawClass = raw.className || raw.grade || 'General';
  let resolvedBranch: BranchKey = raw.branch;
  if (!resolvedBranch) {
    const lowerClass = String(rawClass).toLowerCase();
    resolvedBranch = lowerClass.includes('level') || lowerClass.includes('ielts') || lowerClass.includes('spoken')
      ? 'english'
      : 'coaching';
  }

  // 3. Resolve Teacher Name
  const resolvedTeacher = raw.teacher || raw.teacherName || 'Staff Instructor';

  // 4. Resolve Topic and Homework
  const resolvedTopic = raw.topic || raw.title || 'Class Lesson';
  const resolvedHomework = raw.homework !== undefined ? raw.homework : (raw.description || '');

  // 5. Resolve Source (Teacher App vs Web Portal)
  const resolvedSource: 'mobile_app' | 'web_portal' =
    raw.source || (raw.teacherId || raw.teacherName ? 'mobile_app' : 'web_portal');

  return {
    id: raw.id || fallbackId || uid('DIR'),
    date: resolvedDate,
    branch: resolvedBranch,
    className: rawClass,
    teacher: resolvedTeacher,
    subject: raw.subject || 'General',
    topic: resolvedTopic,
    textbook: raw.textbook || '',
    pages: raw.pages || '',
    homework: resolvedHomework,
    status: raw.status || 'Published',
    whatsappBroadcast: Boolean(raw.whatsappBroadcast),
    mobileViews: Number(raw.mobileViews || 0),
    source: resolvedSource,
    correction: raw.correction || '',
    createdAt:
      typeof raw.createdAt?.toDate === 'function'
        ? raw.createdAt.toDate().toISOString()
        : (typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString()),
    _dirty: Boolean(raw._dirty)
  };
}

export function Diary() {
  const { state, setState, pushToast, logAudit, desk, queueMutation } = useStore();

  // Filter States
  const [filterBranch, setFilterBranch] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'mobile_app' | 'web_portal'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState<string>('');

  // Correction State
  const [correctionFor, setCorrectionFor] = useState<string | null>(null);
  const [correctionText, setCorrectionText] = useState('');

  // Active Teachers for Composer
  const activeTeachers = useMemo(
    () => state.teachers.filter((t) => t.status === 'Active'),
    [state.teachers]
  );
  const defaultTeacherName = activeTeachers[0]?.name || desk?.name || 'Staff Instructor';

  // Composer Form State
  const [form, setForm] = useState({
    date: isoDate(),
    branch: 'coaching' as BranchKey,
    className: COACHING_PROGRAMS[8], // Class 9 Matric
    teacher: defaultTeacherName,
    customTeacher: '',
    subject: '',
    topic: '',
    textbook: '',
    pages: '',
    homework: '',
  });

  // Shift & ReadOnly Guards (Lockdowns keep DOM visible but block mutations)
  const isSunday = new Date().getDay() === 0;
  const isReadOnly = Boolean(state.isReadOnly || isSunday);

  // Normalized and Filtered Diary Entries
  const entries = useMemo(() => {
    return (state.diary || [])
      .map((d) => normalizeDiary(d, d.id))
      .filter((d) => filterBranch === 'all' || d.branch === filterBranch)
      .filter((d) => sourceFilter === 'all' || d.source === sourceFilter)
      .filter((d) => !filterDate || d.date === filterDate)
      .filter((d) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          d.subject.toLowerCase().includes(q) ||
          d.topic.toLowerCase().includes(q) ||
          d.teacher.toLowerCase().includes(q) ||
          d.className.toLowerCase().includes(q) ||
          (d.homework && d.homework.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id.localeCompare(a.id));
  }, [state.diary, filterBranch, sourceFilter, filterDate, searchQuery]);

  // Feed Statistics
  const normalizedAll = useMemo(() => (state.diary || []).map((d) => normalizeDiary(d, d.id)), [state.diary]);
  const published = normalizedAll.filter((d) => d.status !== 'Draft');
  const totalViews = published.reduce((s, d) => s + (d.mobileViews || 0), 0);
  const mobileEntriesCount = normalizedAll.filter((d) => d.source === 'mobile_app').length;

  // Build WhatsApp Broadcast Message
  const buildWhatsAppMessage = (entry: DiaryEntry) => {
    const branchTitle = (BRANCH_LABEL[entry.branch] || entry.branch || 'Academic Coaching').toUpperCase();
    return (
      `🎓 *TALENTED COACHING ACADEMY (TCA)*\n` +
      `🏛 *${branchTitle}*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📅 *Date:* ${prettyDate(entry.date)}\n` +
      `🏷 *Class / Batch:* ${entry.className}\n` +
      `📚 *Subject:* ${entry.subject}\n` +
      `👨‍🏫 *Instructor:* ${entry.teacher}\n\n` +
      `📖 *CLASSWORK TOPIC:*\n${entry.topic}\n` +
      (entry.textbook ? `📌 *Book:* ${entry.textbook} ${entry.pages ? `(pp. ${entry.pages})` : ''}\n\n` : '\n') +
      `📝 *HOMEWORK TASK:*\n${entry.homework || 'Revise today\'s class lecture and complete textbook practice.'}\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📱 *Student App:* Check your Student Portal for attachments & quiz updates.\n` +
      `📍 *Campus:* Federal Islamic School Campus, Near Niazi Adda, Peshawar\n` +
      `📞 *Helpline:* 0342 9132294`
    );
  };

  // Publish / Save Diary (Writes DUAL-COMPATIBLE schema to Firestore)
  const handleSaveDiary = (status: DiaryEntry['status'], broadcast: boolean) => {
    if (isReadOnly) {
      pushToast(
        isSunday
          ? 'Sunday Academic Lockdown: Academy is closed. Diary modifications are locked.'
          : 'Terminal is in View-Only Mode. Entry creation is locked outside active shift hours.',
        'error'
      );
      return;
    }

    const finalTeacher = form.customTeacher.trim() || form.teacher || desk?.name || 'Staff Instructor';

    if (!form.topic.trim() || !form.subject.trim()) {
      pushToast('Subject and Classwork Topic are strictly required.', 'error');
      return;
    }

    const entryId = uid('DIR');
    const nowIso = new Date().toISOString();

    // DUAL-COMPATIBLE PAYLOAD: Matches both Web Portal and Teacher/Student Mobile App
    const dualPayload: any = {
      // 1. Web Portal Schema
      id: entryId,
      date: form.date,
      branch: form.branch,
      className: form.className,
      teacher: finalTeacher,
      subject: form.subject.trim(),
      topic: form.topic.trim(),
      textbook: form.textbook.trim(),
      pages: form.pages.trim(),
      homework: form.homework.trim(),
      status,
      whatsappBroadcast: broadcast,
      mobileViews: 0,
      source: 'web_portal',
      createdAt: nowIso,
      _dirty: true,

      // 2. Mobile App Schema (Ensures Teacher & Student Apps read it immediately)
      title: form.topic.trim(),
      description: form.homework.trim() || form.topic.trim(),
      grade: form.className,
      teacherName: finalTeacher,
      teacherId: desk?.id || 'admin-terminal',
      shift: 'Evening',
      academyName: 'Talented Coaching Academy',
      referenceUrl: ''
    };

    // 1. Update UI state immediately
    setState((prev) => ({ ...prev, diary: [dualPayload, ...(prev.diary || [])] }));

    // 2. Queue into 10-second Firestore sync buffer
    queueMutation('diary', entryId, 'set', dualPayload);

    logAudit('DIARY_POSTED', `${dualPayload.className} (${dualPayload.subject}): ${dualPayload.topic} by ${finalTeacher}`);
    pushToast(
      status === 'Draft'
        ? 'Draft saved locally.'
        : broadcast
        ? 'Published & WhatsApp Broadcast generated.'
        : 'Published to Student & Teacher Mobile App feed.',
      'success'
    );

    // 3. Dispatch WhatsApp broadcast if selected
    if (broadcast) {
      const msg = buildWhatsAppMessage(dualPayload);
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
    }

    // Reset Form
    setForm((prev) => ({
      ...prev,
      subject: '',
      topic: '',
      textbook: '',
      pages: '',
      homework: '',
      customTeacher: '',
    }));
  };

  // Push Admin Correction to Firestore & Mobile App
  const handleApplyCorrection = (id: string) => {
    if (isReadOnly) {
      pushToast('Terminal is in View-Only Mode. Corrections are locked.', 'error');
      return;
    }

    if (!correctionText.trim()) return;
    const trimmedCorrection = correctionText.trim();

    setState((prev) => ({
      ...prev,
      diary: (prev.diary || []).map((d) =>
        d.id === id ? { ...d, status: 'Corrected', correction: trimmedCorrection } : d
      ),
    }));

    queueMutation('diary', id, 'update', {
      status: 'Corrected',
      correction: trimmedCorrection,
      correctedBy: desk?.name || 'Administrator',
      correctedAt: new Date().toISOString(),
    });

    logAudit('DIARY_CORRECTION', `Entry ${id} corrected by ${desk?.name || 'Admin'}`);
    pushToast('Correction synced to mobile app feed.', 'info');
    setCorrectionFor(null);
    setCorrectionText('');
  };

  // Delete Diary Entry
  const handleDeleteEntry = (id: string) => {
    if (isReadOnly) {
      pushToast('Terminal is in View-Only Mode. Deletions are locked.', 'error');
      return;
    }

    if (!window.confirm('Are you sure you want to remove this diary entry from mobile apps and portal?')) return;

    setState((prev) => ({
      ...prev,
      diary: (prev.diary || []).filter((d) => d.id !== id),
    }));

    queueMutation('diary', id, 'delete', null);
    logAudit('DIARY_DELETED', `Diary entry ${id} deleted`);
    pushToast('Diary entry deleted from Firestore feed.', 'info');
  };

  // Manual WhatsApp Reshare
  const handleReshareWhatsApp = (entry: DiaryEntry) => {
    const msg = buildWhatsAppMessage(entry);
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="space-y-4">
      {/* Sunday / Shift Notice Bar */}
      {isSunday && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-rose-600 shrink-0" />
            <span>
              <strong>Sunday Academic Lockdown Active:</strong> Academy is closed today. Actions are restricted to view-only mode.
            </span>
          </div>
          <Badge tone="danger">Academy Closed</Badge>
        </div>
      )}

      {state.isReadOnly && !isSunday && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-center gap-2">
          <Lock size={14} className="text-amber-600 shrink-0" />
          <span><strong>View-Only Terminal:</strong> Administrative modifications are restricted outside active shift hours (02:00 PM – 08:00 PM PKT).</span>
        </div>
      )}

      <div className="grid xl:grid-cols-5 gap-5">
        {/* LEFT COLUMN: Composer & Metrics */}
        <div className="xl:col-span-2 space-y-4">
          {/* COMPOSER CARD */}
          <Card className="p-4 sm:p-5">
            <SectionTitle
              icon={<PencilRuler size={18} className="text-blue-600" />}
              title="Classwork & Homework Composer"
              sub="Broadcast daily syllabus updates to the student mobile app and class WhatsApp groups."
            />

            <div className="grid grid-cols-2 gap-3 mt-4">
              <Field label="Lesson Date">
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  disabled={isReadOnly}
                />
              </Field>

              <Field label="Branch / Section">
                <Select
                  value={form.branch}
                  onChange={(e) => {
                    const branch = e.target.value as BranchKey;
                    setForm({
                      ...form,
                      branch,
                      className: branch === 'english' ? ENGLISH_LEVELS[0] : COACHING_PROGRAMS[0],
                      subject: '',
                    });
                  }}
                  disabled={isReadOnly}
                >
                  <option value="coaching">Academic Coaching</option>
                  <option value="english">English Language Academy</option>
                </Select>
              </Field>

              <Field label="Class / Batch Program">
                <Select
                  value={form.className}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                  disabled={isReadOnly}
                >
                  {(form.branch === 'english' ? ENGLISH_LEVELS : COACHING_PROGRAMS).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Instructor / Teacher">
                {activeTeachers.length > 0 ? (
                  <Select
                    value={form.teacher}
                    onChange={(e) => setForm({ ...form, teacher: e.target.value })}
                    disabled={isReadOnly}
                  >
                    {activeTeachers.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name} ({t.designation || 'Faculty'})
                      </option>
                    ))}
                    <option value="custom">+ Manual Faculty Name</option>
                  </Select>
                ) : (
                  <Input
                    value={form.customTeacher}
                    onChange={(e) => setForm({ ...form, customTeacher: e.target.value })}
                    placeholder="Instructor Full Name"
                    disabled={isReadOnly}
                  />
                )}
              </Field>

              {form.teacher === 'custom' && activeTeachers.length > 0 && (
                <div className="col-span-2">
                  <Field label="Specify Instructor Name">
                    <Input
                      value={form.customTeacher}
                      onChange={(e) => setForm({ ...form, customTeacher: e.target.value })}
                      placeholder="e.g. Sir Hamza Khan"
                      disabled={isReadOnly}
                    />
                  </Field>
                </div>
              )}

              <div className="col-span-2 space-y-1.5">
                <Field label="Subject">
                  <Input
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="e.g. Physics / Spoken Grammar"
                    disabled={isReadOnly}
                  />
                </Field>

                {/* Quick Subject Tags */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {(QUICK_SUBJECTS[form.branch] || QUICK_SUBJECTS.coaching).map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => setForm({ ...form, subject: subj })}
                      className="text-[10px] font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 px-2 py-0.5 rounded-md transition-colors disabled:opacity-60"
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-2">
                <Field label="Textbook & Reference Pages">
                  <div className="flex gap-2">
                    <Input
                      value={form.textbook}
                      onChange={(e) => setForm({ ...form, textbook: e.target.value })}
                      placeholder="Textbook / Module name (e.g. PTB Physics Class 9)"
                      className="flex-1"
                      disabled={isReadOnly}
                    />
                    <Input
                      value={form.pages}
                      onChange={(e) => setForm({ ...form, pages: e.target.value })}
                      placeholder="pp. 42-45"
                      className="w-28"
                      disabled={isReadOnly}
                    />
                  </div>
                </Field>
              </div>
            </div>

            <div className="mt-3.5 space-y-3">
              <Field label="Classwork Summary / Topic Covered (Required)">
                <Textarea
                  rows={2}
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  placeholder="Summary of concepts explained, solved numericals, or lecture topics…"
                  disabled={isReadOnly}
                />
              </Field>

              <Field label="Homework Assigned & Due Tasks">
                <Textarea
                  rows={2}
                  value={form.homework}
                  onChange={(e) => setForm({ ...form, homework: e.target.value })}
                  placeholder="Exercise questions, memorization goals, assignment deadline…"
                  disabled={isReadOnly}
                />
              </Field>
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-5 pt-3 border-t border-slate-100">
              <Button
                variant="white"
                onClick={() => handleSaveDiary('Draft', false)}
                disabled={isReadOnly}
              >
                Save Draft
              </Button>
              <Button
                variant="dark"
                onClick={() => handleSaveDiary('Published', false)}
                disabled={isReadOnly}
              >
                <Send size={14} /> Publish to Mobile App
              </Button>
              <Button
                onClick={() => handleSaveDiary('Published', true)}
                disabled={isReadOnly}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <MessageCircle size={14} /> Publish + WhatsApp
              </Button>
            </div>
          </Card>

          {/* FEED MONITOR CARD */}
          <Card className="p-4">
            <SectionTitle
              icon={<Eye size={17} className="text-blue-600" />}
              title="Mobile Sync Monitor"
              sub="Real-time student & faculty application engagement metrics"
            />
            <div className="grid grid-cols-3 gap-3 mt-3">
              <div className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-center">
                <div className="text-xl font-extrabold text-blue-700">{published.length}</div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Total Synced</div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                <div className="text-xl font-extrabold text-emerald-700">{totalViews}</div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mt-0.5">Student Views</div>
              </div>
              <div className="rounded-xl bg-purple-50 border border-purple-100 p-3 text-center">
                <div className="text-xl font-extrabold text-purple-700">{mobileEntriesCount}</div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mt-0.5">From Teacher App</div>
              </div>
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: LIVE SYLLABUS FEED */}
        <Card className="p-4 xl:col-span-3 flex flex-col">
          <SectionTitle
            icon={<BookOpenText size={18} className="text-blue-600" />}
            title="Live Academic Syllabus & Diary Feed"
            sub="Synchronized real-time stream between Teacher Mobile App and Web Portal."
            right={
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as any)}
                  className="!py-1 text-xs w-32"
                >
                  <option value="all">All Sources</option>
                  <option value="mobile_app">Teacher App</option>
                  <option value="web_portal">Admin Desk</option>
                </Select>

                <Select
                  value={filterBranch}
                  onChange={(e) => setFilterBranch(e.target.value)}
                  className="!py-1 text-xs w-32"
                >
                  <option value="all">All Branches</option>
                  <option value="coaching">Coaching</option>
                  <option value="english">English</option>
                </Select>
              </div>
            }
          />

          {/* Search & Date Filter Bar */}
          <div className="grid sm:grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100">
            <div className="sm:col-span-2 relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subject, topic, instructor, or homework…"
                className="pl-8 !py-1.5 text-xs"
              />
            </div>
            <div className="flex gap-1.5">
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="!py-1.5 text-xs flex-1"
              />
              {filterDate && (
                <Button size="sm" variant="white" onClick={() => setFilterDate('')} className="text-xs px-2">
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Entries Feed Container */}
          {entries.length === 0 ? (
            <div className="my-auto py-12">
              <EmptyState
                icon={<BookOpenText size={28} className="text-slate-400" />}
                title="No diary entries found"
                sub="Entries created here or by teachers via their mobile app will appear in this timeline."
              />
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[720px] overflow-y-auto pr-1.5 mt-3.5 flex-1">
              {entries.map((d) => {
                const isMobileSource = d.source === 'mobile_app';

                return (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-slate-200 bg-white hover:border-blue-300 transition-all p-4 shadow-sm"
                  >
                    {/* Header: Class, Subject, Date, Source, Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">
                          {d.className}
                        </span>
                        <span className="font-semibold text-xs text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                          {d.subject}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                          <Calendar size={11} /> {prettyDate(d.date)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isMobileSource ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Smartphone size={10} /> Teacher App
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            <Globe size={10} /> Web Terminal
                          </span>
                        )}

                        <Badge tone={statusTone(d.status)}>{d.status}</Badge>
                      </div>
                    </div>

                    {/* Topic & Instructor */}
                    <div className="mt-3">
                      <div className="text-sm font-bold text-slate-900 leading-snug">{d.topic}</div>
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1">
                          <UserCheck size={12} className="text-slate-400" />
                          <span>Instructor: <strong className="text-slate-700">{d.teacher}</strong></span>
                        </span>
                        {d.textbook && (
                          <span className="text-slate-400">• Book: <strong className="text-slate-600">{d.textbook}</strong> {d.pages && `(pp. ${d.pages})`}</span>
                        )}
                      </div>
                    </div>

                    {/* Homework Box */}
                    {d.homework && (
                      <div className="mt-2.5 rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs text-amber-950">
                        <strong className="font-semibold text-amber-900">Homework / Details:</strong>{' '}
                        {d.homework}
                      </div>
                    )}

                    {/* Admin Correction Box */}
                    {d.correction && (
                      <div className="mt-2.5 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 flex items-start gap-2">
                        <AlertTriangle size={14} className="text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-bold text-rose-950">Authoritative Correction:</strong>{' '}
                          {d.correction}
                        </div>
                      </div>
                    )}

                    {/* Footer Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-3.5 pt-2.5 border-t border-slate-100">
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Eye size={12} /> {d.mobileViews || 0} student views
                        </span>

                        <button
                          type="button"
                          onClick={() => handleReshareWhatsApp(d)}
                          className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 hover:underline"
                        >
                          <Share2 size={11} /> Share to WhatsApp
                        </button>
                      </div>

                      {correctionFor === d.id ? (
                        <div className="flex items-center gap-1.5 flex-1 max-w-md ml-auto">
                          <Input
                            value={correctionText}
                            onChange={(e) => setCorrectionText(e.target.value)}
                            placeholder="Type administrative correction note…"
                            className="!py-1 text-xs flex-1"
                          />
                          <Button size="sm" onClick={() => handleApplyCorrection(d.id)}>
                            Sync
                          </Button>
                          <Button
                            size="sm"
                            variant="white"
                            onClick={() => { setCorrectionFor(null); setCorrectionText(''); }}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setCorrectionFor(d.id); setCorrectionText(d.correction || ''); }}
                            disabled={isReadOnly}
                            className="text-xs text-slate-600 hover:text-blue-600"
                          >
                            <PencilRuler size={13} /> Edit / Correct
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteEntry(d.id)}
                            disabled={isReadOnly}
                            className="text-xs text-slate-400 hover:text-rose-600 !p-1.5"
                            title="Delete Diary Log"
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default Diary;