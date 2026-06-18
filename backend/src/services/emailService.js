// backend/src/services/emailService.js

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildLeaveRequestHtml(req) {
  const flagsHtml = (req.flagged_rules || [])
    .map(
      (f) =>
        `<li style="margin-bottom:6px;color:${f.severity === 'blocking' ? '#C0392B' : f.severity === 'warning' ? '#B8860B' : '#146B43'}">
           <strong>${f.severity.toUpperCase()}:</strong> ${f.message}
         </li>`
    )
    .join('');

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8e5;border-radius:8px;overflow:hidden;">
    <div style="background:#146B43;color:#ffffff;padding:20px 24px;">
      <h2 style="margin:0;font-size:18px;">Pakistan Education Academy (PEA), Dubai</h2>
      <p style="margin:4px 0 0;font-size:13px;opacity:0.9;">Leave Request Notification</p>
    </div>
    <div style="padding:24px;color:#16241D;">
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        <tr><td style="padding:6px 0;color:#5c6b64;width:180px;">Staff Name</td><td style="padding:6px 0;font-weight:bold;">${req.staff_name}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Employee ID</td><td style="padding:6px 0;">${req.employee_id}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Department</td><td style="padding:6px 0;">${req.department}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Leave Category</td><td style="padding:6px 0;">${req.leave_category}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Leave Start Date</td><td style="padding:6px 0;">${formatDate(req.leave_start_date)}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Date of Joining Back</td><td style="padding:6px 0;">${formatDate(req.rejoin_date)}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Number of Days</td><td style="padding:6px 0;">${req.number_of_days}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;">Pay Status</td><td style="padding:6px 0;text-transform:capitalize;">${req.pay_status}</td></tr>
        <tr><td style="padding:6px 0;color:#5c6b64;vertical-align:top;">Reason</td><td style="padding:6px 0;">${req.reason}</td></tr>
      </table>
      ${
        flagsHtml
          ? `<div style="margin-top:18px;padding:14px;background:#F4F8F6;border-radius:6px;">
               <p style="margin:0 0 8px;font-weight:bold;font-size:13px;">Policy notes raised automatically</p>
               <ul style="margin:0;padding-left:18px;font-size:13px;">${flagsHtml}</ul>
             </div>`
          : ''
      }
      <p style="margin-top:20px;font-size:12px;color:#5c6b64;">
        A PDF copy of this application is attached. This is an automated notification from the PEA Leave Management System.
      </p>
    </div>
  </div>`;
}

/**
 * Sends the leave request to the shared inbox, CC's HR and the Principal,
 * and BCC's the teacher a confirmation copy. Attaches the generated PDF and
 * any supporting documents (e.g. medical certificates) the teacher uploaded.
 */
async function sendLeaveRequestEmail({ leaveRequest, pdfBuffer, supportingAttachments = [] }) {
  const attachments = [
    {
      filename: `Leave-Request-${leaveRequest.employee_id}-${leaveRequest.id}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf',
    },
    ...supportingAttachments.map((a) => ({
      filename: a.original_filename,
      path: a.full_path,
      contentType: a.mime_type,
    })),
  ];

  return transporter.sendMail({
    from: `"PEA Leave Management" <${process.env.SMTP_USER}>`,
    replyTo: leaveRequest.official_email,
    to: process.env.LEAVE_INBOX_EMAIL,
    cc: [process.env.HR_EMAIL, process.env.PRINCIPAL_EMAIL].filter(Boolean).join(','),
    bcc: leaveRequest.official_email,
    subject: `LEAVE REQUEST - ${leaveRequest.staff_name} - ${leaveRequest.leave_category}`,
    html: buildLeaveRequestHtml(leaveRequest),
    attachments,
  });
}

/**
 * Notifies the teacher once HR/Principal record a decision.
 */
async function sendDecisionEmail({ leaveRequest }) {
  const approved = leaveRequest.status === 'approved';
  return transporter.sendMail({
    from: `"PEA Leave Management" <${process.env.SMTP_USER}>`,
    to: leaveRequest.official_email,
    cc: [process.env.HR_EMAIL, process.env.PRINCIPAL_EMAIL].filter(Boolean).join(','),
    subject: `LEAVE ${approved ? 'APPROVED' : 'NOT APPROVED'} - ${leaveRequest.staff_name} - ${leaveRequest.leave_category}`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;">
        <h3 style="color:${approved ? '#146B43' : '#C0392B'};">
          Your ${leaveRequest.leave_category} request has been ${approved ? 'approved' : 'not approved'}.
        </h3>
        <p>Dates: ${formatDate(leaveRequest.leave_start_date)} – ${formatDate(leaveRequest.rejoin_date)}</p>
        ${leaveRequest.principal_comments ? `<p><strong>Principal's comments:</strong> ${leaveRequest.principal_comments}</p>` : ''}
        ${leaveRequest.hr_comments ? `<p><strong>HR comments:</strong> ${leaveRequest.hr_comments}</p>` : ''}
      </div>`,
  });
}

module.exports = { sendLeaveRequestEmail, sendDecisionEmail, transporter };
