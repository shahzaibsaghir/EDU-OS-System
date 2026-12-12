import {
  AttendanceAlertType,
  AutomatedNotification,
  InstituteSettings,
  Institution,
  NotificationChannel,
  User,
} from '../types';

export const DEFAULT_WHATSAPP_TEMPLATES = {
  absence:
    '[EduOS · {{institution}}] ALERT: {{student}} ({{rollNo}}) did not arrive at campus gates by {{time}}. Please confirm attendance status.',
  class_absence:
    '[EduOS · {{institution}}] CLASS ALERT: {{student}} entered campus gates but missed {{subject}} ({{classroom}} · {{time}}).',
  early_departure:
    '[EduOS · {{institution}}] EARLY EXIT: {{student}} exited {{gate}} at {{time}} while scheduled lectures remained.',
  attendance_report:
    '[EduOS · {{institution}}] DAILY REPORT: {{student}} · Status: {{status}} · Gate Entry: {{arrival}} · Classes Attended: {{attendedCount}} · Last Seen: {{lastSeen}}.',
};

export const DEFAULT_EMAIL_TEMPLATES: Record<
  'absence' | 'class_absence' | 'early_departure' | 'attendance_report' | 'general',
  { subject: string; preheader: string }
> = {
  absence: {
    subject: 'EduOS Campus Alert: Arrival Pending for {{student}}',
    preheader: 'Campus gate arrival notice from {{institution}} powered by EduOS.',
  },
  class_absence: {
    subject: 'EduOS Class Attendance Notice: {{student}} — {{subject}}',
    preheader: 'Classroom attendance mismatch recorded at {{institution}}.',
  },
  early_departure: {
    subject: 'EduOS Gate Exit Alert: Early Departure for {{student}}',
    preheader: 'Campus exit verified at {{gate}} for {{student}}.',
  },
  attendance_report: {
    subject: 'EduOS Daily Attendance Intelligence Report — {{student}}',
    preheader: 'Verified campus gate, subject attendance, and academic activity summary.',
  },
  general: {
    subject: 'EduOS Official Notice from {{institution}}',
    preheader: 'Important institutional communication via EduOS — AI-Powered Education OS.',
  },
};

export function buildBrandedEmailHtml(params: {
  institutionName: string;
  subject: string;
  recipientName: string;
  messageBody: string;
  logoUrl?: string;
}): string {
  const {
    institutionName,
    subject,
    recipientName,
    messageBody,
    logoUrl = '/assets/aistudio/image_5821b7d4.png',
  } = params;
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:24px;background:#F4F7FA;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#0B2239;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0B2239;padding:20px 24px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:middle;">
              <img src="${esc(logoUrl)}" alt="EduOS — AI-Powered Education OS" width="44" height="44" style="display:inline-block;background:#FFFFFF;border-radius:10px;padding:3px;vertical-align:middle;" />
              <span style="display:inline-block;vertical-align:middle;margin-left:12px;">
                <span style="display:block;font-size:18px;font-weight:800;color:#FFFFFF;line-height:1.1;">EduOS</span>
                <span style="display:block;font-size:11px;font-weight:600;color:#2DD4BF;margin-top:2px;">AI-Powered Education OS</span>
              </span>
            </td>
            <td style="text-align:right;vertical-align:middle;font-size:12px;color:#CBD5E1;font-weight:600;">
              ${esc(institutionName)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="height:4px;background:#0D9488;"></td>
    </tr>
    <tr>
      <td style="padding:28px 24px;">
        <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;color:#0D9488;">Official Notification</p>
        <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:800;color:#0B2239;">${esc(subject)}</h1>
        <p style="margin:0 0 12px 0;font-size:14px;color:#334155;">Dear ${esc(recipientName)},</p>
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:16px;font-size:14px;line-height:1.6;color:#0B2239;">
          ${esc(messageBody)}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
        Sent via <strong style="color:#0B2239;">EduOS — AI-Powered Education OS</strong> · ${esc(institutionName)}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const getEnabledChannels = (settings?: InstituteSettings): NotificationChannel[] => {
  const toggles = settings?.notificationChannels || {
    inApp: true,
    email: true,
    sms: false,
    whatsapp: true,
  };
  const channels: NotificationChannel[] = [];
  if (toggles.inApp) channels.push('in_app');
  if (toggles.email) channels.push('email');
  if (toggles.sms) channels.push('sms');
  if (toggles.whatsapp) channels.push('whatsapp');
  return channels.length > 0 ? channels : ['in_app'];
};

export const renderAlertTemplate = (
  template: string,
  vars: Record<string, string | number>
): string => {
  let out = template;
  Object.entries(vars).forEach(([k, v]) => {
    out = out.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v));
  });
  return out;
};

export async function dispatchMultiChannelAlert(params: {
  institution?: Institution;
  settings: InstituteSettings;
  student: User;
  alertType: AttendanceAlertType;
  message: string;
}): Promise<AutomatedNotification[]> {
  const { institution, settings, student, alertType, message } = params;
  const instId = institution?.id || settings.institutionId || 'orasoft';
  const channels = getEnabledChannels(settings);
  const recipientPhone = student.parentPhone || student.emergencyContact || student.phone || 'N/A';
  const recipientEmail = student.parentEmail || student.email || 'N/A';
  const nowIso = new Date().toISOString();

  const records: AutomatedNotification[] = [];

  for (const ch of channels) {
    let provider = `EduOS · ${institution?.shortCode || 'CAMPUS'} Portal`;
    let deliveryStatus: 'sent' | 'delivered' | 'failed' = 'sent';

    try {
      const resp = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionId: instId,
          institutionName: institution?.name || 'EduOS Campus Portal',
          recipientPhone,
          recipientEmail,
          channel: ch,
          alertType,
          message,
          whatsappConfig: ch === 'whatsapp' ? settings.whatsappConfig : undefined,
        }),
      });
      if (resp.ok) {
        const json = await resp.json();
        provider = json.provider || provider;
        deliveryStatus = json.status || 'sent';
      }
    } catch {
      // Non-blocking fallback so offline/local state always logs alert
    }

    records.push({
      id: `notif-${instId}-${ch}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      institutionId: instId,
      userId: student.id,
      studentName: student.name,
      recipientPhone,
      recipientEmail,
      channel: ch,
      alertType,
      deliveryProvider: provider,
      message,
      timestamp: nowIso,
      status: deliveryStatus,
    });
  }

  return records;
}
