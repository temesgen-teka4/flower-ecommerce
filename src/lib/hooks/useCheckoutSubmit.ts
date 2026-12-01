'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  createFlowerOrder,
  ApiError,
  type CreateOrderResponseDTO,
} from '@/lib/api';
import { useCheckoutStore } from '@/store/checkoutStore';

function redirectToCheckoutUrl(url: string, router: ReturnType<typeof useRouter>) {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    window.location.assign(trimmed);
    return;
  }
  router.push(trimmed);
}

export function useCheckoutSubmit() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [orderHold, setOrderHold] = useState<CreateOrderResponseDTO | null>(null);

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const state = useCheckoutStore.getState();
      const response = await createFlowerOrder({
        items: state.items.map((item) => ({
          bouquetId: item.bouquetId,
          tierId: item.tierId,
          quantity: item.quantity,
          addOnIds: item.addOns.map((a) => a.id),
        })),
        zoneId: state.zone?.id ?? '',
        slotId: state.slot?.id ?? '',
        sender: {
          name: state.isAnonymous ? 'Anonymous' : state.senderName.trim(),
          email: state.senderEmail.trim() || undefined,
          phone: state.senderPhone.trim() || undefined,
          isAnonymous: state.isAnonymous,
        },
        recipient: {
          name: state.recipientName.trim(),
          phone: state.recipientPhone.trim(),
          address: state.deliveryAddress.trim(),
          landmark: state.landmark.trim() || undefined,
          handoffRule: state.handoffRule,
        },
        giftMessage: state.giftMessage.trim(),
        substitutionConsent: state.substitutionConsent,
        paymentProvider: state.paymentProvider,
      });

      setOrderHold(response);
      if (response.checkoutUrl) {
        redirectToCheckoutUrl(response.checkoutUrl, router);
        return;
      }

      router.push(
        `/orders/${encodeURIComponent(response.orderNumber)}?tx_ref=${encodeURIComponent(response.txRef ?? '')}`
      );
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError(
          err instanceof Error
            ? err.message
            : 'Unable to reserve your delivery slot and start payment.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return {
    submitting,
    formError,
    fieldErrors,
    orderHold,
    handleCheckoutSubmit,
  };
}
