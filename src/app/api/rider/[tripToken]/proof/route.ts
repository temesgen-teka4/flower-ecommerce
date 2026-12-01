import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

interface RiderProofRequestBody {
  recipientReceived?: unknown;
  notes?: unknown;
  photoDataUrl?: unknown;
}

const MAX_DATA_URL_BYTES = 8 * 1024 * 1024; // ~8 MB encoded payload guard

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

function parseImageDataUrl(
  value: string
): { mime: string; buffer: Buffer } | null {
  const match = value
    .trim()
    .match(
      /^data:(image\/(?:jpeg|jpg|png|webp|heic|heif));base64,([A-Za-z0-9+/=]+)$/i
    );
  if (!match) return null;

  const mime = match[1].toLowerCase();
  const base64 = match[2];
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0) return null;

  return { mime, buffer };
}

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function persistProofPhoto(
  orderNumber: string,
  photo: string
): Promise<string> {
  if (isHttpUrl(photo)) {
    return photo;
  }

  const parsed = parseImageDataUrl(photo);
  if (!parsed) {
    throw new Error('Invalid image encoding.');
  }

  const ext = MIME_TO_EXT[parsed.mime] ?? 'jpg';
  const safeOrder = orderNumber.replace(/[^A-Za-z0-9_-]/g, '');
  const fileName = `${safeOrder}-${Date.now()}.${ext}`;
  const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'proofs');

  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, fileName), parsed.buffer);

  return `/uploads/proofs/${fileName}`;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ tripToken: string }> }
) {
  try {
    const { tripToken: rawToken } = await context.params;
    const tripToken = decodeURIComponent(rawToken ?? '').trim();

    if (!tripToken || tripToken.length < 3 || tripToken.length > 128) {
      return NextResponse.json(
        { ok: false, message: 'Invalid or missing courier trip token.' },
        { status: 400 }
      );
    }

    let body: RiderProofRequestBody | null = null;
    try {
      body = (await request.json()) as RiderProofRequestBody;
    } catch {
      return NextResponse.json(
        { ok: false, message: 'Malformed JSON in drop-off proof request.' },
        { status: 400 }
      );
    }

    if (typeof body?.recipientReceived !== 'boolean') {
      return NextResponse.json(
        {
          ok: false,
          message: 'recipientReceived must be provided as a boolean.',
        },
        { status: 400 }
      );
    }
    const recipientReceived = body.recipientReceived;

    if (typeof body.photoDataUrl !== 'string' || !body.photoDataUrl.trim()) {
      return NextResponse.json(
        {
          ok: false,
          message: 'A drop-off photo is required to complete delivery.',
        },
        { status: 400 }
      );
    }

    const photo = body.photoDataUrl.trim();
    const validPhoto = parseImageDataUrl(photo) !== null || isHttpUrl(photo);

    if (!validPhoto) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Unsupported drop-off photo format. Upload a JPEG, PNG, or WebP image.',
        },
        { status: 400 }
      );
    }

    if (Buffer.byteLength(photo, 'utf8') > MAX_DATA_URL_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Drop-off photo exceeds maximum allowed size (8 MB).',
        },
        { status: 413 }
      );
    }

    let notes: string | undefined;
    if (body.notes !== undefined && body.notes !== null) {
      if (typeof body.notes !== 'string') {
        return NextResponse.json(
          { ok: false, message: 'Delivery notes must be a string.' },
          { status: 400 }
        );
      }
      const trimmedNotes = body.notes.trim();
      if (trimmedNotes.length > 500) {
        return NextResponse.json(
          {
            ok: false,
            message: 'Delivery notes must be 500 characters or fewer.',
          },
          { status: 400 }
        );
      }
      if (trimmedNotes.length > 0) {
        notes = trimmedNotes;
      }
    }

    const existingOrder = await prisma.order.findUnique({
      where: { tripToken },
      select: { id: true, orderNumber: true, status: true, deliveredAt: true },
    });

    if (!existingOrder) {
      return NextResponse.json(
        { ok: false, message: 'No delivery stop found for this trip token.' },
        { status: 404 }
      );
    }

    const proofPhotoUrl = await persistProofPhoto(
      existingOrder.orderNumber,
      photo
    );

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const lockedRows = await tx.$queryRaw<
        Array<{
          id: string;
          orderNumber: string;
          status: string;
          deliveredAt: Date | null;
          proofPhotoUrl: string | null;
          recipientReceived: boolean | null;
          deliveryNotes: string | null;
        }>
      >`
        SELECT
          "id",
          "orderNumber",
          "status",
          "deliveredAt",
          "proofPhotoUrl",
          "recipientReceived",
          "deliveryNotes"
        FROM "Order"
        WHERE "tripToken" = ${tripToken}
        FOR UPDATE
      `;

      const current = lockedRows[0];
      if (!current) return null;

      if (current.status === 'DELIVERED') {
        return {
          orderNumber: current.orderNumber,
          status: current.status,
          deliveredAt: (current.deliveredAt ?? new Date()).toISOString(),
          proofPhotoUrl: current.proofPhotoUrl ?? proofPhotoUrl,
          recipientReceived: current.recipientReceived ?? recipientReceived,
          notes: current.deliveryNotes ?? notes,
          idempotent: true,
        };
      }

      const deliveredAt = new Date();

      const savedOrder = await tx.order.update({
        where: { id: current.id },
        data: {
          status: 'DELIVERED',
          deliveredAt,
          proofPhotoUrl,
          recipientReceived,
          deliveryNotes: notes ?? null,
        },
      });

      await tx.orderStemReservation.updateMany({
        where: { orderId: current.id, released: false },
        data: { released: true },
      });

      return {
        orderNumber: savedOrder.orderNumber,
        status: savedOrder.status,
        deliveredAt: deliveredAt.toISOString(),
        proofPhotoUrl,
        recipientReceived: body.recipientReceived,
        notes,
        idempotent: false,
      };
    });

    if (!updated) {
      return NextResponse.json(
        { ok: false, message: 'No delivery stop found for this trip token.' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        tripToken,
        orderNumber: updated.orderNumber,
        status: updated.status,
        recipientReceived: updated.recipientReceived,
        notes: updated.notes,
        proofPhotoUrl: updated.proofPhotoUrl,
        deliveredAt: updated.deliveredAt,
        idempotent: updated.idempotent,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Failed to record courier drop-off proof.',
      },
      { status: 500 }
    );
  }
}