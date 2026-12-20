// ============================================================================
// TALENTED COACHING ACADEMY (TCA) MASTER TYPE DEFINITIONS
// ============================================================================

export type StudentStatus = 'Active' | 'Defaulter' | 'Suspended' | 'Blocked' | string;

export type BranchKey = 'coaching' | 'english' | 'campus_1' | 'CAMPUS_1' | 'CAMPUS_2' | string;

export type PayMethod = 'CASH' | 'BANK' | 'EASYPAISA' | 'JAZZCASH' | 'ONLINE' | 'OTHER' | string;

export type ScanResult =
  | 'PRESENT'
  | 'LATE'
  | 'ABSENT'
  | 'LEAVE'
  | 'OFF_SHIFT'
  | 'SUNDAY_BLOCKED'
  | 'INVALID'
  | 'DUPLICATE'
  | 'OUT_OF_SHIFT'
  | 'VERIFIED'
  | 'REJECTED'
  | string;

export interface SubjectMark {
  subject: string;
  total: number;
  obtained: number;
}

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

export type ShiftPhase =
  | 'BEFORE_SHIFT'
  | 'ACTIVE'
  | 'AFTER_SHIFT'
  | 'SUNDAY_CLOSED'
  | 'CLOSED'
  | 'OFF_SHIFT';

export interface ShiftStatusInfo {
  phase: ShiftPhase;
  status: ShiftPhase;
  label: string;
  isLocked: boolean;
  canMutate: boolean;
  minutesUntilStart: number;
  minutesRemaining: number;
}

export type ToastTone = 'success' | 'error' | 'info' | 'warning' | 'danger';

export type MutationCollection =
  | 'students'
  | 'teachers'
  | 'attendance'
  | 'diary'
  | 'expenses'
  | 'settings'
  | 'users'
  | 'applications'
  | 'fees'
  | 'exams'
  | 'salaries'
  | 'batches'
  | string;

export interface Desk {
  id: string;
  name: string;
  title: string;
  email: string;
  tokenHash: string;
  scopes: DeskScope[];
  phone?: string;
  isActive: boolean;
  isLocked?: boolean;
}

export interface AuthSession {
  deskId: string;
  deskName: string;
  operatorName?: string;
  branch?: BranchKey;
  loginTime: string;
  scopes: DeskScope[];
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// STUDENT MODEL
// ----------------------------------------------------------------------------
export interface Student {
  id: string;
  studentId?: string;
  grNumber?: string;
  grNo?: string;
  name?: string;
  fullName: string;
  fatherName: string;
  phone: string;
  guardianPhone?: string;
  whatsapp?: string;
  cnic?: string;
  program: string;
  batch?: string;
  grade?: string;
  className?: string;
  branch: BranchKey;
  admissionDate?: string;
  enrolledAt?: string;
  monthlyFee: number;
  discount?: number;
  concession?: number;
  status: StudentStatus;
  applicationId?: string;
  lastFeePaidMonth?: string;
  notes?: string;
  address?: string;
  photoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// TEACHER / FACULTY MODEL
// ----------------------------------------------------------------------------
export interface Teacher {
  id: string;
  staffId?: string;
  employeeCode?: string;
  name?: string;
  fullName?: string;
  designation?: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  branch?: BranchKey;
  subjects?: string[] | string;
  classes?: string[];
  batches?: string[] | string;
  shift?: string;
  status: 'Active' | 'On Leave' | 'Resigned' | string;
  baseSalary?: number;
  salary?: number;
  password?: string;
  pass?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// ADMISSION APPLICATION MODEL
// ----------------------------------------------------------------------------
export interface AdmissionApplication {
  id: string;
  applicationId?: string;
  studentName?: string;
  fullName?: string;
  fatherName?: string;
  guardianName?: string;
  phone?: string;
  guardianPhone?: string;
  whatsapp?: string;
  cnic?: string;
  email?: string;
  grade?: string;
  program?: string;
  branch?: BranchKey;
  prevSchool?: string;
  status?: 'Pending' | 'Approved' | 'Rejected' | 'Enrolled' | string;
  appliedAt?: string;
  createdAt?: string;
  notes?: string;
  [key: string]: any;
}

export type OnlineApplication = AdmissionApplication;

// ----------------------------------------------------------------------------
// ATTENDANCE RECORD MODEL
// ----------------------------------------------------------------------------
export interface AttendanceRecord {
  id: string;
  personId: string;
  personType: 'student' | 'teacher';
  name: string;
  grNumber?: string;
  staffId?: string;
  date: string;
  checkInTime: string;
  method: 'QR_SCAN' | 'BARCODE' | 'MANUAL' | string;
  status: 'Present' | 'Late' | 'Absent' | string;
  branch?: BranchKey;
  program?: string;
  [key: string]: any;
}

export interface AttendanceScan {
  id?: string;
  studentId?: string;
  personId?: string;
  personType?: 'student' | 'teacher';
  name?: string;
  time?: string;
  date?: string;
  method?: string;
  result?: ScanResult;
  verified?: boolean;
  signature?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// FEE PAYMENT & POS RECEIPT MODEL
// ----------------------------------------------------------------------------
export interface FeePayment {
  id: string;
  receiptNumber?: string;
  receiptNo?: string;
  voucherNumber?: string;
  studentId: string;
  studentName?: string;
  grNumber?: string;
  batch?: string;
  months: string[];
  month?: string;
  amount: number;
  amountPaid?: number;
  concession?: number;
  paidAt: string;
  date?: string;
  receivedBy: string;
  notes?: string;
  paymentMode?: 'CASH' | 'ONLINE' | 'BANK' | PayMethod;
  branch?: BranchKey;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// EXPENSE JOURNAL MODEL
// ----------------------------------------------------------------------------
export interface Expense {
  id: string;
  title: string;
  description?: string;
  category: 'Salary' | 'Utilities' | 'Rent' | 'Maintenance' | 'Printing' | 'Other' | string;
  amount: number;
  date: string;
  paidTo?: string;
  receiptNo?: string;
  mode?: 'Cash' | 'Bank' | string;
  approvedBy: string;
  branch: BranchKey;
  createdAt?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// PAYROLL DISBURSEMENT MODEL
// ----------------------------------------------------------------------------
export interface PayrollRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  employeeCode?: string;
  staffId?: string;
  month: string;
  baseAmount?: number;
  basic?: number;
  basicSalary?: number;
  allowances?: number;
  bonus?: number;
  deductions?: number;
  netPayable?: number;
  netAmount?: number;
  netSalary?: number;
  status: 'Pending' | 'Paid' | 'DISBURSED' | string;
  paymentMethod?: 'CASH' | 'BANK_TRANSFER' | 'Cash' | 'Bank' | PayMethod;
  disbursedAt?: string;
  paidDate?: string;
  disbursedBy?: string;
  approvedBy?: string;
  transactionRef?: string;
  voucherNo?: string;
  branch?: BranchKey;
  notes?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// EXAMINATIONS & SCHEDULES MODEL
// ----------------------------------------------------------------------------
export interface ExamSchedule {
  id: string;
  title: string;
  subject: string;
  program: string;
  batch?: string;
  branch?: BranchKey;
  date: string;
  startTime: string;
  endTime: string;
  room?: string;
  totalMarks: number;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled' | 'UPCOMING' | string;
  createdBy?: string;
  createdAt?: string;
  [key: string]: any;
}

export interface ExamResult {
  id: string;
  scheduleId?: string;
  examId?: string;
  studentId: string;
  studentName: string;
  grNumber?: string;
  rollNo?: string;
  program?: string;
  branch?: BranchKey;
  kind?: BranchKey;
  batch?: string;
  examTitle?: string;
  examDate?: string;
  date?: string;
  subjects?: SubjectMark[] | Record<string, number> | any;
  subjectScores?: Record<string, number>;
  readingScore?: number;
  writingScore?: number;
  listeningScore?: number;
  speakingScore?: number;
  totalMarks?: number;
  maxTotal?: number;
  obtainedMarks?: number;
  obtainedTotal?: number;
  percentage?: number;
  grade?: string;
  status?: 'PUBLISHED' | 'DRAFT' | string;
  remarks?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// ACADEMIC DIARY MODEL
// ----------------------------------------------------------------------------
export interface DiaryEntry {
  id: string;
  date: string;
  branch: BranchKey;
  className: string;
  grade?: string;
  teacher: string;
  teacherName?: string;
  subject: string;
  topic: string;
  title?: string;
  homework?: string;
  description?: string;
  textbook?: string;
  pages?: string;
  whatsappBroadcast?: boolean;
  status: 'Published' | 'Draft' | string;
  createdAt: string;
  updatedAt?: string;
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// GLOBAL APP STATE & AUDIT
// ----------------------------------------------------------------------------
export interface AuditLog {
  id: string;
  action: string;
  detail: string;
  actor: string;
  timestamp: string;
}

export interface SyncEngineState {
  status: 'Live' | 'Syncing' | 'Offline' | 'Error';
  pendingCount: number;
  lastSync: string;
  project: string;
  networkOnline: boolean;
}

export interface AppState {
  isReadOnly?: boolean;
  desk?: Desk | null;
  desks: Desk[];
  students: Student[];
  teachers: Teacher[];
  attendance: AttendanceRecord[];
  diary: DiaryEntry[];
  expenses: Expense[];
  applications: AdmissionApplication[];
  fees: FeePayment[];
  salaries: PayrollRecord[];
  exams: ExamResult[];
  schedules: ExamSchedule[];
  sync: SyncEngineState;
  auditLogs: AuditLog[];
  session?: AuthSession | null;
}