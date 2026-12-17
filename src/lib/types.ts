export type BranchKey = 'english' | 'coaching';

export type StudentStatus = 'Active' | 'Inactive' | 'Graduated' | 'Left';

export type DeskScope =
  | '*'
  | 'dashboard'
  | 'admissions'
  | 'students'
  | 'finance'
  | 'attendance'
  | 'examinations'
  | 'diary'
  | 'expenses'
  | 'payroll'
  | 'settings';

export interface Desk {
  id: string;
  name: string;
  title: string;
  email: string;
  pin: string;
  scopes: DeskScope[];
  phone: string;
}

export interface Student {
  id: string;
  name: string;
  fatherName: string;
  branch: BranchKey;
  program: string;
  section: string;
  gender: 'Male' | 'Female';
  dob: string;
  phone: string;
  whatsapp: string;
  address: string;
  guardianCnic: string;
  status: StudentStatus;
  admissionDate: string;
  monthlyFee: number;
  concession: number;
  outstanding: number;
  tone: number;
}

export interface Teacher {
  id: string;
  name: string;
  designation: string;
  branch: BranchKey;
  email: string;
  phone: string;
  pin: string;
  classes: string[];
  shift: string;
  basic: number;
  allowances: number;
  joinDate: string;
  status: 'Active' | 'On Leave';
  tone: number;
}

export type LeadStatus = 'New' | 'Contacted' | 'Test Scheduled' | 'Admitted' | 'Deferred' | 'Closed';

export interface AdmissionLead {
  id: string;
  date: string;
  name: string;
  fatherName: string;
  phone: string;
  branch: BranchKey;
  program: string;
  source: string;
  status: LeadStatus;
  notes: string;
  desk: string;
  grNo?: string;
}

export type PayMethod = 'Cash' | 'Bank Transfer' | 'JazzCash' | 'EasyPaisa';

export interface FeePayment {
  id: string;
  receiptNo: string;
  studentId: string;
  date: string;
  months: string[];
  amount: number;
  concession: number;
  method: PayMethod;
  cashier: string;
  notes: string;
  whatsappSent: boolean;
}

export type ScanResult = 'Valid Entry' | 'Late Entry' | 'Fee Defaulter' | 'Inactive Record' | 'Duplicate Scan';

export interface AttendanceScan {
  id: string;
  date: string;
  time: string;
  studentId: string;
  studentName: string;
  program: string;
  method: 'QR' | 'Biometric' | 'Manual';
  result: ScanResult;
}

export interface SubjectMark {
  subject: string;
  obtained: number;
  total: number;
}

export interface ExamResult {
  id: string;
  studentId: string;
  term: string;
  kind: BranchKey;
  parts?: { written: number; speaking: number; listening: number; conduct: number };
  subjects?: SubjectMark[];
  published: boolean;
  publishedAt?: string;
}

export interface DiaryEntry {
  id: string;
  date: string;
  branch: BranchKey;
  className: string;
  teacher: string;
  subject: string;
  topic: string;
  textbook: string;
  pages: string;
  homework: string;
  status: 'Draft' | 'Published' | 'Corrected';
  whatsappBroadcast: boolean;
  mobileViews: number;
  correction?: string;
}

export interface Expense {
  id: string;
  date: string;
  category: 'Rent' | 'Utilities' | 'Stationery' | 'Refreshments' | 'Maintenance' | 'Transport' | 'Marketing';
  description: string;
  vendor: string;
  amount: number;
  mode: 'Cash' | 'Bank';
  receiptNo: string;
  approvedBy: string;
}

export interface PayrollRecord {
  id: string;
  teacherId: string;
  month: string;
  basic: number;
  allowances: number;
  deductions: number;
  status: 'Pending' | 'Paid';
  voucherNo?: string;
  paidDate?: string;
  method?: 'Cash' | 'Bank';
  payslipPushed: boolean;
}

export interface AuditEntry {
  id: string;
  time: string;
  actor: string;
  action: string;
  detail: string;
}

export interface SyncState {
  status: 'Live' | 'Paused';
  lastSync: string;
  pending: number;
  project: string;
}

export interface AppState {
  desks: Desk[];
  students: Student[];
  teachers: Teacher[];
  leads: AdmissionLead[];
  payments: FeePayment[];
  scans: AttendanceScan[];
  results: ExamResult[];
  diary: DiaryEntry[];
  expenses: Expense[];
  payroll: PayrollRecord[];
  audit: AuditEntry[];
  counters: { gr: number; receipt: number; voucher: number };
  sync: SyncState;
}
