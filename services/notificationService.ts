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
    '{{institution}} ALERT: {{student}} ({{rollNo}}) did not arrive at campus gates by {{time}}. Please confirm attendance status.',
  class_absence:
    '{{institution}} CLASS ALERT: {{student}} entered campus gates but missed {{subject}} ({{classroom}} · {{time}}).',
  early_departure:
    '{{institution}} EARLY EXIT: {{student}} exited {{gate}} at {{time}} while scheduled lectures remained.',
  attendance_report:
    '{{institution}} REPORT: {{student}} · Status: {{status}} · Gate Entry: {{arrival}} · Classes Attended: {{attendedCount}} · Last Seen: {{lastSeen}}.',
};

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
    let provider = `${institution?.shortCode || 'CAMPUS'} Portal`;
    let deliveryStatus: 'sent' | 'delivered' | 'failed' = 'sent';

    try {
      const resp = await fetch('/api/notifications/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionId: instId,
          institutionName: institution?.name || 'Campus Portal',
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
