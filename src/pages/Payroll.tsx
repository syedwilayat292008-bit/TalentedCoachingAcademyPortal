import React, { useMemo, useState } from 'react';
import { 
  Banknote, 
  CheckCircle2, 
  Printer, 
  Send, 
  UserPlus, 
  MessageCircle, 
  Sparkles,
  Pencil,
  Save,
  Lock,
  KeyRound,
  RefreshCw,
  SmartphoneNfc
} from 'lucide-react';
import { 
  Avatar, 
  Badge, 
  Button, 
  Card, 
  Field, 
  Input, 
  Modal,
  SectionTitle, 
  Select 
} from '../components/ui';
import { useStore } from '../lib/store';
import type { PayrollRecord, Teacher, BranchKey } from '../lib/types';
import { A5_CSS, printHtml, voucherHtml } from '../lib/print';
import { 
  BRANCH_LABEL,
  CAMPUS, 
  formatPKR, 
  isoDate, 
  cleanPkPhone
} from '../lib/utils';

// Helper to generate dynamic current & recent payroll session months
function getAvailableMonths(): string[] {
  const list: string[] = [];
  const now = new Date();
  for (let i = -1; i <= 4; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push(d.toLocaleString('en-US', { month: 'long', year: 'numeric' }));
  }
  return Array.from(new Set(list));
}

// Generate secure teacher password
function generateTeacherPassword() {
  const words = ['Tca', 'Prof', 'Lead', 'Edu', 'Pass'];
  const randomWord = words[Math.floor(Math.random() * words.length)];
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `${randomWord}@${randomNum}`;
}

export function Payroll() {
  const { state, setState, queueMutation, logAudit, pushToast } = useStore();

  const months = useMemo(() => getAvailableMonths(), []);
  const [selectedMonth, setSelectedMonth] = useState(() => months[1] || months[0] || 'March 2025');

  // Shift & Lockdown guards (Keep DOM visible, intercept mutations)
  const isSunday = new Date().getDay() === 0;
  const isReadOnly = Boolean(state.isReadOnly || isSunday);

  // Modal State for Adding a New Faculty Member
  const [isAddTeacherOpen, setIsAddTeacherOpen] = useState(false);
  const [teacherForm, setTeacherForm] = useState({
    fullName: '',
    designation: 'Senior Faculty',
    branch: 'coaching' as BranchKey,
    program: 'BOTH' as 'ENGLISH_ACADEMY' | 'REGULAR_COACHING' | 'BOTH',
    shift: 'Evening',
    phone: '',
    email: '',
    password: generateTeacherPassword(),
    baseSalary: 35000,
    allowances: 2000,
    salaryType: 'FIXED' as 'FIXED' | 'HOURLY' | 'PER_STUDENT'
  });

  // Modal State for Editing Faculty & Active Salary Record
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    recordId: '',
    teacherId: '',
    fullName: '',
    designation: '',
    branch: 'coaching' as BranchKey,
    phone: '',
    email: '',
    password: '',
    shift: 'Evening',
    baseSalary: 0,
    allowances: 0,
    deductions: 0,
    bonus: 0,
    status: 'Pending' as 'Pending' | 'Paid'
  });

  // Filter records by the selected month
  const records = useMemo(
    () => state.payroll.filter((p) => p.month === selectedMonth),
    [state.payroll, selectedMonth]
  );

  // Financial calculations
  const calculateNet = (r: { basic?: number; baseAmount?: number; allowances?: number; bonus?: number; deductions?: number }) => {
    const basic = (r as any).basic ?? r.baseAmount ?? 0;
    const allowances = r.allowances ?? 0;
    const bonus = r.bonus ?? 0;
    const deductions = r.deductions ?? 0;
    return Math.max(0, basic + allowances + bonus - deductions);
  };

  const totalNet = records.reduce((s, r) => s + calculateNet(r), 0);
  const paid = records.filter((r) => r.status === 'Paid' || (r.status as string) === 'DISBURSED');
  const pending = records.filter((r) => r.status !== 'Paid' && (r.status as string) !== 'DISBURSED');

  const getBranchName = (b?: string) => {
    if (!b) return 'Academic Coaching';
    if ((BRANCH_LABEL as any)?.[b]) return (BRANCH_LABEL as any)[b];
    return b.replace(/_/g, ' ');
  };

  // Open Edit Modal with existing data
  const handleOpenEdit = (rec: PayrollRecord) => {
    const t = state.teachers.find((x) => x.id === rec.teacherId);
    setEditForm({
      recordId: rec.id,
      teacherId: rec.teacherId,
      fullName: t?.fullName || t?.name || rec.teacherName,
      designation: t?.designation || (t?.subjects ? (Array.isArray(t.subjects) ? t.subjects.join(', ') : t.subjects) : 'Faculty Member'),
      branch: (t?.branch || rec.branch || 'coaching') as BranchKey,
      phone: t?.phone || (t as any)?.whatsapp || '',
      email: t?.email || `${(t?.fullName || rec.teacherName).toLowerCase().replace(/\s+/g, '')}@tca.edu.pk`,
      password: (t as any)?.password || (t as any)?.pass || 'Tca@2025',
      shift: t?.shift || 'Evening',
      baseSalary: (rec as any).basic ?? rec.baseAmount ?? t?.baseSalary ?? (t as any)?.salary ?? 30000,
      allowances: rec.allowances || 0,
      deductions: rec.deductions || 0,
      bonus: rec.bonus || 0,
      status: rec.status
    });
    setIsEditModalOpen(true);
  };

  // Save Edit Changes (updates both Teacher profile and active Salary slip)
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      pushToast(
        isSunday
          ? 'Sunday Lockdown: Academy is closed today. Salary edits are locked.'
          : 'Mutation blocked: Academy is operating in Read-Only Mode outside shift hours.',
        'error'
      );
      return;
    }

    if (!editForm.fullName.trim() || !editForm.phone.trim()) {
      pushToast('Faculty name and contact number are required.', 'error');
      return;
    }

    const calculatedNet = Math.max(
      0, 
      Number(editForm.baseSalary) + Number(editForm.allowances) + Number(editForm.bonus) - Number(editForm.deductions)
    );

    // 1. Update Teacher document in store and queue to Firestore
    const targetTeacher = state.teachers.find((t) => t.id === editForm.teacherId);
    if (targetTeacher) {
      const updatedTeacher: Teacher = {
        ...targetTeacher,
        fullName: editForm.fullName.trim(),
        name: editForm.fullName.trim(),
        designation: editForm.designation.trim(),
        branch: editForm.branch,
        phone: editForm.phone.trim(),
        email: editForm.email.trim().toLowerCase(),
        shift: editForm.shift as any,
        baseSalary: Number(editForm.baseSalary) || 0,
        salary: Number(editForm.baseSalary) || 0,
        updatedAt: new Date().toISOString()
      };
      (updatedTeacher as any).password = editForm.password.trim() || 'Tca@2025';
      (updatedTeacher as any).whatsapp = editForm.phone.trim();

      setState((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === targetTeacher.id ? updatedTeacher : t))
      }));

      queueMutation('teachers', targetTeacher.id, 'set', updatedTeacher);
    }

    // 2. Update Payroll Record in store and queue to Firestore
    const targetRecord = state.payroll.find((p) => p.id === editForm.recordId);
    if (targetRecord) {
      const updatedRecord: PayrollRecord = {
        ...targetRecord,
        teacherName: editForm.fullName.trim(),
        branch: editForm.branch,
        baseAmount: Number(editForm.baseSalary) || 0,
        allowances: Number(editForm.allowances) || 0,
        deductions: Number(editForm.deductions) || 0,
        bonus: Number(editForm.bonus) || 0,
        netPayable: calculatedNet,
      };
      (updatedRecord as any).basic = Number(editForm.baseSalary) || 0;

      setState((prev) => ({
        ...prev,
        payroll: prev.payroll.map((p) => (p.id === targetRecord.id ? updatedRecord : p))
      }));

      queueMutation('salaries', targetRecord.id, 'set', updatedRecord);
    }

    logAudit('FACULTY_PAYROLL_EDITED', `Updated faculty profile & salary slip for ${editForm.fullName}`);
    pushToast(`Updated records for ${editForm.fullName} successfully.`, 'success');
    setIsEditModalOpen(false);
  };

  // Update deductions with live batch sync directly from the table input
  const updateDeduction = (recordId: string, value: number) => {
    if (isReadOnly) {
      pushToast('Cannot edit deductions: Read-Only Mode is active.', 'error');
      return;
    }

    const rec = state.payroll.find((p) => p.id === recordId);
    if (!rec || rec.status === 'Paid' || (rec.status as string) === 'DISBURSED') return;

    const clampedDeductions = Math.max(0, value);
    const updatedRec: PayrollRecord = {
      ...rec,
      deductions: clampedDeductions,
      netPayable: calculateNet({ ...rec, deductions: clampedDeductions })
    };

    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) => (p.id === recordId ? updatedRec : p))
    }));

    queueMutation('salaries', recordId, 'set', updatedRec);
  };

  // Disburse salary voucher
  const disburse = (rec: PayrollRecord, method: 'Cash' | 'Bank') => {
    if (isReadOnly) {
      pushToast('Disbursement blocked: Academy is currently in Read-Only Mode.', 'error');
      return;
    }

    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    const branchTag = (rec.branch || 'COACHING').replace(/_/g, '').toUpperCase();
    const voucher = `TCA-PV-${branchTag}-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;

    const updatedRec: PayrollRecord = {
      ...rec,
      status: 'Paid',
      paymentMethod: method === 'Cash' ? 'CASH' : 'BANK_TRANSFER',
      disbursedAt: new Date().toISOString(),
      disbursedBy: state.session?.operatorName || 'Accounts Officer',
      transactionRef: voucher,
      notes: rec.notes || `Paid via ${method}`
    };

    (updatedRec as any).voucherNo = voucher;
    (updatedRec as any).paidDate = isoDate();
    (updatedRec as any).method = method;

    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) => (p.id === rec.id ? updatedRec : p))
    }));

    queueMutation('salaries', rec.id, 'set', updatedRec);

    const facultyName = teacher?.fullName || teacher?.name || rec.teacherName;
    logAudit('SALARY_DISBURSED', `Disbursed salary voucher ${voucher} to ${facultyName} (${method})`);
    pushToast(`Salary voucher ${voucher} disbursed successfully via ${method}.`, 'success');
  };

  // Print voucher
  const printVoucher = async (rec: PayrollRecord) => {
    const teacher = state.teachers.find((t) => t.id === rec.teacherId) || {
      id: rec.teacherId,
      fullName: rec.teacherName,
      name: rec.teacherName,
      employeeCode: rec.employeeCode || 'TCA-FAC',
      staffId: rec.employeeCode || 'TCA-FAC',
      designation: 'Faculty',
      branch: rec.branch,
      phone: CAMPUS.helpline
    };

    const html = await voucherHtml(rec, teacher as any);
    printHtml(`Voucher ${(rec as any).voucherNo ?? rec.id}`, html, A5_CSS);
    logAudit('PRINT_VOUCHER', `Printed salary voucher for ${rec.teacherName} (${selectedMonth})`);
  };

  // Push payslip to teacher mobile app
  const pushPayslip = (rec: PayrollRecord) => {
    if (isReadOnly) {
      pushToast('Pushing payslip blocked in Read-Only Mode.', 'error');
      return;
    }

    const updatedRec: PayrollRecord = {
      ...rec,
      status: 'Paid'
    };
    (updatedRec as any).payslipPushed = true;

    setState((prev) => ({
      ...prev,
      payroll: prev.payroll.map((p) => (p.id === rec.id ? updatedRec : p))
    }));

    queueMutation('salaries', rec.id, 'set', updatedRec);

    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    const facultyName = teacher?.fullName || teacher?.name || rec.teacherName;
    logAudit('PAYSLIP_PUSHED', `Mobile payslip pushed for ${facultyName}`);
    pushToast(`Mobile payslip pushed to ${facultyName}'s app profile.`, 'success');
  };

  // WhatsApp salary voucher direct sender
  const sendWhatsAppVoucher = (rec: PayrollRecord) => {
    const teacher = state.teachers.find((t) => t.id === rec.teacherId);
    const phone = teacher?.phone || (teacher as any)?.whatsapp;
    if (!phone) {
      pushToast('Faculty contact phone number is missing.', 'error');
      return;
    }
    const cleanPhone = cleanPkPhone(phone);
    const basic = (rec as any).basic ?? rec.baseAmount ?? 0;
    const netAmount = calculateNet(rec);
    const facultyName = teacher?.fullName || teacher?.name || rec.teacherName;
    const voucherNo = (rec as any).voucherNo || rec.transactionRef || rec.id;

    const msg = 
      `*${CAMPUS.name} — OFFICIAL FACULTY SALARY ADVICE*\n` +
      `-----------------------------------------\n` +
      `👨‍🏫 Faculty: *${facultyName}* (${rec.employeeCode || 'TCA-FAC'})\n` +
      `📅 Month: *${rec.month}*\n` +
      `💵 Base Remuneration: *${formatPKR(basic)}*\n` +
      ((rec.allowances || 0) > 0 ? `🎁 Allowances: *+${formatPKR(rec.allowances || 0)}*\n` : '') +
      ((rec.deductions || 0) > 0 ? `✂️ Deductions: *-${formatPKR(rec.deductions || 0)}*\n` : '') +
      `-----------------------------------------\n` +
      `✅ *Net Disbursed: ${formatPKR(netAmount)}*\n` +
      `🏷️ Voucher No: *${voucherNo}*\n\n` +
      `📍 *Campus:* ${CAMPUS.address}\n` +
      `📞 *Accounts Helpdesk:* ${CAMPUS.helpline}\n\n` +
      `_Official voucher disbursed by TCA Accounts & Administration._`;

    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Handle Add New Teacher form submission
  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) {
      pushToast('Faculty enrollment blocked: Read-Only Mode active.', 'error');
      return;
    }

    if (!teacherForm.fullName.trim() || !teacherForm.phone.trim()) {
      pushToast('Please fill out the faculty name and contact number.', 'error');
      return;
    }

    const teacherId = `tch_${Date.now()}`;
    const empCode = `TCA-FAC-${Date.now().toString().slice(-4)}`;
    const finalEmail = teacherForm.email.trim().toLowerCase() || `${teacherForm.fullName.toLowerCase().replace(/\s+/g, '')}@tca.edu.pk`;

    const newTeacher: Teacher = {
      id: teacherId,
      employeeCode: empCode,
      staffId: empCode,
      fullName: teacherForm.fullName.trim(),
      name: teacherForm.fullName.trim(),
      phone: teacherForm.phone.trim(),
      email: finalEmail,
      designation: teacherForm.designation.trim(),
      branch: teacherForm.branch,
      program: teacherForm.program,
      shift: teacherForm.shift as any,
      classes: ['General Roster'],
      salaryType: teacherForm.salaryType,
      baseSalary: Number(teacherForm.baseSalary) || 0,
      salary: Number(teacherForm.baseSalary) || 0,
      status: 'Active',
      joinedAt: new Date().toISOString()
    };
    (newTeacher as any).password = teacherForm.password.trim() || 'Tca@2025';
    (newTeacher as any).whatsapp = teacherForm.phone.trim();
    (newTeacher as any).role = 'teacher';
    (newTeacher as any).permissions = ['attendance', 'diary', 'scorecards'];

    const payrollId = `sal_${teacherId}_${selectedMonth.replace(/\s+/g, '_')}`;
    const initialPayroll: PayrollRecord = {
      id: payrollId,
      teacherId,
      teacherName: newTeacher.fullName,
      employeeCode: empCode,
      branch: newTeacher.branch,
      month: selectedMonth,
      baseAmount: newTeacher.baseSalary,
      allowances: Number(teacherForm.allowances) || 0,
      deductions: 0,
      bonus: 0,
      netPayable: newTeacher.baseSalary + (Number(teacherForm.allowances) || 0),
      paymentMethod: 'BANK_TRANSFER',
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    (initialPayroll as any).basic = newTeacher.baseSalary;
    (initialPayroll as any).payslipPushed = false;

    setState((prev) => ({
      ...prev,
      teachers: [...prev.teachers, newTeacher],
      payroll: [...prev.payroll, initialPayroll]
    }));

    queueMutation('teachers', teacherId, 'set', newTeacher);
    queueMutation('salaries', payrollId, 'set', initialPayroll);

    logAudit('FACULTY_ONBOARDED', `Onboarded faculty: ${newTeacher.fullName} (${empCode}) with Base Pay ${formatPKR(newTeacher.baseSalary)}`);
    pushToast(`Onboarded ${newTeacher.fullName} and generated ${selectedMonth} payslip.`, 'success');

    setIsAddTeacherOpen(false);
    setTeacherForm({
      fullName: '',
      designation: 'Senior Faculty',
      branch: 'coaching',
      program: 'BOTH',
      shift: 'Evening',
      phone: '',
      email: '',
      password: generateTeacherPassword(),
      baseSalary: 35000,
      allowances: 2000,
      salaryType: 'FIXED'
    });
  };

  // Generate payroll for teachers who do not have a slip for this month yet
  const generateMissingRecords = () => {
    if (isReadOnly) {
      pushToast('Syncing payroll records is disabled in Read-Only Mode.', 'error');
      return;
    }

    const newRecords: PayrollRecord[] = [];

    state.teachers.forEach((t) => {
      const exists = state.payroll.some((p) => p.teacherId === t.id && p.month === selectedMonth);
      if (!exists) {
        const payrollId = `sal_${t.id}_${selectedMonth.replace(/\s+/g, '_')}`;
        const facultyName = t.fullName || t.name || 'Faculty Member';
        const empCode = t.employeeCode || (t as any).staffId || `TCA-FAC-${t.id.slice(-4)}`;
        const base = Number(t.baseSalary || (t as any).salary) || 30000;

        const newRecord: PayrollRecord = {
          id: payrollId,
          teacherId: t.id,
          teacherName: facultyName,
          employeeCode: empCode,
          branch: t.branch || 'coaching',
          month: selectedMonth,
          baseAmount: base,
          allowances: 0,
          deductions: 0,
          bonus: 0,
          netPayable: base,
          paymentMethod: 'BANK_TRANSFER',
          status: 'Pending',
          createdAt: new Date().toISOString()
        };
        (newRecord as any).basic = base;
        (newRecord as any).payslipPushed = false;

        newRecords.push(newRecord);
        queueMutation('salaries', payrollId, 'set', newRecord);
      }
    });

    if (newRecords.length > 0) {
      setState((prev) => ({
        ...prev,
        payroll: [...prev.payroll, ...newRecords]
      }));
      logAudit('PAYROLL_BATCH_SYNC', `Generated ${newRecords.length} payroll records for ${selectedMonth}`);
      pushToast(`Synchronized ${newRecords.length} faculty members into ${selectedMonth} payroll.`, 'success');
    } else {
      pushToast(`All faculty members already have a payroll entry for ${selectedMonth}.`, 'info');
    }
  };

  return (
    <div className="space-y-4">
      {/* Sunday / Shift Notice Bar */}
      {isSunday && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-rose-600 shrink-0" />
            <span>
              <strong>Sunday Academic Lockdown Active:</strong> Academy is closed today. Financial disbursements and roster modifications are locked.
            </span>
          </div>
          <Badge tone="danger">Academy Closed</Badge>
        </div>
      )}

      {state.isReadOnly && !isSunday && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-center gap-2">
          <Lock size={14} className="text-amber-600 shrink-0" />
          <span><strong>View-Only Terminal:</strong> Administrative modifications and disbursements are restricted outside shift hours (02:00 PM – 08:00 PM PKT).</span>
        </div>
      )}

      {/* Top Pay Month & Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 bg-gradient-to-br from-ink-900 to-royal-700 !border-0 text-white">
          <div className="text-[10px] uppercase tracking-widest font-bold text-slate-300">
            Pay Month
          </div>
          <Select 
            value={selectedMonth} 
            onChange={(e) => setSelectedMonth(e.target.value)} 
            className="mt-1.5 !bg-white/10 !border-white/20 !text-white font-bold"
          >
            {months.map((m) => (
              <option key={m} value={m} className="text-ink-900">{m}</option>
            ))}
          </Select>
        </Card>

        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Total Payable</div>
          <div className="font-display text-xl font-extrabold text-ink-900 mt-1">{formatPKR(totalNet)}</div>
          <div className="text-[10px] text-slate-400">{records.length} faculty entries</div>
        </Card>

        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Disbursed</div>
          <div className="font-display text-xl font-extrabold text-emerald-600 mt-1">
            {formatPKR(paid.reduce((s, r) => s + calculateNet(r), 0))}
          </div>
          <div className="text-[10px] text-slate-400">{paid.length} vouchers issued</div>
        </Card>

        <Card className="p-4">
          <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Pending</div>
          <div className="font-display text-xl font-extrabold text-amber-600 mt-1">
            {formatPKR(pending.reduce((s, r) => s + calculateNet(r), 0))}
          </div>
          <div className="text-[10px] text-slate-400">{pending.length} awaiting disbursement</div>
        </Card>
      </div>

      {/* Main Payroll Table Card */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <SectionTitle
            icon={<Banknote size={17} />}
            title="Faculty Payroll & Salary Vouchers"
            sub="Monthly remuneration, deductions, disbursement vouchers, and mobile payslip dispatch"
          />

          <div className="flex items-center space-x-2">
            {state.teachers.length > 0 && records.length < state.teachers.length && (
              <Button 
                size="sm" 
                variant="outline" 
                onClick={generateMissingRecords}
                className="text-xs"
                disabled={isReadOnly}
              >
                <Sparkles size={13} /> Sync All Faculty ({state.teachers.length})
              </Button>
            )}

            <Button 
              size="sm" 
              onClick={() => setIsAddTeacherOpen(true)}
              className="!bg-royal-600 hover:!bg-royal-700 text-white font-bold text-xs"
              disabled={isReadOnly}
            >
              <UserPlus size={14} /> Add Faculty Member
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto -mx-4 px-4 mt-3">
          <table className="w-full text-sm min-w-[920px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="py-2 pr-3">Faculty & Staff ID</th>
                <th className="py-2 pr-3 text-right">Basic</th>
                <th className="py-2 pr-3 text-right">Allowances</th>
                <th className="py-2 pr-3 text-right">Deductions</th>
                <th className="py-2 pr-3 text-right">Net Payable</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    No payroll entries found for {selectedMonth}. Click <b>"Add Faculty Member"</b> or <b>"Sync All Faculty"</b> to populate the roster.
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const t = state.teachers.find((x) => x.id === r.teacherId);
                  const teacherName = t?.fullName || t?.name || r.teacherName || 'Faculty';
                  const teacherDesignation = t?.designation || (t?.subjects ? (Array.isArray(t.subjects) ? t.subjects.join(', ') : t.subjects) : 'Faculty');
                  const staffId = r.employeeCode || (t as any)?.staffId || `TCA-FAC-${r.teacherId.slice(-4)}`;
                  const branchTag = getBranchName(r.branch || t?.branch);
                  const basic = (r as any).basic ?? r.baseAmount ?? 0;
                  const isPaid = r.status === 'Paid' || (r.status as string) === 'DISBURSED';
                  const voucherNum = (r as any).voucherNo || r.transactionRef;

                  return (
                    <tr key={r.id} className="border-b border-slate-50 hover:bg-slate-50/70 transition">
                      {/* Faculty Info */}
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={teacherName} tone="indigo" size={34} />
                          <div>
                            <div className="font-bold text-ink-900 text-xs flex items-center gap-1.5">
                              <span>{teacherName}</span>
                              <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-600 px-1 py-0.2 rounded border border-slate-200">
                                {staffId}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {teacherDesignation} • {branchTag}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Basic */}
                      <td className="py-2.5 pr-3 text-right text-xs font-semibold tabular-nums">
                        {formatPKR(basic)}
                      </td>

                      {/* Allowances */}
                      <td className="py-2.5 pr-3 text-right text-xs font-semibold text-emerald-600 tabular-nums">
                        +{formatPKR(r.allowances || 0)}
                      </td>

                      {/* Deductions Input */}
                      <td className="py-2.5 pr-3 text-right">
                        <Input
                          type="number"
                          min={0}
                          value={r.deductions || 0}
                          disabled={isPaid || isReadOnly}
                          onChange={(e) => updateDeduction(r.id, Number(e.target.value))}
                          className="w-24 text-right ml-auto !py-1 text-xs"
                        />
                      </td>

                      {/* Net Payable */}
                      <td className="py-2.5 pr-3 text-right font-display font-extrabold text-ink-900 tabular-nums">
                        {formatPKR(calculateNet(r))}
                      </td>

                      {/* Status */}
                      <td className="py-2.5 pr-3">
                        {isPaid ? (
                          <div>
                            <Badge tone="green"><CheckCircle2 size={10} /> Paid</Badge>
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate max-w-[140px]" title={voucherNum}>
                              {voucherNum}
                            </div>
                          </div>
                        ) : (
                          <Badge tone="amber">Pending</Badge>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-2.5">
                        <div className="flex justify-end items-center gap-1.5 flex-wrap">
                          {/* 1-Click Faculty & Salary Edit Button */}
                          <button 
                            type="button"
                            onClick={() => handleOpenEdit(r)}
                            disabled={isReadOnly}
                            title="Edit Faculty Details & Remuneration"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-royal-50 hover:text-royal-600 text-slate-500 transition disabled:opacity-50"
                          >
                            <Pencil size={13} />
                          </button>

                          {!isPaid ? (
                            <>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => disburse(r, 'Cash')}
                                disabled={isReadOnly}
                                className="text-xs"
                              >
                                Pay Cash
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => disburse(r, 'Bank')}
                                disabled={isReadOnly}
                                className="text-xs"
                              >
                                Pay Bank
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="sm" variant="white" onClick={() => printVoucher(r)} className="text-xs">
                                <Printer size={13} /> Voucher
                              </Button>

                              <Button size="sm" variant="outline" onClick={() => sendWhatsAppVoucher(r)} className="text-xs text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200">
                                <MessageCircle size={13} /> WhatsApp
                              </Button>

                              {(r as any).payslipPushed ? (
                                <Badge tone="green" className="self-center">
                                  <SmartphoneNfc size={10} /> Pushed
                                </Badge>
                              ) : (
                                <Button 
                                  size="sm" 
                                  variant="dark" 
                                  onClick={() => pushPayslip(r)}
                                  disabled={isReadOnly}
                                  className="text-xs"
                                >
                                  <Send size={13} /> Push Payslip
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="text-[11px] text-slate-400 mt-3">
          Click the <Pencil size={11} className="inline text-royal-600" /> icon to edit faculty credentials, base salaries, or allowances. Once marked paid, official voucher numbers are permanently logged for audit verification.
        </p>
      </Card>

      {/* MODAL: ADD FACULTY MEMBER */}
      <Modal 
        open={isAddTeacherOpen} 
        onClose={() => setIsAddTeacherOpen(false)}
        title="Add Faculty Member & Setup Payroll"
      >
        <form onSubmit={handleAddTeacher} className="space-y-3.5">
          <Field label="Faculty Full Name *">
            <Input 
              required
              placeholder="e.g. Sir Bilal Ahmed" 
              value={teacherForm.fullName}
              onChange={(e) => setTeacherForm({ ...teacherForm, fullName: e.target.value })}
              className="text-xs"
              disabled={isReadOnly}
            />
          </Field>

          {/* TEACHER APP CREDENTIALS */}
          <div className="p-3 bg-royal-50/70 border border-royal-100 rounded-xl space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-royal-900">
              <KeyRound size={14} className="text-royal-600" />
              <span>Teacher App / Portal Login Credentials</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Login Email">
                <Input 
                  type="email"
                  placeholder="bilal@tca.edu.pk" 
                  value={teacherForm.email}
                  onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                  className="text-xs bg-white"
                  disabled={isReadOnly}
                />
              </Field>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700">Password *</label>
                  <button
                    type="button"
                    onClick={() => setTeacherForm({ ...teacherForm, password: generateTeacherPassword() })}
                    disabled={isReadOnly}
                    className="text-[10px] text-royal-600 hover:underline flex items-center gap-1 font-semibold disabled:opacity-50"
                  >
                    <RefreshCw size={10} /> Auto-Gen
                  </button>
                </div>
                <Input 
                  required
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  className="text-xs font-mono font-bold bg-white text-royal-700"
                  disabled={isReadOnly}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Designation / Specialization *">
              <Input 
                required
                placeholder="e.g. English Language Faculty" 
                value={teacherForm.designation}
                onChange={(e) => setTeacherForm({ ...teacherForm, designation: e.target.value })}
                className="text-xs"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Academic Branch *">
              <Select 
                value={teacherForm.branch}
                onChange={(e) => setTeacherForm({ ...teacherForm, branch: e.target.value as BranchKey })}
                className="text-xs"
                disabled={isReadOnly}
              >
                <option value="coaching">Academic Coaching</option>
                <option value="english">English Language Academy</option>
                <option value="both">Both Programs</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="WhatsApp Contact Number *">
              <Input 
                required
                placeholder="03216900448" 
                value={teacherForm.phone}
                onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                className="text-xs font-mono"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Shift Timing">
              <Select
                value={teacherForm.shift}
                onChange={(e) => setTeacherForm({ ...teacherForm, shift: e.target.value })}
                className="text-xs"
                disabled={isReadOnly}
              >
                <option value="Evening">Evening (02:00 PM – 08:00 PM)</option>
                <option value="Morning">Morning (08:00 AM – 01:00 PM)</option>
                <option value="Full Day">Full Day (08:00 AM – 06:00 PM)</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <Field label="Base Monthly Salary (PKR) *">
              <Input 
                type="number"
                min={0}
                required
                value={teacherForm.baseSalary}
                onChange={(e) => setTeacherForm({ ...teacherForm, baseSalary: Number(e.target.value) })}
                className="text-xs font-bold"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Monthly Allowances (PKR)">
              <Input 
                type="number"
                min={0}
                value={teacherForm.allowances}
                onChange={(e) => setTeacherForm({ ...teacherForm, allowances: Number(e.target.value) })}
                className="text-xs"
                disabled={isReadOnly}
              />
            </Field>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between items-center text-xs">
            <span className="text-slate-500">Initial Net Remuneration:</span>
            <span className="font-extrabold font-display text-ink-900 text-sm">
              {formatPKR((Number(teacherForm.baseSalary) || 0) + (Number(teacherForm.allowances) || 0))}
            </span>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsAddTeacherOpen(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="dark"
              disabled={isReadOnly}
            >
              Save & Initialize Payroll
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIT FACULTY & PAYROLL SLIP */}
      <Modal
        open={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Faculty Profile & Remuneration"
      >
        <form onSubmit={handleSaveEdit} className="space-y-3.5">
          <Field label="Faculty Full Name *">
            <Input 
              required
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              className="text-xs"
              disabled={isReadOnly}
            />
          </Field>

          {/* CREDENTIALS */}
          <div className="p-3 bg-royal-50/70 border border-royal-100 rounded-xl space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-royal-900">
              <KeyRound size={14} className="text-royal-600" />
              <span>Faculty App Login Credentials</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Login Email">
                <Input 
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="text-xs bg-white"
                  disabled={isReadOnly}
                />
              </Field>
              <Field label="Password">
                <Input 
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="text-xs font-mono font-bold bg-white text-royal-700"
                  disabled={isReadOnly}
                />
              </Field>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Designation / Specialization *">
              <Input 
                required
                value={editForm.designation}
                onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                className="text-xs"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Academic Branch">
              <Select 
                value={editForm.branch}
                onChange={(e) => setEditForm({ ...editForm, branch: e.target.value as BranchKey })}
                className="text-xs"
                disabled={isReadOnly}
              >
                <option value="coaching">Academic Coaching</option>
                <option value="english">English Language Academy</option>
                <option value="both">Both Programs</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="WhatsApp Contact Number *">
              <Input 
                required
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="text-xs font-mono"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Shift Timing">
              <Select
                value={editForm.shift}
                onChange={(e) => setEditForm({ ...editForm, shift: e.target.value })}
                className="text-xs"
                disabled={isReadOnly}
              >
                <option value="Evening">Evening (02:00 PM – 08:00 PM)</option>
                <option value="Morning">Morning (08:00 AM – 01:00 PM)</option>
                <option value="Full Day">Full Day (08:00 AM – 06:00 PM)</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
            <Field label="Base Salary (PKR)">
              <Input 
                type="number"
                min={0}
                value={editForm.baseSalary}
                onChange={(e) => setEditForm({ ...editForm, baseSalary: Number(e.target.value) })}
                className="text-xs font-bold"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Allowances (PKR)">
              <Input 
                type="number"
                min={0}
                value={editForm.allowances}
                onChange={(e) => setEditForm({ ...editForm, allowances: Number(e.target.value) })}
                className="text-xs"
                disabled={isReadOnly}
              />
            </Field>

            <Field label="Deductions (PKR)">
              <Input 
                type="number"
                min={0}
                value={editForm.deductions}
                onChange={(e) => setEditForm({ ...editForm, deductions: Number(e.target.value) })}
                className="text-xs"
                disabled={isReadOnly}
              />
            </Field>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between items-center text-xs">
            <div>
              <span className="text-slate-500 block">Recalculated Net Payable:</span>
              <span className="text-[10px] text-slate-400 font-mono">
                (Base: {formatPKR(editForm.baseSalary)}) + (Allowances: {formatPKR(editForm.allowances)}) - (Deductions: {formatPKR(editForm.deductions)})
              </span>
            </div>
            <span className="font-extrabold font-display text-emerald-600 text-base">
              {formatPKR(
                Math.max(0, Number(editForm.baseSalary) + Number(editForm.allowances) + Number(editForm.bonus) - Number(editForm.deductions))
              )}
            </span>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="dark"
              disabled={isReadOnly}
            >
              <Save size={14} /> Save & Commit Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default Payroll;