import crypto from 'crypto';
import { complaintsStore, EmailDeliveryInfo, UnifiedComplaintRecord } from './complaintsStore';
import { getDepartmentForCategory } from './departments';

const EVIDENCE_LINK_SECRET =
  process.env.SESSION_SECRET?.trim() ||
  process.env.EVIDENCE_LINK_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

const inFlightSends = new Set<string>();

export type EmailProviderName = 'resend' | 'sendgrid' | 'webhook' | 'none';

export function signEvidenceToken(complaintId: string): string {
  return crypto
    .createHmac('sha256', EVIDENCE_LINK_SECRET)
    .update(`evidence:${complaintId}`, 'utf8')
    .digest('base64url');
}

export function verifyEvidenceToken(complaintId: string, providedToken: string): boolean {
  if (!complaintId || !providedToken) return false;
  const expected = signEvidenceToken(complaintId);
  const a = Buffer.from(providedToken, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function detectConfiguredEmailProvider(): EmailProviderName {
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (process.env.SENDGRID_API_KEY?.trim()) return 'sendgrid';
  if (process.env.EMAIL_WEBHOOK_URL?.trim()) return 'webhook';
  return 'none';
}

function getFromAddress(): string {
  return (
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    'noreply@municguard.local'
  );
}

function buildOfficerEmailContent(record: UnifiedComplaintRecord, baseUrl: string) {
  const dept = getDepartmentForCategory(record.category, record.mode);
  const recipient = dept.email;
  const mapsUrl =
    typeof record.latitude === 'number' && typeof record.longitude === 'number'
      ? `https://www.google.com/maps?q=${record.latitude},${record.longitude}`
      : 'Not available';
  const evidenceUrl = record.image
    ? `${baseUrl.replace(/\/$/, '')}/api/complaints/${encodeURIComponent(record.id)}/evidence?sig=${encodeURIComponent(signEvidenceToken(record.id))}`
    : 'No image attached';
  const submittedIso = new Date(record.registeredAt).toISOString();

  const subject = `[Munic Guard] New ${record.mode || 'Complaint'}: ${record.category} — Ref #${record.id}`;

  const text = [
    `To: ${dept.designation} (${dept.name})`,
    `Reference ID: ${record.id}`,
    `Section: ${record.mode || 'City Repair'}`,
    `Category: ${record.category}`,
    `Urgency: ${record.urgencyLevel || 'Medium'}`,
    `Submitted At: ${submittedIso}`,
    `Reporter: ${record.citizenName || 'Citizen'} (${record.citizenPhone || 'Not provided'})`,
    '',
    `Description:`,
    record.description || 'No additional description provided.',
    '',
    `Location: ${record.location || 'Not provided'}`,
    `GPS Coordinates: ${typeof record.latitude === 'number' && typeof record.longitude === 'number' ? `${record.latitude}, ${record.longitude}` : 'Not provided'}`,
    `Map Link: ${mapsUrl}`,
    `Image Access Link: ${evidenceUrl}`,
    '',
    record.aiAnalysis ? `Inspection Summary: ${record.aiAnalysis}` : '',
    '',
    `Please review and initiate action as per municipal service guidelines.`
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  const escapeHtml = (val: string) =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;color:#0f172a;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#1e293b;color:#ffffff;padding:18px 24px;">
        <h2 style="margin:0;font-size:18px;">Munic Guard — New Complaint Assigned</h2>
        <p style="margin:4px 0 0;font-size:13px;color:#cbd5e1;">Reference #${escapeHtml(record.id)} &bull; ${escapeHtml(dept.name)}</p>
      </div>
      <div style="padding:20px 24px;font-size:14px;line-height:1.5;">
        <p style="margin:0 0 12px;"><strong>To:</strong> ${escapeHtml(dept.designation)}</p>
        <table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:13px;">
          <tr><td style="padding:6px 0;color:#64748b;width:140px;">Section</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(record.mode || 'City Repair')}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Category</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(record.category)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Urgency</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(record.urgencyLevel || 'Medium')}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Submitted At</td><td style="padding:6px 0;">${escapeHtml(submittedIso)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Reporter</td><td style="padding:6px 0;">${escapeHtml(record.citizenName || 'Citizen')} (${escapeHtml(record.citizenPhone || 'Not provided')})</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Location</td><td style="padding:6px 0;">${escapeHtml(record.location || 'Not provided')}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Map Link</td><td style="padding:6px 0;">${mapsUrl !== 'Not available' ? `<a href="${escapeHtml(mapsUrl)}">Open in Google Maps</a>` : 'Not available'}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Image Evidence</td><td style="padding:6px 0;">${record.image ? `<a href="${escapeHtml(evidenceUrl)}">View Uploaded Image</a>` : 'No image attached'}</td></tr>
        </table>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 14px;margin-bottom:12px;">
          <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:4px;">Description</div>
          <div>${escapeHtml(record.description || 'No additional description provided.')}</div>
        </div>
        ${record.aiAnalysis ? `<p style="font-size:13px;color:#475569;"><strong>Inspection Summary:</strong> ${escapeHtml(record.aiAnalysis)}</p>` : ''}
      </div>
    </div>
  `;

  return { recipient, dept, subject, text, html, evidenceUrl, mapsUrl };
}

interface ProviderSendResult {
  ok: boolean;
  retryable: boolean;
  messageId?: string;
  error?: string;
}

async function sendViaResend(
  to: string,
  subject: string,
  text: string,
  html: string,
  idempotencyKey: string
): Promise<ProviderSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { ok: false, retryable: false, error: 'RESEND_API_KEY not configured' };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey
    },
    body: JSON.stringify({
      from: getFromAddress(),
      to: [to],
      subject,
      text,
      html
    }),
    signal: AbortSignal.timeout(8000)
  });

  const data: any = await res.json().catch(() => ({}));
  if (res.ok && data?.id) {
    return { ok: true, retryable: false, messageId: String(data.id) };
  }
  const retryable = res.status === 429 || res.status >= 500;
  return {
    ok: false,
    retryable,
    error: data?.message || data?.error || `Resend returned HTTP ${res.status}`
  };
}

async function sendViaSendGrid(
  to: string,
  subject: string,
  text: string,
  html: string
): Promise<ProviderSendResult> {
  const apiKey = process.env.SENDGRID_API_KEY?.trim();
  if (!apiKey) return { ok: false, retryable: false, error: 'SENDGRID_API_KEY not configured' };

  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: { email: getFromAddress(), name: 'Munic Guard Dispatch' },
      subject,
      content: [
        { type: 'text/plain', value: text },
        { type: 'text/html', value: html }
      ]
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (res.status >= 200 && res.status < 300) {
    const msgId = res.headers.get('x-message-id') || `sendgrid_${Date.now()}`;
    return { ok: true, retryable: false, messageId: msgId };
  }

  const errText = await res.text().catch(() => '');
  const retryable = res.status === 429 || res.status >= 500;
  return {
    ok: false,
    retryable,
    error: errText.slice(0, 200) || `SendGrid returned HTTP ${res.status}`
  };
}

async function sendViaWebhook(
  to: string,
  subject: string,
  text: string,
  html: string,
  record: UnifiedComplaintRecord,
  evidenceUrl: string,
  idempotencyKey: string
): Promise<ProviderSendResult> {
  const url = process.env.EMAIL_WEBHOOK_URL?.trim();
  if (!url) return { ok: false, retryable: false, error: 'EMAIL_WEBHOOK_URL not configured' };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey
  };
  const secret = process.env.EMAIL_WEBHOOK_SECRET?.trim();
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      idempotencyKey,
      complaintId: record.id,
      to,
      from: getFromAddress(),
      subject,
      text,
      html,
      evidenceUrl
    }),
    signal: AbortSignal.timeout(8000)
  });

  if (res.ok) {
    const data: any = await res.json().catch(() => ({}));
    return { ok: true, retryable: false, messageId: String(data?.id || data?.messageId || `webhook_${Date.now()}`) };
  }
  const retryable = res.status === 429 || res.status >= 500;
  return { ok: false, retryable, error: `Email webhook returned HTTP ${res.status}` };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Sends officer notification email immediately after verified, non-duplicate complaint creation.
 * - Idempotent: never sends duplicate emails if already marked 'sent' or currently in flight.
 * - Bounded retry (max 3 attempts total for transient failures only).
 * - Never claims 'sent' unless the email provider confirms 2xx acceptance.
 */
export async function sendOfficerNotification(
  record: UnifiedComplaintRecord,
  baseUrl: string
): Promise<EmailDeliveryInfo> {
  const emailContent = buildOfficerEmailContent(record, baseUrl);
  const existingAttempts = record.emailDeliveryAttempts || 0;

  // Already confirmed delivered — never send a duplicate notification
  if (record.emailDeliveryStatus === 'sent' && record.emailMessageId) {
    return {
      status: 'sent',
      recipient: record.officerEmail || emailContent.recipient,
      provider: record.emailProvider,
      attempts: existingAttempts,
      messageId: record.emailMessageId,
      sentAt: record.emailSentAt,
      updatedAt: record.emailUpdatedAt || Date.now()
    };
  }

  // Prevent concurrent duplicate sends for the exact same complaint ID
  if (inFlightSends.has(record.id)) {
    return {
      status: 'pending',
      recipient: emailContent.recipient,
      attempts: existingAttempts,
      updatedAt: Date.now()
    };
  }

  const provider = detectConfiguredEmailProvider();
  if (provider === 'none') {
    const info: EmailDeliveryInfo = {
      status: 'not_configured',
      recipient: emailContent.recipient,
      provider: 'none',
      attempts: existingAttempts,
      error: 'No server email provider is configured (set RESEND_API_KEY, SENDGRID_API_KEY, or EMAIL_WEBHOOK_URL).',
      updatedAt: Date.now()
    };
    await complaintsStore.updateEmailDelivery(record.id, info);
    console.warn(`[EmailNotifier] Provider not configured for complaint #${record.id} (recipient: ${emailContent.recipient}).`);
    return info;
  }

  inFlightSends.add(record.id);
  const MAX_ATTEMPTS = 3;
  const idempotencyKey = `munic-guard-email-${record.id}`;
  let attempts = existingAttempts;
  let lastError = '';

  try {
    for (let tryIdx = 1; tryIdx <= MAX_ATTEMPTS; tryIdx++) {
      attempts += 1;
      let result: ProviderSendResult;

      try {
        if (provider === 'resend') {
          result = await sendViaResend(
            emailContent.recipient,
            emailContent.subject,
            emailContent.text,
            emailContent.html,
            idempotencyKey
          );
        } else if (provider === 'sendgrid') {
          result = await sendViaSendGrid(
            emailContent.recipient,
            emailContent.subject,
            emailContent.text,
            emailContent.html
          );
        } else {
          result = await sendViaWebhook(
            emailContent.recipient,
            emailContent.subject,
            emailContent.text,
            emailContent.html,
            record,
            emailContent.evidenceUrl,
            idempotencyKey
          );
        }
      } catch (err: any) {
        result = {
          ok: false,
          retryable: true,
          error: err?.message || 'Network error while contacting email provider'
        };
      }

      if (result.ok) {
        const now = Date.now();
        const info: EmailDeliveryInfo = {
          status: 'sent',
          recipient: emailContent.recipient,
          provider,
          attempts,
          messageId: result.messageId,
          sentAt: now,
          updatedAt: now
        };
        await complaintsStore.updateEmailDelivery(record.id, info);
        console.log(`[EmailNotifier] Sent notification for #${record.id} to ${emailContent.recipient} via ${provider} (id=${result.messageId}).`);
        return info;
      }

      lastError = result.error || 'Unknown email provider error';
      console.warn(`[EmailNotifier] Attempt ${tryIdx}/${MAX_ATTEMPTS} failed for #${record.id} via ${provider}: ${lastError}`);

      if (!result.retryable || tryIdx === MAX_ATTEMPTS) {
        break;
      }
      await sleep(300 * Math.pow(2, tryIdx - 1));
    }

    const failedInfo: EmailDeliveryInfo = {
      status: 'failed',
      recipient: emailContent.recipient,
      provider,
      attempts,
      error: lastError,
      updatedAt: Date.now()
    };
    await complaintsStore.updateEmailDelivery(record.id, failedInfo);
    return failedInfo;
  } finally {
    inFlightSends.delete(record.id);
  }
}
