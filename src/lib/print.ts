import QRCode from 'qrcode';
import type { ExamResult, ExamSchedule, FeePayment, PayrollRecord, Student, SubjectMark, Teacher } from './types';
import {
  ASSESSMENT_WEIGHTS,
  CAMPUS,
  absoluteVerifyUrl,
  formatPKR,
  letterGrade,
  pkrInWords,
  prettyDate,
  resultSummary,
  verifyPath,
} from './utils';

// ============================================================================
// QR CODE GENERATOR
// ============================================================================
export async function qrDataUrl(text: string, width = 260): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' }
    });
  } catch (err) {
    console.error('QR code generation failed:', err);
    return '';
  }
}

// ============================================================================
// BASE PRINT CSS & STYLES
// ============================================================================
const BASE_CSS = `
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif; color: #0F172A; margin: 0; background: #fff; }
  .mono { font-family: 'Consolas', 'JetBrains Mono', 'Courier New', monospace; }
  .dash { border-top: 1px dashed #94A3B8; margin: 6px 0; }
  .solid-line { border-top: 1px solid #CBD5E1; margin: 8px 0; }
  .center { text-align: center; }
  .right { text-align: right; }
  .bold { font-weight: 700; }
  .extrabold { font-weight: 800; }
  table { border-collapse: collapse; width: 100%; }
  th, td { padding: 4px 6px; text-align: left; }
`;

export const RECEIPT_CSS = `@page { size: 80mm auto; margin: 0; } body { width: 72mm; margin: 0 auto; }`;
export const A4_CSS = '@page { size: A4 portrait; margin: 8mm; }';
export const A5_CSS = '@page { size: A5 portrait; margin: 6mm; }';
export const CARD_CSS = '@page { size: A4 portrait; margin: 8mm; }';
export const ADMISSION_FORM_CSS = '@page { size: A4 portrait; margin: 8mm; } body { font-size: 11px; }';

// ============================================================================
// ISOLATED IFRAME PRINT ENGINE (Polymorphic: supports 1, 2, or 3 arguments)
// ============================================================================
export function printHtml(titleOrHtml: string, bodyHtml?: string, extraCss = ''): void {
  let title = 'Talented Coaching Academy — Document';
  let body = titleOrHtml;
  let css = extraCss;

  // Polymorphic argument resolver (fixes calls like printHtml(html) vs printHtml(title, html, css))
  if (bodyHtml !== undefined) {
    title = titleOrHtml;
    body = bodyHtml;
  } else if (!titleOrHtml.trim().startsWith('<')) {
    title = titleOrHtml;
    body = '';
  }

  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  if (!doc) return;

  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>${BASE_CSS}${css}</style></head><body>${body}</body></html>`);
  doc.close();

  window.setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 6000);
  }, 420);
}

// Letterhead Component
function letterhead(compact = false): string {
  return `
  <div class="center" style="padding:${compact ? '4px 0' : '8px 0'};border-bottom:3px solid #1E40AF;margin-bottom:8px;">
    <div style="font-size:${compact ? '15px' : '22px'};font-weight:800;color:#1E40AF;letter-spacing:.5px;">TALENTED COACHING ACADEMY</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#334155;font-weight:600;">${CAMPUS.tagline}</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#475569;">${CAMPUS.campusName}, ${CAMPUS.address}</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#475569;">Helpline & WhatsApp: ${CAMPUS.helpline} &nbsp;•&nbsp; Evening Shift: ${CAMPUS.shift.label}</div>
  </div>`;
}

// ============================================================================
// 1. 80MM POS THERMAL FEE RECEIPT
// ============================================================================
export async function receiptHtml(payment: FeePayment, student?: Student): Promise<string> {
  const sName = student?.fullName || (student as any)?.name || (payment as any)?.studentName || 'Student';
  const grNumber = student?.studentId || student?.grNumber || (student as any)?.id || (payment as any)?.grNumber || (payment as any)?.studentId || 'N/A';
  const receiptNo = payment?.receiptNo || (payment as any)?.receiptNumber || payment?.id || 'REC-001';
  const paymentDate = payment?.date || (payment as any)?.paymentDate || payment?.paidAt || new Date().toISOString();
  const amountPaid = payment?.amount ?? (payment as any)?.amountPaid ?? 0;
  const concessionAmt = payment?.concession ?? (payment as any)?.discount ?? 0;
  const paymentMethod = payment?.paymentMode || (payment as any)?.method || (payment as any)?.paymentMethod || 'Cash';
  const cashierName = (payment as any)?.receivedBy || (payment as any)?.cashier || (payment as any)?.collectedBy || 'Front Desk Cashier';
  const programName = student?.program || (payment as any)?.program || 'Regular Coaching';
  const monthlyFee = student?.monthlyFee ?? (payment as any)?.monthlyFee ?? amountPaid;

  // Safe months resolver
  const formatMonths = (p: any): string => {
    if (Array.isArray(p?.months) && p.months.length > 0) {
      return p.months.filter(Boolean).join(', ');
    }
    if (typeof p?.months === 'string' && p.months.trim()) return p.months;
    if (p?.month) return String(p.month);
    return 'Regular Tuition Fee';
  };

  const monthsText = formatMonths(payment);
  const qr = await qrDataUrl(absoluteVerifyUrl('receipt', receiptNo), 200);
  const verifyUrl = verifyPath('receipt', receiptNo);

  return `
  <div style="width:72mm;padding:3mm 2mm;font-size:10.5px;">
    <div class="center">
      <div style="font-size:14px;font-weight:800;color:#1E40AF;">TALENTED COACHING ACADEMY</div>
      <div style="font-size:8.5px;">${CAMPUS.address}</div>
      <div style="font-size:8.5px;">Helpline: ${CAMPUS.helpline} • Shift ${CAMPUS.shift.label}</div>
    </div>
    <div class="dash"></div>
    <table style="font-size:10px;">
      <tr><td>Receipt No</td><td class="mono bold">${receiptNo}</td></tr>
      <tr><td>Date</td><td>${prettyDate(paymentDate.split('T')[0])}</td></tr>
      <tr><td>Student</td><td class="bold">${sName}</td></tr>
      <tr><td>Student ID / GR</td><td class="mono bold">${grNumber}</td></tr>
      <tr><td>Program</td><td>${programName}</td></tr>
    </table>
    <div class="dash"></div>
    <table style="font-size:10px;">
      <tr><td>Fee Month(s)</td><td class="bold">${monthsText}</td></tr>
      <tr><td>Monthly Fee</td><td>${formatPKR(monthlyFee)}</td></tr>
      <tr><td>Concession</td><td>- ${formatPKR(concessionAmt)}</td></tr>
      <tr><td class="bold" style="font-size:12px;">AMOUNT PAID</td><td class="bold" style="font-size:12px;">${formatPKR(amountPaid)}</td></tr>
      <tr><td>Payment Mode</td><td>${paymentMethod}</td></tr>
      <tr><td>Cashier</td><td>${cashierName}</td></tr>
    </table>
    <div class="dash"></div>
    <div style="font-size:8.5px;font-style:italic;">${pkrInWords(amountPaid)}</div>
    <div class="dash"></div>
    <div class="center">
      ${qr ? `<img src="${qr}" width="86" height="86" alt="QR" style="display:block;margin:0 auto;"/>` : ''}
      <div style="font-size:8px;margin-top:2px;">Scan to verify • ${verifyUrl}</div>
      <div style="font-size:9px;margin-top:4px;">Thank you for choosing TCA.<br/>This is a computer-generated 80mm receipt.</div>
    </div>
  </div>`;
}

// ============================================================================
// 2. A4 ADMISSION APPLICATION FORM (Desk & Online Web Printable)
// ============================================================================
export function admissionFormHtml(app: any): string {
  const appName = (app?.studentName || app?.fullName || app?.applicantName || app?.name || 'Unnamed Applicant').trim();
  const fatherName = (app?.fatherName || app?.guardianName || app?.father || 'N/A').trim();
  const appId = app?.applicationId || app?.id || 'TCA-2026-APP';
  const grNo = app?.enrolledGr || app?.grNumber || 'Pending Assignment';
  const cnic = app?.cnic || app?.bForm || '—';
  const phone = app?.phone || app?.whatsapp || app?.guardianPhone || 'N/A';
  const altPhone = app?.guardianPhone || app?.emergencyPhone || '—';
  const grade = app?.grade || app?.appliedGrade || app?.program || 'Beginner Program';
  const shift = app?.shift || 'Afternoon';
  const branch = (app?.branch || 'Campus 1 (Main)').toUpperCase();
  const address = app?.address || '—';
  const dob = app?.dob || '2008-01-01';
  const gender = app?.gender || 'Male';
  const qualification = app?.qualification || 'Matric / O-Levels';
  const appDate = app?.createdAt ? prettyDate(app.createdAt.split('T')[0]) : prettyDate(new Date().toISOString().split('T')[0]);

  return `
  <div style="padding:4mm 6mm;font-size:11px;color:#0F172A;">
    ${letterhead()}
    
    <!-- Top Bar with Photo Box -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-top:6px;margin-bottom:10px;">
      <div style="flex:1;">
        <div style="display:inline-block;background:#1E40AF;color:#fff;font-weight:800;padding:4px 14px;border-radius:4px;font-size:11px;letter-spacing:1px;margin-bottom:4px;">
          ADMISSION REGISTRATION FORM
        </div>
        <div style="font-size:10px;color:#475569;">Academic Session: <b>${CAMPUS.session}</b> &nbsp;|&nbsp; Date: <b>${appDate}</b></div>
        <div style="margin-top:4px;">
          <span style="font-size:10px;color:#64748B;">Application ID:</span> <span class="mono bold" style="font-size:12px;color:#1E40AF;">${appId}</span>
          &nbsp;&nbsp;&nbsp;&nbsp;
          <span style="font-size:10px;color:#64748B;">Student GR:</span> <span class="mono bold" style="font-size:12px;color:#059669;">${grNo}</span>
        </div>
      </div>
      
      <!-- Passport Photo Placeholder -->
      <div style="width:30mm;height:36mm;border:1.5px dashed #94A3B8;border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#F8FAFC;text-align:center;padding:2px;">
        <div style="font-size:8px;font-weight:700;color:#64748B;">AFFIX RECENT</div>
        <div style="font-size:8px;font-weight:700;color:#64748B;">PASSPORT SIZE</div>
        <div style="font-size:8px;font-weight:700;color:#64748B;">PHOTOGRAPH</div>
      </div>
    </div>

    <!-- Section 1: Candidate Personal Details -->
    <div style="background:#F1F5F9;padding:4px 8px;font-weight:800;font-size:10.5px;color:#1E40AF;border-left:3px solid #1E40AF;margin-bottom:4px;">
      1. APPLICANT PERSONAL INFORMATION
    </div>
    <table style="border:1px solid #E2E8F0;font-size:11px;margin-bottom:10px;">
      <tr>
        <td style="width:140px;color:#475569;">Full Student Name:</td>
        <td class="bold" style="font-size:12px;">${appName}</td>
        <td style="width:120px;color:#475569;">Gender:</td>
        <td class="bold">${gender}</td>
      </tr>
      <tr style="background:#FAFAFA;">
        <td style="color:#475569;">Father / Guardian:</td>
        <td class="bold">${fatherName}</td>
        <td style="color:#475569;">Date of Birth:</td>
        <td class="mono bold">${dob}</td>
      </tr>
      <tr>
        <td style="color:#475569;">CNIC / B-Form No:</td>
        <td class="mono bold">${cnic}</td>
        <td style="color:#475569;">Previous School:</td>
        <td>${qualification}</td>
      </tr>
    </table>

    <!-- Section 2: Contact Details -->
    <div style="background:#F1F5F9;padding:4px 8px;font-weight:800;font-size:10.5px;color:#1E40AF;border-left:3px solid #1E40AF;margin-bottom:4px;">
      2. CONTACT & RESIDENTIAL DETAILS
    </div>
    <table style="border:1px solid #E2E8F0;font-size:11px;margin-bottom:10px;">
      <tr>
        <td style="width:140px;color:#475569;">Primary WhatsApp / Mobile:</td>
        <td class="mono bold">${phone}</td>
        <td style="width:120px;color:#475569;">Guardian Phone:</td>
        <td class="mono">${altPhone}</td>
      </tr>
      <tr style="background:#FAFAFA;">
        <td style="color:#475569;">Residential Address:</td>
        <td colspan="3">${address}</td>
      </tr>
    </table>

    <!-- Section 3: Academic Program Applied -->
    <div style="background:#F1F5F9;padding:4px 8px;font-weight:800;font-size:10.5px;color:#1E40AF;border-left:3px solid #1E40AF;margin-bottom:4px;">
      3. ACADEMIC PROGRAM & SHIFT
    </div>
    <table style="border:1px solid #E2E8F0;font-size:11px;margin-bottom:10px;">
      <tr>
        <td style="width:140px;color:#475569;">Enrolled Program:</td>
        <td class="bold" style="color:#1E40AF;">${grade}</td>
        <td style="width:120px;color:#475569;">Campus Wing:</td>
        <td class="bold">${branch}</td>
      </tr>
      <tr style="background:#FAFAFA;">
        <td style="color:#475569;">Shift Timings:</td>
        <td class="bold">${shift} (${CAMPUS.shift.label})</td>
        <td style="color:#475569;">Admission Status:</td>
        <td><b style="color:#059669;">CONFIRMED / ENROLLED</b></td>
      </tr>
    </table>

    <!-- Section 4: Rules & Undertaking -->
    <div style="background:#F1F5F9;padding:4px 8px;font-weight:800;font-size:10.5px;color:#1E40AF;border-left:3px solid #1E40AF;margin-bottom:4px;">
      4. ACADEMY REGULATIONS & UNDERTAKING
    </div>
    <div style="border:1px solid #E2E8F0;padding:8px;font-size:9.5px;color:#334155;line-height:1.5;margin-bottom:16px;">
      1. <b>Fee Policy:</b> Monthly tuition fee is payable in advance by the <b>10th</b> of each calendar month. Late fee of PKR 200 applies after due date.<br/>
      2. <b>Attendance & Gate Turnstile:</b> Students must carry their PVC barcode ID card daily. Minimum <b>75% attendance</b> is mandatory for test eligibility.<br/>
      3. <b>Discipline:</b> Mobile phone usage inside classrooms and corridors is strictly prohibited during academic hours.<br/>
      4. <b>Leave & Absence:</b> Prior written application or WhatsApp notice from the parent is required for any leave request.<br/>
      <i>I hereby declare that the information provided is correct and I agree to abide by all the rules and regulations of Talented Coaching Academy.</i>
    </div>

    <!-- Signatures Section -->
    <div style="display:flex;justify-content:space-between;margin-top:28px;font-size:10px;">
      <div style="text-align:center;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:150px;">Candidate Signature</div>
      </div>
      <div style="text-align:center;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:150px;">Parent / Guardian Signature</div>
      </div>
      <div style="text-align:center;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:150px;">Admission Desk (Sir Fawad)</div>
      </div>
      <div style="text-align:center;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:150px;">Principal (Sir Hammad)</div>
      </div>
    </div>
  </div>`;
}

// ============================================================================
// 3. A4 ADMISSION CONFIRMATION SLIP
// ============================================================================
export async function admissionSlipHtml(student: Student): Promise<string> {
  const sName = student?.fullName || (student as any)?.name || 'Student';
  const grNumber = student?.studentId || student?.grNumber || student?.grNo || student?.id || 'N/A';
  const admissionDate = student?.admissionDate || student?.enrolledAt || new Date().toISOString();
  const qr = await qrDataUrl(absoluteVerifyUrl('pvc', grNumber), 240);

  return `
  <div style="padding:6mm;">
    ${letterhead()}
    <div class="center" style="margin:6px 0;">
      <span style="display:inline-block;border:2px solid #1E40AF;color:#1E40AF;font-weight:800;padding:4px 18px;border-radius:6px;letter-spacing:2px;">OFFICIAL ADMISSION SLIP</span>
    </div>
    <table style="font-size:12px;margin-top:10px;">
      <tr><td style="width:170px;color:#475569;">Student / GR ID</td><td class="mono bold">${grNumber}</td></tr>
      <tr><td style="color:#475569;">Student Name</td><td class="bold">${sName}</td></tr>
      <tr><td style="color:#475569;">Father / Guardian</td><td>${student?.fatherName || 'Guardian'}</td></tr>
      <tr><td style="color:#475569;">Branch Division</td><td>${student?.branch === 'english' ? 'English Language Academy' : 'Academic Coaching'}</td></tr>
      <tr><td style="color:#475569;">Program / Grade</td><td class="bold">${student?.program || 'General Program'}</td></tr>
      <tr><td style="color:#475569;">Admission Date</td><td>${prettyDate(admissionDate.split('T')[0])}</td></tr>
      <tr><td style="color:#475569;">Monthly Fee</td><td class="bold">${formatPKR(student?.monthlyFee || 0)}${student?.discount ? ` (Concession: ${formatPKR(student.discount)})` : ''}</td></tr>
      <tr><td style="color:#475569;">Campus Shift</td><td>Evening — ${CAMPUS.shift.label}</td></tr>
      <tr><td style="color:#475569;">Emergency Contact</td><td>${student?.phone || 'N/A'}</td></tr>
    </table>
    <div class="dash" style="margin:16px 0;"></div>
    <div style="font-size:10.5px;color:#334155;line-height:1.6;">
      <div class="bold" style="color:#1E40AF;margin-bottom:4px;">Undertaking & Academy Regulations</div>
      1. Academy fee is payable by the 10th of each calendar month at the front cash desk.<br/>
      2. The PVC ID card is mandatory for gate turnstile entry and digital attendance scans.<br/>
      3. A minimum of 75% attendance is required to remain eligible for term examinations.<br/>
      4. Scheduled Academy timings: ${CAMPUS.shift.label}. Students must report 10 minutes prior.<br/>
      5. For inquiries or leave requests, contact Helpline / WhatsApp: ${CAMPUS.helpline}.
    </div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:36px;">
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:170px;">Parent / Guardian Signature</div></div>
      ${qr ? `<img src="${qr}" width="92" height="92" alt="QR"/>` : ''}
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:170px;">Campus Manager — Sir Fawad</div></div>
    </div>
  </div>`;
}

// ============================================================================
// 4. A4 OFFICIAL ACADEMIC TRANSCRIPT
// ============================================================================
export async function transcriptHtml(student: Student, result: ExamResult): Promise<string> {
  const summary = resultSummary(result);
  const sName = student?.fullName || (student as any)?.name || 'Student';
  const grNumber = student?.studentId || student?.grNumber || student?.grNo || student?.id || 'N/A';
  const qr = await qrDataUrl(absoluteVerifyUrl('transcript', result.id), 220);

  let rows = '';
  if (result.kind === 'english' && (result as any).parts) {
    const parts = (result as any).parts;
    rows = ASSESSMENT_WEIGHTS.map((w) => {
      const raw = parts[w.key as keyof typeof parts] ?? 0;
      const weighted = Math.round((raw / 100) * w.weight * 10) / 10;
      return `<tr><td>${w.label}</td><td class="center">${w.weight}%</td><td class="center">${raw}</td><td class="center bold">${weighted}</td><td class="center">${letterGrade(raw).grade}</td></tr>`;
    }).join('') + `<tr style="background:#EFF6FF;"><td class="bold">Weighted Total</td><td class="center bold">100%</td><td class="center">—</td><td class="center bold">${summary.pct}</td><td class="center bold">${summary.grade.grade}</td></tr>`;
  } else {
    const markList: SubjectMark[] = Array.isArray(result.subjects)
      ? (result.subjects as SubjectMark[])
      : result.subjects && typeof result.subjects === 'object'
      ? Object.entries(result.subjects).map(([k, v]) => ({
          subject: k,
          total: 100,
          obtained: Number(v) || 0,
        }))
      : [];

    rows = markList.length > 0
      ? markList.map((s: SubjectMark) => {
          const tot = s.total || 100;
          const obt = s.obtained || 0;
          const pct = Math.round((obt / tot) * 1000) / 10;
          return `<tr><td>${s.subject}</td><td class="center">${tot}</td><td class="center">${obt}</td><td class="center bold">${pct}%</td><td class="center">${letterGrade((obt / tot) * 100).grade}</td></tr>`;
        }).join('')
      : `<tr><td colspan="5" class="center">No subject marks recorded</td></tr>`;

    rows += `<tr style="background:#EFF6FF;"><td class="bold">Total Score</td><td class="center bold">${summary.total}</td><td class="center bold">${summary.obtained}</td><td class="center bold">${summary.pct}%</td><td class="center bold">${summary.grade.grade}</td></tr>`;
  }

  const headCols = result.kind === 'english'
    ? '<tr style="background:#1E40AF;color:#fff;"><th>Component</th><th class="center">Weight</th><th class="center">Marks /100</th><th class="center">Weighted</th><th class="center">Grade</th></tr>'
    : '<tr style="background:#1E40AF;color:#fff;"><th>Subject</th><th class="center">Total Marks</th><th class="center">Marks Obtained</th><th class="center">Percentage</th><th class="center">Grade</th></tr>';

  return `
  <div style="padding:10mm;">
    ${letterhead()}
    <div class="center" style="margin:8px 0;">
      <span style="display:inline-block;background:#1E40AF;color:#fff;font-weight:800;padding:5px 26px;border-radius:6px;letter-spacing:3px;font-size:13px;">OFFICIAL ACADEMIC TRANSCRIPT</span>
      <div style="font-size:11px;margin-top:4px;color:#334155;">${(result as any).term ? (result as any).term.replace(/_/g, ' ') : 'Academic Examination'} • Academic Session ${CAMPUS.session}</div>
    </div>
    <table style="font-size:11.5px;margin-bottom:8px;">
      <tr>
        <td style="color:#475569;width:150px;">Student Name</td><td class="bold">${sName}</td>
        <td style="color:#475569;width:150px;">Student ID / GR</td><td class="mono bold">${grNumber}</td>
      </tr>
      <tr>
        <td style="color:#475569;">Father / Guardian</td><td>${student?.fatherName || 'Guardian'}</td>
        <td style="color:#475569;">Program / Class</td><td class="bold">${student?.program || 'General Program'}</td>
      </tr>
      <tr>
        <td style="color:#475569;">Branch</td><td>${student?.branch === 'english' ? 'English Language Academy' : 'Academic Coaching'}</td>
        <td style="color:#475569;">Status</td><td>${student?.status || 'Active'}</td>
      </tr>
    </table>
    <table style="font-size:11.5px;border:1px solid #CBD5E1;">
      ${headCols}
      ${rows}
    </table>
    <div style="display:flex;gap:14px;margin-top:14px;align-items:center;">
      <div style="flex:1;border:1.5px solid #1E40AF;border-radius:8px;padding:10px 14px;background:#F8FAFC;">
        <div style="font-size:10px;color:#475569;font-weight:700;">FINAL RESULT EVALUATION</div>
        <div style="font-size:20px;font-weight:800;color:${summary.grade.color};">Grade ${summary.grade.grade} — ${summary.pct}%</div>
        <div style="font-size:11px;color:#334155;">${summary.grade.remark} • GPA ${summary.grade.gpa.toFixed(1)} / 4.0</div>
      </div>
      <div class="center" style="width:120px;">
        ${qr ? `<img src="${qr}" width="104" height="104" alt="QR"/>` : ''}
        <div style="font-size:8px;color:#475569;">Scan to verify transcript</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:44px;font-size:10.5px;">
      <div style="text-align:center;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:200px;">Controller of Examinations<br/><b>Sir Haseeb</b></div></div>
      <div style="text-align:center;">
        <div style="width:84px;height:84px;margin:0 auto;border:3px double #1E40AF;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#1E40AF;font-weight:800;font-size:9.5px;line-height:1.2;transform:rotate(-8deg);">TALENTED<br/>COACHING<br/>ACADEMY<br/>★ OFFICIAL ★</div>
      </div>
      <div style="text-align:center;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:200px;">Director & Principal<br/><b>Sir Hammad</b></div></div>
    </div>
  </div>`;
}

// ============================================================================
// 5. A4 OFFICIAL EXAMINATION SCHEDULE & TIMETABLE NOTICE
// ============================================================================
export async function examScheduleHtml(schedule: ExamSchedule): Promise<string> {
  const qr = await qrDataUrl(absoluteVerifyUrl('examschedule', schedule.id), 220);
  const examDateStr = (schedule as any).examDate || schedule.date || new Date().toISOString();
  const passingMarks = (schedule as any).passingMarks ?? Math.round(schedule.totalMarks * 0.4);
  const venue = (schedule as any).venue || schedule.room || 'Main Examination Hall';
  const resultDateStr = (schedule as any).resultDate || examDateStr;
  const syllabusScope = (schedule as any).syllabusScope || (schedule as any).syllabus || 'As prescribed by course instructor.';
  const instructions = (schedule as any).instructions || '';

  return `
  <div style="padding:10mm;">
    ${letterhead()}
    <div class="center" style="margin:8px 0;">
      <span style="display:inline-block;background:#1E40AF;color:#fff;font-weight:800;padding:5px 26px;border-radius:6px;letter-spacing:3px;font-size:13px;">EXAMINATION TIMETABLE & NOTICE</span>
      <div style="font-size:11px;margin-top:4px;color:#334155;">Session ${CAMPUS.session} • Department of Examinations</div>
    </div>
    <table style="font-size:12px;margin-top:12px;border:1px solid #CBD5E1;">
      <tr style="background:#F1F5F9;"><td colspan="2" class="bold" style="color:#1E40AF;">Examination Overview</td></tr>
      <tr><td style="width:180px;color:#475569;">Exam Title</td><td class="bold">${schedule.title}</td></tr>
      <tr><td style="color:#475569;">Target Program / Batch</td><td class="bold">${(schedule.branch || 'ALL').toUpperCase()} — ${schedule.program || 'All Programs'} (${schedule.batch || 'All Batches'})</td></tr>
      <tr><td style="color:#475569;">Subject</td><td class="bold">${schedule.subject}</td></tr>
      <tr><td style="color:#475569;">Exam Date</td><td class="bold">${prettyDate(examDateStr)}</td></tr>
      <tr><td style="color:#475569;">Timings</td><td class="bold">${schedule.startTime} to ${schedule.endTime}</td></tr>
      <tr><td style="color:#475569;">Room / Venue</td><td>${venue}</td></tr>
      <tr><td style="color:#475569;">Marks Breakdown</td><td>Total: <b>${schedule.totalMarks}</b> | Passing: <b>${passingMarks}</b></td></tr>
      <tr><td style="color:#475569;">Expected Result Date</td><td class="bold" style="color:#059669;">${prettyDate(resultDateStr)}</td></tr>
    </table>

    <div style="margin-top:14px;border:1px solid #E2E8F0;border-radius:8px;padding:12px;background:#F8FAFC;">
      <div class="bold" style="font-size:11px;color:#1E40AF;margin-bottom:4px;">Syllabus Scope:</div>
      <div style="font-size:11px;color:#334155;white-space:pre-wrap;line-height:1.5;">${syllabusScope}</div>
    </div>

    ${instructions ? `
    <div style="margin-top:10px;border:1px solid #E2E8F0;border-radius:8px;padding:12px;background:#FFFBEB;">
      <div class="bold" style="font-size:11px;color:#B45309;margin-bottom:4px;">Candidate Instructions:</div>
      <div style="font-size:10.5px;color:#92400E;line-height:1.5;">${instructions}</div>
    </div>` : ''}

    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:36px;">
      <div style="text-align:center;font-size:10px;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:180px;">Controller of Examinations<br/><b>Sir Haseeb</b></div>
      </div>
      <div class="center">
        ${qr ? `<img src="${qr}" width="88" height="88" alt="QR"/>` : ''}
        <div style="font-size:7.5px;color:#64748B;">Scan to verify timetable</div>
      </div>
      <div style="text-align:center;font-size:10px;">
        <div style="border-top:1px solid #0F172A;padding-top:4px;width:180px;">Campus Manager<br/><b>Sir Fawad</b></div>
      </div>
    </div>
  </div>`;
}

// ============================================================================
// 6. STANDARD PVC STUDENT ID CARD (FRONT & BACK)
// ============================================================================
export async function idCardHtml(student: Student): Promise<string> {
  const sName = student?.fullName || (student as any)?.name || 'Student';
  const grNumber = student?.studentId || student?.grNumber || student?.grNo || student?.id || 'N/A';
  const qr = await qrDataUrl(absoluteVerifyUrl('pvc', grNumber), 240);
  const initials = sName.split(' ').slice(0, 2).map((w: string) => w[0] || '').join('').toUpperCase() || 'ST';

  return `
  <div style="padding:8mm;display:flex;flex-direction:column;gap:10mm;align-items:center;">
    <!-- CARD FRONT -->
    <div style="width:86mm;height:54mm;border-radius:5mm;background:linear-gradient(135deg,#1E40AF 0%,#2563EB 55%,#3B82F6 100%);color:#fff;padding:5mm;position:relative;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-weight:800;font-size:11px;letter-spacing:1px;">TALENTED COACHING ACADEMY</div>
          <div style="font-size:7px;opacity:.85;">${CAMPUS.address}</div>
        </div>
        <div style="width:9mm;height:9mm;border:2px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:8px;">TCA</div>
      </div>
      <div style="display:flex;gap:4mm;margin-top:4mm;align-items:center;">
        <div style="width:20mm;height:24mm;background:#F8FAFC;border-radius:3mm;color:#1E40AF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;">${initials}</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:800;line-height:1.2;">${sName}</div>
          <div style="font-size:8px;opacity:.9;margin-top:1mm;">S/O ${student?.fatherName || 'Guardian'}</div>
          <div style="font-size:8.5px;margin-top:2mm;font-weight:700;background:rgba(255,255,255,.18);display:inline-block;padding:1mm 2mm;border-radius:2mm;">${student?.program || 'Academic Coaching'}</div>
          <div style="font-size:7.5px;margin-top:1.5mm;opacity:.9;">ID: ${grNumber} • Shift: ${CAMPUS.shift.label}</div>
        </div>
        <div style="background:#fff;padding:1.5mm;border-radius:2mm;">
          ${qr ? `<img src="${qr}" width="72" height="72" alt="QR" style="display:block;"/>` : ''}
        </div>
      </div>
      <div style="position:absolute;bottom:2mm;left:5mm;right:5mm;display:flex;justify-content:space-between;font-size:6.5px;opacity:.9;">
        <span>Helpline: ${CAMPUS.helpline}</span><span>Valid Session ${CAMPUS.session}</span>
      </div>
    </div>

    <!-- CARD BACK -->
    <div style="width:86mm;height:54mm;border-radius:5mm;border:1px solid #CBD5E1;background:#F8FAFC;padding:5mm;font-size:8px;color:#334155;">
      <div style="font-weight:800;color:#1E40AF;font-size:10px;margin-bottom:2mm;">CARD HOLDER INSTRUCTIONS</div>
      1. This PVC card remains academy property and must be scanned at the turnstile gate scanner for all sessions.<br/>
      2. Loss of card must be reported to the front desk immediately. Duplicate card fee applies.<br/>
      3. The embedded QR code links to the cryptographic online verification register.<br/>
      4. If found, please return to: ${CAMPUS.address}. Helpline ${CAMPUS.helpline}.<br/>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:6mm;">
        <div><div style="border-top:1px solid #334155;width:36mm;padding-top:1mm;font-size:7px;">Card Holder Signature</div></div>
        <div><div style="border-top:1px solid #334155;width:36mm;padding-top:1mm;font-size:7px;text-align:right;">Director & Principal</div></div>
      </div>
    </div>
  </div>`;
}

// ============================================================================
// 7. A5 SALARY DISBURSEMENT VOUCHER
// ============================================================================
export async function voucherHtml(record: PayrollRecord, teacher: Teacher): Promise<string> {
  const basic = record.basicSalary ?? record.basic ?? record.baseAmount ?? teacher?.baseSalary ?? teacher?.salary ?? 0;
  const allowances = record.allowances ?? record.bonus ?? 0;
  const deductions = record.deductions ?? 0;
  const net = record.netSalary ?? record.netPayable ?? record.netAmount ?? (basic + allowances - deductions);
  const vNo = record.voucherNo ?? record.id ?? 'VOUCH-01';
  const qr = await qrDataUrl(absoluteVerifyUrl('voucher', vNo), 200);
  const teacherName = teacher?.fullName || teacher?.name || record.teacherName || 'Faculty Member';
  const teacherDesignation = teacher?.designation || (teacher as any)?.role || 'Teacher';
  const method = record.paymentMethod || (record as any)?.method || 'Cash Desk';
  const paidDateStr = record.paidDate || record.disbursedAt;

  return `
  <div style="padding:6mm;">
    ${letterhead(true)}
    <div class="center" style="margin:4px 0;">
      <span style="display:inline-block;border:2px solid #1E40AF;color:#1E40AF;font-weight:800;padding:3px 16px;border-radius:6px;letter-spacing:2px;font-size:12px;">SALARY DISBURSEMENT VOUCHER</span>
    </div>
    <table style="font-size:12px;margin-top:8px;">
      <tr><td style="width:180px;color:#475569;">Voucher No</td><td class="mono bold">${vNo}</td></tr>
      <tr><td style="color:#475569;">Payroll Month</td><td class="bold">${record.month}</td></tr>
      <tr><td style="color:#475569;">Faculty Member</td><td class="bold">${teacherName} — ${teacherDesignation}</td></tr>
      <tr><td style="color:#475569;">Disbursement Date</td><td>${paidDateStr ? prettyDate(paidDateStr) : '—'}</td></tr>
      <tr><td style="color:#475569;">Payment Method</td><td>${method}</td></tr>
    </table>
    <div class="dash"></div>
    <table style="font-size:12px;">
      <tr><td>Basic Pay</td><td class="right">${formatPKR(basic)}</td></tr>
      <tr><td>Allowances</td><td class="right">+ ${formatPKR(allowances)}</td></tr>
      <tr><td>Deductions</td><td class="right">− ${formatPKR(deductions)}</td></tr>
      <tr style="background:#EFF6FF;"><td class="bold">NET SALARY DISBURSED</td><td class="right bold">${formatPKR(net)}</td></tr>
    </table>
    <div style="font-size:10px;font-style:italic;margin-top:4px;">${pkrInWords(net)}</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:30px;">
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:180px;">Received by — ${teacherName}</div></div>
      ${qr ? `<img src="${qr}" width="84" height="84" alt="QR"/>` : ''}
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:180px;">Authorized — Sir Fawad (Campus Manager)</div></div>
    </div>
  </div>`;
}