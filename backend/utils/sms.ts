import config from "../config";
import logger from "./logger";

// ---------------------------------------------------------------------------
// Core send function
// ---------------------------------------------------------------------------

/**
 * Send an SMS via the Twilio REST API.
 * Silently skips (with a warning log) when TWILIO_* env vars are not set,
 * so the app works in dev without credentials.
 */
export async function sendSms(to: string, body: string): Promise<void> {
  if (
    !config.twilioAccountSid ||
    !config.twilioAuthToken ||
    !config.twilioFromNumber
  ) {
    logger.warn("Twilio not configured — SMS not sent to %s", to);
    return;
  }

  // E.164 numbers only. Strip anything that isn't digits or leading +.
  const normalised = to.startsWith("+") ? to : `+${to.replace(/\D/g, "")}`;
  if (normalised.replace(/\D/g, "").length < 7) {
    logger.warn("SMS skipped — invalid phone number: %s", to);
    return;
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${config.twilioAccountSid}/Messages.json`;
  const credentials = Buffer.from(
    `${config.twilioAccountSid}:${config.twilioAuthToken}`,
  ).toString("base64");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      To: normalised,
      From: config.twilioFromNumber,
      Body: body,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    logger.error("Twilio SMS failed (%s) to %s: %s", res.status, to, errText);
    return;
  }

  logger.info("SMS sent to %s", normalised);
}

// ---------------------------------------------------------------------------
// Message templates
// ---------------------------------------------------------------------------

export function leaveDecisionSms(
  userName: string,
  decision: "approved" | "rejected",
  startDate: string,
  endDate: string,
): string {
  const verb = decision === "approved" ? "approved ✅" : "rejected ❌";
  return `EduFlow Pro: Hi ${userName}, your leave request (${startDate} – ${endDate}) has been ${verb}.`;
}

export function invoicePaidSms(invoiceNumber: string, amount: number): string {
  return `EduFlow Pro: Invoice #${invoiceNumber} for $${amount.toFixed(2)} has been marked as paid. Thank you!`;
}

export function invoiceOverdueSms(
  invoiceNumber: string,
  amount: number,
  dueDate: string,
): string {
  return `EduFlow Pro: Invoice #${invoiceNumber} ($${amount.toFixed(2)}) was due on ${dueDate} and is now overdue. Please settle at your earliest convenience.`;
}

export function absenceSms(studentName: string, date: string): string {
  return `EduFlow Pro: ${studentName} was marked absent on ${date}. Please contact the school if this is unexpected.`;
}

export function lateSms(studentName: string, date: string): string {
  return `EduFlow Pro: ${studentName} arrived late on ${date}. Contact the school for more information.`;
}
