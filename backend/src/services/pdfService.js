// backend/src/services/pdfService.js

const PDFDocument = require('pdfkit');

function formatDate(d) {
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Renders a single leave request as a one-page PDF and resolves with a Buffer,
 * so callers can both email it as an attachment and/or save it to disk.
 */
function generateLeavePdf(req) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fillColor('#146B43').fontSize(18).text('Pakistan Education Academy (PEA), Dubai', { align: 'center' });
    doc.fontSize(12).fillColor('#5c6b64').text('Official Leave Request Form', { align: 'center' });
    doc.moveDown(1);
    doc.strokeColor('#146B43').moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    const row = (label, value) => {
      doc
        .fillColor('#16241D')
        .fontSize(11)
        .font('Helvetica-Bold')
        .text(label, 50, doc.y, { continued: true, width: 180 })
        .font('Helvetica')
        .text(`  ${value ?? '-'}`);
      doc.moveDown(0.4);
    };

    row('Staff Name:', req.staff_name);
    row('Employee ID:', req.employee_id);
    row('Official Email:', req.official_email);
    row('Department / Phase:', req.department);
    row('Leave Category:', req.leave_category);
    row('Date of Request:', formatDate(req.date_of_request));
    row('Leave Start Date:', formatDate(req.leave_start_date));
    row('Date of Joining Back:', formatDate(req.rejoin_date));
    row('Number of Leave Days:', req.number_of_days);
    row('Paid / Unpaid:', req.pay_status);

    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').text('Reason of Absence:');
    doc.font('Helvetica').text(req.reason || '-', { width: 495 });

    if (req.flagged_rules?.length) {
      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fillColor('#B8860B').text('Policy Notes:');
      req.flagged_rules.forEach((f) => {
        doc.font('Helvetica').fillColor('#16241D').text(`• ${f.message}`, { width: 495 });
      });
    }

    doc.moveDown(1.5);
    doc.strokeColor('#cfd9d4').moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(1);

    // Approval section
    doc.font('Helvetica-Bold').fillColor('#146B43').fontSize(12).text('For Office Use — Approval Section');
    doc.moveDown(0.6);
    row('Status:', (req.status || 'pending').toUpperCase());
    row('HR Comments:', req.hr_comments || '-');
    row('Principal Decision:', req.status === 'approved' ? 'Approved' : req.status === 'rejected' ? 'Not Approved' : 'Pending');
    row('Principal Comments:', req.principal_comments || '-');

    doc.moveDown(2);
    doc.fontSize(9).fillColor('#9aa7a1').text(
      `Generated automatically by the PEA Leave Management System on ${formatDate(new Date())}.`,
      { align: 'center' }
    );

    doc.end();
  });
}

module.exports = { generateLeavePdf };
