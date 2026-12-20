import React, { useState, useMemo } from 'react';
import {
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Phone,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  UserCheck,
  UserPlus,
  Users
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
  SectionTitle,
  Select
} from '../components/ui';
import { useStore } from '../lib/store';
import type { AdmissionApplication, Student, BranchKey } from '../lib/types';
import { printHtml, admissionFormHtml } from '../lib/print';
import { CAMPUS, formatPKR, prettyDate } from '../lib/utils';

interface WalkinFormState {
  fullName: string;
  fatherName: string;
  gender: string;
  dob: string;
  cnic: string;
  phone: string;
  guardianPhone: string;
  address: string;
  grade: string;
  branch: BranchKey;
  shift: string;
  monthlyFee: number;
  discount: number;
  qualification: string;
}

const INITIAL_WALKIN_FORM: WalkinFormState = {
  fullName: '',
  fatherName: '',
  gender: 'Male',
  dob: '2008-01-01',
  cnic: '',
  phone: '',
  guardianPhone: '',
  address: '',
  grade: 'Matric Science - Class 9',
  branch: 'campus_1',
  shift: 'Morning',
  monthlyFee: 2500,
  discount: 0,
  qualification: 'Middle School / 8th Standard'
};

export const Admissions: React.FC = () => {
  const { state, setState, queueMutation, logAudit, pushToast } = useStore();
  const [tab, setTab] = useState<'online' | 'walkin'>('online');
  const [search, setSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState<any | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [walkinForm, setWalkinForm] = useState<WalkinFormState>(INITIAL_WALKIN_FORM);
  const [isSubmittingWalkin, setIsSubmittingWalkin] = useState(false);

  // Safe Applicant Resolvers
  const getAppName = (a: any) =>
    (a?.studentName || a?.fullName || a?.applicantName || a?.name || 'Unnamed Applicant').trim();
  const getFatherName = (a: any) =>
    (a?.fatherName || a?.guardianName || a?.father || 'N/A').trim();
  const getAppId = (a: any) => a?.applicationId || a?.id || 'N/A';
  const getAppGrade = (a: any) => a?.grade || a?.appliedGrade || a?.program || 'Beginner';
  const getAppPhone = (a: any) => a?.phone || a?.whatsapp || a?.guardianPhone || '';

  // All applications list with fallback
  const allApplications = useMemo(
    () => state.applications || (state as any).admissions || [],
    [state.applications, (state as any).admissions]
  );

  // Filtered applications
  const filteredApps = useMemo(() => {
    return allApplications.filter((a: any) => {
      const name = getAppName(a).toLowerCase();
      const father = getFatherName(a).toLowerCase();
      const id = getAppId(a).toLowerCase();
      const enrolledGr = (a.enrolledGr || '').toLowerCase();
      const phone = getAppPhone(a).toLowerCase();
      const cnic = (a.cnic || a.bForm || '').toLowerCase();
      const q = search.toLowerCase().trim();

      const matchSearch =
        !q ||
        name.includes(q) ||
        father.includes(q) ||
        id.includes(q) ||
        enrolledGr.includes(q) ||
        phone.includes(q) ||
        cnic.includes(q);

      const status = (a.status || 'Pending').toLowerCase();
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pending' && (status === 'pending' || !a.status)) ||
        status === statusFilter.toLowerCase();

      return matchSearch && matchStatus;
    });
  }, [allApplications, search, statusFilter]);

  // Next sequential GR generator
  const nextSequentialGr = useMemo(() => {
    const existing = (state.students || []).map((s) => s.grNumber || s.id);
    const count = existing.length + 1;
    return `TCA-2026-${String(1000 + count).slice(-4)}`;
  }, [state.students]);

  // Next sequential Application ID for Walk-ins
  const nextWalkinAppId = useMemo(() => {
    const count = (allApplications || []).length + 1;
    return `TCA-2026-W${String(100 + count).slice(-3)}`;
  }, [allApplications]);

  // Enroll & Convert Online Application directly to Student
  const handleEnrollApplicant = (app: any) => {
    const assignedGr = app.enrolledGr || nextSequentialGr;
    const realName = getAppName(app);
    const realFather = getFatherName(app);
    const realPhone = getAppPhone(app);
    const realBranch: BranchKey = (app.grade || '').toLowerCase().includes('english') ? 'english' : 'campus_1';
    const nowIso = new Date().toISOString();

    const newStudent: Student = {
      id: assignedGr,
      grNumber: assignedGr,
      appLoginId: assignedGr,
      applicationId: getAppId(app),
      fullName: realName,
      name: realName,
      fatherName: realFather,
      gender: app.gender || 'Male',
      dob: app.dob || '2008-01-01',
      cnic: app.cnic || app.bForm || '',
      phone: realPhone,
      guardianPhone: realPhone,
      whatsapp: realPhone,
      address: app.address || '',
      qualification: app.qualification || '',
      branch: realBranch,
      program: getAppGrade(app),
      batch: '2026-2027',
      shift: app.shift || 'Afternoon',
      admissionDate: (app.createdAt || app.appliedAt || nowIso).split('T')[0],
      enrolledAt: nowIso,
      monthlyFee: 2500,
      discount: 0,
      balanceDue: 0,
      outstanding: 0,
      status: 'Active',
      photoUrl: app.photoUrl || app.photo || '',
      createdAt: nowIso
    };

    const updatedApp = {
      ...app,
      status: 'Enrolled',
      enrolledGr: assignedGr,
      studentName: realName,
      updatedAt: nowIso
    };

    // Commit to Firestore Queue & Local State
    queueMutation('students', assignedGr, 'set', newStudent);
    queueMutation('applications', app.id || app.applicationId, 'set', updatedApp);

    setState((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students.filter((s) => s.id !== assignedGr)],
      applications: prev.applications.map((a) => (a.id === app.id ? updatedApp : a))
    }));

    logAudit('ADMISSION_ENROLL', `Applicant ${realName} (${getAppId(app)}) enrolled as Student GR ${assignedGr}`);
    pushToast(`Enrolled: ${realName} is now active with Student GR ${assignedGr}`, 'success');
    setSelectedApp(null);
  };

  // Submit & Enroll Walk-in Student
  const handleWalkinSubmit = (shouldPrint = false) => {
    if (!walkinForm.fullName.trim()) {
      pushToast('Please enter the student full name.', 'error');
      return;
    }
    if (!walkinForm.fatherName.trim()) {
      pushToast('Please enter the father / guardian name.', 'error');
      return;
    }

    setIsSubmittingWalkin(true);

    const assignedGr = nextSequentialGr;
    const appId = nextWalkinAppId;
    const nowIso = new Date().toISOString();

    const newStudent: Student = {
      id: assignedGr,
      grNumber: assignedGr,
      appLoginId: assignedGr,
      applicationId: appId,
      fullName: walkinForm.fullName.trim(),
      name: walkinForm.fullName.trim(),
      fatherName: walkinForm.fatherName.trim(),
      gender: walkinForm.gender as any,
      dob: walkinForm.dob,
      cnic: walkinForm.cnic.trim(),
      phone: walkinForm.phone.trim(),
      guardianPhone: walkinForm.guardianPhone.trim() || walkinForm.phone.trim(),
      whatsapp: walkinForm.phone.trim(),
      address: walkinForm.address.trim(),
      qualification: walkinForm.qualification.trim(),
      branch: walkinForm.branch,
      program: walkinForm.grade,
      batch: '2026-2027',
      shift: walkinForm.shift,
      admissionDate: nowIso.split('T')[0],
      enrolledAt: nowIso,
      monthlyFee: Number(walkinForm.monthlyFee) || 2500,
      discount: Number(walkinForm.discount) || 0,
      balanceDue: 0,
      outstanding: 0,
      status: 'Active',
      photoUrl: '',
      createdAt: nowIso
    };

    const newApp: any = {
      id: appId,
      applicationId: appId,
      studentName: walkinForm.fullName.trim(),
      fullName: walkinForm.fullName.trim(),
      fatherName: walkinForm.fatherName.trim(),
      gender: walkinForm.gender,
      dob: walkinForm.dob,
      cnic: walkinForm.cnic.trim(),
      phone: walkinForm.phone.trim(),
      guardianPhone: walkinForm.guardianPhone.trim() || walkinForm.phone.trim(),
      address: walkinForm.address.trim(),
      grade: walkinForm.grade,
      branch: walkinForm.branch,
      shift: walkinForm.shift,
      qualification: walkinForm.qualification.trim(),
      status: 'Enrolled',
      enrolledGr: assignedGr,
      isWalkin: true,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    // Queue Firestore Write Mutations
    queueMutation('students', assignedGr, 'set', newStudent);
    queueMutation('applications', appId, 'set', newApp);

    // Update Local State immediately
    setState((prev) => ({
      ...prev,
      students: [newStudent, ...prev.students.filter((s) => s.id !== assignedGr)],
      applications: [newApp, ...prev.applications.filter((a) => a.id !== appId)]
    }));

    logAudit('ADMISSION_WALKIN', `Walk-in student ${newStudent.fullName} registered and enrolled as GR ${assignedGr}`);
    pushToast(`Success: ${newStudent.fullName} enrolled with GR ${assignedGr}!`, 'success');

    if (shouldPrint) {
      try {
        printHtml(admissionFormHtml(newApp));
      } catch (err) {
        console.error('Print admission form failed:', err);
      }
    }

    // Reset Form
    setWalkinForm(INITIAL_WALKIN_FORM);
    setIsSubmittingWalkin(false);
  };

  // Auto-Repair/Sync Enrolled Students from Admissions
  const handleAutoRepairStudents = () => {
    let repairedCount = 0;
    const updatedStudents = [...state.students];

    allApplications.forEach((app: any) => {
      const realName = getAppName(app);
      const appId = getAppId(app);
      const enrolledGr = app.enrolledGr;

      if (realName && realName !== 'Unnamed Applicant' && realName !== 'Applicant') {
        const studentIndex = updatedStudents.findIndex(
          (s) =>
            s.id === enrolledGr ||
            s.grNumber === enrolledGr ||
            (s as any).applicationId === appId ||
            s.id === appId
        );

        if (studentIndex >= 0) {
          const current = updatedStudents[studentIndex];
          if (
            current.fullName === 'Applicant' ||
            current.name === 'Applicant' ||
            current.fullName === 'Unnamed Applicant' ||
            !current.fullName
          ) {
            const repairedStudent = {
              ...current,
              fullName: realName,
              name: realName,
              fatherName: getFatherName(app),
              cnic: app.cnic || current.cnic || '',
              phone: getAppPhone(app) || current.phone || '',
              guardianPhone: getAppPhone(app) || current.guardianPhone || '',
              applicationId: appId,
              appLoginId: current.grNumber || current.id,
              admissionDate: current.admissionDate || (app.createdAt || new Date().toISOString()).split('T')[0]
            };
            updatedStudents[studentIndex] = repairedStudent;
            queueMutation('students', repairedStudent.id, 'set', repairedStudent);
            repairedCount++;
          }
        }
      }
    });

    if (repairedCount > 0) {
      setState((prev) => ({ ...prev, students: updatedStudents }));
      pushToast(`Successfully repaired ${repairedCount} student profile details!`, 'success');
      logAudit('STUDENT_REPAIR', `Repaired ${repairedCount} student records with true applicant details.`);
    } else {
      pushToast('All student directory profiles are already synchronized!', 'info');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Banner & Tab Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={tab === 'online' ? 'primary' : 'white'}
            onClick={() => setTab('online')}
          >
            <Globe size={14} /> Online Web Admissions ({allApplications.length})
          </Button>

          <Button
            size="sm"
            variant={tab === 'walkin' ? 'primary' : 'white'}
            onClick={() => setTab('walkin')}
          >
            <UserPlus size={14} /> Walk-in Desk Admission
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={handleAutoRepairStudents}
            title="Sync all applicant full names to student directory"
          >
            <Sparkles size={14} /> Sync Directory Names
          </Button>
        </div>

        {tab === 'online' && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs !py-1.5 w-32"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="enrolled">Enrolled</option>
            </Select>

            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, App ID, GR, CNIC..."
                className="pl-8 text-xs !py-1.5"
              />
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: ONLINE APPLICATIONS FEED */}
      {tab === 'online' && (
        <Card className="p-4">
          <SectionTitle
            icon={<Globe size={18} className="text-royal-600" />}
            title="Online Applications Feed"
            sub="Live form submissions from the TCA admission portal. Verify details and convert to enrolled students."
          />

          {filteredApps.length === 0 ? (
            <EmptyState
              icon={<Users size={24} />}
              title="No Admission Applications Found"
              sub="Try adjusting your search criteria or filter."
            />
          ) : (
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead>
                  <tr className="text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100">
                    <th className="py-2.5 pr-3">App ID</th>
                    <th className="py-2.5 pr-3">Applicant Name</th>
                    <th className="py-2.5 pr-3">CNIC / B-Form</th>
                    <th className="py-2.5 pr-3">Applied Grade</th>
                    <th className="py-2.5 pr-3">Contact</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 font-medium">
                  {filteredApps.map((a: any) => {
                    const appId = getAppId(a);
                    const appName = getAppName(a);
                    const father = getFatherName(a);
                    const isEnrolled = (a.status || '').toLowerCase() === 'enrolled';

                    return (
                      <tr key={a.id || appId} className="hover:bg-slate-50/80 transition">
                        <td className="py-3 pr-3 font-mono font-bold text-royal-600">
                          {appId}
                          {a.enrolledGr && (
                            <div className="text-[10px] font-mono text-emerald-600 font-extrabold">
                              GR: {a.enrolledGr}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <div className="font-extrabold text-slate-900 text-xs">{appName}</div>
                          <div className="text-[10px] text-slate-500">
                            S/O {father} • {a.gender || 'Male'} {a.age ? `(Age: ${a.age})` : ''}
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-600">{a.cnic || a.bForm || '—'}</td>
                        <td className="py-3 pr-3">
                          <Badge tone="blue">{getAppGrade(a)}</Badge>
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-600">{getAppPhone(a) || 'N/A'}</td>
                        <td className="py-3 pr-3">
                          <Badge tone={isEnrolled ? 'green' : 'amber'}>
                            {isEnrolled ? 'Enrolled' : 'Pending'}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="white"
                              onClick={() => setSelectedApp(a)}
                              className="!py-1 !px-2 text-xs"
                              title="View full admission profile"
                            >
                              <Eye size={12} /> View
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => printHtml(admissionFormHtml(a))}
                              className="!py-1 !px-2 text-xs"
                              title="Print Application Form"
                            >
                              <Printer size={12} />
                            </Button>

                            {!isEnrolled ? (
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => handleEnrollApplicant(a)}
                                className="!py-1 !px-2 text-xs"
                              >
                                <UserCheck size={12} /> Enroll
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleEnrollApplicant(a)}
                                title="Re-sync applicant details to Student Directory"
                                className="!py-1 !px-2 text-xs"
                              >
                                <RefreshCw size={12} /> Re-Sync
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: WALK-IN DESK ADMISSION */}
      {tab === 'walkin' && (
        <Card className="p-5">
          <SectionTitle
            icon={<UserPlus size={18} className="text-royal-600" />}
            title="Walk-in Student Registration"
            sub="Register a student directly at the campus admission desk with auto-assigned GR and instant directory enrollment."
          />

          <div className="mt-4 space-y-5 text-xs">
            {/* Auto Assignment Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-royal-50/60 rounded-2xl border border-royal-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-royal-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  GR
                </div>
                <div>
                  <div className="text-[11px] font-bold text-royal-700 uppercase tracking-wider">
                    Auto-Assigned Student GR Number
                  </div>
                  <div className="text-base font-extrabold font-mono text-royal-950">
                    {nextSequentialGr}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Assigned App ID
                </div>
                <div className="text-xs font-bold font-mono text-slate-700">
                  {nextWalkinAppId}
                </div>
              </div>
            </div>

            {/* Section 1: Personal Information */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-1.5 flex items-center gap-2">
                <Users size={14} className="text-royal-600" /> Personal & Guardian Details
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                <Field label="Student Full Name *">
                  <Input
                    value={walkinForm.fullName}
                    onChange={(e) => setWalkinForm({ ...walkinForm, fullName: e.target.value })}
                    placeholder="e.g. Muhammad Ali Khan"
                  />
                </Field>

                <Field label="Father / Guardian Name *">
                  <Input
                    value={walkinForm.fatherName}
                    onChange={(e) => setWalkinForm({ ...walkinForm, fatherName: e.target.value })}
                    placeholder="e.g. Tariq Khan"
                  />
                </Field>

                <Field label="Gender">
                  <Select
                    value={walkinForm.gender}
                    onChange={(e) => setWalkinForm({ ...walkinForm, gender: e.target.value })}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </Select>
                </Field>

                <Field label="Date of Birth">
                  <Input
                    type="date"
                    value={walkinForm.dob}
                    onChange={(e) => setWalkinForm({ ...walkinForm, dob: e.target.value })}
                  />
                </Field>

                <Field label="CNIC / B-Form Number">
                  <Input
                    value={walkinForm.cnic}
                    onChange={(e) => setWalkinForm({ ...walkinForm, cnic: e.target.value })}
                    placeholder="42101-1234567-1"
                  />
                </Field>

                <Field label="Previous Qualification / School">
                  <Input
                    value={walkinForm.qualification}
                    onChange={(e) => setWalkinForm({ ...walkinForm, qualification: e.target.value })}
                    placeholder="e.g. 8th Pass / The Citizens Foundation"
                  />
                </Field>
              </div>
            </div>

            {/* Section 2: Contact Information */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-1.5 flex items-center gap-2">
                <Phone size={14} className="text-royal-600" /> Contact & Residence
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Field label="Primary Mobile / WhatsApp *">
                  <Input
                    value={walkinForm.phone}
                    onChange={(e) => setWalkinForm({ ...walkinForm, phone: e.target.value })}
                    placeholder="03001234567"
                  />
                </Field>

                <Field label="Emergency / Guardian Phone">
                  <Input
                    value={walkinForm.guardianPhone}
                    onChange={(e) => setWalkinForm({ ...walkinForm, guardianPhone: e.target.value })}
                    placeholder="03211234567"
                  />
                </Field>

                <Field label="Residential Address">
                  <Input
                    value={walkinForm.address}
                    onChange={(e) => setWalkinForm({ ...walkinForm, address: e.target.value })}
                    placeholder="House / Street, Area, Karachi"
                  />
                </Field>
              </div>
            </div>

            {/* Section 3: Academic Program & Campus */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-1.5 flex items-center gap-2">
                <GraduationCap size={14} className="text-royal-600" /> Academic Program & Shift
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Field label="Program / Grade Applied">
                  <Select
                    value={walkinForm.grade}
                    onChange={(e) => setWalkinForm({ ...walkinForm, grade: e.target.value })}
                  >
                    <option value="Matric Science - Class 9">Matric Science - Class 9</option>
                    <option value="Matric Science - Class 10">Matric Science - Class 10</option>
                    <option value="FSc Pre-Medical - Year 1">FSc Pre-Medical - Year 1</option>
                    <option value="FSc Pre-Engineering - Year 1">FSc Pre-Engineering - Year 1</option>
                    <option value="ICS Computer Science - Year 1">ICS Computer Science - Year 1</option>
                    <option value="Spoken English - Level 1 (Beginner)">Spoken English - Level 1 (Beginner)</option>
                    <option value="Spoken English - Level 2 (Intermediate)">Spoken English - Level 2 (Intermediate)</option>
                    <option value="IELTS Academic Preparation">IELTS Academic Preparation</option>
                  </Select>
                </Field>

                <Field label="Campus / Wing">
                  <Select
                    value={walkinForm.branch}
                    onChange={(e) => setWalkinForm({ ...walkinForm, branch: e.target.value as BranchKey })}
                  >
                    <option value="campus_1">Campus 1 (Main Campus)</option>
                    <option value="campus_2">Campus 2 (Science Wing)</option>
                    <option value="english">English Language Center</option>
                  </Select>
                </Field>

                <Field label="Shift Preference">
                  <Select
                    value={walkinForm.shift}
                    onChange={(e) => setWalkinForm({ ...walkinForm, shift: e.target.value })}
                  >
                    <option value="Morning">Morning (8:00 AM – 1:30 PM)</option>
                    <option value="Afternoon">Afternoon (2:00 PM – 6:00 PM)</option>
                    <option value="Evening">Evening (6:30 PM – 9:30 PM)</option>
                  </Select>
                </Field>
              </div>
            </div>

            {/* Section 4: Fee Structure & Concessions */}
            <div className="space-y-3">
              <div className="text-xs font-extrabold text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-1.5 flex items-center gap-2">
                <FileText size={14} className="text-royal-600" /> Tuition Fee & Concessions
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-100">
                <Field label="Standard Monthly Tuition (PKR)">
                  <Input
                    type="number"
                    value={walkinForm.monthlyFee}
                    onChange={(e) => setWalkinForm({ ...walkinForm, monthlyFee: Number(e.target.value) })}
                  />
                </Field>

                <Field label="Scholarship / Monthly Concession (PKR)">
                  <Input
                    type="number"
                    value={walkinForm.discount}
                    onChange={(e) => setWalkinForm({ ...walkinForm, discount: Number(e.target.value) })}
                  />
                </Field>

                <div className="flex flex-col justify-end pb-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Net Monthly Fee</span>
                  <div className="text-base font-extrabold text-emerald-700 font-mono">
                    {formatPKR(Math.max(0, walkinForm.monthlyFee - walkinForm.discount))}
                  </div>
                </div>
              </div>
            </div>

            {/* Form Action Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <Button
                variant="white"
                onClick={() => setWalkinForm(INITIAL_WALKIN_FORM)}
                disabled={isSubmittingWalkin}
              >
                <RotateCcw size={14} /> Clear Form
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => handleWalkinSubmit(true)}
                  disabled={isSubmittingWalkin}
                >
                  <Printer size={14} /> Register & Print Form
                </Button>

                <Button
                  variant="success"
                  onClick={() => handleWalkinSubmit(false)}
                  disabled={isSubmittingWalkin}
                >
                  <UserCheck size={14} /> Register & Enroll Immediately
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Applicant Detail Modal */}
      {selectedApp && (
        <Modal
          open={!!selectedApp}
          onClose={() => setSelectedApp(null)}
          title={`Application Details — ${getAppId(selectedApp)}`}
          wide
        >
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-3">
                <Avatar name={getAppName(selectedApp)} tone={2} size={42} />
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">
                    {getAppName(selectedApp)}
                  </div>
                  <div className="text-[11px] text-slate-500 font-semibold">
                    Father: {getFatherName(selectedApp)} • CNIC: {selectedApp.cnic || '—'}
                  </div>
                </div>
              </div>
              <Badge tone={(selectedApp.status || '').toLowerCase() === 'enrolled' ? 'green' : 'amber'}>
                {selectedApp.status || 'Pending'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 p-1">
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Phone / WhatsApp</span>
                <span className="font-bold text-slate-800 font-mono">{getAppPhone(selectedApp) || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Applied Program</span>
                <span className="font-bold text-slate-800">{getAppGrade(selectedApp)}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Shift Preference</span>
                <span className="font-bold text-slate-800">{selectedApp.shift || 'Afternoon'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Date of Birth</span>
                <span className="font-bold text-slate-800 font-mono">{selectedApp.dob || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Residential Address</span>
                <span className="font-bold text-slate-800">{selectedApp.address || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Assigned Student GR</span>
                <span className="font-bold text-royal-600 font-mono">
                  {selectedApp.enrolledGr || nextSequentialGr}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3.5 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => printHtml(admissionFormHtml(selectedApp))}
              >
                <Printer size={14} /> Print Admission Form
              </Button>

              <div className="flex items-center gap-2">
                <Button variant="white" size="sm" onClick={() => setSelectedApp(null)}>
                  Close
                </Button>
                <Button variant="success" size="sm" onClick={() => handleEnrollApplicant(selectedApp)}>
                  <UserCheck size={14} /> Confirm & Save to Student Directory
                </Button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};