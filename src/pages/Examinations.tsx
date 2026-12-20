import React, { useState, useMemo } from 'react';
import { useStore } from '../lib/store';
import type { ExamResult, ExamSchedule, BranchKey, Student } from '../lib/types';
import { 
  Avatar, 
  Badge, 
  Button, 
  Card, 
  EmptyState, 
  Field, 
  Input, 
  Modal, 
  SectionTitle, 
  Select, 
  Tabs 
} from '../components/ui';
import { 
  Award, 
  Search, 
  Printer, 
  Send, 
  Eye, 
  Plus, 
  Calendar, 
  Clock, 
  MapPin, 
  Bell, 
  Share2, 
  FileText,
  CheckCircle2,
  MessageCircle,
  X,
  Sparkles
} from 'lucide-react';
import { 
  A4_CSS, 
  printHtml, 
  transcriptHtml, 
  examScheduleHtml 
} from '../lib/print';
import { 
  BRANCH_LABEL, 
  CAMPUS, 
  cleanPkPhone, 
  englishTotal, 
  letterGrade, 
  prettyDate, 
  resultSummary, 
  subjectTotals 
} from '../lib/utils';

export const Examinations: React.FC = () => {
  const { state, setState, queueMutation, logAudit, pushToast } = useStore();

  // Active Tab
  const [activeTab, setActiveTab] = useState('Exam Schedules & Timetables');

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [selectedProgram, setSelectedProgram] = useState<'ALL' | 'ENGLISH_ACADEMY' | 'REGULAR_COACHING'>('ALL');
  const [selectedBatch, setSelectedBatch] = useState<string>('ALL');

  // Modal States
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);
  const [selectedScheduleForNotify, setSelectedScheduleForNotify] = useState<ExamSchedule | null>(null);

  // Safe Branch Formatter
  const getBranchLabel = (b?: string) => {
    if (!b) return 'Main Campus';
    if ((BRANCH_LABEL as any)?.[b]) return (BRANCH_LABEL as any)[b];
    return typeof b === 'string' ? b.replace(/_/g, ' ') : 'Main Campus';
  };

  // Safe Data Resolution from Store
  const allExamItems = useMemo(
    () => state.results || (state as any).exams || [],
    [state.results, (state as any).exams]
  );

  const schedulesList: ExamSchedule[] = useMemo(
    () => (state as any).examSchedules || allExamItems.filter((x: any) => x.type === 'SCHEDULE' || (!x.obtainedTotal && x.examDate)),
    [(state as any).examSchedules, allExamItems]
  );

  const resultsList: ExamResult[] = useMemo(
    () => allExamItems.filter((x: any) => x.type === 'RESULT' || x.obtainedTotal !== undefined || x.grade),
    [allExamItems]
  );

  // New Exam Schedule Form State
  const [scheduleForm, setScheduleForm] = useState({
    title: '',
    branch: 'campus_1' as BranchKey,
    program: 'ENGLISH_ACADEMY' as 'ENGLISH_ACADEMY' | 'REGULAR_COACHING' | 'BOTH',
    batch: '',
    subject: '',
    examDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    startTime: '02:30 PM',
    endTime: '05:30 PM',
    venue: 'Main Examination Hall',
    resultDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    totalMarks: 100,
    passingMarks: 50,
    syllabusScope: '',
    instructions: 'Arrive 15 minutes before exam. Bring your TCA Student ID Card and stationery.'
  });

  // New Exam Result Form State
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [examTerm, setExamTerm] = useState<'MID_TERM' | 'FINAL_EXAM' | 'MOCK_TEST' | 'MONTHLY_TEST'>('MID_TERM');
  const [examDate, setExamDate] = useState(new Date().toISOString().split('T')[0]);
  const [remarks, setRemarks] = useState('');
  
  // English component scores (Max 40/30/20/10)
  const [reading, setReading] = useState<number>(32);
  const [writing, setWriting] = useState<number>(24);
  const [listening, setListening] = useState<number>(18);
  const [speaking, setSpeaking] = useState<number>(8);

  // Coaching component scores
  const [coachingScores, setCoachingScores] = useState<{ [subject: string]: number }>({
    Physics: 85,
    Chemistry: 78,
    Mathematics: 92,
    Biology: 88,
    English: 80,
    Urdu: 75,
    Islamiyat: 45,
    'Pak Studies': 42
  });

  // Safe calculated English total
  const calculatedEnglishScore = useMemo(() => {
    return Math.min(100, Math.max(0, reading + writing + listening + speaking));
  }, [reading, writing, listening, speaking]);

  // Safe calculated Coaching totals
  const coachingCalculations = useMemo(() => {
    const list = Object.values(coachingScores).map(Number);
    const obtained = list.reduce((a, b) => a + (isNaN(b) ? 0 : b), 0);
    const total = list.length * 100;
    const pct = total > 0 ? Math.round((obtained / total) * 1000) / 10 : 0;
    return { obtained, total, pct };
  }, [coachingScores]);

  // Filtered Schedules
  const filteredSchedules = useMemo(() => {
    return schedulesList.filter(s => {
      const title = s.title || '';
      const subject = s.subject || '';
      const batch = s.batch || '';
      const matchesBranch = selectedBranch === 'ALL' || s.branch === selectedBranch;
      const matchesProgram = selectedProgram === 'ALL' || s.program === selectedProgram || s.program === 'BOTH';
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || title.toLowerCase().includes(q) || subject.toLowerCase().includes(q) || batch.toLowerCase().includes(q);
      return matchesBranch && matchesProgram && matchesSearch;
    });
  }, [schedulesList, selectedBranch, selectedProgram, searchTerm]);

  // Filtered Results
  const filteredResults = useMemo(() => {
    return resultsList.filter(r => {
      const studentName = r.studentName || '';
      const grNumber = r.grNumber || (r as any).studentId || '';
      const matchesBranch = selectedBranch === 'ALL' || r.branch === selectedBranch;
      const matchesProgram = selectedProgram === 'ALL' || r.program === selectedProgram;
      const matchesBatch = selectedBatch === 'ALL' || r.batch === selectedBatch;
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || studentName.toLowerCase().includes(q) || grNumber.toLowerCase().includes(q);
      return matchesBranch && matchesProgram && matchesBatch && matchesSearch;
    });
  }, [resultsList, selectedBranch, selectedProgram, selectedBatch, searchTerm]);

  // Extract unique batches for dropdown
  const uniqueBatches = useMemo(
    () => Array.from(new Set((state.students || []).map(s => s.batch).filter(Boolean))),
    [state.students]
  );

  // Handle Create Schedule
  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleForm.title || !scheduleForm.subject || !scheduleForm.examDate || !scheduleForm.resultDate) {
      pushToast('Please fill out all required exam details.', 'error');
      return;
    }

    const scheduleId = `sched_${Date.now()}`;
    const newSchedule: ExamSchedule = {
      id: scheduleId,
      type: 'SCHEDULE',
      title: scheduleForm.title.trim(),
      branch: scheduleForm.branch,
      program: scheduleForm.program,
      batch: scheduleForm.batch.trim() || 'All Batches',
      subject: scheduleForm.subject.trim(),
      examDate: scheduleForm.examDate,
      startTime: scheduleForm.startTime,
      endTime: scheduleForm.endTime,
      venue: scheduleForm.venue,
      resultDate: scheduleForm.resultDate,
      totalMarks: Number(scheduleForm.totalMarks),
      passingMarks: Number(scheduleForm.passingMarks),
      syllabusScope: scheduleForm.syllabusScope.trim(),
      instructions: scheduleForm.instructions.trim(),
      status: 'UPCOMING',
      notifiedCount: 0,
      createdAt: new Date().toISOString(),
      createdBy: state.desk?.name || 'Exam Controller'
    };

    queueMutation('exams', scheduleId, 'set', newSchedule);
    setState((prev) => ({
      ...prev,
      results: [newSchedule as any, ...(prev.results || [])]
    }));

    logAudit('CREATE_SCHEDULE', `Created Exam Schedule: ${newSchedule.title} (Exam Date: ${newSchedule.examDate})`);
    pushToast(`Schedule created: ${newSchedule.title}`, 'success');

    setIsScheduleModalOpen(false);
    setSelectedScheduleForNotify(newSchedule);
  };

  // Handle Save Exam Scorecard
  const handleSaveResult = (e: React.FormEvent) => {
    e.preventDefault();
    const student = (state.students || []).find(s => s.id === selectedStudentId);
    if (!student) {
      pushToast('Please select a student.', 'error');
      return;
    }

    const isEnglish = student.branch === 'english' || (student.program || '').toLowerCase().includes('english');
    let maxTotal = 100;
    let obtainedTotal = 0;
    let percentage = 0;
    let grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F' = 'F';

    if (isEnglish) {
      maxTotal = 100;
      obtainedTotal = calculatedEnglishScore;
      percentage = obtainedTotal;
      grade = letterGrade(percentage).grade as any;
    } else {
      maxTotal = coachingCalculations.total;
      obtainedTotal = coachingCalculations.obtained;
      percentage = coachingCalculations.pct;
      grade = letterGrade(percentage).grade as any;
    }

    const studentIdOrGr = student.grNumber || student.studentId || student.id;
    const resultId = `res_${studentIdOrGr}_${examTerm.toLowerCase()}_${Date.now()}`;
    
    // Structured subjects for PDF print engine
    const subjectsArray = isEnglish ? [] : Object.entries(coachingScores).map(([sub, score]) => ({
      subject: sub,
      total: 100,
      obtained: Number(score) || 0
    }));

    const newResult: ExamResult = {
      id: resultId,
      type: 'RESULT',
      kind: isEnglish ? 'english' : 'academic',
      studentId: student.id,
      studentName: student.fullName || (student as any).name || 'Student',
      grNumber: studentIdOrGr,
      program: student.program || 'Regular Coaching',
      branch: student.branch || 'campus_1',
      batch: student.batch || '2026-2027',
      term: examTerm,
      examDate,
      parts: isEnglish ? {
        written: Math.round(((reading + writing) / 70) * 100),
        speaking: Math.round((speaking / 10) * 100),
        listening: Math.round((listening / 20) * 100),
        conduct: 100
      } : undefined,
      subjects: subjectsArray,
      readingScore: isEnglish ? reading : undefined,
      writingScore: isEnglish ? writing : undefined,
      listeningScore: isEnglish ? listening : undefined,
      speakingScore: isEnglish ? speaking : undefined,
      subjectScores: !isEnglish ? coachingScores : undefined,
      maxTotal,
      obtainedTotal,
      percentage,
      grade,
      remarks: remarks.trim() || 'Good academic performance.',
      status: 'PUBLISHED',
      publishedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      updatedBy: state.desk?.name || 'Exam Controller'
    };

    queueMutation('exams', resultId, 'set', newResult);
    setState((prev) => ({
      ...prev,
      results: [newResult, ...(prev.results || [])]
    }));

    logAudit('SAVE_EXAM_RESULT', `Recorded & Published Exam Scorecard for ${newResult.studentName} (${newResult.grNumber})`);
    pushToast(`Scorecard published for ${newResult.studentName}!`, 'success');
    setIsGradingModalOpen(false);
  };

  // Toggle publish status for mobile app visibility
  const togglePublishStatus = (result: ExamResult) => {
    const updatedStatus = result.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    const updated = {
      ...result,
      status: updatedStatus as 'PUBLISHED' | 'DRAFT',
      publishedAt: updatedStatus === 'PUBLISHED' ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: state.desk?.name || 'Exam Controller'
    };

    queueMutation('exams', result.id, 'set', updated);
    setState((prev) => ({
      ...prev,
      results: (prev.results || []).map(r => r.id === result.id ? updated : r)
    }));
    pushToast(`Result visibility: ${updatedStatus}`, 'info');
  };

  const printTranscriptPdf = async (res: ExamResult) => {
    const student = (state.students || []).find(s => s.id === res.studentId || s.grNumber === res.grNumber) || {
      id: res.studentId,
      fullName: res.studentName,
      grNumber: res.grNumber,
      program: res.program,
      branch: res.branch,
      batch: res.batch,
    } as any;

    try {
      const html = await transcriptHtml(student, res);
      printHtml(`Transcript ${res.grNumber}`, html, A4_CSS);
      logAudit('PRINT_TRANSCRIPT', `Printed official transcript for ${res.studentName} (${res.term})`);
    } catch (err) {
      console.error('Failed to generate transcript PDF:', err);
      pushToast('Unable to print transcript.', 'error');
    }
  };

  const printScheduleNotice = async (sched: ExamSchedule) => {
    try {
      const html = await examScheduleHtml(sched);
      printHtml(`Exam Timetable ${sched.subject}`, html, A4_CSS);
      logAudit('PRINT_SCHEDULE', `Printed timetable notice for ${sched.title}`);
    } catch (err) {
      console.error('Failed to generate schedule notice:', err);
      pushToast('Unable to print schedule.', 'error');
    }
  };

  // WhatsApp Exam Schedule Notification
  const generateScheduleWhatsAppLink = (student: Student, schedule: ExamSchedule) => {
    const phone = cleanPkPhone(student.guardianPhone || student.phone || student.whatsapp || '');
    const message = encodeURIComponent(
      `*${CAMPUS.name}*\n` +
      `*OFFICIAL EXAMINATION TIMETABLE NOTIFICATION*\n` +
      `-----------------------------------------\n` +
      `Dear Parent / Student (${student.fullName || 'Student'} - ID: ${student.grNumber || student.id}),\n\n` +
      `Please note the upcoming exam timetable & reporting instructions:\n\n` +
      `📝 *Exam:* ${schedule.title}\n` +
      `📚 *Subject:* ${schedule.subject}\n` +
      `📅 *Exam Date:* ${prettyDate(schedule.examDate)}\n` +
      `⏰ *Shift Timing:* ${schedule.startTime} - ${schedule.endTime}\n` +
      `📍 *Venue:* ${schedule.venue} (${getBranchLabel(schedule.branch)})\n` +
      `🎯 *Syllabus Scope:* ${schedule.syllabusScope || 'Full Term Syllabus'}\n` +
      `📢 *Expected Result Date:* ${prettyDate(schedule.resultDate)}\n\n` +
      `📌 *Instructions:* ${schedule.instructions || 'Bring student ID card and stationery.'}\n\n` +
      `_For queries, contact the campus helpline: ${CAMPUS.helpline}_`
    );
    return `https://wa.me/${phone}?text=${message}`;
  };

  // WhatsApp Exam Result Scorecard to Parent
  const generateResultWhatsAppLink = (result: ExamResult) => {
    const student = (state.students || []).find(s => s.id === result.studentId || s.grNumber === result.grNumber);
    const phone = cleanPkPhone(student?.guardianPhone || student?.phone || student?.whatsapp || '');
    
    let scoresText = '';
    if (result.kind === 'english' || result.program === 'ENGLISH_ACADEMY') {
      scoresText = 
        `• Reading (40%): ${result.readingScore || 0}/40\n` +
        `• Writing (30%): ${result.writingScore || 0}/30\n` +
        `• Listening (20%): ${result.listeningScore || 0}/20\n` +
        `• Speaking (10%): ${result.speakingScore || 0}/10\n`;
    } else if (result.subjectScores) {
      scoresText = Object.entries(result.subjectScores)
        .map(([sub, score]) => `• ${sub}: ${score}/100`)
        .join('\n');
    } else if (Array.isArray(result.subjects)) {
      scoresText = result.subjects
        .map(s => `• ${s.subject}: ${s.obtained}/${s.total}`)
        .join('\n');
    }

    const message = encodeURIComponent(
      `*${CAMPUS.name}*\n` +
      `*OFFICIAL ACADEMIC EXAMINATION RESULT*\n` +
      `-----------------------------------------\n` +
      `Student Name: *${result.studentName}*\n` +
      `Student ID / GR: *${result.grNumber}*\n` +
      `Batch / Class: *${result.batch}*\n` +
      `Exam Term: *${(result.term || '').replace(/_/g, ' ')}*\n` +
      `Date: *${prettyDate(result.examDate)}*\n\n` +
      `*Marks Breakdown:*\n` +
      `${scoresText}\n` +
      `-----------------------------------------\n` +
      `Total Marks: *${result.obtainedTotal} / ${result.maxTotal}*\n` +
      `Percentage: *${(result.percentage || 0).toFixed(1)}%*\n` +
      `Overall Grade: *${result.grade}*\n` +
      `Remarks: _${result.remarks || 'Good Effort'}_\n\n` +
      `_This official evaluation scorecard is authenticated by the TCA Examination Cell._`
    );

    return `https://wa.me/${phone}?text=${message}`;
  };

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <SectionTitle
          icon={<Award size={18} className="text-royal-600" />}
          title="Examinations, Schedules & Grading"
          sub="Schedule examinations, dispatch WhatsApp timetables & result announcements, evaluate marks, and generate transcripts."
          right={
            <div className="flex flex-wrap gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setIsScheduleModalOpen(true)} className="text-xs">
                <Calendar size={14} /> Schedule Exam & Notify
              </Button>
              <Button variant="primary" size="sm" onClick={() => setIsGradingModalOpen(true)} className="text-xs">
                <Plus size={14} /> Grade & Award Marks
              </Button>
            </div>
          }
        />

        {/* Tab Selector */}
        <div className="mt-3">
          <Tabs 
            tabs={['Exam Schedules & Timetables', 'Results & Scorecards']} 
            active={activeTab} 
            onChange={setActiveTab} 
          />
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search exam title, subject, student, ID…"
              className="pl-8 text-xs w-full !py-1.5"
            />
          </div>

          <Select value={selectedBranch} onChange={(e) => setSelectedBranch(e.target.value)} className="w-44 text-xs !py-1.5">
            <option value="ALL">All Campus Branches</option>
            <option value="campus_1">Campus 1 (Main)</option>
            <option value="campus_2">Campus 2 (Science Wing)</option>
            <option value="english">English Language Academy</option>
          </Select>

          <Select value={selectedProgram} onChange={(e) => setSelectedProgram(e.target.value as any)} className="w-44 text-xs !py-1.5">
            <option value="ALL">All Programs</option>
            <option value="ENGLISH_ACADEMY">English Language Academy</option>
            <option value="REGULAR_COACHING">Academic Coaching</option>
          </Select>

          <Select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="w-36 text-xs !py-1.5">
            <option value="ALL">All Batches</option>
            {uniqueBatches.map(b => (
              <option key={b} value={b}>{b}</option>
            ))}
          </Select>
        </div>

        {/* TAB 1: SCHEDULED EXAMS */}
        {activeTab === 'Exam Schedules & Timetables' && (
          <div className="mt-4">
            {filteredSchedules.length === 0 ? (
              <EmptyState
                icon={<Calendar size={20} />}
                title="No upcoming examination schedules"
                sub="Click 'Schedule Exam & Notify' above to announce test dates, venue, and WhatsApp alerts to students."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredSchedules.map(sched => (
                  <div 
                    key={sched.id} 
                    className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-royal-200 transition shadow-2xs flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="blue">{getBranchLabel(sched.branch)}</Badge>
                        <Badge tone={sched.status === 'UPCOMING' ? 'amber' : 'green'}>
                          {sched.status || 'UPCOMING'}
                        </Badge>
                      </div>

                      <div>
                        <div className="font-extrabold text-sm text-slate-900 leading-snug">
                          {sched.title}
                        </div>
                        <div className="text-xs text-royal-600 font-bold mt-0.5">
                          {sched.subject} • {sched.batch || 'All Batches'}
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <Calendar size={13} className="text-royal-600" /> Exam Date:
                          </span>
                          <span className="font-bold text-slate-800">{prettyDate(sched.examDate)}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <Clock size={13} className="text-amber-600" /> Timings:
                          </span>
                          <span className="font-medium text-slate-700">{sched.startTime} - {sched.endTime}</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-400 font-medium flex items-center gap-1.5">
                            <MapPin size={13} className="text-emerald-600" /> Venue:
                          </span>
                          <span className="font-medium text-slate-700">{sched.venue}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1 border-t border-slate-200/60">
                          <span className="text-amber-700 font-semibold flex items-center gap-1.5">
                            <Bell size={13} className="text-amber-600" /> Result Date:
                          </span>
                          <span className="font-bold text-amber-800">{prettyDate(sched.resultDate)}</span>
                        </div>
                      </div>

                      {sched.syllabusScope && (
                        <p className="text-[11px] text-slate-500 line-clamp-2">
                          <strong className="text-slate-700">Scope:</strong> {sched.syllabusScope}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 mt-3 flex items-center justify-between gap-2">
                      <Button size="sm" variant="white" onClick={() => printScheduleNotice(sched)} className="text-xs !py-1 !px-2.5">
                        <Printer size={13} /> Print
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setSelectedScheduleForNotify(sched)} className="text-xs !py-1 !px-2.5 text-emerald-700 border-emerald-200 bg-emerald-50 hover:bg-emerald-100">
                        <Share2 size={13} /> Notify Students
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RESULTS & SCORECARDS */}
        {activeTab === 'Results & Scorecards' && (
          <div className="mt-4">
            {filteredResults.length === 0 ? (
              <EmptyState
                icon={<Award size={20} />}
                title="No examination results recorded yet"
                sub="Click 'Grade & Award Marks' to record official marks and publish transcripts."
              />
            ) : (
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full text-sm min-w-[880px]">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100 font-bold">
                      <th className="py-2.5 pr-3">Student & ID</th>
                      <th className="py-2.5 pr-3">Program & Class</th>
                      <th className="py-2.5 pr-3">Term & Date</th>
                      <th className="py-2.5 pr-3">Marks Obtained</th>
                      <th className="py-2.5 pr-3">Percentage</th>
                      <th className="py-2.5 pr-3">Grade</th>
                      <th className="py-2.5 pr-3">Mobile Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium">
                    {filteredResults.map(res => (
                      <tr key={res.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={res.studentName} tone={2} size={32} />
                            <div>
                              <div className="font-extrabold text-slate-900 text-xs">{res.studentName}</div>
                              <div className="text-[10px] text-royal-600 font-mono font-bold">{res.grNumber}</div>
                            </div>
                          </div>
                        </td>

                        <td className="py-2.5 pr-3">
                          <div className="text-xs font-semibold text-slate-700">
                            {res.program === 'ENGLISH_ACADEMY' ? 'English Academy' : res.program || 'Academic Coaching'}
                          </div>
                          <div className="text-[10px] text-slate-400">{res.batch}</div>
                        </td>

                        <td className="py-2.5 pr-3">
                          <div className="text-xs font-bold text-amber-700">{(res.term || '').replace(/_/g, ' ')}</div>
                          <div className="text-[10px] text-slate-400">{prettyDate(res.examDate)}</div>
                        </td>

                        <td className="py-2.5 pr-3 font-bold text-slate-900 text-xs">
                          {res.obtainedTotal} <span className="text-slate-400 font-normal">/ {res.maxTotal}</span>
                        </td>

                        <td className="py-2.5 pr-3 font-bold text-royal-600 text-xs">
                          {(res.percentage || 0).toFixed(1)}%
                        </td>

                        <td className="py-2.5 pr-3">
                          <Badge tone={
                            res.grade === 'A+' ? 'green' :
                            res.grade === 'A' ? 'blue' :
                            res.grade === 'B' ? 'blue' :
                            res.grade === 'C' ? 'amber' : 'red'
                          }>
                            {res.grade}
                          </Badge>
                        </td>

                        <td className="py-2.5 pr-3">
                          <button
                            onClick={() => togglePublishStatus(res)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition border ${
                              res.status === 'PUBLISHED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                            title="Click to toggle mobile app visibility"
                          >
                            <Eye size={11} /> {res.status}
                          </button>
                        </td>

                        <td className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button size="sm" variant="white" onClick={() => printTranscriptPdf(res)} title="Print A4 Official Transcript" className="!py-1 !px-2.5 text-xs">
                              <Printer size={13} /> Transcript
                            </Button>
                            <a
                              href={generateResultWhatsAppLink(res)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-xl border border-emerald-200 transition"
                              title="Send Result via WhatsApp"
                            >
                              <MessageCircle size={13} /> WhatsApp
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* MODAL 1: CREATE EXAM SCHEDULE */}
      <Modal open={isScheduleModalOpen} onClose={() => setIsScheduleModalOpen(false)} title="Create Examination Schedule & Notice" wide>
        <form onSubmit={handleCreateSchedule} className="space-y-3.5">
          <Field label="Examination Title *">
            <Input
              required
              placeholder="e.g. Mid-Term Assessment or Class 10 Board Mock Exams"
              value={scheduleForm.title}
              onChange={(e) => setScheduleForm({ ...scheduleForm, title: e.target.value })}
              className="text-xs font-semibold"
            />
          </Field>

          <div className="grid md:grid-cols-3 gap-3">
            <Field label="Campus Branch *">
              <Select
                value={scheduleForm.branch}
                onChange={(e) => setScheduleForm({ ...scheduleForm, branch: e.target.value as BranchKey })}
                className="text-xs"
              >
                <option value="campus_1">Campus 1 (Main)</option>
                <option value="campus_2">Campus 2 (Science Wing)</option>
                <option value="english">English Language Academy</option>
              </Select>
            </Field>

            <Field label="Program *">
              <Select
                value={scheduleForm.program}
                onChange={(e) => setScheduleForm({ ...scheduleForm, program: e.target.value as any })}
                className="text-xs"
              >
                <option value="ENGLISH_ACADEMY">English Academy</option>
                <option value="REGULAR_COACHING">Academic Coaching</option>
                <option value="BOTH">Both Programs</option>
              </Select>
            </Field>

            <Field label="Target Batch / Class">
              <Input
                placeholder="e.g. Matric Science or Level 2"
                value={scheduleForm.batch}
                onChange={(e) => setScheduleForm({ ...scheduleForm, batch: e.target.value })}
                className="text-xs"
              />
            </Field>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <Field label="Subject / Module *">
              <Input
                required
                placeholder="e.g. Physics / English Paper 1"
                value={scheduleForm.subject}
                onChange={(e) => setScheduleForm({ ...scheduleForm, subject: e.target.value })}
                className="text-xs"
              />
            </Field>

            <Field label="Venue / Hall *">
              <Input
                required
                value={scheduleForm.venue}
                onChange={(e) => setScheduleForm({ ...scheduleForm, venue: e.target.value })}
                className="text-xs"
              />
            </Field>
          </div>

          <div className="grid md:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
            <Field label="Exam Date *">
              <Input
                type="date"
                required
                value={scheduleForm.examDate}
                onChange={(e) => setScheduleForm({ ...scheduleForm, examDate: e.target.value })}
                className="text-xs font-bold text-royal-700 bg-white"
              />
            </Field>

            <Field label="Expected Result Announcement Date *">
              <Input
                type="date"
                required
                value={scheduleForm.resultDate}
                onChange={(e) => setScheduleForm({ ...scheduleForm, resultDate: e.target.value })}
                className="text-xs font-bold text-amber-700 bg-white"
              />
            </Field>
          </div>

          <div className="grid md:grid-cols-4 gap-3">
            <Field label="Start Time">
              <Input
                value={scheduleForm.startTime}
                onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })}
                className="text-xs"
              />
            </Field>

            <Field label="End Time">
              <Input
                value={scheduleForm.endTime}
                onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })}
                className="text-xs"
              />
            </Field>

            <Field label="Total Marks">
              <Input
                type="number"
                value={scheduleForm.totalMarks}
                onChange={(e) => setScheduleForm({ ...scheduleForm, totalMarks: Number(e.target.value) })}
                className="text-xs"
              />
            </Field>

            <Field label="Passing Marks">
              <Input
                type="number"
                value={scheduleForm.passingMarks}
                onChange={(e) => setScheduleForm({ ...scheduleForm, passingMarks: Number(e.target.value) })}
                className="text-xs"
              />
            </Field>
          </div>

          <Field label="Syllabus Scope">
            <Input
              placeholder="e.g. Chapters 1 to 5 + Practical Grammar & Essay Writing"
              value={scheduleForm.syllabusScope}
              onChange={(e) => setScheduleForm({ ...scheduleForm, syllabusScope: e.target.value })}
              className="text-xs"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="white" onClick={() => setIsScheduleModalOpen(false)}>
              <X size={14} /> Cancel
            </Button>
            <Button type="submit" variant="primary">
              <Calendar size={14} /> Save Schedule & Announce
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: NOTIFY STUDENTS OF EXAM */}
      <Modal open={!!selectedScheduleForNotify} onClose={() => setSelectedScheduleForNotify(null)} title="Dispatch WhatsApp Timetables" wide>
        {selectedScheduleForNotify && (
          <div className="space-y-4">
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-900">
              <div className="font-bold flex items-center gap-1.5">
                <Bell size={14} className="text-amber-600" />
                {selectedScheduleForNotify.title} ({selectedScheduleForNotify.subject})
              </div>
              <div className="text-[11px] text-amber-700 mt-0.5">
                Exam Date: <strong>{prettyDate(selectedScheduleForNotify.examDate)}</strong> • Result Date: <strong>{prettyDate(selectedScheduleForNotify.resultDate)}</strong>
              </div>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(state.students || [])
                .filter(s => 
                  (selectedScheduleForNotify.branch === 'campus_1' || s.branch === selectedScheduleForNotify.branch) &&
                  (selectedScheduleForNotify.batch === 'All Batches' || s.batch === selectedScheduleForNotify.batch || !selectedScheduleForNotify.batch)
                )
                .map(student => (
                  <div key={student.id} className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {student.fullName || (student as any).name}{' '}
                        <span className="font-mono text-royal-600 text-[10px]">({student.grNumber || student.studentId || student.id})</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {student.batch || 'Class'} • Phone: {student.guardianPhone || student.phone || 'N/A'}
                      </div>
                    </div>

                    <a
                      href={generateScheduleWhatsAppLink(student, selectedScheduleForNotify)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                    >
                      <Send size={12} /> Send WhatsApp
                    </a>
                  </div>
                ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <Button variant="primary" onClick={() => setSelectedScheduleForNotify(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 3: GRADE & AWARD MARKS */}
      <Modal open={isGradingModalOpen} onClose={() => setIsGradingModalOpen(false)} title="Student Examination Assessment & Grading" wide>
        <form onSubmit={handleSaveResult} className="space-y-3.5">
          <Field label="Select Student *">
            <Select
              required
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="text-xs"
            >
              <option value="">-- Choose Student by ID / Name --</option>
              {(state.students || []).map(s => (
                <option key={s.id} value={s.id}>
                  [{s.grNumber || s.studentId || s.id}] {s.fullName || (s as any).name} - {s.branch === 'english' ? 'English Academy' : s.program || 'Academic Coaching'} ({s.batch || 'Class'})
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid md:grid-cols-2 gap-3">
            <Field label="Assessment Term">
              <Select
                value={examTerm}
                onChange={(e) => setExamTerm(e.target.value as any)}
                className="text-xs font-bold"
              >
                <option value="MID_TERM">Mid Term Examination</option>
                <option value="FINAL_EXAM">Final Term Examination</option>
                <option value="MOCK_TEST">Board Mock Test</option>
                <option value="MONTHLY_TEST">Monthly Evaluation</option>
              </Select>
            </Field>

            <Field label="Exam Date">
              <Input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="text-xs"
              />
            </Field>
          </div>

          {/* Assessment Components */}
          {selectedStudentId && ((state.students || []).find(s => s.id === selectedStudentId)?.branch === 'english' || ((state.students || []).find(s => s.id === selectedStudentId)?.program || '').toLowerCase().includes('english')) ? (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2.5">
              <div className="text-[10px] font-bold uppercase text-royal-600 tracking-wider">
                Cambridge 4-Component Weighting (40 / 30 / 20 / 10)
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                <Field label="Reading (Max 40)">
                  <Input
                    type="number"
                    min="0"
                    max="40"
                    value={reading}
                    onChange={(e) => setReading(Math.min(40, Number(e.target.value)))}
                    className="text-xs"
                  />
                </Field>
                <Field label="Writing (Max 30)">
                  <Input
                    type="number"
                    min="0"
                    max="30"
                    value={writing}
                    onChange={(e) => setWriting(Math.min(30, Number(e.target.value)))}
                    className="text-xs"
                  />
                </Field>
                <Field label="Listening (Max 20)">
                  <Input
                    type="number"
                    min="0"
                    max="20"
                    value={listening}
                    onChange={(e) => setListening(Math.min(20, Number(e.target.value)))}
                    className="text-xs"
                  />
                </Field>
                <Field label="Speaking (Max 10)">
                  <Input
                    type="number"
                    min="0"
                    max="10"
                    value={speaking}
                    onChange={(e) => setSpeaking(Math.min(10, Number(e.target.value)))}
                    className="text-xs"
                  />
                </Field>
              </div>
              <div className="text-right text-xs font-bold text-emerald-700">
                Total: {calculatedEnglishScore} / 100 (Grade {letterGrade(calculatedEnglishScore).grade})
              </div>
            </div>
          ) : selectedStudentId ? (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2.5">
              <div className="text-[10px] font-bold uppercase text-royal-600 tracking-wider">
                Regular Coaching Board Subject Scores (Out of 100)
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                {Object.entries(coachingScores).map(([sub, score]) => (
                  <Field key={sub} label={sub}>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={score}
                      onChange={(e) => setCoachingScores({ ...coachingScores, [sub]: Number(e.target.value) })}
                      className="text-xs font-semibold"
                    />
                  </Field>
                ))}
              </div>
              <div className="text-right text-xs font-bold text-emerald-700">
                Calculated Total: {coachingCalculations.obtained} / {coachingCalculations.total} ({coachingCalculations.pct.toFixed(1)}% — Grade {letterGrade(coachingCalculations.pct).grade})
              </div>
            </div>
          ) : null}

          <Field label="Teacher & Examiner Remarks">
            <Input
              placeholder="e.g. Excellent conceptual clarity. Needs focus on writing mechanics."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="text-xs"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="white" onClick={() => setIsGradingModalOpen(false)}>
              <X size={14} /> Cancel
            </Button>
            <Button type="submit" variant="primary">
              <Award size={14} /> Save & Publish Result
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};