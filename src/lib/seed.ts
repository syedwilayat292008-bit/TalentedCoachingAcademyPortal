import type {
  AdmissionLead, AppState, AttendanceScan, Desk, DiaryEntry, ExamResult,
  Expense, FeePayment, PayrollRecord, Student, Teacher,
} from './types';
import { CAMPUS, feeForProgram, grSerial, isoShift, receiptSerial, subjectsForProgram, voucherSerial } from './utils';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rand = rng(20261215);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

const AREAS = ['Old Haji Camp, Peshawar', 'Near Niazi Adda, Peshawar', 'Gulbahar Colony, Peshawar', 'Karkhano Market, Peshawar', 'Warsak Road, Peshawar', 'Hayatabad Phase 3, Peshawar', 'Board Bazaar, Peshawar', 'Chamkani, Peshawar', 'Dalazak Road, Peshawar', 'Tehkal, Peshawar'];

export const DESK_SEED: Desk[] = [
  { id: 'desk-hammad', name: 'Sir Hammad', title: 'Director & Principal', email: 'hammad@talentedacademy.pk', pin: '1122', scopes: ['*'], phone: '03429132294' },
  { id: 'desk-fawad', name: 'Sir Fawad', title: 'Campus Manager', email: 'fawad@talentedacademy.pk', pin: '2233', scopes: ['dashboard', 'admissions', 'students', 'finance', 'expenses', 'payroll', 'attendance'], phone: '03429132294' },
  { id: 'desk-haseeb', name: 'Sir Haseeb', title: 'Controller of Examinations', email: 'haseeb@talentedacademy.pk', pin: '3344', scopes: ['dashboard', 'students', 'attendance', 'examinations', 'diary'], phone: '03429132294' },
];

type StudentSeed = [string, string, 'english' | 'coaching', string, 'Male' | 'Female', number, 'Active' | 'Inactive' | 'Graduated' | 'Left'];

const STUDENT_SEED: StudentSeed[] = [
  ['Ahmad Raza Khan', 'Muhammad Raza Khan', 'english', 'Level 2 — Fluency & Grammar', 'Male', 0, 'Active'],
  ['Maryam Siddiqui', 'Tariq Siddiqui', 'english', 'Level 1 — Foundations', 'Female', 0, 'Active'],
  ['Bilal Ahmed', 'Ahmed Zeb', 'english', 'Beginner', 'Male', 0, 'Active'],
  ['Ayesha Noor', 'Noor Muhammad', 'english', 'Level 3 — Mastery & Communication', 'Female', 0, 'Active'],
  ['Hamza Yousafzai', 'Sher Zaman', 'english', 'Intermediate', 'Male', 2500, 'Active'],
  ['Fatima Gul', 'Gul Nawaz', 'english', 'Level 2 — Fluency & Grammar', 'Female', 0, 'Active'],
  ['Usman Tariq', 'Tariq Mehmood', 'english', 'Beginner', 'Male', 0, 'Active'],
  ['Zainab Khalid', 'Khalid Mehmood', 'english', 'Level 1 — Foundations', 'Female', 3500, 'Active'],
  ['Ibrahim Shah', 'Shah Faisal', 'english', 'Intermediate', 'Male', 6000, 'Inactive'],
  ['Hira Aslam', 'Aslam Khan', 'english', 'Level 3 — Mastery & Communication', 'Female', 0, 'Graduated'],
  ['Abdullah Khan', 'Rahim Khan', 'coaching', 'Class 5 — Primary', 'Male', 1800, 'Active'],
  ['Sana Malik', 'Malik Iqbal', 'coaching', 'Class 7 — Middle', 'Female', 0, 'Active'],
  ['Muhammad Umar', 'Umar Farooq', 'coaching', 'Class 9 — Matric (Science)', 'Male', 0, 'Active'],
  ['Areeba Iqbal', 'Iqbal Hussain', 'coaching', 'Class 10 — Matric (Science)', 'Female', 6400, 'Active'],
  ['Hassan Ali', 'Ali Akbar', 'coaching', 'Class 11 — Pre-Medical', 'Male', 0, 'Active'],
  ['Mahnoor Fatima', 'Ghulam Mustafa', 'coaching', 'Class 12 — Pre-Medical', 'Female', 0, 'Active'],
  ['Ali Haider', 'Haider Ali', 'coaching', 'Class 11 — Pre-Engineering', 'Male', 4200, 'Active'],
  ['Rabia Bibi', 'Abdul Rasheed', 'coaching', 'Class 8 — Middle', 'Female', 0, 'Active'],
  ['Shahzaib Afridi', 'Iqbal Afridi', 'coaching', 'Class 10 — Matric (Science)', 'Male', 9600, 'Active'],
  ['Noor Ul Ain', 'Saif Ullah', 'coaching', 'Class 12 — Computer Science', 'Female', 0, 'Active'],
  ['Danish Iqbal', 'Iqbal Azam', 'coaching', 'Class 11 — Commerce', 'Male', 4200, 'Active'],
  ['Khadija Rehman', 'Rehman Gul', 'coaching', 'Class 6 — Middle', 'Female', 0, 'Active'],
  ['Tayyab Khan', 'Saad Khan', 'coaching', 'Class 9 — Matric (Science)', 'Male', 0, 'Active'],
  ['Iqra Yousaf', 'Yousaf Khan', 'coaching', 'Class 11 — Pre-Medical', 'Female', 0, 'Active'],
  ['Salman Ghani', 'Abdul Ghani', 'coaching', 'Class 12 — Pre-Engineering', 'Male', 0, 'Left'],
  ['Amna Shahid', 'Shahid Iqbal', 'coaching', 'Class 4 — Primary', 'Female', 0, 'Active'],
  ['Zaid Farooq', 'Farooq Ahmed', 'coaching', 'Class 3 — Primary', 'Male', 1800, 'Active'],
  ['Laiba Anwar', 'Anwar Saeed', 'coaching', 'Class 10 — Matric (Science)', 'Female', 0, 'Active'],
];

function buildStudents(): Student[] {
  return STUDENT_SEED.map(([name, fatherName, branch, program, gender, outstanding, status], i) => {
    const fee = feeForProgram(branch, program);
    const phone = `03${between(0, 4)}${between(0, 9)}${String(between(1000000, 9999999))}`;
    return {
      id: grSerial(2026, i + 1),
      name,
      fatherName,
      branch,
      program,
      section: branch === 'coaching' ? pick(['A', 'B']) : 'EL',
      gender,
      dob: `${between(2006, 2018)}-${String(between(1, 12)).padStart(2, '0')}-${String(between(1, 28)).padStart(2, '0')}`,
      phone,
      whatsapp: `92${phone.slice(1)}`,
      address: pick(AREAS),
      guardianCnic: `${between(17000, 17999)}-${between(1000000, 9999999)}-${between(1, 9)}`,
      status,
      admissionDate: isoShift(-between(40, 320)),
      monthlyFee: fee,
      concession: i % 9 === 0 ? 500 : 0,
      outstanding,
      tone: i,
    };
  });
}

export const TEACHER_SEED: Teacher[] = [
  { id: 'T-001', name: 'Sir Hammad', designation: 'Director & Principal', branch: 'english', email: 'hammad@talentedacademy.pk', phone: '03429132294', pin: '1122', classes: ['All Levels'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 120000, allowances: 25000, joinDate: '2019-04-01', status: 'Active', tone: 0 },
  { id: 'T-002', name: 'Sir Fawad', designation: 'Campus Manager', branch: 'coaching', email: 'fawad@talentedacademy.pk', phone: '03429132294', pin: '2233', classes: ['Administration'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 75000, allowances: 12000, joinDate: '2020-01-10', status: 'Active', tone: 1 },
  { id: 'T-003', name: 'Sir Haseeb', designation: 'Controller of Examinations', branch: 'coaching', email: 'haseeb@talentedacademy.pk', phone: '03429132294', pin: '3344', classes: ['Exam Cell'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 70000, allowances: 10000, joinDate: '2020-08-15', status: 'Active', tone: 2 },
  { id: 'T-004', name: 'Sir Kamran Ali', designation: 'English Academy Lead', branch: 'english', email: 'kamran@talentedacademy.pk', phone: '03011234567', pin: '4455', classes: ['Level 1 — Foundations', 'Level 2 — Fluency & Grammar', 'Level 3 — Mastery & Communication'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 55000, allowances: 6000, joinDate: '2021-03-01', status: 'Active', tone: 3 },
  { id: 'T-005', name: 'Miss Sadia Rehman', designation: 'English Trainer', branch: 'english', email: 'sadia@talentedacademy.pk', phone: '03021234567', pin: '5566', classes: ['Beginner', 'Intermediate'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 42000, allowances: 4000, joinDate: '2022-02-14', status: 'Active', tone: 4 },
  { id: 'T-006', name: 'Sir Waqar Ahmed', designation: 'Mathematics Faculty', branch: 'coaching', email: 'waqar@talentedacademy.pk', phone: '03031234567', pin: '6677', classes: ['Class 8 — Middle', 'Class 9 — Matric (Science)', 'Class 10 — Matric (Science)'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 48000, allowances: 5000, joinDate: '2021-09-01', status: 'Active', tone: 5 },
  { id: 'T-007', name: 'Miss Rabia Gul', designation: 'Primary Section Lead', branch: 'coaching', email: 'rabia@talentedacademy.pk', phone: '03041234567', pin: '7788', classes: ['Class 1 — Primary', 'Class 2 — Primary', 'Class 3 — Primary', 'Class 4 — Primary', 'Class 5 — Primary'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 38000, allowances: 3500, joinDate: '2022-06-20', status: 'Active', tone: 6 },
  { id: 'T-008', name: 'Sir Imran Khan', designation: 'Science Faculty (Physics & Chemistry)', branch: 'coaching', email: 'imran@talentedacademy.pk', phone: '03051234567', pin: '8899', classes: ['Class 9 — Matric (Science)', 'Class 10 — Matric (Science)', 'Class 11 — Pre-Engineering', 'Class 12 — Pre-Engineering'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 52000, allowances: 5500, joinDate: '2021-01-05', status: 'Active', tone: 7 },
  { id: 'T-009', name: 'Miss Ayesha Bibi', designation: 'Biology Faculty (Pre-Medical)', branch: 'coaching', email: 'ayesha.b@talentedacademy.pk', phone: '03061234567', pin: '9900', classes: ['Class 11 — Pre-Medical', 'Class 12 — Pre-Medical'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 46000, allowances: 4500, joinDate: '2023-03-01', status: 'Active', tone: 0 },
  { id: 'T-010', name: 'Sir Junaid Afridi', designation: 'Computer Science & Commerce Faculty', branch: 'coaching', email: 'junaid@talentedacademy.pk', phone: '03071234567', pin: '1010', classes: ['Class 11 — Computer Science', 'Class 12 — Computer Science', 'Class 11 — Commerce', 'Class 12 — Commerce'], shift: 'Evening (02:00 PM – 08:00 PM)', basic: 50000, allowances: 5000, joinDate: '2022-11-11', status: 'On Leave', tone: 1 },
];

const LEAD_SEED: AdmissionLead[] = [
  { id: 'ADM-2601', date: isoShift(0), name: 'Yaseen Khan', fatherName: 'Kamran Khan', phone: '03081112233', branch: 'english', program: 'Level 1 — Foundations', source: 'Walk-in (Front Desk)', status: 'New', notes: 'Wants evening batch, asked about speaking sessions.', desk: 'Sir Fawad' },
  { id: 'ADM-2602', date: isoShift(0), name: 'Huda Imran', fatherName: 'Imran Saeed', phone: '03091112234', branch: 'coaching', program: 'Class 9 — Matric (Science)', source: 'WhatsApp Enquiry', status: 'Contacted', notes: 'Father asked for fee concession; test on Thursday.', desk: 'Sir Fawad' },
  { id: 'ADM-2603', date: isoShift(-1), name: 'Arsalan Yousaf', fatherName: 'Yousaf Jan', phone: '03011112235', branch: 'coaching', program: 'Class 11 — Pre-Medical', source: 'Referral (Mahnoor Fatima)', status: 'Test Scheduled', notes: 'Entry test Friday 4 PM. Bring B-form.', desk: 'Sir Hammad' },
  { id: 'ADM-2604', date: isoShift(-1), name: 'Emaan Khalid', fatherName: 'Khalid Shah', phone: '03021112236', branch: 'english', program: 'Beginner', source: 'Facebook Ad', status: 'Contacted', notes: 'Mother enquired about weekend options.', desk: 'Sir Fawad' },
  { id: 'ADM-2605', date: isoShift(-2), name: 'Saad Qureshi', fatherName: 'Naveed Qureshi', phone: '03031112237', branch: 'coaching', program: 'Class 12 — Computer Science', source: 'Walk-in (Front Desk)', status: 'Test Scheduled', notes: 'Strong in maths; needs CS guidance.', desk: 'Sir Haseeb' },
  { id: 'ADM-2606', date: isoShift(-3), name: 'Minahil Asif', fatherName: 'Asif Iqbal', phone: '03041112238', branch: 'english', program: 'Level 2 — Fluency & Grammar', source: 'WhatsApp Enquiry', status: 'Admitted', notes: 'Admitted after placement test (Level 2).', desk: 'Sir Fawad' },
  { id: 'ADM-2607', date: isoShift(-4), name: 'Haris Nawaz', fatherName: 'Nawaz Khan', phone: '03051112239', branch: 'coaching', program: 'Class 6 — Middle', source: 'School Banner', status: 'New', notes: 'Needs follow-up call.', desk: 'Sir Fawad' },
  { id: 'ADM-2608', date: isoShift(-5), name: 'Aiza Baig', fatherName: 'Mirza Baig', phone: '03061112240', branch: 'english', program: 'Intermediate', source: 'Referral', status: 'Deferred', notes: 'Will join from January after school exams.', desk: 'Sir Hammad' },
  { id: 'ADM-2609', date: isoShift(-6), name: 'Taha Suleman', fatherName: 'Suleman Shah', phone: '03071112241', branch: 'coaching', program: 'Class 10 — Matric (Science)', source: 'Walk-in (Front Desk)', status: 'Closed', notes: 'Joined another academy near Kohat Gate.', desk: 'Sir Fawad' },
  { id: 'ADM-2610', date: isoShift(-7), name: 'Rida Fatima', fatherName: 'Ghulam Haider', phone: '03081112242', branch: 'coaching', program: 'Class 11 — Commerce', source: 'Facebook Ad', status: 'Contacted', notes: 'Asked about commerce subject details.', desk: 'Sir Hammad' },
];

function buildPayments(students: Student[]): FeePayment[] {
  const payments: FeePayment[] = [];
  const monthsPool = ['April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let seq = 1;
  const active = students.filter((s) => s.status === 'Active' || s.status === 'Graduated');
  active.forEach((s, idx) => {
    const count = s.outstanding > 0 ? between(2, 3) : between(3, 5);
    const startMonth = between(0, 2);
    for (let k = 0; k < count; k++) {
      const monthIdx = Math.min(startMonth + k * 2 + between(0, 1), monthsPool.length - 1);
      const nMonths = k === count - 1 ? 1 : between(1, 2);
      const months = monthsPool.slice(monthIdx, monthIdx + nMonths);
      const amount = months.length * (s.monthlyFee - s.concession);
      const day = idx % 3 === 0 && k === count - 1 ? 0 : -between(0, 34);
      const method = rand() < 0.55 ? 'Cash' : rand() < 0.5 ? 'Bank Transfer' : rand() < 0.5 ? 'JazzCash' : 'EasyPaisa';
      payments.push({
        id: `PAY-${String(seq).padStart(4, '0')}`,
        receiptNo: receiptSerial(2026, seq),
        studentId: s.id,
        date: isoShift(day),
        months,
        amount,
        concession: months.length * s.concession,
        method,
        cashier: rand() < 0.7 ? 'Sir Fawad' : 'Front Desk',
        notes: '',
        whatsappSent: rand() < 0.8,
      });
      seq++;
    }
  });
  payments.sort((a, b) => b.date.localeCompare(a.date));
  return payments;
}

function buildScans(students: Student[]): AttendanceScan[] {
  const scans: AttendanceScan[] = [];
  const active = students.filter((s) => s.status === 'Active');
  const today = active.slice(0, 20);
  let id = 1;
  today.forEach((s, i) => {
    const hour = 14 + Math.floor(i / 8);
    const minute = (i * 7 + between(0, 5)) % 60;
    let result: AttendanceScan['result'] = 'Valid Entry';
    if (s.outstanding >= 6000) result = 'Fee Defaulter';
    else if (i % 7 === 0) result = 'Late Entry';
    scans.push({
      id: `SCAN-${id++}`,
      date: isoShift(0),
      time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(between(0, 59)).padStart(2, '0')}`,
      studentId: s.id,
      studentName: s.name,
      program: s.program,
      method: rand() < 0.6 ? 'QR' : 'Biometric',
      result,
    });
  });
  const inactive = students.find((s) => s.status === 'Inactive');
  if (inactive) {
    scans.push({ id: `SCAN-${id++}`, date: isoShift(0), time: '15:12:40', studentId: inactive.id, studentName: inactive.name, program: inactive.program, method: 'QR', result: 'Inactive Record' });
  }
  for (let d = 1; d <= 6; d++) {
    const sample = active.filter(() => rand() < 0.7).slice(0, 18);
    sample.forEach((s) => {
      scans.push({
        id: `SCAN-${id++}`,
        date: isoShift(-d),
        time: `${String(14 + between(0, 1)).padStart(2, '0')}:${String(between(0, 59)).padStart(2, '0')}:${String(between(0, 59)).padStart(2, '0')}`,
        studentId: s.id,
        studentName: s.name,
        program: s.program,
        method: rand() < 0.6 ? 'QR' : 'Biometric',
        result: rand() < 0.9 ? 'Valid Entry' : 'Late Entry',
      });
    });
  }
  return scans.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}

function buildResults(students: Student[]): ExamResult[] {
  return students
    .filter((s) => s.status === 'Active' || s.status === 'Graduated')
    .map((s, i) => {
      if (s.branch === 'english') {
        const written = between(55, 95);
        return {
          id: `RES-${s.id}`,
          studentId: s.id,
          term: CAMPUS.term,
          kind: 'english' as const,
          parts: { written, speaking: between(50, 96), listening: between(55, 94), conduct: between(70, 100) },
          published: i % 4 !== 0,
          publishedAt: i % 4 !== 0 ? isoShift(-between(1, 5)) : undefined,
        };
      }
      const subjects = subjectsForProgram(s.program).map((subject) => ({ subject, obtained: between(48, 98), total: 100 }));
      return {
        id: `RES-${s.id}`,
        studentId: s.id,
        term: CAMPUS.term,
        kind: 'coaching' as const,
        subjects,
        published: i % 3 !== 0,
        publishedAt: i % 3 !== 0 ? isoShift(-between(1, 5)) : undefined,
      };
    });
}

const DIARY_SEED: DiaryEntry[] = [
  { id: 'DIARY-01', date: isoShift(0), branch: 'english', className: 'Level 2 — Fluency & Grammar', teacher: 'Sir Kamran Ali', subject: 'English', topic: 'Present perfect vs past simple — speaking drills', textbook: 'Headway Intermediate', pages: 'pp. 44–47', homework: 'Workbook p. 32 + record 1-minute voice note on WhatsApp group.', status: 'Published', whatsappBroadcast: true, mobileViews: 31 },
  { id: 'DIARY-02', date: isoShift(0), branch: 'coaching', className: 'Class 10 — Matric (Science)', teacher: 'Sir Waqar Ahmed', subject: 'Mathematics', topic: 'Quadratic equations — factorisation methods', textbook: 'Punjab Textbook Board Maths 10', pages: 'Ex 4.2, Q1–8', homework: 'Complete Ex 4.2; board past-paper Qs attached in group.', status: 'Published', whatsappBroadcast: true, mobileViews: 24 },
  { id: 'DIARY-03', date: isoShift(0), branch: 'coaching', className: 'Class 12 — Pre-Medical', teacher: 'Miss Ayesha Bibi', subject: 'Biology', topic: 'Homeostasis — kidney function and nephron diagram', textbook: 'Federal Board Biology XII', pages: 'Ch. 13, pp. 188–196', homework: 'Label nephron diagram; MCQ set 13.1 due Thursday.', status: 'Published', whatsappBroadcast: true, mobileViews: 19 },
  { id: 'DIARY-04', date: isoShift(0), branch: 'english', className: 'Beginner', teacher: 'Miss Sadia Rehman', subject: 'English', topic: 'Alphabet sounds, classroom objects, greetings role-play', textbook: 'Let\'s Go 1', pages: 'Unit 3', homework: 'Practice spelling words 1–10 with parents.', status: 'Draft', whatsappBroadcast: false, mobileViews: 0 },
  { id: 'DIARY-05', date: isoShift(-1), branch: 'coaching', className: 'Class 9 — Matric (Science)', teacher: 'Sir Imran Khan', subject: 'Physics', topic: 'Kinematics — equations of motion with numericals', textbook: 'Federal Board Physics IX', pages: 'Ch. 2, Ex 2.4', homework: 'Numericals 2.5 to 2.9 in homework register.', status: 'Published', whatsappBroadcast: true, mobileViews: 27 },
  { id: 'DIARY-06', date: isoShift(-1), branch: 'coaching', className: 'Class 5 — Primary', teacher: 'Miss Rabia Gul', subject: 'Mathematics', topic: 'Fractions — addition and subtraction of like fractions', textbook: 'Single National Curriculum Maths V', pages: 'Unit 5, pp. 78–81', homework: 'Worksheet 5.2 pasted in rough; complete Q1–Q6.', status: 'Published', whatsappBroadcast: true, mobileViews: 22 },
  { id: 'DIARY-07', date: isoShift(-1), branch: 'english', className: 'Level 3 — Mastery & Communication', teacher: 'Sir Kamran Ali', subject: 'English', topic: 'IELTS-style cue card practice: describing an event', textbook: 'Academic Vocabulary in Use', pages: 'Unit 21', homework: 'Prepare a 2-minute speech on “My City Peshawar”.', status: 'Published', whatsappBroadcast: true, mobileViews: 17 },
  { id: 'DIARY-08', date: isoShift(-2), branch: 'coaching', className: 'Class 11 — Computer Science', teacher: 'Sir Junaid Afridi', subject: 'Computer Science', topic: 'Number systems — binary, octal, hex conversions', textbook: 'Federal Board CS XI', pages: 'Ch. 2, pp. 30–36', homework: 'Conversion worksheet; bring laptop on Friday.', status: 'Corrected', whatsappBroadcast: true, mobileViews: 26, correction: 'Admin: homework deadline moved from Friday to Monday (Sir Junaid on leave).' },
  { id: 'DIARY-09', date: isoShift(-2), branch: 'coaching', className: 'Class 7 — Middle', teacher: 'Miss Rabia Gul', subject: 'English', topic: 'Reading comprehension — “The Last Lesson” summary', textbook: 'SNC English VII', pages: 'Unit 4', homework: 'Answer comprehension questions in classwork copy.', status: 'Published', whatsappBroadcast: false, mobileViews: 14 },
  { id: 'DIARY-10', date: isoShift(-3), branch: 'english', className: 'Intermediate', teacher: 'Miss Sadia Rehman', subject: 'English', topic: 'Listening lab — airport announcements; modal verbs', textbook: 'Headway Pre-Intermediate', pages: 'pp. 60–62', homework: 'Audio file shared on group — listen twice and answer sheet.', status: 'Published', whatsappBroadcast: true, mobileViews: 21 },
  { id: 'DIARY-11', date: isoShift(-3), branch: 'coaching', className: 'Class 12 — Pre-Engineering', teacher: 'Sir Imran Khan', subject: 'Physics', topic: 'Electrostatics — Coulomb\'s law numericals', textbook: 'Federal Board Physics XII', pages: 'Ch. 12, Ex 12.3', homework: 'Past paper questions 2019–2024 selected set.', status: 'Published', whatsappBroadcast: true, mobileViews: 20 },
  { id: 'DIARY-12', date: isoShift(-4), branch: 'coaching', className: 'Class 8 — Middle', teacher: 'Sir Waqar Ahmed', subject: 'Mathematics', topic: 'Linear equations in two variables — graphical method', textbook: 'SNC Maths VIII', pages: 'Unit 6', homework: 'Graph sheet practice; Ex 6.1 Q1–5.', status: 'Published', whatsappBroadcast: true, mobileViews: 18 },
  { id: 'DIARY-13', date: isoShift(-5), branch: 'english', className: 'Level 1 — Foundations', teacher: 'Sir Kamran Ali', subject: 'English', topic: 'Sentence building — subject/verb/object with picture cards', textbook: 'Side by Side 1', pages: 'Ch. 5', homework: 'Make 10 sentences using daily-routine verbs.', status: 'Published', whatsappBroadcast: true, mobileViews: 25 },
  { id: 'DIARY-14', date: isoShift(-5), branch: 'coaching', className: 'Class 11 — Commerce', teacher: 'Sir Junaid Afridi', subject: 'Accounting', topic: 'Journal entries — rules of debit and credit', textbook: 'Federal Board Accounting XI', pages: 'Ch. 3', homework: 'Journalise 10 transactions from handout.', status: 'Published', whatsappBroadcast: false, mobileViews: 12 },
];

const EXPENSE_SEED: Expense[] = [
  { id: 'EXP-01', date: isoShift(-1), category: 'Rent', description: 'Campus rent — December 2026 (Federal Islamic School block)', vendor: 'Campus Administration', amount: 45000, mode: 'Bank', receiptNo: 'RENT-1226', approvedBy: 'Sir Hammad' },
  { id: 'EXP-02', date: isoShift(-2), category: 'Utilities', description: 'Electricity bill — GEPCO (Nov cycle)', vendor: 'GEPCO', amount: 12400, mode: 'Bank', receiptNo: 'GP-88213', approvedBy: 'Sir Fawad' },
  { id: 'EXP-03', date: isoShift(-3), category: 'Utilities', description: 'Fiber internet — monthly subscription', vendor: 'PTCL', amount: 3500, mode: 'Cash', receiptNo: 'PTCL-1201', approvedBy: 'Sir Fawad' },
  { id: 'EXP-04', date: isoShift(-3), category: 'Stationery', description: 'Registers, markers, A4 reams and exam sheets', vendor: 'Niazi Adda Book Centre', amount: 4800, mode: 'Cash', receiptNo: 'ST-331', approvedBy: 'Sir Fawad' },
  { id: 'EXP-05', date: isoShift(-4), category: 'Refreshments', description: 'Green tea and guest refreshments — parents meeting', vendor: 'Old Haji Camp Canteen', amount: 2600, mode: 'Cash', receiptNo: 'RF-77', approvedBy: 'Sir Hammad' },
  { id: 'EXP-06', date: isoShift(-6), category: 'Maintenance', description: 'Projector bulb replacement + whiteboard repair', vendor: 'City Electronics Peshawar', amount: 7500, mode: 'Cash', receiptNo: 'MNT-209', approvedBy: 'Sir Fawad' },
  { id: 'EXP-07', date: isoShift(-8), category: 'Marketing', description: 'Admission campaign banners — Niazi Adda & Haji Camp', vendor: 'Al-Rehman Printers', amount: 6000, mode: 'Cash', receiptNo: 'PR-118', approvedBy: 'Sir Hammad' },
  { id: 'EXP-08', date: isoShift(-9), category: 'Transport', description: 'Staff transport allowance reimbursement', vendor: 'Staff Pool', amount: 5000, mode: 'Cash', receiptNo: 'TR-54', approvedBy: 'Sir Fawad' },
  { id: 'EXP-09', date: isoShift(-11), category: 'Stationery', description: 'ID card PVC stock + ribbon rolls', vendor: 'Card Solutions Peshawar', amount: 9200, mode: 'Bank', receiptNo: 'ST-344', approvedBy: 'Sir Fawad' },
  { id: 'EXP-10', date: isoShift(-13), category: 'Utilities', description: 'Water tanker + filtration service', vendor: 'Local Supplier', amount: 1800, mode: 'Cash', receiptNo: 'WT-22', approvedBy: 'Sir Fawad' },
  { id: 'EXP-11', date: isoShift(-15), category: 'Refreshments', description: 'Faculty tea & snacks — weekly', vendor: 'Campus Canteen', amount: 1900, mode: 'Cash', receiptNo: 'RF-78', approvedBy: 'Sir Haseeb' },
  { id: 'EXP-12', date: isoShift(-18), category: 'Maintenance', description: 'UPS battery service for exam cell', vendor: 'Power Tech', amount: 3200, mode: 'Cash', receiptNo: 'MNT-211', approvedBy: 'Sir Fawad' },
  { id: 'EXP-13', date: isoShift(-21), category: 'Marketing', description: 'Facebook & WhatsApp Business ads — winter admissions', vendor: 'Meta Ads', amount: 5500, mode: 'Bank', receiptNo: 'AD-9012', approvedBy: 'Sir Hammad' },
  { id: 'EXP-14', date: isoShift(-24), category: 'Stationery', description: 'Result cards and transcript paper (A4 premium)', vendor: 'Niazi Adda Book Centre', amount: 3100, mode: 'Cash', receiptNo: 'ST-352', approvedBy: 'Sir Haseeb' },
  { id: 'EXP-15', date: isoShift(-27), category: 'Utilities', description: 'Generator fuel — load-shedding backup', vendor: 'PSO Pump Haji Camp', amount: 4200, mode: 'Cash', receiptNo: 'GEN-66', approvedBy: 'Sir Fawad' },
  { id: 'EXP-16', date: isoShift(-30), category: 'Rent', description: 'Campus rent — November 2026', vendor: 'Campus Administration', amount: 45000, mode: 'Bank', receiptNo: 'RENT-1126', approvedBy: 'Sir Hammad' },
];

function buildPayroll(teachers: Teacher[]): PayrollRecord[] {
  return teachers.map((t, i) => ({
    id: `PR-${t.id}-1226`,
    teacherId: t.id,
    month: 'December 2026',
    basic: t.basic,
    allowances: t.allowances,
    deductions: i === 6 ? 1500 : 0,
    status: i < 4 ? 'Paid' : 'Pending',
    voucherNo: i < 4 ? voucherSerial(2026, i + 1) : undefined,
    paidDate: i < 4 ? isoShift(-between(1, 4)) : undefined,
    method: i < 4 ? (i % 2 === 0 ? 'Bank' : 'Cash') : undefined,
    payslipPushed: i < 3,
  }));
}

export function buildSeed(): AppState {
  const students = buildStudents();
  const payments = buildPayments(students);
  return {
    desks: DESK_SEED,
    students,
    teachers: TEACHER_SEED,
    leads: LEAD_SEED,
    payments,
    scans: buildScans(students),
    results: buildResults(students),
    diary: DIARY_SEED,
    expenses: EXPENSE_SEED,
    payroll: buildPayroll(TEACHER_SEED),
    audit: [
      { id: 'AUD-01', time: `${isoShift(0)} 14:05`, actor: 'Sir Fawad', action: 'Fee collected', detail: 'Rs 4,000 — Level 2 (December)' },
      { id: 'AUD-02', time: `${isoShift(0)} 14:12`, actor: 'Gate Scanner', action: 'Gate entry', detail: '18 valid entries logged' },
      { id: 'AUD-03', time: `${isoShift(-1)} 19:40`, actor: 'Sir Haseeb', action: 'Result published', detail: 'Class 10 Matric — Mid-Year 2026' },
      { id: 'AUD-04', time: `${isoShift(-1)} 18:20`, actor: 'Sir Kamran Ali', action: 'Diary broadcast', detail: 'Level 2 homework sent to 34 WhatsApp numbers' },
      { id: 'AUD-05', time: `${isoShift(-2)} 16:05`, actor: 'Sir Hammad', action: 'Admission approved', detail: 'Minahil Asif → TCA-2026-0029' },
      { id: 'AUD-06', time: `${isoShift(-2)} 13:30`, actor: 'Sir Fawad', action: 'Expense logged', detail: 'Rs 4,800 — Stationery (Cash)' },
      { id: 'AUD-07', time: `${isoShift(-3)} 20:10`, actor: 'Sir Fawad', action: 'Payroll voucher', detail: 'TCA-PV-2026-0003 disbursed (Bank)' },
      { id: 'AUD-08', time: `${isoShift(-4)} 15:00`, actor: 'Sir Haseeb', action: 'Transcript printed', detail: 'A4 official transcript — Ayesha Noor' },
    ],
    counters: { gr: students.length + 1, receipt: payments.length + 1, voucher: 5 },
    sync: { status: 'Live', lastSync: new Date().toISOString(), pending: 3, project: 'tca-master-pk (Firebase)' },
  };
}
