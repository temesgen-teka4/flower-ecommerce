export interface DeliverySlotDTO {
  id: string;
  dateISO: string;
  windowLabel: string;
  remainingCapacity: number;
  isCutOffPassed: boolean;
}

export interface SlotsResponseDTO {
  zoneId: string;
  slots: DeliverySlotDTO[];
}

export interface CreateOrderLineItemInput {
  bouquetId: string;
  tierId: string;
  quantity: number;
  addOnIds: string[];
}

export interface CreateOrderPayloadDTO {
  items: CreateOrderLineItemInput[];
  zoneId: string;
  slotId: string;
  sender: {
    name: string;
    email?: string;
    phone?: string;
    isAnonymous: boolean;
  };
  recipient: {
    name: string;
    phone: string;
    address: string;
    landmark?: string;
    handoffRule: 'HAND_TO_RECIPIENT' | 'LEAVE_AT_DOOR' | 'CALL_ON_ARRIVAL';
  };
  giftMessage: string;
  substitutionConsent: boolean;
  paymentProvider?: 'CHAPA' | 'STRIPE';
}

export interface CreateOrderResponseDTO {
  orderNumber: string;
  status: 'PENDING_PAYMENT' | 'CONFIRMED';
  holdExpiresAt: string;
  checkoutUrl?: string;
  txRef?: string;
  errors?: Record<string, string>;
  message?: string;
}

export interface SubmitRiderProofPayloadDTO {
  tripToken: string;
  recipientReceived: boolean;
  notes?: string;
  photoDataUrl?: string;
}

export interface SubmitRiderProofResponseDTO {
  ok: boolean;
  tripToken: string;
  orderNumber?: string;
  deliveredAt: string;
  message?: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function getBaseUrl(): string {
  if (typeof window !== 'undefined') {
    return '';
  }
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
}

/**
 * Fetches available delivery windows and remaining slot capacity for a zone.
 */
export async function fetchDeliverySlots(
  zoneId: string,
  signal?: AbortSignal
): Promise<DeliverySlotDTO[]> {
  const url = `${getBaseUrl()}/api/slots?zoneId=${encodeURIComponent(zoneId)}`;
  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    signal,
  });

  const data = await parseJsonSafe<SlotsResponseDTO & { message?: string }>(
    res
  );

  if (!res.ok) {
    throw new ApiError(
      data?.message ?? 'Failed to load delivery time windows.',
      res.status
    );
  }

  return data?.slots ?? [];
}

/**
 * Submits a flower gifting order to place a soft hold and obtain a payment checkout URL.
 */
export async function createFlowerOrder(
  payload: CreateOrderPayloadDTO
): Promise<CreateOrderResponseDTO> {
  const url = `${getBaseUrl()}/api/orders`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await parseJsonSafe<CreateOrderResponseDTO>(res);

  if (!res.ok) {
    throw new ApiError(
      data?.message ?? 'Could not reserve your delivery slot and order.',
      res.status,
      data?.errors
    );
  }

  if (!data?.orderNumber) {
    throw new ApiError(
      'Order response was missing an order reference.',
      res.status
    );
  }

  return data;
}

/**
 * Fetches a single order by orderNumber for status tracking.
 */
export async function fetchOrderStatus(
  orderNumber: string,
  signal?: AbortSignal
): Promise<Record<string, unknown> | null> {
  const clean = encodeURIComponent(orderNumber.trim());
  const url = `${getBaseUrl()}/api/orders/${clean}`;
  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    signal,
  });

  if (res.status === 404) {
    return null;
  }

  const data = await parseJsonSafe<
    Record<string, unknown> & { message?: string }
  >(res);
  if (!res.ok) {
    throw new ApiError(
      data?.message ?? 'Failed to load order status.',
      res.status
    );
  }

  return data;
}

/**
 * Submits courier drop-off confirmation and optional photo proof for a rider trip.
 */
export async function submitRiderDropOffProof(
  payload: SubmitRiderProofPayloadDTO
): Promise<SubmitRiderProofResponseDTO> {
  const token = encodeURIComponent(payload.tripToken);
  const url = `${getBaseUrl()}/api/rider/${token}/proof`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await parseJsonSafe<SubmitRiderProofResponseDTO>(res);

  if (!res.ok || !data?.ok) {
    throw new ApiError(
      data?.message ?? 'Failed to submit drop-off proof.',
      res.status
    );
  }

  return data;
}