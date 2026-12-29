import { sql } from "./db";
import { formatUkDate } from "./calendar";
import type { HolidayRequest, SessionUser } from "./types";

const DEFAULT_FROM = "AquAid Holidays <onboarding@resend.dev>";
const DEFAULT_APP_URL = "https://aquaid-holiday-app.vercel.app";

export type OutboundEmail = {
  to: string[];
  subject: string;
  text: string;
  html: string;
};

function emailFrom(): string {
  return process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

function appUrl(): string {
  return (process.env.APP_URL?.trim() || DEFAULT_APP_URL).replace(/\/$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function dateRangeLabel(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatUkDate(startDate);
  return `${formatUkDate(startDate)} – ${formatUkDate(endDate)}`;
}

export function holidayRequestEmail(request: HolidayRequest, staff: SessionUser): OutboundEmail {
  const range = dateRangeLabel(request.startDate, request.endDate);
  const reviewUrl = `${appUrl()}/approvals`;
  const notes = request.note?.trim() || "";
  const branchName = request.branchName || staff.branchName;
  const leaveType = request.leaveTypeName || "Annual leave";
  const subject = `${leaveType} request: ${staff.name} (${request.startDate} – ${request.endDate})`;
  const text = [
    `A new leave request needs review.`,
    ``,
    `Branch: ${branchName}`,
    `Staff: ${staff.name}`,
    `Department: ${staff.departmentName}`,
    `Leave type: ${leaveType}`,
    `Dates: ${range}`,
    `Working days: ${request.workingDays}`,
    notes ? `Notes: ${notes}` : null,
    ``,
    `Review and approve: ${reviewUrl}`,
  ]
    .filter((line) => line != null)
    .join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;color:#163044;line-height:1.5;max-width:560px">
      <p style="margin:0 0 12px">A new leave request needs review.</p>
      <table style="border-collapse:collapse;width:100%">
        <tr><td style="padding:4px 0;color:#64748b">Branch</td><td style="padding:4px 0">${escapeHtml(branchName)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Staff</td><td style="padding:4px 0">${escapeHtml(staff.name)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Department</td><td style="padding:4px 0">${escapeHtml(staff.departmentName)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Leave type</td><td style="padding:4px 0">${escapeHtml(leaveType)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Dates</td><td style="padding:4px 0">${escapeHtml(range)}</td></tr>
        <tr><td style="padding:4px 0;color:#64748b">Working days</td><td style="padding:4px 0">${escapeHtml(String(request.workingDays))}</td></tr>
        ${notes ? `<tr><td style="padding:4px 0;color:#64748b">Notes</td><td style="padding:4px 0">${escapeHtml(notes)}</td></tr>` : ""}
      </table>
      <p style="margin:20px 0 0">
        <a href="${escapeHtml(reviewUrl)}" style="display:inline-block;background:#0e7490;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:10px;font-weight:700">
          Review and approve
        </a>
      </p>
    </div>
  `.trim();

  return { to: [], subject, text, html };
}

async function sendWithResend(message: OutboundEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Resend returned ${response.status}${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
}

async function sendWithSmtp(message: OutboundEmail): Promise<void> {
  const nodemailer = await import("nodemailer");
  const port = Number(process.env.SMTP_PORT?.trim() || "587");
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number.isFinite(port) ? port : 587,
    secure: port === 465,
    auth:
      process.env.SMTP_USER || process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  });
  await transporter.sendMail({
    from: emailFrom(),
    to: message.to.join(", "),
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

export async function sendEmail(message: OutboundEmail): Promise<void> {
  if (message.to.length === 0) return;
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(process.env.SMTP_HOST?.trim());
  if (!hasResend && !hasSmtp) {
    console.log("email: skipped holiday notification (RESEND_API_KEY and SMTP_HOST are not set)");
    return;
  }
  if (hasResend) {
    try {
      await sendWithResend(message);
      return;
    } catch (error) {
      if (!hasSmtp) throw error;
      console.log("email: Resend failed, trying SMTP fallback");
    }
  }
  await sendWithSmtp(message);
}

export async function notifyBranchManagersOfHolidayRequest(
  staff: SessionUser,
  request: HolidayRequest,
): Promise<void> {
  try {
    const managers = await sql<{ email: string }>(
      `select email from users
       where branch_id = $1 and role = 'manager' and active = true
       order by name`,
      [staff.branchId],
    );
    const recipients = managers.map((row) => row.email).filter(Boolean);
    if (recipients.length === 0) {
      console.log(`email: no managers to notify for branch ${staff.branchId}`);
      return;
    }
    const message = holidayRequestEmail(request, staff);
    message.to = recipients;
    await sendEmail(message);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";
    console.log(`email: holiday notification failed (${detail})`);
  }
}
