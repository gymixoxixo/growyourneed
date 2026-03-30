import nodemailer from "nodemailer";
import config from "../config";
import logger from "./logger";
import { emailQueue } from "../queues";

const transporter = nodemailer.createTransport({
  host: config.smtpHost,
  port: config.smtpPort,
  secure: config.smtpPort === 465,
  auth: config.smtpUser
    ? { user: config.smtpUser, pass: config.smtpPass }
    : undefined,
});

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail(options: EmailOptions): Promise<void> {
  if (!config.smtpHost) {
    logger.warn(
      "SMTP not configured — email skipped (queue simulated): %s → %s",
      options.subject,
      options.to,
    );
    return;
  }

  // Push to queue instead of sending synchronously
  await emailQueue.add("sendEmail", options, {
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  });
  logger.info("Email queued: %s → %s", options.subject, options.to);
}

// ---------------------------------------------------------------------------
// Worker Implementation (Internal)
// ---------------------------------------------------------------------------

export async function _sendEmailNow(options: EmailOptions): Promise<void> {
  if (!config.smtpHost) {
    logger.warn(
      "SMTP not configured — email not sent: %s → %s",
      options.subject,
      options.to,
    );
    return;
  }

  await transporter.sendMail({
    from: config.fromEmail,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });

  logger.info("Email sent: %s → %s", options.subject, options.to);
}

// ---------------------------------------------------------------------------
// Shared layout wrapper
// ---------------------------------------------------------------------------

function emailLayout(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#F4F5F7;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F4F5F7;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <!-- Header -->
        <tr>
          <td style="background:#4F46E5;padding:24px 32px;">
            <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.3px;">EduFlow Pro</span>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            ${body}
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="padding:16px 32px 24px;border-top:1px solid #E5E7EB;">
            <p style="margin:0;font-size:12px;color:#9CA3AF;">
              This email was sent by EduFlow Pro. If you have questions, contact your school administrator.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function primaryButton(text: string, url: string): string {
  return `<a href="${url}" style="display:inline-block;padding:12px 28px;background:#4F46E5;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:15px;margin:20px 0;">${text}</a>`;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function passwordResetEmail(resetUrl: string): string {
  return emailLayout(
    "Password Reset",
    `
    <h2 style="margin:0 0 12px;color:#111827;font-size:22px;">Reset Your Password</h2>
    <p style="color:#374151;line-height:1.6;">You requested a password reset for your EduFlow Pro account. Click the button below to set a new password. <strong>This link expires in 1 hour.</strong></p>
    ${primaryButton("Reset Password", resetUrl)}
    <p style="color:#6B7280;font-size:13px;margin-top:16px;">If you didn't request this, you can safely ignore this email. Your password will not change.</p>
  `,
  );
}

export function welcomeEmail(name: string, loginUrl: string): string {
  return emailLayout(
    "Welcome to EduFlow Pro",
    `
    <h2 style="margin:0 0 12px;color:#111827;font-size:22px;">Welcome, ${name}!</h2>
    <p style="color:#374151;line-height:1.6;">Your EduFlow Pro account has been created. You can now log in and access the school management platform.</p>
    ${primaryButton("Log In Now", loginUrl)}
    <p style="color:#6B7280;font-size:13px;margin-top:16px;">If you have questions, reach out to your school administrator.</p>
  `,
  );
}

export function invitationEmail(
  inviterName: string,
  schoolName: string,
  role: string,
  acceptUrl: string,
): string {
  return emailLayout(
    `You've been invited to ${schoolName}`,
    `
    <h2 style="margin:0 0 12px;color:#111827;font-size:22px;">You're Invited</h2>
    <p style="color:#374151;line-height:1.6;"><strong>${inviterName}</strong> has invited you to join <strong>${schoolName}</strong> on EduFlow Pro as a <strong>${role}</strong>.</p>
    ${primaryButton("Accept Invitation", acceptUrl)}
    <p style="color:#6B7280;font-size:13px;margin-top:16px;">This invitation expires in 7 days. If you weren't expecting this, you can ignore it.</p>
  `,
  );
}

export function announcementEmail(
  title: string,
  body: string,
  schoolName: string,
): string {
  return emailLayout(
    `Announcement: ${title}`,
    `
    <h2 style="margin:0 0 4px;color:#111827;font-size:22px;">${title}</h2>
    <p style="margin:0 0 20px;color:#6B7280;font-size:13px;">${schoolName}</p>
    <div style="color:#374151;line-height:1.7;white-space:pre-wrap;">${body}</div>
  `,
  );
}

export function leaveDecisionEmail(
  staffName: string,
  decision: "approved" | "rejected",
  startDate: string,
  endDate: string,
  comments: string,
): string {
  const color = decision === "approved" ? "#059669" : "#DC2626";
  const label = decision === "approved" ? "Approved ✓" : "Rejected ✗";
  return emailLayout(
    `Leave Request ${label}`,
    `
    <h2 style="margin:0 0 12px;color:#111827;font-size:22px;">Leave Request ${label}</h2>
    <p style="color:#374151;line-height:1.6;">Hi <strong>${staffName}</strong>, your leave request has been reviewed.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr>
        <td style="padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:13px;color:#6B7280;width:40%;">Period</td>
        <td style="padding:10px 12px;border:1px solid #E5E7EB;font-size:14px;color:#111827;">${startDate} — ${endDate}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:13px;color:#6B7280;">Decision</td>
        <td style="padding:10px 12px;border:1px solid #E5E7EB;font-size:14px;font-weight:700;color:${color};">${label}</td>
      </tr>
      ${
        comments
          ? `<tr>
        <td style="padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:13px;color:#6B7280;">Comments</td>
        <td style="padding:10px 12px;border:1px solid #E5E7EB;font-size:14px;color:#374151;">${comments}</td>
      </tr>`
          : ""
      }
    </table>
  `,
  );
}

export function invoiceEmail(
  recipientName: string,
  invoiceNumber: string,
  amount: number,
  currency: string,
  dueDate: string,
  paymentUrl: string,
): string {
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
  return emailLayout(
    `Invoice ${invoiceNumber}`,
    `
    <h2 style="margin:0 0 12px;color:#111827;font-size:22px;">Invoice ${invoiceNumber}</h2>
    <p style="color:#374151;line-height:1.6;">Hi <strong>${recipientName}</strong>, a new invoice has been issued for your account.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr>
        <td style="padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:13px;color:#6B7280;width:40%;">Amount Due</td>
        <td style="padding:10px 12px;border:1px solid #E5E7EB;font-size:18px;font-weight:700;color:#111827;">${formatted}</td>
      </tr>
      <tr>
        <td style="padding:10px 12px;background:#F9FAFB;border:1px solid #E5E7EB;font-size:13px;color:#6B7280;">Due Date</td>
        <td style="padding:10px 12px;border:1px solid #E5E7EB;font-size:14px;color:#DC2626;font-weight:600;">${dueDate}</td>
      </tr>
    </table>
    ${primaryButton("View & Pay Invoice", paymentUrl)}
  `,
  );
}
