import crypto from 'crypto';

export interface InitiateChapaPaymentInput {
  txRef: string;
  amountCents: number;
  currency?: string;
  email?: string;
  firstName: string;
  lastName?: string;
  phoneNumber?: string;
  returnUrl: string;
  callbackUrl: string;
  title?: string;
  description?: string;
}

export interface ChapaInitiateResponse {
  checkoutUrl: string;
  txRef: string;
  raw?: unknown;
}

export interface ChapaVerificationResult {
  verified: boolean;
  status: string;
  amountEtb?: number;
  currency?: string;
  txRef: string;
  raw?: unknown;
}

function getChapaSecretKey(): string {
  const key = process.env.CHAPA_SECRET_KEY;
  if (!key) {
    throw new Error('CHAPA_SECRET_KEY is not configured in environment variables.');
  }
  return key;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned || cleaned.toLowerCase() === 'anonymous') {
    return { firstName: 'Flower', lastName: 'Gifter' };
  }
  const parts = cleaned.split(' ');
  return {
    firstName: parts[0] || 'Flower',
    lastName: parts.slice(1).join(' ') || 'Customer',
  };
}

export async function initiateChapaPayment(
  input: InitiateChapaPaymentInput
): Promise<ChapaInitiateResponse> {
  const secretKey = getChapaSecretKey();
  const baseUrl =
    process.env.CHAPA_API_BASE_URL ?? 'https://api.chapa.co/v1';

  const amountMajor = Number((input.amountCents / 100).toFixed(2));
  const { firstName, lastName } = splitName(input.firstName);

  const payload = {
    amount: amountMajor.toString(),
    currency: input.currency ?? 'ETB',
    email:
      input.email && input.email.trim().length > 0
        ? input.email.trim()
        : 'orders@petalsandstem.et',
    first_name: input.firstName || firstName,
    last_name: input.lastName || lastName,
    phone_number: input.phoneNumber || undefined,
    tx_ref: input.txRef,
    callback_url: input.callbackUrl,
    return_url: input.returnUrl,
    customization: {
      title: (input.title ?? 'Petals & Stem').slice(0, 16),
      description: (
        input.description ?? 'Hand-tied flower arrangement order'
      ).slice(0, 120),
    },
  };

  const res = await fetch(`${baseUrl}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || data?.status !== 'success' || !data?.data?.checkout_url) {
    throw new Error(
      data?.message ?? 'Failed to initialize Chapa payment checkout.'
    );
  }

  return {
    checkoutUrl: data.data.checkout_url as string,
    txRef: input.txRef,
    raw: data,
  };
}

export function verifyChapaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET;
  if (!secret) {
    // Allow local/staging testing if webhook secret is not yet set
    return true;
  }

  if (!signatureHeader) {
    return false;
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const normalizedSig = signatureHeader
    .replace(/^sha256=/i, '')
    .trim()
    .toLowerCase();

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const actualBuf = Buffer.from(normalizedSig, 'utf8');

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function verifyChapaTransaction(
  txRef: string
): Promise<ChapaVerificationResult> {
  const secretKey = getChapaSecretKey();
  const baseUrl =
    process.env.CHAPA_API_BASE_URL ?? 'https://api.chapa.co/v1';

  const res = await fetch(
    `${baseUrl}/transaction/verify/${encodeURIComponent(txRef)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
    }
  );

  const data = await res.json().catch(() => null);
  const remoteStatus = String(data?.data?.status ?? data?.status ?? '').toLowerCase();
  const verified = res.ok && data?.status === 'success' && remoteStatus === 'success';

  return {
    verified,
    status: remoteStatus || 'unknown',
    amountEtb: data?.data?.amount ? Number(data.data.amount) : undefined,
    currency: data?.data?.currency ? String(data.data.currency) : undefined,
    txRef,
    raw: data,
  };
}