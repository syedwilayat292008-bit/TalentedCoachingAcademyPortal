import React, { useMemo, useState } from 'react';
import { 
  CreditCard, 
  Download, 
  Search, 
  Users, 
  MessageCircle,
  Edit,
  Save,
  X,
  Smartphone,
  Copy,
  Check,
  KeyRound,
  GraduationCap,
  Plus,
  Mail,
  Lock,
  Eye,
  EyeOff,
  RefreshCw,
  Printer,
  QrCode
} from 'lucide-react';
import { 
  Avatar, 
  Badge, 
  Button, 
  Card, 
  EmptyState, 
  Field, 
  Input, 
  Modal, 
  QRImage, 
  Select, 
  statusTone, 
  Tabs 
} from '../components/ui';
import { useStore } from '../lib/store';
import type { Student, StudentStatus, Teacher } from '../lib/types';
import { 
  A4_CSS, 
  idCardHtml, 
  printHtml 
} from '../lib/print';
import { 
  BRANCH_LABEL, 
  CAMPUS, 
  downloadCSV, 
  formatPKR, 
  prettyDate, 
  cleanPkPhone,
  verifyPath
} from '../lib/utils';

const STUDENT_STATUSES: StudentStatus[] = ['Active', 'Inactive', 'Graduated', 'Left'];
const TEACHER_STATUSES = ['Active', 'On Leave', 'Resigned'];

export function Students() {
  const { state, setState, queueMutation, logAudit } = useStore();

  // Directory Switcher: 'STUDENTS' | 'TEACHERS'
  const [activeDirectory, setActiveDirectory] = useState<'STUDENTS' | 'TEACHERS'>('STUDENTS');

  // Search & Filters
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('All');
  const [status, setStatus] = useState('All');
  const [copiedAppId, setCopiedAppId] = useState(false);
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});

  const todayDateStr = new Date().toISOString().split('T')[0];

  // -------------------------------------------------------------
  // STUDENT HELPERS & STATE (LOGIN ONLY VIA STUDENT ID)
  // -------------------------------------------------------------
  const [studentProfile, setStudentProfile] = useState<Student | null>(null);
  const [studentTab, setStudentTab] = useState('Bio / PVC');
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState({
    studentId: '',
    fullName: '',
    fatherName: '',
    grNumber: '',
    branch: 'CAMPUS_1',
    program: 'REGULAR_COACHING',
    phone: '',
    guardianPhone: '',
    cnicBForm: '',
    dob: '',
    gender: 'Male',
    address: '',
    monthlyFee: 0,
    discount: 0,
    balanceDue: 0,
    status: 'Active' as StudentStatus,
  });

  const getStudentName = (s: Student) => s.fullName || (s as any).name || 'Unknown Student';
  const getStudentAppId = (s: Student) => s.studentId || (s as any).appLoginId || s.grNumber || s.id || 'N/A';
  const getStudentGr = (s: Student) => s.grNumber || s.id || 'N/A';
  const getStudentFather = (s: Student) => s.fatherName || 'Guardian';
  const getStudentDues = (s: Student) => s.balanceDue ?? (s as any).outstanding ?? 0;
  const getStudentFee = (s: Student) => s.monthlyFee ?? 0;
  const getStudentConcession = (s: Student) => s.discount ?? (s as any).concession ?? 0;
  
  const getStudentBranch = (b?: string) => {
    if (!b) return 'General Campus';
    if ((BRANCH_LABEL as any)?.[b]) return (BRANCH_LABEL as any)[b];
    return typeof b === 'string' ? b.replace(/_/g, ' ') : 'General Campus';
  };

  const getStudentProgram = (p?: string) => {
    if (!p) return 'General Program';
    if (p === 'ENGLISH_ACADEMY') return 'English Academy';
    if (p === 'REGULAR_COACHING') return 'Coaching';
    return typeof p === 'string' ? p.replace(/_/g, ' ') : p;
  };

  const getStudentStatus = (s: Student): StudentStatus => {
    const raw = (s.status || 'Active').toLowerCase();
    if (raw === 'active') return 'Active';
    if (raw === 'suspended' || raw === 'inactive') return 'Inactive';
    if (raw === 'passed_out' || raw === 'graduated') return 'Graduated';
    if (raw === 'struck_off' || raw === 'left') return 'Left';
    return 'Active';
  };

  const startEditStudent = (s: Student) => {
    setEditingStudent(s);
    setEditForm({
      studentId: getStudentAppId(s),
      fullName: getStudentName(s),
      fatherName: getStudentFather(s),
      grNumber: getStudentGr(s),
      branch: s.branch || 'CAMPUS_1',
      program: s.program || 'REGULAR_COACHING',
      phone: s.phone || '',
      guardianPhone: s.guardianPhone || '',
      cnicBForm: s.cnicBForm || (s as any).guardianCnic || '',
      dob: (s as any).dob || '',
      gender: (s as any).gender || 'Male',
      address: s.address || '',
      monthlyFee: getStudentFee(s),
      discount: getStudentConcession(s),
      balanceDue: getStudentDues(s),
      status: getStudentStatus(s),
    });
  };

  const handleSaveStudentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const canonicalStatus = 
      editForm.status === 'Active' ? 'ACTIVE' :
      editForm.status === 'Inactive' ? 'SUSPENDED' :
      editForm.status === 'Graduated' ? 'PASSED_OUT' : 'STRUCK_OFF';

    const updatedStudent: Student = {
      ...editingStudent,
      studentId: editForm.studentId.trim(),
      appLoginId: editForm.studentId.trim() as any,
      fullName: editForm.fullName.trim(),
      name: editForm.fullName.trim(),
      fatherName: editForm.fatherName.trim(),
      grNumber: editForm.grNumber.trim(),
      branch: editForm.branch,
      program: editForm.program,
      phone: editForm.phone.trim(),
      guardianPhone: editForm.guardianPhone.trim(),
      cnicBForm: editForm.cnicBForm.trim(),
      dob: editForm.dob,
      gender: editForm.gender as any,
      address: editForm.address.trim(),
      monthlyFee: Number(editForm.monthlyFee) || 0,
      discount: Number(editForm.discount) || 0,
      balanceDue: Number(editForm.balanceDue) || 0,
      status: canonicalStatus as any,
    };

    queueMutation('students', editingStudent.id, 'set', updatedStudent);
    setState((prev) => ({
      ...prev,
      students: prev.students.map((st) => st.id === editingStudent.id ? updatedStudent : st)
    }));

    if (studentProfile?.id === editingStudent.id) {
      setStudentProfile(updatedStudent);
    }
    logAudit('STUDENT_UPDATE', `Updated student details for ${getStudentName(updatedStudent)} (ID: ${getStudentAppId(updatedStudent)})`);
    setEditingStudent(null);
  };

  const filteredStudents = useMemo(() => (state.students || []).filter((s) => {
    const q = search.toLowerCase();
    const name = getStudentName(s).toLowerCase();
    const appId = getStudentAppId(s).toLowerCase();
    const gr = getStudentGr(s).toLowerCase();
    const father = getStudentFather(s).toLowerCase();
    const phone = (s.phone || '').toLowerCase();
    const matchQ = !q || name.includes(q) || appId.includes(q) || gr.includes(q) || father.includes(q) || phone.includes(q);
    const matchB = branch === 'All' || s.branch === branch || (s.branch as string)?.toUpperCase() === branch.toUpperCase();
    const currentStatus = getStudentStatus(s);
    const matchS = status === 'All' || currentStatus === status;
    return matchQ && matchB && matchS;
  }), [state.students, search, branch, status]);

  const generateWaStudentCredentialsLink = (st: Student) => {
    const rawNumber = st.guardianPhone || st.phone || '';
    const cleanNumber = cleanPkPhone(rawNumber);
    const appId = getStudentAppId(st);
    const msg = 
      `*${CAMPUS.name} — STUDENT PORTAL APP ACCESS*\n\n` +
      `Dear Parent / Student,\n\n` +
      `You can now access attendance, timetable, exam marks, and fee receipts directly on the *TCA Student Portal*.\n\n` +
      `📱 *Your Student Login ID:* *${appId}*\n\n` +
      `*(Note: Enter ONLY this Student ID to open your profile. No password is required.)*\n\n` +
      `📍 *Campus:* ${getStudentBranch(st.branch)}\n` +
      `📞 *Helpdesk:* ${CAMPUS.helpline}`;
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`;
  };

  // -------------------------------------------------------------
  // TEACHER HELPERS & STATE (LOGIN VIA EMAIL & PASSWORD)
  // -------------------------------------------------------------
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [teacherProfile, setTeacherProfile] = useState<Teacher | null>(null);
  const [isAddTeacherModal, setIsAddTeacherModal] = useState(false);

  const generateTeacherPassword = () => {
    const words = ['Tca', 'Prof', 'Lead', 'Edu', 'Pass'];
    const randomWord = words[Math.floor(Math.random() * words.length)];
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `${randomWord}@${randomNum}`;
  };

  const [teacherForm, setTeacherForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    staffId: '',
    branch: 'CAMPUS_1',
    subjects: 'Physics',
    batches: 'Batch-A, Batch-B',
    baseSalary: 30000,
    hourlyRate: 800,
    status: 'Active',
  });

  const getTeacherStaffId = (t: Teacher) => {
    return (t as any).staffId || (t as any).code || (t as any).teacherId || `TCA-FAC-${t.id.slice(0, 4).toUpperCase()}`;
  };

  const getTeacherName = (t: Teacher) => t.fullName || (t as any).name || 'Faculty Member';
  const getTeacherEmail = (t: Teacher) => t.email || `${getTeacherName(t).toLowerCase().replace(/\s+/g, '')}@tca.edu.pk`;
  const getTeacherPassword = (t: Teacher) => (t as any).password || (t as any).pass || (t as any).appPin || 'Tca@2025';
  const getTeacherBaseSalary = (t: Teacher) => Number((t as any).baseSalary || (t as any).salary || 30000);

  const startEditTeacher = (t: Teacher) => {
    setEditingTeacher(t);
    setTeacherForm({
      fullName: getTeacherName(t),
      phone: t.phone || '',
      email: getTeacherEmail(t),
      password: getTeacherPassword(t),
      staffId: getTeacherStaffId(t),
      branch: (t as any).branch || 'CAMPUS_1',
      subjects: Array.isArray(t.subjects) ? t.subjects.join(', ') : (t.subjects || 'General'),
      batches: Array.isArray(t.batches) ? t.batches.join(', ') : (t.batches || 'All Batches'),
      baseSalary: getTeacherBaseSalary(t),
      hourlyRate: (t as any).hourlyRate || 800,
      status: t.status || 'Active',
    });
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanStaffId = teacherForm.staffId.trim() || `TCA-FAC-${Date.now().toString().slice(-4)}`;
    const finalEmail = teacherForm.email.trim().toLowerCase();
    const finalPassword = teacherForm.password.trim() || 'Tca@2025';

    const payload: any = {
      fullName: teacherForm.fullName.trim(),
      name: teacherForm.fullName.trim(),
      phone: teacherForm.phone.trim(),
      email: finalEmail,
      password: finalPassword,
      staffId: cleanStaffId,
      branch: teacherForm.branch,
      subjects: teacherForm.subjects.split(',').map((s) => s.trim()).filter(Boolean),
      batches: teacherForm.batches.split(',').map((b) => b.trim()).filter(Boolean),
      baseSalary: Number(teacherForm.baseSalary) || 0,
      salary: Number(teacherForm.baseSalary) || 0,
      hourlyRate: Number(teacherForm.hourlyRate) || 0,
      status: teacherForm.status,
    };

    if (editingTeacher) {
      const updatedTeacher = { ...editingTeacher, ...payload };
      queueMutation('teachers', editingTeacher.id, 'set', updatedTeacher);
      setState((prev) => ({
        ...prev,
        teachers: (prev.teachers || []).map((t) => t.id === editingTeacher.id ? updatedTeacher : t)
      }));
      logAudit('TEACHER_UPDATE', `Updated faculty credentials for ${teacherForm.fullName} (${finalEmail})`);
    } else {
      const newTeacher = { id: `fac-${Date.now()}`, ...payload };
      queueMutation('teachers', newTeacher.id, 'set', newTeacher);
      setState((prev) => ({
        ...prev,
        teachers: [...(prev.teachers || []), newTeacher]
      }));
      logAudit('TEACHER_ADD', `Enrolled faculty: ${teacherForm.fullName} with Email: ${finalEmail}`);
    }
    setEditingTeacher(null);
    setIsAddTeacherModal(false);
  };

  const filteredTeachers = useMemo(() => ((state.teachers as Teacher[]) || []).filter((t) => {
    const q = search.toLowerCase();
    const name = getTeacherName(t).toLowerCase();
    const staffId = getTeacherStaffId(t).toLowerCase();
    const email = getTeacherEmail(t).toLowerCase();
    const phone = (t.phone || '').toLowerCase();
    const sub = (Array.isArray(t.subjects) ? t.subjects.join(' ') : (t.subjects || '')).toLowerCase();
    const matchQ = !q || name.includes(q) || staffId.includes(q) || email.includes(q) || phone.includes(q) || sub.includes(q);
    const matchB = branch === 'All' || (t as any).branch === branch;
    const matchS = status === 'All' || (t.status || 'Active') === status;
    return matchQ && matchB && matchS;
  }), [state.teachers, search, branch, status]);

  // PVC Card Print Generators
  const printStudentCard = async (s: Student) => {
    const html = await idCardHtml(s);
    printHtml(`PVC Card ${getStudentAppId(s)}`, html, A4_CSS);
    logAudit('PRINT_PVC', `Printed PVC badge for student ${getStudentName(s)}`);
  };

  const printTeacherCard = (t: Teacher) => {
    const staffId = getTeacherStaffId(t);
    const tName = getTeacherName(t);
    const sub = Array.isArray(t.subjects) ? t.subjects.join(', ') : (t.subjects || 'Senior Faculty');
    const teacherCardHtml = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <div style="width: 325px; height: 204px; border: 2px solid #1E3A8A; border-radius: 12px; padding: 12px; background: #0F172A; color: #FFFFFF; position: relative; box-sizing: border-box; overflow: hidden;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 6px;">
            <div>
              <div style="font-size: 11px; font-weight: 900; letter-spacing: 0.5px;">${CAMPUS.name}</div>
              <div style="font-size: 8px; color: #60A5FA;">FACULTY TURNSTILE ACCESS PASS</div>
            </div>
            <span style="background: #2563EB; font-size: 8px; font-weight: bold; padding: 2px 6px; border-radius: 4px;">FACULTY</span>
          </div>
          <div style="display: flex; gap: 12px; margin-top: 10px; align-items: center;">
            <div style="width: 60px; height: 70px; background: #1E293B; border: 1px solid #475569; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 900; color: #60A5FA;">
              ${tName.charAt(0)}
            </div>
            <div>
              <div style="font-size: 13px; font-weight: 800; color: #FFFFFF;">${tName}</div>
              <div style="font-size: 10px; color: #93C5FD; font-weight: 600; margin-top: 2px;">${sub}</div>
              <div style="font-size: 9px; color: #94A3B8; margin-top: 4px; font-family: monospace;">Staff ID: <strong>${staffId}</strong></div>
              <div style="font-size: 9px; color: #94A3B8; font-family: monospace;">Login: ${getTeacherEmail(t)}</div>
            </div>
          </div>
          <div style="position: absolute; bottom: 8px; left: 12px; right: 12px; display: flex; justify-content: space-between; border-top: 1px solid #334155; padding-top: 6px; font-size: 8px; color: #64748B;">
            <span>||||| ${staffId} |||||</span>
            <span style="color: #10B981; font-weight: bold;">AUTHORIZED FACULTY</span>
          </div>
        </div>
      </div>
    `;
    printHtml(`Faculty PVC - ${staffId}`, teacherCardHtml, A4_CSS);
    logAudit('PRINT_PVC', `Printed PVC badge for faculty ${tName} (${staffId})`);
  };

  const generateTeacherWaCredentials = (t: Teacher) => {
    const cleanNumber = cleanPkPhone(t.phone || '');
    const staffId = getTeacherStaffId(t);
    const email = getTeacherEmail(t);
    const password = getTeacherPassword(t);
    const msg = 
      `*${CAMPUS.name} — FACULTY PORTAL & APP CREDENTIALS*\n\n` +
      `Respected *${getTeacherName(t)}*,\n\n` +
      `Here are your secure credentials to log in to the TCA Faculty App & Portal:\n\n` +
      `📧 *Login Email:* *${email}*\n` +
      `🔑 *Password:* *${password}*\n` +
      `🏷️ *Staff Turnstile Gate ID:* *${staffId}*\n\n` +
      `📍 *Campus:* ${CAMPUS.address}\n` +
      `📞 *Admin Helpline:* ${CAMPUS.helpline}`;
    return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`;
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPasswordMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* DIRECTORY SWITCHER HEADER */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-royal-500/10 border border-royal-500/20 text-royal-600 flex items-center justify-center shrink-0">
              {activeDirectory === 'STUDENTS' ? <Users size={22} /> : <GraduationCap size={22} />}
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg font-display font-extrabold text-ink-900">
                  {activeDirectory === 'STUDENTS' ? 'Student Master Directory' : 'Faculty & Teacher Directory'}
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                  {activeDirectory === 'STUDENTS' ? 'Student ID Login' : 'Email & Password Auth'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {activeDirectory === 'STUDENTS' 
                  ? `${state.students.length} students enrolled • Scannable Gate barcodes • Login strictly with Student ID`
                  : `${(state.teachers || []).length} registered faculty • Email & Password authentication • Turnstile Gate Staff Pass`}
              </p>
            </div>
          </div>

          {/* Directory Tabs Switcher */}
          <div className="flex items-center gap-2 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80">
            <button
              onClick={() => { setActiveDirectory('STUDENTS'); setSearch(''); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeDirectory === 'STUDENTS'
                  ? 'bg-white text-royal-700 shadow-sm border border-slate-200/60'
                  : 'text-slate-600 hover:text-ink-900'
              }`}
            >
              <Users size={15} />
              Students ({state.students.length})
            </button>
            <button
              onClick={() => { setActiveDirectory('TEACHERS'); setSearch(''); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeDirectory === 'TEACHERS'
                  ? 'bg-white text-royal-700 shadow-sm border border-slate-200/60'
                  : 'text-slate-600 hover:text-ink-900'
              }`}
            >
              <GraduationCap size={15} />
              Faculty ({(state.teachers || []).length})
            </button>
          </div>
        </div>

        {/* CONTROLS STRIP */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
            <div className="relative flex-1 max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
                placeholder={activeDirectory === 'STUDENTS' ? 'Search student name / Student ID / phone...' : 'Search teacher name / Staff ID / email...'} 
                className="pl-8 text-xs" 
              />
            </div>

            <Select value={branch} onChange={(e) => setBranch(e.target.value)} className="w-40 text-xs">
              <option value="All">All Branches</option>
              <option value="CAMPUS_1">Campus 1 (Main)</option>
              <option value="CAMPUS_2">Campus 2</option>
              <option value="GIRLS_WING">Girls Wing</option>
            </Select>

            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-32 text-xs">
              <option value="All">All Statuses</option>
              {(activeDirectory === 'STUDENTS' ? STUDENT_STATUSES : TEACHER_STATUSES).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2">
            {activeDirectory === 'STUDENTS' ? (
              <Button 
                variant="dark" 
                onClick={() => {
                  const rows = [
                    ['Student App ID', 'GR Serial', 'Name', 'Father Name', 'Branch', 'Program', 'Status', 'Phone', 'Monthly Fee', 'Dues'],
                    ...filteredStudents.map((s) => [
                      getStudentAppId(s),
                      getStudentGr(s),
                      getStudentName(s),
                      getStudentFather(s),
                      getStudentBranch(s.branch),
                      s.program || 'N/A',
                      getStudentStatus(s),
                      s.phone || 'N/A',
                      getStudentFee(s),
                      getStudentDues(s),
                    ]),
                  ];
                  downloadCSV(`tca-students-${todayDateStr}.csv`, rows);
                }} 
                className="text-xs"
              >
                <Download size={14} /> Export CSV
              </Button>
            ) : (
              <Button 
                variant="dark" 
                onClick={() => {
                  setEditingTeacher(null);
                  setTeacherForm({
                    fullName: '',
                    phone: '',
                    email: '',
                    password: generateTeacherPassword(),
                    staffId: `TCA-FAC-${String((state.teachers || []).length + 101)}`,
                    branch: 'CAMPUS_1',
                    subjects: 'Mathematics',
                    batches: 'Batch-A',
                    baseSalary: 30000,
                    hourlyRate: 800,
                    status: 'Active',
                  });
                  setIsAddTeacherModal(true);
                }} 
                className="text-xs"
              >
                <Plus size={14} /> Enroll Faculty Member
              </Button>
            )}
          </div>
        </div>

        {/* ----------------------------------------------------------- */}
        {/* VIEW 1: STUDENTS DIRECTORY (LOGIN ONLY WITH STUDENT ID)    */}
        {/* ----------------------------------------------------------- */}
        {activeDirectory === 'STUDENTS' && (
          <div className="mt-4">
            {filteredStudents.length === 0 ? (
              <EmptyState 
                icon={<Users size={20} />} 
                title="No students found" 
                sub="Try adjusting your search criteria, branch, or status filter." 
              />
            ) : (
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full text-sm min-w-[920px]">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                      <th className="py-2 pr-3">Student & Login ID</th>
                      <th className="py-2 pr-3">Program & Campus</th>
                      <th className="py-2 pr-3">Contact</th>
                      <th className="py-2 pr-3">Monthly Fee</th>
                      <th className="py-2 pr-3">Dues</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((s) => {
                      const studentName = getStudentName(s);
                      const appId = getStudentAppId(s);
                      const dues = getStudentDues(s);
                      const studentStatus = getStudentStatus(s);

                      return (
                        <tr 
                          key={s.id} 
                          className="border-b border-slate-50 hover:bg-mist/70 transition cursor-pointer" 
                          onClick={() => { setStudentProfile(s); setStudentTab('Bio / PVC'); }}
                        >
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={studentName} tone={(s as any).tone || 'indigo'} size={34} />
                              <div>
                                <div className="font-bold text-ink-900 leading-tight text-xs">{studentName}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span 
                                    className="text-[10px] text-royal-700 font-mono font-bold bg-royal-50 px-1.5 py-0.5 rounded border border-royal-100" 
                                    title="Student logs in using ONLY this ID"
                                  >
                                    ID: {appId}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="text-xs font-semibold text-slate-700">
                              {getStudentProgram(s.program)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {getStudentBranch(s.branch)}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-slate-500 font-mono">{s.phone || 'N/A'}</td>
                          <td className="py-2.5 pr-3 text-xs font-semibold text-ink-900">
                            {formatPKR(getStudentFee(s))}
                          </td>
                          <td className="py-2.5 pr-3">
                            {dues > 0 ? (
                              <Badge tone="red">{formatPKR(dues)}</Badge>
                            ) : (
                              <Badge tone="green">Clear</Badge>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge tone={statusTone(studentStatus)}>{studentStatus}</Badge>
                          </td>
                          <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1.5">
                              <Button size="sm" variant="white" onClick={() => startEditStudent(s)} title="Edit Student">
                                <Edit size={13} />
                              </Button>
                              <a
                                href={generateWaStudentCredentialsLink(s)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 text-emerald-600 transition"
                                title="Send Student Login ID via WhatsApp"
                              >
                                <MessageCircle size={13} />
                              </a>
                              <Button size="sm" variant="white" onClick={() => { setStudentProfile(s); setStudentTab('Bio / PVC'); }}>
                                <QrCode size={13} />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => printStudentCard(s)}>
                                <CreditCard size={13} /> Print PVC
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ----------------------------------------------------------- */}
        {/* VIEW 2: FACULTY DIRECTORY (EMAIL + PASSWORD + GATE PASS)   */}
        {/* ----------------------------------------------------------- */}
        {activeDirectory === 'TEACHERS' && (
          <div className="mt-4">
            {filteredTeachers.length === 0 ? (
              <EmptyState 
                icon={<GraduationCap size={20} />} 
                title="No faculty members found" 
                sub="Click 'Enroll Faculty Member' to register faculty with Email & Password credentials." 
              />
            ) : (
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full text-sm min-w-[960px]">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                      <th className="py-2 pr-3">Faculty & Staff ID</th>
                      <th className="py-2 pr-3">Login Email & Password</th>
                      <th className="py-2 pr-3">Specialization & Batches</th>
                      <th className="py-2 pr-3">Base Salary</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTeachers.map((t) => {
                      const teacherName = getTeacherName(t);
                      const staffId = getTeacherStaffId(t);
                      const email = getTeacherEmail(t);
                      const password = getTeacherPassword(t);
                      const isPasswordVisible = !!showPasswordMap[t.id];
                      const baseSalary = getTeacherBaseSalary(t);

                      return (
                        <tr 
                          key={t.id} 
                          className="border-b border-slate-50 hover:bg-mist/70 transition cursor-pointer"
                          onClick={() => setTeacherProfile(t)}
                        >
                          {/* 1. FACULTY NAME & STAFF GATE ID */}
                          <td className="py-2.5 pr-3">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={teacherName} tone="indigo" size={34} />
                              <div>
                                <div className="font-bold text-ink-900 leading-tight text-xs">{teacherName}</div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className="text-[10px] text-royal-700 font-mono font-bold bg-royal-50 px-1.5 py-0.5 rounded border border-royal-100/50">
                                    Turnstile: {staffId}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 2. EMAIL & PASSWORD AUTH COLUMN */}
                          <td className="py-2.5 pr-3" onClick={(e) => e.stopPropagation()}>
                            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                              <Mail size={12} className="text-slate-400" />
                              <span>{email}</span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Lock size={12} className="text-slate-400" />
                              <span className="font-mono text-xs text-royal-600 font-bold">
                                {isPasswordVisible ? password : '••••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(t.id)}
                                className="text-slate-400 hover:text-slate-600 p-0.5"
                                title={isPasswordVisible ? 'Hide Password' : 'Show Password'}
                              >
                                {isPasswordVisible ? <EyeOff size={12} /> : <Eye size={12} />}
                              </button>
                            </div>
                          </td>

                          {/* 3. SPECIALIZATION & BATCHES */}
                          <td className="py-2.5 pr-3">
                            <div className="text-xs font-semibold text-slate-700">
                              {Array.isArray(t.subjects) ? t.subjects.join(', ') : (t.subjects || 'All Subjects')}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {Array.isArray(t.batches) ? t.batches.join(', ') : (t.batches || 'General Batches')}
                            </div>
                          </td>

                          {/* 4. BASE SALARY */}
                          <td className="py-2.5 pr-3 text-xs font-bold text-ink-900">
                            {formatPKR(baseSalary)}
                          </td>

                          {/* 5. STATUS */}
                          <td className="py-2.5 pr-3">
                            <Badge tone={t.status === 'Active' ? 'green' : 'amber'}>
                              {t.status || 'Active'}
                            </Badge>
                          </td>

                          {/* 6. ACTIONS */}
                          <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-1.5">
                              <Button size="sm" variant="white" onClick={() => startEditTeacher(t)} title="Edit Faculty">
                                <Edit size={13} />
                              </Button>
                              <a
                                href={generateTeacherWaCredentials(t)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 text-emerald-600 transition"
                                title="Send Email & Password on WhatsApp"
                              >
                                <MessageCircle size={13} />
                              </a>
                              <Button size="sm" variant="white" onClick={() => setTeacherProfile(t)} title="View Gate Pass">
                                <QrCode size={13} />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => printTeacherCard(t)} title="Print PVC Card">
                                <CreditCard size={13} /> Print PVC
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ------------------------------------------------------------- */}
      {/* TEACHER PROFILE & PVC MODAL                                   */}
      {/* ------------------------------------------------------------- */}
      <Modal open={!!teacherProfile} onClose={() => setTeacherProfile(null)} title="Faculty Profile & Smart PVC Pass" wide>
        {teacherProfile && (() => {
          const staffId = getTeacherStaffId(teacherProfile);
          const teacherName = getTeacherName(teacherProfile);
          const email = getTeacherEmail(teacherProfile);
          const password = getTeacherPassword(teacherProfile);
          const base = getTeacherBaseSalary(teacherProfile);

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3.5">
                  <Avatar name={teacherName} tone="indigo" size={54} />
                  <div>
                    <h2 className="text-base font-extrabold text-ink-900 leading-tight">{teacherName}</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Email: <span className="font-bold text-royal-700">{email}</span> • 
                      Gate ID: <span className="font-mono font-bold text-slate-700">{staffId}</span>
                    </p>
                    <div className="flex gap-1.5 mt-1.5">
                      <Badge tone={teacherProfile.status === 'Active' ? 'green' : 'amber'}>
                        {teacherProfile.status || 'Active'}
                      </Badge>
                      <Badge tone="blue">Base Salary: {formatPKR(base)}</Badge>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => printTeacherCard(teacherProfile)}>
                    <Printer size={14} /> Print CR80 PVC Pass
                  </Button>
                </div>
              </div>

              {/* TEACHER CREDENTIALS SUMMARY BOX */}
              <div className="p-3 bg-slate-900 text-white rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow">
                <div className="space-y-1">
                  <div className="text-[10px] uppercase font-bold text-royal-300">Teacher App Login Credentials</div>
                  <div className="text-xs flex items-center gap-3 font-mono">
                    <span>Email: <strong>{email}</strong></span>
                    <span>Password: <strong className="text-amber-300">{password}</strong></span>
                  </div>
                </div>
                <a
                  href={generateTeacherWaCredentials(teacherProfile)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs transition"
                >
                  <MessageCircle size={14} /> Send Credentials to WhatsApp
                </a>
              </div>

              {/* CR80 PVC CARD PREVIEW (FRONT & BACK) */}
              <div className="grid md:grid-cols-2 gap-4">
                {/* FRONT */}
                <div 
                  className="rounded-2xl p-4 text-white relative overflow-hidden shadow-xl"
                  style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #1E3A8A 100%)' }}
                >
                  <div className="flex justify-between items-start border-b border-white/10 pb-2">
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-wider text-royal-300">
                        {CAMPUS.name}
                      </div>
                      <div className="text-[8px] text-slate-300">{CAMPUS.address}</div>
                    </div>
                    <span className="text-[8px] font-black bg-royal-600 text-white px-2 py-0.5 rounded">
                      FACULTY
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mt-3">
                    <Avatar name={teacherName} tone="indigo" size={54} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-black text-white truncate">{teacherName}</div>
                      <div className="text-[10px] text-royal-300 font-bold">
                        {Array.isArray(teacherProfile.subjects) ? teacherProfile.subjects.join(' / ') : teacherProfile.subjects}
                      </div>
                      <div className="text-[9px] text-slate-400 font-mono mt-1">
                        Turnstile: {staffId}
                      </div>
                    </div>
                    <div className="bg-white p-1 rounded-lg shrink-0">
                      <QRImage 
                        value={window.location.origin + verifyPath('pvc', staffId)} 
                        size={60} 
                      />
                    </div>
                  </div>

                  <div className="flex justify-between items-center text-[8px] text-slate-400 border-t border-white/10 mt-3 pt-2 font-mono">
                    <span>||||| {staffId} |||||</span>
                    <span className="text-emerald-400 font-bold">GATE SCAN PASS</span>
                  </div>
                </div>

                {/* BACK */}
                <div className="rounded-2xl p-4 bg-slate-950 border border-slate-800 text-white flex flex-col justify-between shadow-xl">
                  <div>
                    <div className="h-6 bg-slate-900 rounded flex items-center px-2 mb-2">
                      <span className="text-[8px] font-mono text-slate-400">TCA FACULTY MAGNETIC / LASER GATE PASS</span>
                    </div>
                    <div className="text-[8px] text-slate-400 space-y-1 leading-tight">
                      <p>• Strictly required for physical turnstile laser gate scan upon entry.</p>
                      <p>• Operational Shift: 02:00 PM – 08:00 PM (Monday – Saturday).</p>
                      <p>• Sunday: Campus Closed.</p>
                    </div>
                  </div>
                  <div className="border-t border-slate-800 pt-2 text-[8px] text-slate-400">
                    <p className="font-bold text-slate-200">Federal Islamic School Campus, Peshawar</p>
                    <p className="text-royal-400 font-bold mt-0.5">Admin Helpline: {CAMPUS.helpline}</p>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* TEACHER ADD / EDIT MODAL                                      */}
      {/* ------------------------------------------------------------- */}
      <Modal 
        open={isAddTeacherModal || !!editingTeacher} 
        onClose={() => { setIsAddTeacherModal(false); setEditingTeacher(null); }}
        title={editingTeacher ? `Edit Faculty: ${getTeacherName(editingTeacher)}` : 'Enroll New Faculty Member'}
      >
        <form onSubmit={handleSaveTeacher} className="space-y-3.5">
          <Field label="Faculty Full Name *">
            <Input 
              required
              value={teacherForm.fullName}
              onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
              placeholder="e.g. Prof. Wali Shah"
              className="text-xs"
            />
          </Field>

          {/* LOGIN CREDENTIALS */}
          <div className="p-3 bg-royal-50/70 border border-royal-100 rounded-xl space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-royal-900">
              <KeyRound size={14} className="text-royal-600" />
              <span>Teacher App / Portal Login Credentials</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Login Email *">
                <Input 
                  type="email"
                  required
                  value={teacherForm.email}
                  onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                  placeholder="walishah@tca.edu.pk"
                  className="text-xs bg-white font-medium"
                />
              </Field>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700">Password *</label>
                  <button
                    type="button"
                    onClick={() => setTeacherForm({ ...teacherForm, password: generateTeacherPassword() })}
                    className="text-[10px] text-royal-600 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <RefreshCw size={10} /> Auto-Gen
                  </button>
                </div>
                <Input 
                  required
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  placeholder="Tca@2025"
                  className="text-xs font-mono font-bold bg-white text-royal-700"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Staff Gate Scan ID *">
              <Input 
                required
                value={teacherForm.staffId}
                onChange={(e) => setTeacherForm({ ...teacherForm, staffId: e.target.value })}
                placeholder="e.g. TCA-FAC-102"
                className="text-xs font-mono font-bold text-royal-700"
              />
            </Field>
            <Field label="Phone / WhatsApp *">
              <Input 
                required
                value={teacherForm.phone}
                onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                placeholder="03001234567"
                className="text-xs font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Specialization / Subjects">
              <Input 
                value={teacherForm.subjects}
                onChange={(e) => setTeacherForm({ ...teacherForm, subjects: e.target.value })}
                placeholder="English Language Faculty"
                className="text-xs"
              />
            </Field>
            <Field label="Assigned Batches">
              <Input 
                value={teacherForm.batches}
                onChange={(e) => setTeacherForm({ ...teacherForm, batches: e.target.value })}
                placeholder="Batch-A, Evening"
                className="text-xs"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Base Monthly Salary (PKR) *">
              <Input 
                type="number"
                required
                value={teacherForm.baseSalary}
                onChange={(e) => setTeacherForm({ ...teacherForm, baseSalary: Number(e.target.value) || 0 })}
                className="text-xs font-bold text-ink-900"
              />
            </Field>
            <Field label="Campus Branch">
              <Select 
                value={teacherForm.branch} 
                onChange={(e) => setTeacherForm({ ...teacherForm, branch: e.target.value })}
                className="text-xs"
              >
                <option value="CAMPUS_1">Campus 1 (Main)</option>
                <option value="CAMPUS_2">Campus 2</option>
                <option value="GIRLS_WING">Girls Wing</option>
              </Select>
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="white" onClick={() => { setIsAddTeacherModal(false); setEditingTeacher(null); }}>
              <X size={14} /> Cancel
            </Button>
            <Button type="submit" variant="dark">
              <Save size={14} /> Save Faculty Credentials
            </Button>
          </div>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* STUDENT EDIT MODAL                                            */}
      {/* ------------------------------------------------------------- */}
      <Modal 
        open={!!editingStudent} 
        onClose={() => setEditingStudent(null)} 
        title={`Edit Student Details: ${editingStudent ? getStudentName(editingStudent) : ''}`}
        wide
      >
        {editingStudent && (
          <form onSubmit={handleSaveStudentEdit} className="space-y-4">
            <div className="p-3 bg-royal-50/70 border border-royal-100 rounded-xl flex items-start gap-2.5">
              <KeyRound size={16} className="text-royal-600 mt-0.5 shrink-0" />
              <div className="text-xs text-royal-900">
                <span className="font-bold">Student Mobile App Access:</span> Students log in <strong>exclusively with their Student ID</strong>. No password is required.
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-3.5">
              <Field label="Student ID (App Login Key) *" hint="Student enters this ID to open their app">
                <Input 
                  required
                  value={editForm.studentId}
                  onChange={(e) => setEditForm({ ...editForm, studentId: e.target.value })}
                  placeholder="e.g. TCA-2024-001"
                  className="text-xs font-mono font-bold text-royal-700 bg-white"
                />
              </Field>

              <Field label="GR / Registration Serial">
                <Input 
                  value={editForm.grNumber}
                  onChange={(e) => setEditForm({ ...editForm, grNumber: e.target.value })}
                  placeholder="e.g. GR-8921"
                  className="text-xs font-mono"
                />
              </Field>

              <Field label="Full Name *">
                <Input 
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  placeholder="e.g. Muhammad Ali"
                  className="text-xs font-semibold"
                />
              </Field>

              <Field label="Father / Guardian Name *">
                <Input 
                  required
                  value={editForm.fatherName}
                  onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                  placeholder="e.g. Tariq Mahmood"
                  className="text-xs"
                />
              </Field>

              <Field label="Campus Branch *">
                <Select 
                  value={editForm.branch} 
                  onChange={(e) => setEditForm({ ...editForm, branch: e.target.value })}
                  className="text-xs"
                >
                  <option value="CAMPUS_1">Campus 1 (Main)</option>
                  <option value="CAMPUS_2">Campus 2</option>
                  <option value="GIRLS_WING">Girls Wing</option>
                </Select>
              </Field>

              <Field label="Program">
                <Select 
                  value={editForm.program} 
                  onChange={(e) => setEditForm({ ...editForm, program: e.target.value })}
                  className="text-xs"
                >
                  <option value="REGULAR_COACHING">Academic Coaching</option>
                  <option value="ENGLISH_ACADEMY">English Language Academy</option>
                  <option value="MATRIC">Matriculation Wing</option>
                  <option value="INTERMEDIATE">Intermediate (FSc / ICS)</option>
                </Select>
              </Field>

              <Field label="Enrollment Status">
                <Select 
                  value={editForm.status} 
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value as StudentStatus })}
                  className="text-xs font-bold"
                >
                  {STUDENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>

              <Field label="Contact Phone">
                <Input 
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  placeholder="e.g. 03001234567"
                  className="text-xs font-mono"
                />
              </Field>

              <Field label="Monthly Tuition Fee (PKR)">
                <Input 
                  type="number"
                  min="0"
                  value={editForm.monthlyFee}
                  onChange={(e) => setEditForm({ ...editForm, monthlyFee: parseFloat(e.target.value) || 0 })}
                  className="text-xs font-semibold text-ink-900"
                />
              </Field>

              <Field label="Outstanding Balance Due (PKR)">
                <Input 
                  type="number"
                  min="0"
                  value={editForm.balanceDue}
                  onChange={(e) => setEditForm({ ...editForm, balanceDue: parseFloat(e.target.value) || 0 })}
                  className="text-xs font-bold text-rose-600"
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="white" onClick={() => setEditingStudent(null)}>
                <X size={14} /> Cancel
              </Button>
              <Button type="submit" variant="dark">
                <Save size={14} /> Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* STUDENT PROFILE & PVC BADGE MODAL                             */}
      {/* ------------------------------------------------------------- */}
      <Modal open={!!studentProfile} onClose={() => setStudentProfile(null)} title="Student Profile & Mobile Credentials" wide>
        {studentProfile && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar name={getStudentName(studentProfile)} tone={(studentProfile as any).tone || 'indigo'} size={56} />
              <div className="flex-1 min-w-[180px]">
                <div className="font-display font-extrabold text-lg text-ink-900">
                  {getStudentName(studentProfile)}
                </div>
                <div className="text-xs text-slate-500">
                  S/O {getStudentFather(studentProfile)} • GR: <span className="font-mono font-bold text-slate-700">{getStudentGr(studentProfile)}</span>
                </div>
                <div className="flex gap-1.5 mt-1.5">
                  <Badge tone={statusTone(getStudentStatus(studentProfile))}>{getStudentStatus(studentProfile)}</Badge>
                  <Badge tone="blue">{getStudentBranch(studentProfile.branch)}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="white" onClick={() => startEditStudent(studentProfile)}>
                  <Edit size={13} /> Edit Details
                </Button>
              </div>
            </div>

            {/* Student ID Login Bar (No Password Required) */}
            <div className="p-3.5 bg-gradient-to-r from-royal-900 to-indigo-950 text-white rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                  <Smartphone size={20} className="text-royal-300" />
                </div>
                <div>
                  <div className="text-[10px] uppercase font-bold tracking-wider text-royal-200">
                    TCA Student Mobile Login Key (No Password Needed)
                  </div>
                  <div className="text-base font-mono font-extrabold tracking-wide text-white mt-0.5">
                    {getStudentAppId(studentProfile)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  size="sm" 
                  variant="white"
                  onClick={() => {
                    navigator.clipboard?.writeText(getStudentAppId(studentProfile));
                    setCopiedAppId(true);
                    setTimeout(() => setCopiedAppId(false), 2000);
                  }}
                  className="text-xs"
                >
                  {copiedAppId ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                  {copiedAppId ? 'Copied ID' : 'Copy Student ID'}
                </Button>
                <a
                  href={generateWaStudentCredentialsLink(studentProfile)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950 bg-emerald-400 hover:bg-emerald-300 px-3 py-1.5 rounded-xl transition"
                >
                  <MessageCircle size={14} /> Send WhatsApp ID
                </a>
              </div>
            </div>

            <Tabs tabs={['Bio / PVC', 'Fees', 'Exams']} active={studentTab} onChange={setStudentTab} />

            {/* TAB 1: BIO & PVC BADGE */}
            {studentTab === 'Bio / PVC' && (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2 text-xs">
                  {[
                    ['Student App ID', getStudentAppId(studentProfile)],
                    ['GR Number', getStudentGr(studentProfile)],
                    ['Program', getStudentProgram(studentProfile.program)],
                    ['Phone', studentProfile.phone || 'N/A'],
                    ['WhatsApp Contact', cleanPkPhone(studentProfile.guardianPhone || studentProfile.phone || '')],
                    ['Residential Address', studentProfile.address || 'N/A'],
                    ['Admission Date', studentProfile.enrolledAt ? prettyDate(studentProfile.enrolledAt.split('T')[0]) : 'N/A'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 border-b border-slate-50 pb-1.5">
                      <span className="text-slate-400 font-semibold">{k}</span>
                      <span className="font-semibold text-ink-900 text-right">{v}</span>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-3">
                    <Button size="sm" variant="outline" onClick={() => printStudentCard(studentProfile)}>
                      <CreditCard size={13} /> Print PVC Card
                    </Button>
                  </div>
                </div>

                {/* PVC Card Preview */}
                <div>
                  <div 
                    className="rounded-2xl p-4 text-white relative overflow-hidden shadow-xl" 
                    style={{ background: 'linear-gradient(135deg, #1E40AF 0%, #2563EB 60%, #3B82F6 100%)' }}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[9px] font-bold tracking-widest uppercase opacity-90">{CAMPUS.name}</div>
                        <div className="text-[8px] opacity-75">{CAMPUS.address}</div>
                      </div>
                      <span className="text-[9px] font-extrabold border border-white/60 rounded-full px-2 py-0.5">TCA</span>
                    </div>

                    <div className="flex items-center gap-3 mt-3">
                      <Avatar name={getStudentName(studentProfile)} tone="indigo" size={52} />
                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold text-sm truncate text-white">{getStudentName(studentProfile)}</div>
                        <div className="text-[9px] opacity-80">S/O {getStudentFather(studentProfile)}</div>
                        <div className="text-[9px] font-bold bg-white/20 inline-block px-1.5 py-0.5 rounded mt-1">
                          {getStudentProgram(studentProfile.program)}
                        </div>
                      </div>
                      <div className="bg-white p-1 rounded-lg shrink-0">
                        <QRImage 
                          value={window.location.origin + verifyPath('pvc', getStudentAppId(studentProfile))} 
                          size={62} 
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-[8px] opacity-80 mt-3 pt-2 border-t border-white/20">
                      <span>ID: <strong className="text-white font-mono">{getStudentAppId(studentProfile)}</strong></span>
                      <span>Branch: {getStudentBranch(studentProfile.branch)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: FEES */}
            {studentTab === 'Fees' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-mist border border-slate-100 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Monthly Tuition Fee</div>
                    <div className="font-display font-extrabold text-ink-900 mt-0.5">{formatPKR(getStudentFee(studentProfile))}</div>
                  </div>
                  <div className={`rounded-xl p-3 border ${getStudentDues(studentProfile) > 0 ? 'bg-rose-50 border-rose-100' : 'bg-emerald-50 border-emerald-100'}`}>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Outstanding Balance</div>
                    <div className={`font-display font-extrabold mt-0.5 ${getStudentDues(studentProfile) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {formatPKR(getStudentDues(studentProfile))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: EXAMS */}
            {studentTab === 'Exams' && (
              <div className="text-center py-6 text-xs text-slate-400">
                Examination results and transcripts sync automatically from the Exam Cell.
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}