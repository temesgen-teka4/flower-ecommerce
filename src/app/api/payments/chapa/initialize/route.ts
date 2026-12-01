import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const CHAPA_INIT_URL = 'https://api.chapa.co/v1/transaction/initialize';

interface InitializeRequestBody {
  orderId?: string;
  orderNumber?: string;
  amountEtb?: number;
  amountCents?: number;
  currency?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  returnUrl?: string;
  callbackUrl?: string;
}

function getAppBaseUrl(req: NextRequest): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  const origin = req.headers.get('origin');
  if (origin) return origin.replace(/\/+$/, '');
  const host = req.headers.get('host') ?? 'localhost:3000';
  const proto = host.includes('localhost') ? 'http' : 'https';
  return `${proto}://${host}`;
}

function splitName(fullName: string | null | undefined): {
  firstName: string;
  lastName: string;
} {
  const cleaned = (fullName ?? '').trim();
  if (!cleaned) return { firstName: 'Customer', lastName: 'Addis' };
  const parts = cleaned.split(/\s+/);
  return {
    firstName: parts[0] ?? 'Customer',
    lastName: parts.slice(1).join(' ') || 'Addis',
  };
}

function toEtbAmount(amountEtb?: number, amountCents?: number, totalCents?: number): number {
  if (typeof amountEtb === 'number' && Number.isFinite(amountEtb) && amountEtb > 0) {
    return Number(amountEtb.toFixed(2));
  }
  const cents =
    typeof amountCents === 'number' && Number.isFinite(amountCents) && amountCents > 0
      ? amountCents
      : typeof totalCents === 'number' && Number.isFinite(totalCents) && totalCents > 0
        ? totalCents
        : 0;
  return Number((cents / 100).toFixed(2));
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json().catch(() => null)) as InitializeRequestBody | null;
    const orderId = body?.orderId?.trim() ?? '';

    if (!orderId) {
      return NextResponse.json(
        { message: 'orderId is required to initialize Chapa payment.' },
        { status: 400 }
      );
    }

    const db = prisma as unknown as {
      order?: {
        findUnique?: (args: Record<string, unknown>) => Promise<{
          id: string;
          orderNumber?: string | null;
          totalCents?: number | null;
          status?: string | null;
          buyerName?: string | null;
          senderName?: string | null;
          buyerEmail?: string | null;
          buyerPhone?: string | null;
          paymentTxRef?: string | null;
        } | null>;
        update?: (args: Record<string, unknown>) => Promise<unknown>;
      };
    };

    const order =
      typeof db.order?.findUnique === 'function'
        ? await db.order.findUnique({ where: { id: orderId } })
        : null;

    if (!order && !body?.amountEtb && !body?.amountCents) {
      return NextResponse.json(
        { message: `Order "${orderId}" was not found.` },
        { status: 404 }
      );
    }

    if (
      order?.status &&
      ['CONFIRMED', 'IN_PREP', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(
        order.status.toUpperCase()
      )
    ) {
      return NextResponse.json({
        alreadyPaid: true,
        orderId: order.id,
        txRef: order.paymentTxRef ?? null,
        message: 'Order is already confirmed.',
      });
    }

    const amount = toEtbAmount(
      body?.amountEtb,
      body?.amountCents,
      order?.totalCents ?? undefined
    );

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { message: 'Order amount must be greater than zero.' },
        { status: 400 }
      );
    }

    const txRef =
      order?.paymentTxRef && order.paymentTxRef.startsWith('PS-')
        ? order.paymentTxRef
        : `PS-${orderId.slice(0, 8)}-${Date.now()}`;

    if (typeof db.order?.update === 'function' && order?.id) {
      await db.order.update({
        where: { id: order.id },
        data: { paymentTxRef: txRef },
      });
    }

    const baseUrl = getAppBaseUrl(req);
    const { firstName, lastName } = splitName(
      body?.firstName
        ? `${body.firstName} ${body.lastName ?? ''}`
        : (order?.senderName ?? order?.buyerName)
    );

    const email =
      body?.email?.trim() ||
      order?.buyerEmail?.trim() ||
      'orders@petalsandstem.et';

    const secretKey = process.env.CHAPA_SECRET_KEY?.trim();

    // Local/dev fallback when CHAPA_SECRET_KEY is not configured yet
    if (!secretKey) {
      const mockCheckoutUrl = `${baseUrl}/checkout?chapaTxRef=${encodeURIComponent(
        txRef
      )}&orderId=${encodeURIComponent(orderId)}&mock=1`;
      return NextResponse.json({
        txRef,
        checkoutUrl: mockCheckoutUrl,
        mode: 'local-preview',
      });
    }

    const chapaPayload: Record<string, unknown> = {
      amount: String(amount),
      currency: body?.currency?.trim().toUpperCase() || 'ETB',
      email,
      first_name: firstName,
      last_name: lastName,
      tx_ref: txRef,
      callback_url:
        body?.callbackUrl?.trim() || `${baseUrl}/api/payments/chapa/webhook`,
      return_url:
        body?.returnUrl?.trim() ||
        `${baseUrl}/checkout?chapaTxRef=${encodeURIComponent(
          txRef
        )}&orderId=${encodeURIComponent(orderId)}`,
      customization: {
        title: 'Petals & Stem',
        description: `Order ${order?.orderNumber ?? body?.orderNumber ?? orderId}`,
      },
    };

    if (body?.phoneNumber?.trim() || order?.buyerPhone?.trim()) {
      chapaPayload.phone_number =
        body?.phoneNumber?.trim() || order?.buyerPhone?.trim();
    }

    const chapaRes = await fetch(CHAPA_INIT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(chapaPayload),
    });

    const chapaData = (await chapaRes.json().catch(() => null)) as {
      status?: string;
      message?: string;
      data?: { checkout_url?: string };
    } | null;

    const checkoutUrl = chapaData?.data?.checkout_url;
    if (!chapaRes.ok || chapaData?.status !== 'success' || !checkoutUrl) {
      return NextResponse.json(
        {
          message:
            chapaData?.message ?? 'Chapa payment initialization failed.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      txRef,
      checkoutUrl,
      mode: 'chapa',
    });
  } catch (err) {
    console.error('[POST /api/payments/chapa/initialize] Error:', err);
    return NextResponse.json(
      { message: 'Failed to initialize Chapa payment session.' },
      { status: 500 }
    );
  }
}