import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import { createClient } from '@supabase/supabase-js';

const app = express();
const PORT = Number(process.env.API_PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '10mb' }));

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) });
});

app.post('/api/send-leave-email', async (req, res) => {
  try {
    const {
      to,
      employeeName,
      leaveType,
      startDate,
      endDate,
      daysCount,
      status,
      adminComment,
    } = req.body || {};

    if (!to || !status) {
      return res.status(400).json({ ok: false, message: 'Missing recipient or status' });
    }

    const transporter = createTransporter();
    if (!transporter) {
      return res.json({
        ok: false,
        skipped: true,
        message: 'SMTP not configured in .env (SMTP_HOST, SMTP_USER, SMTP_PASS)',
      });
    }

    const fromName = process.env.SMTP_FROM_NAME || 'Winso Business HR';
    const fromEmail = process.env.SMTP_USER;
    const isApproved = status === 'approved';
    const statusLabel = isApproved ? 'Approved' : 'Rejected';
    const subject = `Leave Request ${statusLabel}: ${leaveType} (${startDate} to ${endDate})`;

    const html = `
      <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
        <div style="background: #0f172a; color: #ffffff; padding: 16px 20px;">
          <h2 style="margin: 0; font-size: 16px;">Winso Business Services Pvt. Ltd.</h2>
          <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">Leave Application Update</p>
        </div>
        <div style="padding: 20px;">
          <p style="margin: 0 0 12px;">Hi <strong>${employeeName || 'Team Member'}</strong>,</p>
          <p style="margin: 0 0 14px;">
            Your leave request has been
            <strong style="color: ${isApproved ? '#059669' : '#dc2626'};">${statusLabel}</strong>.
          </p>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px;">
            <tr><td style="padding: 6px 0; color: #64748b;">Leave Type:</td><td style="padding: 6px 0; font-weight: 600;">${leaveType}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Dates:</td><td style="padding: 6px 0; font-weight: 600;">${startDate} to ${endDate}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;">Days:</td><td style="padding: 6px 0; font-weight: 600;">${daysCount}</td></tr>
            ${adminComment ? `<tr><td style="padding: 6px 0; color: #64748b;">Admin Note:</td><td style="padding: 6px 0;">${adminComment}</td></tr>` : ''}
          </table>
          <p style="margin: 0; font-size: 12px; color: #64748b;">Regards,<br/>HR &amp; Management — Winso Business Services</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      html,
      text: `Hi ${employeeName || 'Team Member'},\n\nYour ${leaveType} request (${startDate} to ${endDate}, ${daysCount} day(s)) has been ${statusLabel}.${adminComment ? `\nAdmin Note: ${adminComment}` : ''}\n\nRegards,\nWinso Business Services`,
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error('Leave email error:', err);
    return res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to send email',
    });
  }
});

app.post('/api/send-leave-request-email', async (req, res) => {
  try {
    const {
      employeeName,
      employeeCode,
      companyEmail,
      department,
      leaveType,
      startDate,
      endDate,
      daysCount,
      reason,
    } = req.body || {};

    if (!employeeName || !startDate || !endDate) {
      return res.status(400).json({ ok: false, message: 'Missing leave request details' });
    }

    const transporter = createTransporter();
    const adminRecipient =
      process.env.LEAVE_ADMIN_TO || process.env.WORK_REPORT_TO || process.env.SMTP_USER;

    if (!transporter || !adminRecipient) {
      return res.json({
        ok: false,
        skipped: true,
        message: 'SMTP not configured in .env',
      });
    }

    const fromEmail = process.env.SMTP_USER;
    await transporter.sendMail({
      from: `"${employeeName} (Winso Portal)" <${fromEmail}>`,
      replyTo: companyEmail || fromEmail,
      to: adminRecipient,
      subject: `New Leave Request — ${employeeName} (${startDate} to ${endDate})`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
          <div style="background: #0f172a; color: #ffffff; padding: 16px 20px;">
            <h2 style="margin: 0; font-size: 16px;">New Leave Application</h2>
            <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">${employeeName} (${employeeCode || '-'}) · ${department || '-'}</p>
          </div>
          <div style="padding: 20px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px;">
              <tr><td style="padding: 6px 0; color: #64748b;">Leave Type:</td><td style="padding: 6px 0; font-weight: 600;">${leaveType}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Dates:</td><td style="padding: 6px 0; font-weight: 600;">${startDate} to ${endDate}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Days:</td><td style="padding: 6px 0; font-weight: 600;">${daysCount}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;">Employee Email:</td><td style="padding: 6px 0;">${companyEmail || '-'}</td></tr>
            </table>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 13px; margin-bottom: 12px;">
              <strong>Reason:</strong><br/>${reason || '-'}
            </div>
            <p style="margin: 0; font-size: 12px; color: #64748b;">Log in to the Winso Portal → Leaves tab to Approve or Reject this request.</p>
          </div>
        </div>
      `,
      text: `New Leave Request from ${employeeName} (${employeeCode || '-'})\nType: ${leaveType}\nDates: ${startDate} to ${endDate} (${daysCount} day(s))\nReason: ${reason || '-'}\n\nLog in to Winso Portal to Approve or Reject.`,
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error('Leave request admin email error:', err);
    return res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to send admin email',
    });
  }
});

app.post('/api/submit-work-report', async (req, res) => {
  const {
    employeeName,
    employeeCode,
    companyEmail,
    department,
    reportDate,
    hoursWorked,
    summary,
    links,
  } = req.body || {};

  if (!employeeName || !reportDate || !summary) {
    return res.status(400).json({ ok: false, message: 'Missing required report fields' });
  }

  let sheetSynced = false;
  let emailSent = false;
  const notes = [];

  // 1. Append to Google Sheet via Apps Script Webhook (if configured)
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const sheetResp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: reportDate,
          employeeId: employeeCode || '',
          employeeName,
          department: department || '',
          email: companyEmail || '',
          hoursWorked: hoursWorked ?? '',
          summary,
          links: links || '',
          submittedAt: new Date().toISOString(),
        }),
      });
      if (sheetResp.ok) {
        sheetSynced = true;
      } else {
        notes.push(`Sheet webhook returned HTTP ${sheetResp.status}`);
      }
    } catch (err) {
      notes.push(
        `Sheet sync failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }
  } else {
    notes.push('Google Sheet webhook not configured (GOOGLE_SHEET_WEBHOOK_URL)');
  }

  // 2. Send Daily Work Report Email via cPanel SMTP (if configured)
  const transporter = createTransporter();
  const reportRecipient = process.env.WORK_REPORT_TO || process.env.SMTP_USER;
  if (transporter && reportRecipient) {
    try {
      const fromEmail = process.env.SMTP_USER;
      await transporter.sendMail({
        from: `"${employeeName} (Winso Portal)" <${fromEmail}>`,
        replyTo: companyEmail || fromEmail,
        to: reportRecipient,
        subject: `Daily Work Report — ${employeeName} (${reportDate})`,
        html: `
          <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="background: #0f172a; color: #ffffff; padding: 16px 20px;">
              <h2 style="margin: 0; font-size: 16px;">Daily Work Report</h2>
              <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">${employeeName} (${employeeCode || '-'}) · ${department || '-'}</p>
            </div>
            <div style="padding: 20px;">
              <p style="margin: 0 0 10px; font-size: 13px;"><strong>Date:</strong> ${reportDate} &nbsp;|&nbsp; <strong>Hours:</strong> ${hoursWorked ?? '-'}</p>
              <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 13px; white-space: pre-wrap; margin-bottom: 12px;">${summary}</div>
              ${links ? `<p style="margin: 0 0 10px; font-size: 13px;"><strong>Links / Deliverables:</strong> ${links}</p>` : ''}
              <p style="margin: 0; font-size: 12px; color: #64748b;">Reply directly to this email to reach ${employeeName} (${companyEmail || fromEmail}).</p>
            </div>
          </div>
        `,
        text: `Daily Work Report — ${employeeName} (${employeeCode || '-'})\nDate: ${reportDate}\nHours: ${hoursWorked ?? '-'}\n\nSummary:\n${summary}\n${links ? `\nLinks: ${links}\n` : ''}`,
      });
      emailSent = true;
    } catch (err) {
      notes.push(
        `Email failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    }
  } else {
    notes.push('SMTP not configured for report email');
  }

  return res.json({ ok: true, sheetSynced, emailSent, notes });
});

app.post('/api/create-employee-auth', async (req, res) => {
  try {
    const { email, password, fullName } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ ok: false, message: 'Email and password are required' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ ok: false, message: 'Password must be at least 6 characters' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !serviceKey) {
      return res.status(500).json({
        ok: false,
        message: 'Supabase service key not configured in .env',
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: String(email).trim().toLowerCase(),
      password: String(password),
      email_confirm: true,
      user_metadata: { full_name: fullName || '' },
    });

    if (error || !data.user) {
      return res.status(400).json({
        ok: false,
        message: error?.message || 'Failed to create auth user',
      });
    }

    return res.json({ ok: true, userId: data.user.id });
  } catch (err) {
    console.error('Create employee auth error:', err);
    return res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Server error creating user',
    });
  }
});

app.post('/api/update-employee-password', async (req, res) => {
  try {
    const { authUserId, email, fullName, password } = req.body || {};
    if (!password || String(password).length < 6) {
      return res.status(400).json({
        ok: false,
        message: 'New password must be at least 6 characters',
      });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey =
      process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !serviceKey) {
      return res.status(500).json({
        ok: false,
        message: 'Supabase service key not configured in .env',
      });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (authUserId) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(
        authUserId,
        { password: String(password) }
      );
      if (error) {
        return res.status(400).json({ ok: false, message: error.message });
      }
      return res.json({ ok: true, userId: authUserId });
    }

    if (!email) {
      return res.status(400).json({
        ok: false,
        message: 'Employee email is required to create a login account',
      });
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: String(email).trim().toLowerCase(),
      password: String(password),
      email_confirm: true,
      user_metadata: { full_name: fullName || '' },
    });

    if (error || !data.user) {
      return res.status(400).json({
        ok: false,
        message: error?.message || 'Failed to create auth user',
      });
    }

    return res.json({ ok: true, userId: data.user.id });
  } catch (err) {
    console.error('Update employee password error:', err);
    return res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Server error updating password',
    });
  }
});

app.post('/api/send-slip-email', async (req, res) => {
  try {
    const { to, employeeName, monthYear, netPay, pdfBase64, fileName } = req.body || {};
    if (!to || !pdfBase64) {
      return res.status(400).json({
        ok: false,
        message: 'Recipient email and PDF attachment are required',
      });
    }

    const transporter = createTransporter();
    if (!transporter) {
      return res.json({
        ok: false,
        skipped: true,
        message: 'SMTP not configured in .env',
      });
    }

    const fromName = process.env.SMTP_FROM_NAME || 'Winso Business HR';
    const fromEmail = process.env.SMTP_USER;
    const safeFileName = fileName || 'Salary_Slip.pdf';

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject: `Salary Slip — ${monthYear || 'Monthly'} (${employeeName || 'Employee'})`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #1e293b; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
          <div style="background: #0f172a; color: #ffffff; padding: 16px 20px;">
            <h2 style="margin: 0; font-size: 16px;">Winso Business Services Pvt. Ltd.</h2>
            <p style="margin: 4px 0 0; font-size: 12px; color: #cbd5e1;">Monthly Salary Slip</p>
          </div>
          <div style="padding: 20px;">
            <p style="margin: 0 0 12px;">Hi <strong>${employeeName || 'Team Member'}</strong>,</p>
            <p style="margin: 0 0 12px;">Please find attached your salary slip for <strong>${monthYear || '-'}</strong>.</p>
            ${netPay ? `<p style="margin: 0 0 14px;">Net Pay: <strong>₹${netPay}</strong></p>` : ''}
            <p style="margin: 0; font-size: 12px; color: #64748b;">Regards,<br/>HR &amp; Payroll — Winso Business Services</p>
          </div>
        </div>
      `,
      text: `Hi ${employeeName || 'Team Member'},\n\nPlease find attached your salary slip for ${monthYear || '-'}.\n\nRegards,\nWinso Business Services`,
      attachments: [
        {
          filename: safeFileName,
          content: Buffer.from(String(pdfBase64), 'base64'),
          contentType: 'application/pdf',
        },
      ],
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error('Send slip email error:', err);
    return res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to send salary slip email',
    });
  }
});

app.listen(PORT, () => {
  console.log(`Winso API server listening on http://localhost:${PORT}`);
});
