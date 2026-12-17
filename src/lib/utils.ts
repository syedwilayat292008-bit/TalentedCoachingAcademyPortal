import type { BranchKey, ExamResult, Student, SubjectMark } from './types';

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
  emailDomain: 'talentedacademy.pk',
  shift: { startHour: 14, endHour: 20, label: '02:00 PM – 08:00 PM' },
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

export const BRANCH_LABEL: Record<BranchKey, string> = {
  english: 'English Language Academy',
  coaching: 'Academic Coaching',
};

export const ASSESSMENT_WEIGHTS = [
  { key: 'written', label: 'Written Paper', weight: 40, color: '#2563EB' },
  { key: 'speaking', label: 'Speaking & Fluency', weight: 30, color: '#0EA5E9' },
  { key: 'listening', label: 'Listening (Audio)', weight: 20, color: '#6366F1' },
  { key: 'conduct', label: 'Attendance & Discipline', weight: 10, color: '#14B8A6' },
] as const;

export const SESSION_MONTHS = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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

export function prettyDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function monthLabel(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[(m || 1) - 1]} ${y}`;
}

export function monthKey(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[(m || 1) - 1]}-${y}`;
}

export function formatTime12(isoTime: string): string {
  const [h, m] = isoTime.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function nowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

export function formatPKR(n: number): string {
  return `Rs ${Math.round(n).toLocaleString('en-PK')}`;
}

export function compactPKR(n: number): string {
  if (n >= 100000) return `Rs ${(n / 100000).toFixed(2)}L`;
  if (n >= 1000) return `Rs ${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return `Rs ${n}`;
}

export function pkrInWords(amount: number): string {
  const a = Math.round(amount);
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

export function tcaHash(input: string): string {
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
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

export function grSerial(year: number, seq: number): string {
  return `TCA-${year}-${String(seq).padStart(4, '0')}`;
}

export function receiptSerial(year: number, seq: number): string {
  return `TCA-RCP-${year}-${String(seq).padStart(5, '0')}`;
}

export function voucherSerial(year: number, seq: number): string {
  return `TCA-PV-${year}-${String(seq).padStart(4, '0')}`;
}

export function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

const TONES = ['#2563EB', '#0EA5E9', '#6366F1', '#0D9488', '#7C3AED', '#DB2777', '#EA580C', '#1E40AF'];
export function toneColor(tone: number): string {
  return TONES[tone % TONES.length];
}

export interface GradeInfo { grade: string; gpa: number; remark: string; color: string }

export function letterGrade(pct: number): GradeInfo {
  if (pct >= 90) return { grade: 'A+', gpa: 4.0, remark: 'Exceptional', color: '#0D9488' };
  if (pct >= 80) return { grade: 'A', gpa: 4.0, remark: 'Excellent', color: '#16A34A' };
  if (pct >= 75) return { grade: 'B+', gpa: 3.5, remark: 'Very Good', color: '#2563EB' };
  if (pct >= 65) return { grade: 'B', gpa: 3.0, remark: 'Good', color: '#0EA5E9' };
  if (pct >= 55) return { grade: 'C', gpa: 2.5, remark: 'Satisfactory', color: '#F59E0B' };
  if (pct >= 40) return { grade: 'D', gpa: 2.0, remark: 'Needs Improvement', color: '#EA580C' };
  return { grade: 'F', gpa: 0.0, remark: 'Remedial Required', color: '#DC2626' };
}

export function englishTotal(parts: { written: number; speaking: number; listening: number; conduct: number }): number {
  const w = (parts.written / 100) * 40;
  const s = (parts.speaking / 100) * 30;
  const l = (parts.listening / 100) * 20;
  const c = (parts.conduct / 100) * 10;
  return Math.round((w + s + l + c) * 10) / 10;
}

export function subjectTotals(subjects: SubjectMark[]): { obtained: number; total: number; pct: number } {
  const obtained = subjects.reduce((s, x) => s + x.obtained, 0);
  const total = subjects.reduce((s, x) => s + x.total, 0);
  return { obtained, total, pct: total ? Math.round((obtained / total) * 1000) / 10 : 0 };
}

export function resultSummary(result: ExamResult): { obtained: number; total: number; pct: number; grade: GradeInfo } {
  if (result.kind === 'english' && result.parts) {
    const pct = englishTotal(result.parts);
    return { obtained: pct, total: 100, pct, grade: letterGrade(pct) };
  }
  const t = subjectTotals(result.subjects ?? []);
  return { ...t, grade: letterGrade(t.pct) };
}

export function subjectsForProgram(program: string): string[] {
  const p = program.toLowerCase();
  if (p.includes('pre-medical')) return ['English', 'Urdu', 'Biology', 'Chemistry', 'Physics', 'Islamiat / PE'];
  if (p.includes('pre-engineering')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Islamiat / PE'];
  if (p.includes('computer science')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Computer Science', 'Islamiat / PE'];
  if (p.includes('commerce')) return ['English', 'Urdu', 'Commercial Maths', 'Accounting', 'Economics', 'Business Studies'];
  if (p.includes('class 9') || p.includes('class 10')) return ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Biology / Computer', 'Islamiat / Pak Studies'];
  if (/class [678]/.test(p)) return ['English', 'Urdu', 'Mathematics', 'General Science', 'Social Studies', 'Islamiat'];
  return ['English', 'Urdu', 'Mathematics', 'General Science', 'Islamiat'];
}

export function feeForProgram(branch: BranchKey, program: string): number {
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

export function toCSV(rows: (string | number)[][]): string {
  return rows
    .map((r) => r.map((cell) => {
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

export function waLink(message: string): string {
  return `https://wa.me/${CAMPUS.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function studentWaMessage(student: Student, body: string): string {
  return `https://wa.me/${student.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(body)}`;
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
}

export function shiftProgress(now: Date = new Date()): { pct: number; state: 'Before Shift' | 'Shift Live' | 'Shift Closed'; remainingMin: number } {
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
