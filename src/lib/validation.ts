export type HandoffRule =
  | 'HAND_TO_RECIPIENT'
  | 'LEAVE_AT_DOOR'
  | 'CALL_ON_ARRIVAL';

export interface CheckoutFormInput {
  senderName: string;
  senderEmail?: string;
  senderPhone?: string;
  isAnonymous: boolean;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  landmark?: string;
  handoffRule: HandoffRule;
  giftMessage: string;
  substitutionConsent: boolean;
  zoneId?: string;
  slotId?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput | 'cart', string>>;
}

const ETHIOPIAN_PHONE_REGEX = /^(?:\+251|0)?[79]\d{8}$/;

export function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+251')) return cleaned;
  if (cleaned.startsWith('251')) return `+${cleaned}`;
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `+251${cleaned.slice(1)}`;
  }
  return cleaned;
}

export function validateCheckoutForm(
  input: CheckoutFormInput,
  hasCartItems: boolean
): ValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput | 'cart', string>> = {};

  if (!hasCartItems) {
    errors.cart = 'Select at least one bouquet arrangement before checking out.';
  }

  if (!input.isAnonymous && input.senderName.trim().length < 2) {
    errors.senderName = 'Enter your name or choose to send anonymously.';
  }

  if (input.senderEmail && input.senderEmail.trim().length > 0) {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.senderEmail.trim());
    if (!emailOk) {
      errors.senderEmail = 'Enter a valid email address for your receipt.';
    }
  }

  if (input.recipientName.trim().length < 2) {
    errors.recipientName = 'Recipient name is required.';
  }

  const normalizedRecipientPhone = normalizePhone(input.recipientPhone);
  if (!ETHIOPIAN_PHONE_REGEX.test(normalizedRecipientPhone)) {
    errors.recipientPhone =
      'Enter a valid mobile number (e.g., 0911223344 or +251911223344).';
  }

  if (input.deliveryAddress.trim().length < 5) {
    errors.deliveryAddress = 'Enter the delivery street, sub-city, or building.';
  }

  if (input.giftMessage.length > 200) {
    errors.giftMessage = 'Gift card message must be 200 characters or fewer.';
  }

  if (!input.zoneId) {
    errors.zoneId = 'Select a delivery zone.';
  }

  if (!input.slotId) {
    errors.slotId = 'Select a delivery date and time window.';
  }

  if (!input.substitutionConsent) {
    errors.substitutionConsent =
      'Please confirm our equal-value seasonal stem substitution policy.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}