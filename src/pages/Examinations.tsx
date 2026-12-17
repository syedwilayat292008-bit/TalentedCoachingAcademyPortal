import { Calculator, GraduationCap, Printer, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, Field, Input, SectionTitle, Select, Toggle } from '../components/ui';
import { useStore } from '../lib/store';
import type { ExamResult, SubjectMark } from '../lib/types';
import { A4_CSS, printHtml, transcriptHtml } from '../lib/print';
import {
  ASSESSMENT_WEIGHTS, CAMPUS, englishTotal, formatPKR, letterGrade, prettyDate,
  resultSummary, subjectsForProgram,
} from '../lib/utils';

export function Examinations() {
  const { state, setState, pushToast, logAudit } = useStore();
  const activeStudents = state.students.filter((s) => s.status === 'Active');
  const [studentId, setStudentId] = useState(activeStudents[0]?.id ?? '');
  const student = state.students.find((s) => s.id === studentId) ?? null;

  const existing = useMemo(() => state.results.find((r) => r.studentId === studentId), [state.results, studentId]);

  const [parts, setParts] = useState({ written: 70, speaking: 70, listening: 70, conduct: 90 });
  const [subjects, setSubjects] = useState<SubjectMark[]>([]);
  const [loadedFor, setLoadedFor] = useState('');

  // Load existing or default marks when student changes
  if (student && loadedFor !== student.id) {
    if (existing) {
      if (existing.parts) setParts(existing.parts);
      if (existing.subjects) setSubjects(existing.subjects);
    } else if (student.branch === 'coaching') {
      setSubjects(subjectsForProgram(student.program).map((subject) => ({ subject, obtained: 0, total: 100 })));
    } else {
      setParts({ written: 70, speaking: 70, listening: 70, conduct: 90 });
    }
    setLoadedFor(student.id);
  }

  const liveSummary = () => {
    if (!student) return null;
    if (student.branch === 'english') {
      const pct = englishTotal(parts);
      return { obtained: pct, total: 100, pct, grade: letterGrade(pct) };
    }
    const obtained = subjects.reduce((s, x) => s + x.obtained, 0);
    const total = subjects.reduce((s, x) => s + x.total, 0);
    const pct = total ? Math.round((obtained / total) * 1000) / 10 : 0;
    return { obtained, total, pct, grade: letterGrade(pct) };
  };
  const summary = liveSummary();

  const saveResult = (publish: boolean) => {
    if (!student) return;
    const result: ExamResult = {
      id: `RES-${student.id}`,
      studentId: student.id,
      term: CAMPUS.term,
      kind: student.branch,
      parts: student.branch === 'english' ? { ...parts } : undefined,
      subjects: student.branch === 'coaching' ? subjects.map((s) => ({ ...s })) : undefined,
      published: publish,
      publishedAt: publish ? new Date().toISOString().slice(0, 10) : undefined,
    };
    setState((prev) => {
      const others = prev.results.filter((r) => r.studentId !== student.id);
      return { ...prev, results: [...others, result] };
    });
    logAudit(publish ? 'Result published' : 'Result saved', `${student.name} — ${CAMPUS.term}`);
    pushToast(publish ? `Result published to the mobile app for ${student.name}.` : `Result saved for ${student.name}.`);
  };

  const togglePublish = (r: ExamResult) => {
    setState((prev) => ({
      ...prev,
      results: prev.results.map((x) => (x.id === r.id ? { ...x, published: !x.published, publishedAt: !x.published ? new Date().toISOString().slice(0, 10) : undefined } : x)),
    }));
    pushToast(r.published ? 'Result unpublished from mobile.' : 'Result published to mobile.', 'info');
  };

  const printTranscript = async (r: ExamResult) => {
    const s = state.students.find((x) => x.id === r.studentId);
    if (!s) return;
    const html = await transcriptHtml(s, r);
    printHtml(`Transcript ${s.id}`, html, A4_CSS);
    logAudit('Transcript printed', `${s.name} — ${r.term}`);
  };

  const allResults = [...state.results].sort((a, b) => a.studentId.localeCompare(b.studentId));

  return (
    <div className="grid xl:grid-cols-5 gap-4">
      {/* Calculator */}
      <Card className="p-4 xl:col-span-2">
        <SectionTitle icon={<Calculator size={17} />} title="Assessment Calculator" sub={`${CAMPUS.term} • Session ${CAMPUS.session}`} />
        <Field label="Student">
          <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            {activeStudents.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.program}</option>)}
          </Select>
        </Field>

        {student && student.branch === 'english' && (
          <div className="mt-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">English Academy — 40 / 30 / 20 / 10 Weighting</div>
            {ASSESSMENT_WEIGHTS.map((w) => (
              <div key={w.key} className="rounded-xl border border-slate-100 p-3">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="text-xs font-bold text-ink-900">{w.label}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${w.color}18`, color: w.color }}>weight {w.weight}%</span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range" min={0} max={100}
                    value={parts[w.key as keyof typeof parts]}
                    onChange={(e) => setParts({ ...parts, [w.key]: Number(e.target.value) })}
                    className="flex-1 accent-royal-500"
                  />
                  <Input
                    type="number" min={0} max={100}
                    value={parts[w.key as keyof typeof parts]}
                    onChange={(e) => setParts({ ...parts, [w.key]: Math.min(100, Math.max(0, Number(e.target.value))) })}
                    className="w-16 text-center"
                  />
                </div>
                <div className="text-[10px] text-slate-400 mt-1">Weighted: {(((parts[w.key as keyof typeof parts]) / 100) * w.weight).toFixed(1)} / {w.weight}</div>
              </div>
            ))}
          </div>
        )}

        {student && student.branch === 'coaching' && (
          <div className="mt-4">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-2">Board-Style Marks — {student.program}</div>
            <div className="space-y-1.5">
              {subjects.map((s, i) => (
                <div key={s.subject} className="flex items-center gap-2">
                  <span className="flex-1 text-xs font-semibold text-slate-600">{s.subject}</span>
                  <Input
                    type="number" min={0} max={s.total}
                    value={s.obtained}
                    onChange={(e) => setSubjects(subjects.map((x, j) => (j === i ? { ...x, obtained: Math.min(x.total, Math.max(0, Number(e.target.value))) } : x)))}
                    className="w-20 text-center"
                  />
                  <span className="text-xs text-slate-400">/ {s.total}</span>
                  <Badge tone={letterGrade((s.obtained / s.total) * 100).grade === 'F' ? 'red' : 'blue'}>{letterGrade((s.obtained / s.total) * 100).grade}</Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {student && summary && (
          <div className="mt-4 rounded-2xl p-4 text-white flex items-center gap-4" style={{ background: `linear-gradient(135deg, ${summary.grade.color}, #0F172A)` }}>
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center font-display font-extrabold text-2xl">{summary.grade.grade}</div>
            <div className="flex-1">
              <div className="font-display font-extrabold text-lg">{summary.pct}%</div>
              <div className="text-[11px] opacity-85">
                {student.branch === 'english' ? `Weighted ${summary.obtained}/100` : `${summary.obtained} / ${summary.total} marks`} • {summary.grade.remark} • GPA {summary.grade.gpa.toFixed(1)}
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-2 mt-4">
          <Button variant="white" onClick={() => saveResult(false)} disabled={!student}>Save Draft</Button>
          <Button onClick={() => saveResult(true)} disabled={!student}><Send size={14} /> Save & Publish to Mobile</Button>
        </div>
      </Card>

      {/* Results register */}
      <Card className="p-4 xl:col-span-3">
        <SectionTitle
          icon={<GraduationCap size={17} />}
          title="Results Register"
          sub="Automatic letter grades • A4 official transcripts with signature seals • mobile publishing controls"
        />
        {allResults.length === 0 ? (
          <EmptyState icon={<GraduationCap size={20} />} title="No results yet" sub="Use the calculator to enter the first assessment." />
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm min-w-[700px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Marks</th>
                  <th className="py-2 pr-3">%</th>
                  <th className="py-2 pr-3">Grade</th>
                  <th className="py-2 pr-3">Mobile</th>
                  <th className="py-2 text-right">Transcript</th>
                </tr>
              </thead>
              <tbody>
                {allResults.map((r) => {
                  const s = state.students.find((x) => x.id === r.studentId);
                  if (!s) return null;
                  const sum = resultSummary(r);
                  return (
                    <tr key={r.id} className="border-b border-slate-50 hover:bg-mist/70 transition">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-ink-900 text-xs">{s.name}</div>
                        <div className="text-[10px] text-slate-400">{s.program}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-slate-600 tabular-nums">
                        {r.kind === 'english' ? `${sum.pct}/100 weighted` : `${sum.obtained}/${sum.total}`}
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-bold text-ink-900">{sum.pct}%</td>
                      <td className="py-2.5 pr-3">
                        <span className="inline-flex w-8 h-8 rounded-lg items-center justify-center text-white font-display font-extrabold text-sm" style={{ background: sum.grade.color }}>
                          {sum.grade.grade}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <Toggle on={r.published} onChange={() => togglePublish(r)} />
                          <span className="text-[10px] text-slate-400">{r.published ? `Live ${r.publishedAt ? prettyDate(r.publishedAt) : ''}` : 'Hidden'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        <Button size="sm" variant="outline" onClick={() => printTranscript(r)}><Printer size={13} /> A4</Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 rounded-xl bg-mist border border-slate-100 p-3 text-[11px] text-slate-500 leading-relaxed">
          <b className="text-ink-900">Grading scale:</b> A+ ≥90 • A ≥80 • B+ ≥75 • B ≥65 • C ≥55 • D ≥40 • F &lt;40.
          English results are computed as 40% written + 30% speaking & fluency + 20% listening audio + 10% attendance & discipline.
        </div>
      </Card>
    </div>
  );
}
