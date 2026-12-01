'use client';

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { HandoffRule } from '@/lib/validation';

export interface CheckoutItem {
  id: string;
  bouquetId: string;
  slug: string;
  name: string;
  imageUrl: string;
  tierId: string;
  tierName: string;
  stemCount: number;
  unitPriceCents: number;
  addOns: {
    id: string;
    name: string;
    priceCents: number;
  }[];
  quantity: number;
}

export interface DeliveryZoneOption {
  id: string;
  name: string;
  feeCents: number;
  estimatedMinutes: number;
}

export interface DeliverySlotOption {
  id: string;
  dateISO: string;
  windowLabel: string;
  remainingCapacity: number;
  isCutOffPassed?: boolean;
}

interface CheckoutState {
  items: CheckoutItem[];
  zone: DeliveryZoneOption | null;
  slot: DeliverySlotOption | null;
  senderName: string;
  senderEmail: string;
  senderPhone: string;
  isAnonymous: boolean;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  landmark: string;
  handoffRule: HandoffRule;
  giftMessage: string;
  substitutionConsent: boolean;
  paymentProvider: 'CHAPA' | 'STRIPE';

  addOrUpdateItem: (item: CheckoutItem) => void;
  updateItemQuantity: (itemId: string, quantity: number) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  removeItem: (itemId: string) => void;
  setZone: (zone: DeliveryZoneOption | null) => void;
  setSlot: (slot: DeliverySlotOption | null) => void;
  updateGiftingDetails: (
    patch: Partial<{
      senderName: string;
      senderEmail: string;
      senderPhone: string;
      isAnonymous: boolean;
      recipientName: string;
      recipientPhone: string;
      deliveryAddress: string;
      landmark: string;
      handoffRule: HandoffRule;
      giftMessage: string;
      substitutionConsent: boolean;
      paymentProvider?: 'CHAPA' | 'STRIPE';
    }>
  ) => void;
  resetCheckout: () => void;
}

const INITIAL_STATE = {
  items: [] as CheckoutItem[],
  zone: null as DeliveryZoneOption | null,
  slot: null as DeliverySlotOption | null,
  senderName: '',
  senderEmail: '',
  senderPhone: '',
  isAnonymous: false,
  recipientName: '',
  recipientPhone: '',
  deliveryAddress: '',
  landmark: '',
  handoffRule: 'HAND_TO_RECIPIENT' as HandoffRule,
  giftMessage: '',
  substitutionConsent: true,
  paymentProvider: 'CHAPA' as 'CHAPA' | 'STRIPE',
};

export const useCheckoutStore = create<CheckoutState>()(
  persist(
    (set) => ({
      ...INITIAL_STATE,

      addOrUpdateItem: (incoming) =>
        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) => i.id === incoming.id
          );
          if (existingIndex === -1) {
            return { items: [...state.items, incoming] };
          }
          const next = [...state.items];
          next[existingIndex] = {
            ...next[existingIndex],
            quantity: Math.min(25, next[existingIndex].quantity + incoming.quantity),
          };
          return { items: next };
        }),

      updateItemQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.id !== itemId) };
          }
          return {
            items: state.items.map((i) =>
              i.id === itemId ? { ...i, quantity: Math.min(25, quantity) } : i
            ),
          };
        }),
      updateQuantity: (itemId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.id !== itemId) };
          }
          return {
            items: state.items.map((i) =>
              i.id === itemId ? { ...i, quantity: Math.min(25, quantity) } : i
            ),
          };
        }),

      removeItem: (itemId) =>
        set((state) => ({
          items: state.items.filter((i) => i.id !== itemId),
        })),

      setZone: (zone) => set({ zone, slot: null }),

      setSlot: (slot) => set({ slot }),

      updateGiftingDetails: (patch) => set((state) => ({ ...state, ...patch })),

      resetCheckout: () => set(INITIAL_STATE),
    }),
    {
      name: 'petals-stem-checkout-v1',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

export function calculateCartSubtotalCents(items: CheckoutItem[]): number {
  return items.reduce((sum, item) => {
    const addOnsCents = item.addOns.reduce((aSum, a) => aSum + a.priceCents, 0);
    return sum + (item.unitPriceCents + addOnsCents) * item.quantity;
  }, 0);
}