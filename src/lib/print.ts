import QRCode from 'qrcode';
import type { ExamResult, FeePayment, PayrollRecord, Student, Teacher } from './types';
import {
  ASSESSMENT_WEIGHTS, CAMPUS, absoluteVerifyUrl, formatPKR, letterGrade,
  pkrInWords, prettyDate, resultSummary, verifyPath,
} from './utils';

export async function qrDataUrl(text: string, width = 260): Promise<string> {
  return QRCode.toDataURL(text, { width, margin: 1, color: { dark: '#0F172A', light: '#FFFFFF' } });
}

export function printHtml(title: string, bodyHtml: string, extraCss = ''): void {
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
  doc.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${title}</title><style>${BASE_CSS}${extraCss}</style></head><body>${bodyHtml}</body></html>`);
  doc.close();
  window.setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 6000);
  }, 420);
}

const BASE_CSS = `
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', 'Inter', Arial, sans-serif; color: #0F172A; margin: 0; }
  .mono { font-family: 'Consolas', 'JetBrains Mono', monospace; }
  .dash { border-top: 1px dashed #94A3B8; margin: 6px 0; }
  .center { text-align: center; }
  .bold { font-weight: 700; }
  table { border-collapse: collapse; width: 100%; }
  th, td { padding: 4px 6px; text-align: left; }
`;

function letterhead(compact = false): string {
  return `
  <div class="center" style="padding:${compact ? '4px 0' : '10px 0'};border-bottom:3px solid #2563EB;margin-bottom:8px;">
    <div style="font-size:${compact ? '15px' : '22px'};font-weight:800;color:#1E40AF;letter-spacing:.5px;">TALENTED COACHING ACADEMY</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#334155;">${CAMPUS.tagline}</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#475569;">${CAMPUS.campusName}, ${CAMPUS.address}</div>
    <div style="font-size:${compact ? '9px' : '11px'};color:#475569;">Helpline & WhatsApp: ${CAMPUS.helpline} &nbsp;•&nbsp; Evening Shift: ${CAMPUS.shift.label}</div>
  </div>`;
}

export async function receiptHtml(payment: FeePayment, student: Student): Promise<string> {
  const qr = await qrDataUrl(absoluteVerifyUrl('receipt', payment.receiptNo), 200);
  const verifyUrl = verifyPath('receipt', payment.receiptNo);
  return `
  <div style="width:72mm;padding:3mm 2mm;font-size:10.5px;">
    <div class="center">
      <div style="font-size:14px;font-weight:800;color:#1E40AF;">TALENTED COACHING ACADEMY</div>
      <div style="font-size:8.5px;">${CAMPUS.address}</div>
      <div style="font-size:8.5px;">Helpline: ${CAMPUS.helpline} • Shift ${CAMPUS.shift.label}</div>
    </div>
    <div class="dash"></div>
    <table style="font-size:10px;">
      <tr><td>Receipt No</td><td class="mono bold">${payment.receiptNo}</td></tr>
      <tr><td>Date</td><td>${prettyDate(payment.date)}</td></tr>
      <tr><td>Student</td><td class="bold">${student.name}</td></tr>
      <tr><td>GR Serial</td><td class="mono">${student.id}</td></tr>
      <tr><td>Program</td><td>${student.program}</td></tr>
    </table>
    <div class="dash"></div>
    <table style="font-size:10px;">
      <tr><td>Fee months</td><td class="bold">${payment.months.join(', ')}</td></tr>
      <tr><td>Monthly fee</td><td>${formatPKR(student.monthlyFee)}</td></tr>
      <tr><td>Concession</td><td>- ${formatPKR(payment.concession)}</td></tr>
      <tr><td class="bold" style="font-size:12px;">AMOUNT PAID</td><td class="bold" style="font-size:12px;">${formatPKR(payment.amount)}</td></tr>
      <tr><td>Method</td><td>${payment.method}</td></tr>
      <tr><td>Cashier</td><td>${payment.cashier}</td></tr>
    </table>
    <div class="dash"></div>
    <div style="font-size:8.5px;font-style:italic;">${pkrInWords(payment.amount)}</div>
    <div class="dash"></div>
    <div class="center">
      <img src="${qr}" width="86" height="86" alt="QR"/>
      <div style="font-size:8px;">Scan to verify • ${verifyUrl}</div>
      <div style="font-size:9px;margin-top:4px;">Thank you for choosing TCA.<br/>This is a computer-generated 80mm receipt.</div>
    </div>
  </div>`;
}

export const RECEIPT_CSS = `@page { size: 80mm auto; margin: 0; } body { width: 72mm; }`;

export async function admissionSlipHtml(student: Student): Promise<string> {
  const qr = await qrDataUrl(absoluteVerifyUrl('pvc', student.id), 240);
  return `
  <div style="padding:6mm;">
    ${letterhead()}
    <div class="center" style="margin:6px 0;">
      <span style="display:inline-block;border:2px solid #2563EB;color:#1E40AF;font-weight:800;padding:4px 18px;border-radius:6px;letter-spacing:2px;">ADMISSION SLIP</span>
    </div>
    <table style="font-size:12px;">
      <tr><td style="width:170px;color:#475569;">GR Serial No</td><td class="mono bold">${student.id}</td></tr>
      <tr><td style="color:#475569;">Student Name</td><td class="bold">${student.name}</td></tr>
      <tr><td style="color:#475569;">Father / Guardian</td><td>${student.fatherName}</td></tr>
      <tr><td style="color:#475569;">Branch</td><td>${student.branch === 'english' ? 'English Language Academy' : 'Academic Coaching'}</td></tr>
      <tr><td style="color:#475569;">Program</td><td class="bold">${student.program}</td></tr>
      <tr><td style="color:#475569;">Admission Date</td><td>${prettyDate(student.admissionDate)}</td></tr>
      <tr><td style="color:#475569;">Monthly Fee</td><td class="bold">${formatPKR(student.monthlyFee)}${student.concession ? ` (concession ${formatPKR(student.concession)})` : ''}</td></tr>
      <tr><td style="color:#475569;">Shift</td><td>Evening — ${CAMPUS.shift.label}</td></tr>
      <tr><td style="color:#475569;">Contact</td><td>${student.phone}</td></tr>
    </table>
    <div class="dash"></div>
    <div style="font-size:10.5px;color:#334155;line-height:1.6;">
      <div class="bold" style="color:#1E40AF;">Undertaking & Rules</div>
      1. Fee is payable by the 10th of every month at the front desk (Cash / Bank / JazzCash / EasyPaisa).<br/>
      2. The PVC ID card must be carried and scanned at the gate for every session.<br/>
      3. Attendance below 75% may lead to a parent-teacher review meeting.<br/>
      4. Academy timings: ${CAMPUS.shift.label}. Students must arrive 10 minutes early.<br/>
      5. For any query, contact the helpline / WhatsApp: ${CAMPUS.helpline}.
    </div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:26px;">
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:170px;">Parent / Guardian Signature</div></div>
      <img src="${qr}" width="92" height="92" alt="QR"/>
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:170px;">Campus Manager — Sir Fawad</div></div>
    </div>
  </div>`;
}

export async function transcriptHtml(student: Student, result: ExamResult): Promise<string> {
  const summary = resultSummary(result);
  const qr = await qrDataUrl(absoluteVerifyUrl('transcript', result.id), 220);
  const rows = result.kind === 'english' && result.parts
    ? ASSESSMENT_WEIGHTS.map((w) => {
        const raw = result.parts![w.key as keyof typeof result.parts] ?? 0;
        const weighted = Math.round((raw / 100) * w.weight * 10) / 10;
        return `<tr><td>${w.label}</td><td class="center">${w.weight}%</td><td class="center">${raw}</td><td class="center bold">${weighted}</td><td class="center">${letterGrade(raw).grade}</td></tr>`;
      }).join('') + `<tr style="background:#EFF6FF;"><td class="bold">Weighted Total</td><td class="center bold">100%</td><td class="center">—</td><td class="center bold">${summary.pct}</td><td class="center bold">${summary.grade.grade}</td></tr>`
    : (result.subjects ?? []).map((s) => `<tr><td>${s.subject}</td><td class="center">${s.total}</td><td class="center">${s.obtained}</td><td class="center bold">${Math.round((s.obtained / s.total) * 1000) / 10}%</td><td class="center">${letterGrade((s.obtained / s.total) * 100).grade}</td></tr>`).join('')
      + `<tr style="background:#EFF6FF;"><td class="bold">Total</td><td class="center bold">${summary.total}</td><td class="center bold">${summary.obtained}</td><td class="center bold">${summary.pct}%</td><td class="center bold">${summary.grade.grade}</td></tr>`;
  const headCols = result.kind === 'english'
    ? '<tr style="background:#1E40AF;color:#fff;"><th>Component</th><th class="center">Weight</th><th class="center">Marks /100</th><th class="center">Weighted</th><th class="center">Grade</th></tr>'
    : '<tr style="background:#1E40AF;color:#fff;"><th>Subject</th><th class="center">Total Marks</th><th class="center">Marks Obtained</th><th class="center">Percentage</th><th class="center">Grade</th></tr>';
  return `
  <div style="padding:10mm;">
    ${letterhead()}
    <div class="center" style="margin:8px 0;">
      <span style="display:inline-block;background:#1E40AF;color:#fff;font-weight:800;padding:5px 26px;border-radius:6px;letter-spacing:3px;font-size:13px;">OFFICIAL TRANSCRIPT</span>
      <div style="font-size:11px;margin-top:4px;color:#334155;">${result.term} • Session ${CAMPUS.session}</div>
    </div>
    <table style="font-size:11.5px;margin-bottom:8px;">
      <tr>
        <td style="color:#475569;width:150px;">Student Name</td><td class="bold">${student.name}</td>
        <td style="color:#475569;width:150px;">GR Serial No</td><td class="mono bold">${student.id}</td>
      </tr>
      <tr>
        <td style="color:#475569;">Father / Guardian</td><td>${student.fatherName}</td>
        <td style="color:#475569;">Program</td><td class="bold">${student.program}</td>
      </tr>
      <tr>
        <td style="color:#475569;">Branch</td><td>${student.branch === 'english' ? 'English Language Academy' : 'Academic Coaching'}</td>
        <td style="color:#475569;">Status</td><td>${student.status}</td>
      </tr>
    </table>
    <table style="font-size:11.5px;border:1px solid #CBD5E1;">
      ${headCols}
      ${rows}
    </table>
    <div style="display:flex;gap:14px;margin-top:14px;align-items:center;">
      <div style="flex:1;border:1.5px solid #2563EB;border-radius:8px;padding:10px 14px;background:#F8FAFC;">
        <div style="font-size:10px;color:#475569;">RESULT SUMMARY</div>
        <div style="font-size:20px;font-weight:800;color:${summary.grade.color};">Grade ${summary.grade.grade} — ${summary.pct}%</div>
        <div style="font-size:11px;color:#334155;">${summary.grade.remark} • GPA ${summary.grade.gpa.toFixed(1)} / 4.0</div>
      </div>
      <div class="center" style="width:120px;">
        <img src="${qr}" width="104" height="104" alt="QR"/>
        <div style="font-size:8px;color:#475569;">Verify authenticity by scanning</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:44px;font-size:10.5px;">
      <div style="text-align:center;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:200px;">Controller of Examinations<br/><b>Sir Haseeb</b></div></div>
      <div style="text-align:center;">
        <div style="width:92px;height:92px;margin:0 auto;border:3px double #1E40AF;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#1E40AF;font-weight:800;font-size:10px;line-height:1.3;transform:rotate(-8deg);">TALENTED<br/>COACHING<br/>ACADEMY<br/>★ OFFICIAL ★</div>
      </div>
      <div style="text-align:center;"><div style="border-top:1px solid #0F172A;padding-top:4px;width:200px;">Director & Principal<br/><b>Sir Hammad</b></div></div>
    </div>
    <div class="center" style="font-size:9px;color:#64748B;margin-top:12px;">This transcript is QR-verified. Public verification: ${verifyPath('transcript', result.id)} • Helpline ${CAMPUS.helpline}</div>
  </div>`;
}

export const A4_CSS = '@page { size: A4 portrait; margin: 8mm; }';
export const A5_CSS = '@page { size: A5 portrait; margin: 6mm; }';

export async function idCardHtml(student: Student): Promise<string> {
  const qr = await qrDataUrl(absoluteVerifyUrl('pvc', student.id), 240);
  return `
  <div style="padding:8mm;display:flex;flex-direction:column;gap:10mm;align-items:center;">
    <div style="width:86mm;height:54mm;border-radius:5mm;background:linear-gradient(135deg,#1E40AF 0%,#2563EB 55%,#3B82F6 100%);color:#fff;padding:5mm;position:relative;overflow:hidden;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-weight:800;font-size:11px;letter-spacing:1px;">TALENTED COACHING ACADEMY</div>
          <div style="font-size:7px;opacity:.85;">${CAMPUS.address}</div>
        </div>
        <div style="width:9mm;height:9mm;border:2px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:8px;">TCA</div>
      </div>
      <div style="display:flex;gap:4mm;margin-top:4mm;align-items:center;">
        <div style="width:20mm;height:24mm;background:#F8FAFC;border-radius:3mm;color:#1E40AF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px;">${student.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}</div>
        <div style="flex:1;">
          <div style="font-size:13px;font-weight:800;">${student.name}</div>
          <div style="font-size:8px;opacity:.9;">S/O ${student.fatherName}</div>
          <div style="font-size:8.5px;margin-top:2mm;font-weight:700;background:rgba(255,255,255,.18);display:inline-block;padding:1mm 2mm;border-radius:2mm;">${student.program}</div>
          <div style="font-size:7.5px;margin-top:2mm;opacity:.9;">GR: ${student.id} • Shift: ${CAMPUS.shift.label}</div>
        </div>
        <div style="background:#fff;padding:1.5mm;border-radius:2mm;"><img src="${qr}" width="72" height="72" alt="QR"/></div>
      </div>
      <div style="position:absolute;bottom:2mm;left:5mm;right:5mm;display:flex;justify-content:space-between;font-size:6.5px;opacity:.9;">
        <span>Helpline: ${CAMPUS.helpline}</span><span>Valid Session ${CAMPUS.session}</span>
      </div>
    </div>
    <div style="width:86mm;height:54mm;border-radius:5mm;border:1px solid #CBD5E1;background:#F8FAFC;padding:5mm;font-size:8px;color:#334155;">
      <div style="font-weight:800;color:#1E40AF;font-size:10px;margin-bottom:2mm;">CARD HOLDER INSTRUCTIONS</div>
      1. This PVC card is the property of Talented Coaching Academy and must be presented at the gate scanner for every session.<br/>
      2. Loss of card must be reported to the front desk within 24 hours. Replacement fee applies.<br/>
      3. The QR code is encrypted and linked to the academy's public verification register.<br/>
      4. If found, please return to: ${CAMPUS.address}. Helpline ${CAMPUS.helpline}.<br/><br/>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:6mm;">
        <div><div style="border-top:1px solid #334155;width:40mm;padding-top:1mm;">Card Holder Signature</div></div>
        <div><div style="border-top:1px solid #334155;width:40mm;padding-top:1mm;">Director & Principal</div></div>
      </div>
    </div>
  </div>`;
}

export const CARD_CSS = '@page { size: A4 portrait; margin: 8mm; }';

export async function voucherHtml(record: PayrollRecord, teacher: Teacher): Promise<string> {
  const net = record.basic + record.allowances - record.deductions;
  const qr = await qrDataUrl(absoluteVerifyUrl('voucher', record.voucherNo ?? record.id), 200);
  return `
  <div style="padding:6mm;">
    ${letterhead(true)}
    <div class="center" style="margin:4px 0;">
      <span style="display:inline-block;border:2px solid #1E40AF;color:#1E40AF;font-weight:800;padding:3px 16px;border-radius:6px;letter-spacing:2px;font-size:12px;">SALARY DISBURSEMENT VOUCHER</span>
    </div>
    <table style="font-size:12px;">
      <tr><td style="width:180px;color:#475569;">Voucher No</td><td class="mono bold">${record.voucherNo ?? record.id}</td></tr>
      <tr><td style="color:#475569;">Pay Month</td><td class="bold">${record.month}</td></tr>
      <tr><td style="color:#475569;">Faculty Member</td><td class="bold">${teacher.name} — ${teacher.designation}</td></tr>
      <tr><td style="color:#475569;">Disbursement Date</td><td>${record.paidDate ? prettyDate(record.paidDate) : '—'}</td></tr>
      <tr><td style="color:#475569;">Method</td><td>${record.method ?? '—'}</td></tr>
    </table>
    <div class="dash"></div>
    <table style="font-size:12px;">
      <tr><td>Basic Salary</td><td style="text-align:right;">${formatPKR(record.basic)}</td></tr>
      <tr><td>Allowances</td><td style="text-align:right;">+ ${formatPKR(record.allowances)}</td></tr>
      <tr><td>Deductions</td><td style="text-align:right;">− ${formatPKR(record.deductions)}</td></tr>
      <tr style="background:#EFF6FF;"><td class="bold">NET PAYABLE</td><td style="text-align:right;" class="bold">${formatPKR(net)}</td></tr>
    </table>
    <div style="font-size:10px;font-style:italic;margin-top:4px;">${pkrInWords(net)}</div>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:30px;">
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:180px;">Received by — ${teacher.name}</div></div>
      <img src="${qr}" width="84" height="84" alt="QR"/>
      <div style="text-align:center;font-size:10px;"><div style="border-top:1px solid #0F172A;padding-top:3px;width:180px;">Authorized — Sir Fawad (Campus Manager)</div></div>
    </div>
  </div>`;
}
