import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { WhatsAppOrderDetails } from './whatsapp';
import { buildWhatsAppOrderMessage } from './whatsapp';

export type OrderWorkflowStatus =
  | 'idle'
  | 'forwarding'
  | 'pending_confirmation'
  | 'unavailable'
  | 'cancelled'
  | 'confirmed';

export type StoredOrderStatus = 'PENDING_WHATSAPP' | 'CONFIRMED' | 'CANCELLED';

export interface TrackedOrderRecord {
  orderNumber: string;
  cartSignature: string;
  status: StoredOrderStatus;
  details: WhatsAppOrderDetails;
  whatsappMessage: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  attemptCount: number;
}

const RECENT_ORDERS_KEY = 'chickado_recent_orders';
export const WHATSAPP_UNAVAILABLE_MESSAGE =
  'WhatsApp is not available on this device. Please place your order using a device where WhatsApp is available.';

export function computeOrderSignature(
  details: Omit<WhatsAppOrderDetails, 'orderNumber'>
): string {
  const normalized = {
    orderType: details.orderType,
    tableNumber: (details.tableNumber || '').trim(),
    customerName: details.customerName.trim().toLowerCase(),
    customerPhone: details.customerPhone.trim(),
    customerAddress: (details.customerAddress || '').trim().toLowerCase(),
    notes: (details.notes || '').trim(),
    subtotal: details.subtotal,
    discount: details.discount,
    total: details.total,
    items: details.items.map((item) => ({
      name: item.name,
      variantName: item.variantName || null,
      addons: (item.addons || []).map((a) => a.name).sort(),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      notes: item.notes || null,
    })),
  };
  return JSON.stringify(normalized);
}

function upsertRecentOrderInStorage(record: TrackedOrderRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: Array<Record<string, unknown>> = Array.isArray(parsed) ? parsed : [];

    const serialized: Record<string, unknown> = {
      ...record.details,
      orderNumber: record.orderNumber,
      status: record.status,
      cartSignature: record.cartSignature,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      confirmedAt: record.confirmedAt,
      attemptCount: record.attemptCount,
    };

    const existingIdx = list.findIndex(
      (entry) => entry && entry.orderNumber === record.orderNumber
    );

    if (existingIdx > -1) {
      list[existingIdx] = serialized;
    } else {
      list.unshift(serialized);
    }

    localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(list.slice(0, 10)));
  } catch {
    // Ignore storage quota/access errors
  }
}

export function getLatestConfirmedOrderFromStorage(): TrackedOrderRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const match = parsed.find(
      (entry) => entry && typeof entry === 'object' && entry.status === 'CONFIRMED'
    );
    if (!match) return null;

    return {
      orderNumber: String(match.orderNumber || ''),
      cartSignature: String(match.cartSignature || ''),
      status: 'CONFIRMED',
      details: match as WhatsAppOrderDetails,
      whatsappMessage: buildWhatsAppOrderMessage(match as WhatsAppOrderDetails),
      createdAt: String(match.createdAt || ''),
      updatedAt: String(match.updatedAt || match.createdAt || ''),
      confirmedAt: match.confirmedAt ? String(match.confirmedAt) : undefined,
      attemptCount: Number(match.attemptCount) || 1,
    };
  } catch {
    return null;
  }
}

interface OrderConfirmationStore {
  workflowStatus: OrderWorkflowStatus;
  activeOrder: TrackedOrderRecord | null;
  confirmedOrder: TrackedOrderRecord | null;
  isModalOpen: boolean;
  errorMessage: string | null;
  statusNotice: string | null;

  prepareOrderAttempt: (
    detailsWithoutNumber: Omit<WhatsAppOrderDetails, 'orderNumber'>,
    generateOrderNumber: () => string
  ) => { order: TrackedOrderRecord; reusedExistingOrder: boolean };
  markForwarding: () => void;
  markPendingConfirmation: () => void;
  markUnavailable: (message?: string) => void;
  markConfirmed: () => TrackedOrderRecord | null;
  markCancelled: () => void;
  dismissModalKeepPending: () => void;
  reopenPendingModal: () => void;
  clearStatusNotice: () => void;
  resetAll: () => void;
}

export const useOrderConfirmationStore = create<OrderConfirmationStore>()(
  persist(
    (set, get) => ({
      workflowStatus: 'idle',
      activeOrder: null,
      confirmedOrder: null,
      isModalOpen: false,
      errorMessage: null,
      statusNotice: null,

      prepareOrderAttempt: (detailsWithoutNumber, generateOrderNumber) => {
        const signature = computeOrderSignature(detailsWithoutNumber);
        const currentActive = get().activeOrder;
        const nowIso = new Date().toISOString();

        // Reuse the existing order ID when retrying or re-submitting the identical unconfirmed order
        if (
          currentActive &&
          currentActive.cartSignature === signature &&
          currentActive.status !== 'CONFIRMED'
        ) {
          const updatedDetails: WhatsAppOrderDetails = {
            ...detailsWithoutNumber,
            orderNumber: currentActive.orderNumber,
          };
          const updatedRecord: TrackedOrderRecord = {
            ...currentActive,
            status: 'PENDING_WHATSAPP',
            details: updatedDetails,
            whatsappMessage: buildWhatsAppOrderMessage(updatedDetails),
            updatedAt: nowIso,
            attemptCount: currentActive.attemptCount + 1,
          };

          upsertRecentOrderInStorage(updatedRecord);
          set({
            activeOrder: updatedRecord,
            confirmedOrder: null,
            workflowStatus: 'forwarding',
            isModalOpen: true,
            errorMessage: null,
            statusNotice: null,
          });
          return { order: updatedRecord, reusedExistingOrder: true };
        }

        const orderNumber = generateOrderNumber();
        const details: WhatsAppOrderDetails = {
          ...detailsWithoutNumber,
          orderNumber,
        };

        const newRecord: TrackedOrderRecord = {
          orderNumber,
          cartSignature: signature,
          status: 'PENDING_WHATSAPP',
          details,
          whatsappMessage: buildWhatsAppOrderMessage(details),
          createdAt: nowIso,
          updatedAt: nowIso,
          attemptCount: 1,
        };

        upsertRecentOrderInStorage(newRecord);
        set({
          activeOrder: newRecord,
          confirmedOrder: null,
          workflowStatus: 'forwarding',
          isModalOpen: true,
          errorMessage: null,
          statusNotice: null,
        });

        return { order: newRecord, reusedExistingOrder: false };
      },

      markForwarding: () => {
        const current = get().activeOrder;
        if (!current) return;
        const updated: TrackedOrderRecord = {
          ...current,
          status: 'PENDING_WHATSAPP',
          updatedAt: new Date().toISOString(),
          attemptCount: current.attemptCount + 1,
        };
        upsertRecentOrderInStorage(updated);
        set({
          activeOrder: updated,
          workflowStatus: 'forwarding',
          isModalOpen: true,
          errorMessage: null,
          statusNotice: null,
        });
      },

      markPendingConfirmation: () => {
        const current = get().activeOrder;
        if (!current) return;
        const updated: TrackedOrderRecord = {
          ...current,
          status: 'PENDING_WHATSAPP',
          updatedAt: new Date().toISOString(),
        };
        upsertRecentOrderInStorage(updated);
        set({
          activeOrder: updated,
          workflowStatus: 'pending_confirmation',
          isModalOpen: true,
          errorMessage: null,
        });
      },

      markUnavailable: (message = WHATSAPP_UNAVAILABLE_MESSAGE) => {
        const current = get().activeOrder;
        if (current) {
          const updated: TrackedOrderRecord = {
            ...current,
            status: 'PENDING_WHATSAPP',
            updatedAt: new Date().toISOString(),
          };
          upsertRecentOrderInStorage(updated);
          set({ activeOrder: updated });
        }
        set({
          workflowStatus: 'unavailable',
          isModalOpen: true,
          errorMessage: message,
        });
      },

      markConfirmed: () => {
        const current = get().activeOrder;
        if (!current) return null;
        const nowIso = new Date().toISOString();
        const confirmedRecord: TrackedOrderRecord = {
          ...current,
          status: 'CONFIRMED',
          updatedAt: nowIso,
          confirmedAt: nowIso,
        };
        upsertRecentOrderInStorage(confirmedRecord);
        set({
          activeOrder: null,
          confirmedOrder: confirmedRecord,
          workflowStatus: 'confirmed',
          isModalOpen: false,
          errorMessage: null,
          statusNotice: null,
        });
        return confirmedRecord;
      },

      markCancelled: () => {
        const current = get().activeOrder;
        if (current) {
          const cancelledRecord: TrackedOrderRecord = {
            ...current,
            status: 'CANCELLED',
            updatedAt: new Date().toISOString(),
          };
          upsertRecentOrderInStorage(cancelledRecord);
          set({ activeOrder: cancelledRecord });
        }
        set({
          workflowStatus: 'cancelled',
          isModalOpen: false,
          errorMessage: null,
          statusNotice:
            'Your order has not been confirmed yet because the WhatsApp message was not confirmed as sent. Your cart items are still saved so you can retry anytime.',
        });
      },

      dismissModalKeepPending: () => {
        const current = get().activeOrder;
        set({
          isModalOpen: false,
          statusNotice: current
            ? `Order #${current.orderNumber} is not confirmed yet. Open WhatsApp and confirm sending to complete your order.`
            : 'Your order has not been confirmed yet.',
        });
      },

      reopenPendingModal: () => {
        const current = get().activeOrder;
        if (!current) return;
        set({
          isModalOpen: true,
          workflowStatus:
            get().workflowStatus === 'unavailable' ? 'unavailable' : 'pending_confirmation',
          statusNotice: null,
        });
      },

      clearStatusNotice: () => set({ statusNotice: null }),

      resetAll: () =>
        set({
          workflowStatus: 'idle',
          activeOrder: null,
          confirmedOrder: null,
          isModalOpen: false,
          errorMessage: null,
          statusNotice: null,
        }),
    }),
    {
      name: 'chickado-order-confirmation',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        workflowStatus: state.workflowStatus,
        activeOrder: state.activeOrder,
        confirmedOrder: state.confirmedOrder,
        isModalOpen: state.isModalOpen,
        errorMessage: state.errorMessage,
      }),
      onRehydrateStorage: () => (state) => {
        // If browser suspended/navigated (e.g. iOS Universal Link) mid-forwarding, ask user to confirm on return
        if (state && state.activeOrder && state.workflowStatus === 'forwarding') {
          state.workflowStatus = 'pending_confirmation';
          state.isModalOpen = true;
        }
      },
    }
  )
);
