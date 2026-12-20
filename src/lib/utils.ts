import type { BranchKey, ExamResult, OnlineApplication, Student, StudentStatus, SubjectMark } from './types';

export const CAMPUS = {
  name: 'Talented Coaching Academy',
  short: 'TCA',
  tagline: 'English Language Academy & Academic Coaching — Classes 1 to 12',
  campusName: 'Federal Islamic School Campus',
  address: 'Federal Islamic School, Near Niazi Adda, Old Haji Camp, Peshawar',
  city: 'Peshawar',
  helpline: '0342 9132294',
  helplineRaw: '03429132294',
  whatsapp: '923429132294',
  email: 'tcapakistan01@gmail.com',
  shift: { 
    startHour: 14, 
    endHour: 20, 
    label: '02:00 PM – 08:00 PM',
    operatingDays: 'Monday to Saturday',
    offDay: 'Sunday'
  },
  session: '2026–27',
  term: 'Mid-Year Assessment 2026',
  colors: { royal: '#2563EB', royalDark: '#1E40AF', mist: '#F8FAFC', slate: '#0F172A' },
};

export const ENGLISH_LEVELS = [
  'Beginner',
  'Intermediate',
  'Level 1 — Foundations',
  'Level 2 — Fluency & Grammar',
  'Level 3 — Mastery & Communication',
];

export const COACHING_PROGRAMS = [
  'Class 1 — Primary', 'Class 2 — Primary', 'Class 3 — Primary', 'Class 4 — Primary', 'Class 5 — Primary',
  'Class 6 — Middle', 'Class 7 — Middle', 'Class 8 — Middle',
  'Class 9 — Matric (Science)', 'Class 10 — Matric (Science)',
  'Class 11 — Pre-Medical', 'Class 11 — Pre-Engineering', 'Class 11 — Computer Science', 'Class 11 — Commerce',
  'Class 12 — Pre-Medical', 'Class 12 — Pre-Engineering', 'Class 12 — Computer Science', 'Class 12 — Commerce',
];

export const BRANCH_LABEL: Record<string, string> = {
  english: 'English Language Academy',
  coaching: 'Academic Coaching',
  campus_1: 'Campus 1 (Main Campus)',
  campus_2: 'Campus 2 (Science Wing)',
};

export const ASSESSMENT_WEIGHTS = [
  { key: 'written', label: 'Written Paper', weight: 40, color: '#2563EB' },
  { key: 'speaking', label: 'Speaking & Fluency', weight: 30, color: '#0EA5E9' },
  { key: 'listening', label: 'Listening (Audio)', weight: 20, color: '#6366F1' },
  { key: 'conduct', label: 'Attendance & Discipline', weight: 10, color: '#14B8A6' },
] as const;

export const SESSION_MONTHS = [
  'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December', 'January', 'February', 'March'
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ============================================================================
// DATE & TIME UTILITIES
// ============================================================================
export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftDate(days: number, from: Date = new Date()): Date {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return d;
}

export function isoShift(days: number): string {
  return isoDate(shiftDate(days));
}

export function prettyDate(iso?: string | null): string {
  if (!iso || typeof iso !== 'string') return 'N/A';
  const cleanIso = iso.split('T')[0];
  const parts = cleanIso.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0])) return iso;
  const [y, m, d] = parts;
  const date = new Date(y, (m || 1) - 1, d || 1);
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function monthLabel(iso: string): string {
  if (!iso) return 'N/A';
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[(m || 1) - 1] || 'Jan'} ${y || ''}`;
}

export function monthKey(iso: string): string {
  if (!iso) return 'JAN-2026';
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[(m || 1) - 1] || 'JAN'}-${y || '2026'}`;
}

export function formatTime12(isoTime?: string): string {
  if (!isoTime) return '12:00 PM';
  const parts = isoTime.split(':').map(Number);
  if (parts.length < 2 || isNaN(parts[0])) return isoTime;
  const [h, m] = parts;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

// ============================================================================
// FINANCIAL & LOCAL CURRENCY (PKR)
// ============================================================================
export function formatPKR(n: number = 0): string {
  const num = typeof n === 'number' && !isNaN(n) ? n : Number(n) || 0;
  return `Rs ${Math.round(num).toLocaleString('en-PK')}`;
}

export function compactPKR(n: number = 0): string {
  const num = typeof n === 'number' && !isNaN(n) ? n : Number(n) || 0;
  if (num >= 100000) return `Rs ${(num / 100000).toFixed(2)}L`;
  if (num >= 1000) return `Rs ${(num / 1000).toFixed(num >= 10000 ? 0 : 1)}k`;
  return `Rs ${num}`;
}

export function pkrInWords(amount: number): string {
  const a = Math.round(typeof amount === 'number' && !isNaN(amount) ? amount : Number(amount) || 0);
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const chunk = (n: number): string => {
    if (n < 20) return ones[n];
    if (n < 100) return `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`;
    return `${ones[Math.floor(n / 100)]} Hundred${n % 100 ? ' ' + chunk(n % 100) : ''}`;
  };
  const parts: string[] = [];
  const thousands = Math.floor(a / 1000);
  const rest = a % 1000;
  if (thousands) parts.push(`${chunk(thousands)} Thousand`);
  if (rest) parts.push(chunk(rest));
  return (parts.join(' ') || 'Zero') + ' Rupees Only';
}

// ============================================================================
// TOKEN VALIDATION & SECURITY SIGNATURES
// ============================================================================
export const FIXED_TOKEN_DIGITS = 6;

export function sanitizeToken(input: string): string {
  return (input || '').replace(/\D/g, '').slice(0, FIXED_TOKEN_DIGITS);
}

export function isValidFixedToken(token: string): boolean {
  return new RegExp(`^\\d{${FIXED_TOKEN_DIGITS}}$`).test(token || '');
}

// Salted cryptographic hash for tamper-evident verification codes
export function tcaHash(input: string): string {
  const SALT = 'TCA_PESHAWAR_SECURE_2026_V3';
  const target = `${input}::${SALT}`;
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < target.length; i++) {
    const c = target.charCodeAt(i);
    h1 = ((h1 << 5) + h1 + c) >>> 0;
    h2 = ((h2 << 7) + h2 + c * (i + 7)) >>> 0;
  }
  return (h1.toString(36) + h2.toString(36)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

export function sigFor(kind: string, id: string): string {
  return tcaHash(`TCA::${kind}::${id}::${CAMPUS.session}`);
}

export function verifyPayload(kind: string, id: string): string {
  return `TCA|${kind.toUpperCase()}|${id}|${sigFor(kind, id)}`;
}

export function verifyPath(kind: string, id: string): string {
  return `/verify/${kind}/${id}?sig=${sigFor(kind, id)}`;
}

export function absoluteVerifyUrl(kind: string, id: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${verifyPath(kind, id)}`;
}

// ============================================================================
// STUDENT STATUS SECURITY & ACCESS RULES
// ============================================================================

/**
 * Checks if a student is allowed to open the mobile application
 */
export function canStudentAccessApp(student: Partial<Student>): { allowed: boolean; reason?: string } {
  const status = student.status || 'Active';
  if (status === 'Blocked' || student.isAppBlocked) {
    return {
      allowed: false,
      reason: 'Your mobile app access has been frozen. Please contact the Academy Accounts Office.'
    };
  }
  return { allowed: true };
}

/**
 * Evaluates gate turnstile access for student PVC cards
 */
export function checkGateTurnstileAccess(student: Partial<Student>): { 
  allowed: boolean; 
  status: 'GRANTED' | 'WARNING_DEFAULTER' | 'DENIED_SUSPENDED' | 'DENIED_BLOCKED';
  message: string;
} {
  const status = student.status || 'Active';

  if (status === 'Suspended') {
    return {
      allowed: false,
      status: 'DENIED_SUSPENDED',
      message: 'STUDENT SUSPENDED — PHYSICAL ACCESS REFUSED'
    };
  }

  if (status === 'Blocked') {
    return {
      allowed: false,
      status: 'DENIED_BLOCKED',
      message: 'ACCOUNT FROZEN — TURNSTILE LOCKED'
    };
  }

  if (status === 'Defaulter' || (student.outstanding && student.outstanding > 0) || (student.balanceDue && student.balanceDue > 0)) {
    return {
      allowed: true,
      status: 'WARNING_DEFAULTER',
      message: 'FEE DUES OUTSTANDING — PROCEED TO CASHIER AFTER CLASS'
    };
  }

  return {
    allowed: true,
    status: 'GRANTED',
    message: 'VALID ENTRY VERIFIED'
  };
}

/**
 * Checks if a student is permitted to sit for examinations and receive transcripts
 */
export function canStudentEnterExams(student: Partial<Student>): { allowed: boolean; reason?: string } {
  const status = student.status || 'Active';
  if (status === 'Defaulter') {
    return {
      allowed: false,
      reason: 'Examination entry restricted due to outstanding fee dues. Clear dues at Cashier Desk.'
    };
  }
  if (status === 'Suspended' || status === 'Blocked') {
    return {
      allowed: false,
      reason: 'Student is currently suspended/blocked from examinations.'
    };
  }
  return { allowed: true };
}

// ============================================================================
// WHATSAPP AUTOMATION (Proper PK +92 Country Code Format)
// ============================================================================
export function cleanPkPhone(phoneStr: string = ''): string {
  let cleaned = String(phoneStr || '').replace(/\D/g, '');
  if (cleaned.startsWith('03')) {
    cleaned = '92' + cleaned.slice(1);
  } else if (cleaned.startsWith('3') && cleaned.length === 10) {
    cleaned = '92' + cleaned;
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = '92' + cleaned.slice(1);
  }
  return cleaned;
}

export function waLink(message: string): string {
  return `https://wa.me/${CAMPUS.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function studentWaMessage(phone: string, body: string): string {
  const targetNumber = cleanPkPhone(phone);
  return `https://wa.me/${targetNumber}?text=${encodeURIComponent(body)}`;
}

// ============================================================================
// ACADEMIC EVALUATION & CALCULATION ENGINE
// ============================================================================
export interface GradeInfo {
  grade: string;
  gpa: number;
  remark: string;
  color: string;
}

export function letterGrade(pct: number): GradeInfo {
  const val = typeof pct === 'number' && !isNaN(pct) ? pct : Number(pct) || 0;
  if (val >= 90) return { grade: 'A+', gpa: 4.0, remark: 'Exceptional', color: '#0D9488' };
  if (val >= 80) return { grade: 'A', gpa: 4.0, remark: 'Excellent', color: '#16A34A' };
  if (val >= 75) return { grade: 'B+', gpa: 3.5, remark: 'Very Good', color: '#2563EB' };
  if (val >= 65) return { grade: 'B', gpa: 3.0, remark: 'Good', color: '#0EA5E9' };
  if (val >= 55) return { grade: 'C', gpa: 2.5, remark: 'Satisfactory', color: '#F59E0B' };
  if (val >= 40) return { grade: 'D', gpa: 2.0, remark: 'Needs Improvement', color: '#EA580C' };
  return { grade: 'F', gpa: 0.0, remark: 'Remedial Required', color: '#DC2626' };
}

export function englishTotal(parts?: { written?: number; speaking?: number; listening?: number; conduct?: number } | null): number {
  if (!parts || typeof parts !== 'object') return 0;
  const w = ((Number(parts.written) || 0) / 100) * 40;
  const s = ((Number(parts.speaking) || 0) / 100) * 30;
  const l = ((Number(parts.listening) || 0) / 100) * 20;
  const c = ((Number(parts.conduct) || 0) / 100) * 10;
  return Math.round((w + s + l + c) * 10) / 10;
}

export function subjectTotals(subjects: any): { obtained: number; total: number; pct: number } {
  if (!subjects) {
    return { obtained: 0, total: 0, pct: 0 };
  }

  let list: { obtained: number; total: number }[] = [];

  if (Array.isArray(subjects)) {
    list = subjects.map((x) => {
      if (!x || typeof x !== 'object') return { obtained: 0, total: 100 };
      const obtained = Number(x.obtained ?? x.marks ?? x.score ?? x.obtainedMarks ?? 0) || 0;
      const total = Number(x.total ?? x.maxMarks ?? x.totalMarks ?? 100) || 100;
      return { obtained, total };
    });
  } else if (typeof subjects === 'object') {
    list = Object.values(subjects).map((val: any) => {
      if (typeof val === 'number') {
        return { obtained: val, total: 100 };
      }
      if (val && typeof val === 'object') {
        const obtained = Number(val.obtained ?? val.marks ?? val.score ?? 0) || 0;
        const total = Number(val.total ?? val.maxMarks ?? 100) || 100;
        return { obtained, total };
      }
      return { obtained: 0, total: 100 };
    });
  }

  const obtained = list.reduce((s, x) => s + (x.obtained || 0), 0);
  const total = list.reduce((s, x) => s + (x.total || 0), 0);
  return {
    obtained,
    total,
    pct: total > 0 ? Math.round((obtained / total) * 1000) / 10 : 0
  };
}

export function resultSummary(result?: any): { obtained: number; total: number; pct: number; grade: GradeInfo } {
  if (!result || typeof result !== 'object') {
    return { obtained: 0, total: 0, pct: 0, grade: letterGrade(0) };
  }

  if ((result.kind === 'english' || result.type === 'english') && result.parts) {
    const pct = englishTotal(result.parts);
    return { obtained: pct, total: 100, pct, grade: letterGrade(pct) };
  }

  const t = subjectTotals(result.subjects || result.marks || result.subjectMarks || []);
  return { ...t, grade: letterGrade(t.pct) };
}

export function subjectsForProgram(program: string = ''): string[] {
  const p = (program || '').toLowerCase();
  if (p.includes('pre-medical')) return ['English', 'Urdu', 'Biology', 'Chemistry', 'Physics', 'Islamiat / PE'];
  if (p.includes('pre-engineering')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Islamiat / PE'];
  if (p.includes('computer science')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Computer Science', 'Islamiat / PE'];
  if (p.includes('commerce')) return ['English', 'Urdu', 'Commercial Maths', 'Accounting', 'Economics', 'Business Studies'];
  if (p.includes('class 9') || p.includes('class 10')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Biology / Computer', 'Islamiat / Pak Studies'];
  if (/class [678]/.test(p)) return ['English', 'Urdu', 'Mathematics', 'General Science', 'Social Studies', 'Islamiat'];
  return ['English', 'Urdu', 'Mathematics', 'General Science', 'Islamiat'];
}

export function feeForProgram(branch: BranchKey | string, program: string = ''): number {
  if (branch === 'english') {
    if (program.startsWith('Beginner')) return 2500;
    if (program.startsWith('Intermediate')) return 3000;
    if (program.startsWith('Level 1')) return 3500;
    if (program.startsWith('Level 2')) return 4000;
    return 4500;
  }
  const n = Number((program.match(/Class (\d+)/) || [, '1'])[1]);
  if (n <= 5) return 1800;
  if (n <= 8) return 2400;
  if (n <= 10) return 3200;
  return 4200;
}

// ============================================================================
// ADMISSION FORM TO STUDENT ADAPTER
// ============================================================================
export function convertAppToStudent(app: OnlineApplication | any, grNumber: string): Student {
  const gradeStr = app?.grade || app?.program || 'Class 9 — Matric (Science)';
  const isEnglish = ENGLISH_LEVELS.some((lvl) => gradeStr.includes(lvl) || gradeStr.toLowerCase().includes('english'));
  const branch: BranchKey = isEnglish ? 'english' : 'coaching';
  const standardFee = feeForProgram(branch, gradeStr);
  const realName = (app?.fullName || app?.studentName || app?.applicantName || 'Student').trim();

  return {
    id: grNumber,
    grNo: grNumber,
    grNumber,
    appLoginId: grNumber,
    name: realName,
    fullName: realName,
    fatherName: app?.fatherName || app?.guardianName || 'Guardian',
    branch,
    program: gradeStr,
    section: 'A',
    gender: app?.gender === 'Female' ? 'Female' : 'Male',
    dob: app?.dob || '2008-01-01',
    phone: app?.phone || '',
    whatsapp: cleanPkPhone(app?.phone || ''),
    address: app?.address || '',
    guardianCnic: app?.cnic || app?.guardianCnic || '',
    status: 'Active',
    admissionDate: isoDate(),
    monthlyFee: standardFee,
    concession: 0,
    outstanding: standardFee,
    balanceDue: standardFee,
    tone: 1,
    isAppBlocked: false,
    isGateBlocked: false,
    isExamBlocked: false,
    updatedAt: new Date().toISOString()
  };
}

// ============================================================================
// EXPORT & GENERAL UTILITIES
// ============================================================================
export function grSerial(year: number, seq: number): string {
  return `TCA-${year}-${String(seq).padStart(4, '0')}`;
}

export function receiptSerial(year: number, seq: number): string {
  return `TCA-RCP-${year}-${String(seq).padStart(5, '0')}`;
}

export function voucherSerial(year: number, seq: number): string {
  return `TCA-PV-${year}-${String(seq).padStart(4, '0')}`;
}

export function initials(name: string = ''): string {
  return (name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'TC';
}

const TONES = ['#2563EB', '#0EA5E9', '#6366F1', '#0D9488', '#7C3AED', '#DB2777', '#EA580C', '#1E40AF'];
export function toneColor(tone: number = 0): string {
  return TONES[Math.abs(Number(tone) || 0) % TONES.length];
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
}

export function toCSV(rows: (string | number)[][]): string {
  return (rows || [])
    .map((r) => (r || []).map((cell) => {
      const s = String(cell ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(','))
    .join('\n');
}

export function downloadCSV(filename: string, rows: (string | number)[][]): void {
  const blob = new Blob(['\uFEFF' + toCSV(rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export type ShiftStateLabel = 'Before Shift' | 'Shift Live' | 'Shift Closed' | 'Sunday Closed';

export function shiftProgress(now: Date = new Date()): { pct: number; state: ShiftStateLabel; remainingMin: number } {
  // Check if today is Sunday
  if (now.getDay() === 0) {
    return { pct: 0, state: 'Sunday Closed', remainingMin: 0 };
  }

  const mins = now.getHours() * 60 + now.getMinutes();
  const start = CAMPUS.shift.startHour * 60;
  const end = CAMPUS.shift.endHour * 60;

  if (mins < start) return { pct: 0, state: 'Before Shift', remainingMin: start - mins };
  if (mins > end) return { pct: 100, state: 'Shift Closed', remainingMin: 0 };
  return { pct: Math.round(((mins - start) / (end - start)) * 100), state: 'Shift Live', remainingMin: end - mins };
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}