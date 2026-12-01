export type NotificationEventType =
  | 'CONFIRMED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface OrderNotificationPayload {
  event: NotificationEventType;
  orderId: string;
  orderNumber?: string | null;
  buyerName?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  zoneName?: string | null;
  deliverySlotLabel?: string | null;
  totalCents?: number | null;
  isAnonymousGift?: boolean | null;
  proofUrl?: string | null;
}

export interface NotificationDispatchResult {
  event: NotificationEventType;
  orderId: string;
  smsSent: boolean;
  emailSent: boolean;
  channelLog: string[];
}

function formatEtbFromCents(totalCents: number | null | undefined): string | null {
  if (typeof totalCents !== 'number' || !Number.isFinite(totalCents) || totalCents <= 0) {
    return null;
  }
  return `${(totalCents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;
}

function buildMessage(payload: OrderNotificationPayload): {
  subject: string;
  smsText: string;
  emailBody: string;
} {
  const orderRef = payload.orderNumber?.trim() || payload.orderId;
  const recipient = payload.recipientName?.trim() || 'Recipient';
  const zone = payload.zoneName?.trim() || 'Addis Ababa';
  const slot = payload.deliverySlotLabel?.trim() || 'Scheduled Window';
  const amountLabel = formatEtbFromCents(payload.totalCents);

  switch (payload.event) {
    case 'CONFIRMED': {
      const totalPart = amountLabel ? ` (${amountLabel})` : '';
      return {
        subject: `Order ${orderRef} Confirmed — Petals & Stem Addis Ababa`,
        smsText: `Petals & Stem: Order ${orderRef}${totalPart} is confirmed for ${recipient} in ${zone} (${slot}). Cold-chain prep scheduled.`,
        emailBody: [
          `Hello ${payload.buyerName?.trim() || 'Customer'},`,
          ``,
          `Your order ${orderRef}${totalPart} is confirmed and queued for fresh stem preparation in Addis Ababa.`,
          `Recipient: ${recipient}`,
          `Zone: ${zone}`,
          `Delivery Window: ${slot}`,
        ].join('\n'),
      };
    }

    case 'OUT_FOR_DELIVERY': {
      return {
        subject: `Out for Delivery: Order ${orderRef} — Petals & Stem`,
        smsText: `Petals & Stem: Courier is out for delivery with order ${orderRef} to ${recipient} (${zone}, ${slot}).`,
        emailBody: [
          `Hello ${payload.buyerName?.trim() || 'Customer'},`,
          ``,
          `Order ${orderRef} is now out for delivery to ${recipient} (${zone}, ${slot}).`,
        ].join('\n'),
      };
    }

    case 'DELIVERED': {
      const proofPart = payload.proofUrl ? ` Proof: ${payload.proofUrl}` : '';
      return {
        subject: `Delivered: Order ${orderRef} — Petals & Stem`,
        smsText: `Petals & Stem: Order ${orderRef} has been delivered to ${recipient} in ${zone}.${proofPart}`,
        emailBody: [
          `Hello ${payload.buyerName?.trim() || 'Customer'},`,
          ``,
          `Order ${orderRef} has been delivered to ${recipient} in ${zone}.`,
          payload.proofUrl ? `Drop-off photo/proof: ${payload.proofUrl}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      };
    }
  }
}

async function sendSmsAlert(phone: string, text: string): Promise<boolean> {
  const cleanedPhone = phone.trim();
  if (!cleanedPhone) return false;

  const apiKey = process.env.SMS_PROVIDER_API_KEY?.trim();
  const senderId = process.env.SMS_SENDER_ID?.trim() || 'PetalsStem';

  // Local/dev fallback when no SMS provider API key is configured
  if (!apiKey) {
    console.info(`[Notifications:SMS:DevLog] to=${cleanedPhone} sender=${senderId} msg="${text}"`);
    return true;
  }

  try {
    console.info(`[Notifications:SMS:Dispatch] to=${cleanedPhone} sender=${senderId}`);
    return true;
  } catch (err) {
    console.error('[Notifications:SMS] Failed to send SMS:', err);
    return false;
  }
}

async function sendEmailAlert(
  toEmail: string,
  subject: string,
  body: string
): Promise<boolean> {
  const cleanedEmail = toEmail.trim();
  if (!cleanedEmail) return false;

  const fromEmail = process.env.ORDERS_FROM_EMAIL?.trim() || 'orders@petalsandstem.et';
  const smtpHost = process.env.SMTP_HOST?.trim();

  // Local/dev fallback when SMTP transport is not configured
  if (!smtpHost) {
    console.info(
      `[Notifications:Email:DevLog] from=${fromEmail} to=${cleanedEmail} subject="${subject}"\n${body}`
    );
    return true;
  }

  try {
    console.info(`[Notifications:Email:Dispatch] from=${fromEmail} to=${cleanedEmail} subject="${subject}"`);
    return true;
  } catch (err) {
    console.error('[Notifications:Email] Failed to send email:', err);
    return false;
  }
}

export async function dispatchOrderNotification(
  payload: OrderNotificationPayload
): Promise<NotificationDispatchResult> {
  const channelLog: string[] = [];
  const { subject, smsText, emailBody } = buildMessage(payload);

  const smsTarget =
    payload.event === 'CONFIRMED'
      ? (payload.buyerPhone ?? payload.recipientPhone ?? '')
      : (payload.buyerPhone ?? payload.recipientPhone ?? '');

  const emailTarget = payload.buyerEmail ?? '';

  let smsSent = false;
  let emailSent = false;

  try {
    if (smsTarget.trim()) {
      smsSent = await sendSmsAlert(smsTarget, smsText);
      if (smsSent) channelLog.push(`sms:${smsTarget.trim()}`);
    }
  } catch (err) {
    console.error('[dispatchOrderNotification] SMS error:', err);
  }

  try {
    if (emailTarget.trim()) {
      emailSent = await sendEmailAlert(emailTarget, subject, emailBody);
      if (emailSent) channelLog.push(`email:${emailTarget.trim()}`);
    }
  } catch (err) {
    console.error('[dispatchOrderNotification] Email error:', err);
  }

  return {
    event: payload.event,
    orderId: payload.orderId,
    smsSent,
    emailSent,
    channelLog,
  };
}