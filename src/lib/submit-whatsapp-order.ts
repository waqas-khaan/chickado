import type { CartItem, OrderType } from './cart-store';
import { brandConfig } from './brand';
import { validateAndRecalculateCart } from './cart-validation';
import { saveCustomerInfo } from './customer-storage';
import { useOrderConfirmationStore } from './order-confirmation-store';
import {
  attemptWhatsAppOrderLaunch,
  type WhatsAppLaunchOutcome,
  type WhatsAppOrderDetails,
} from './whatsapp';

export interface SubmitWhatsAppOrderParams {
  items: CartItem[];
  orderType: OrderType;
  customerName: string;
  customerPhone: string;
  customerAddress?: string | null;
  customerEmail?: string | null;
  tableNumber?: string | null;
  notes?: string | null;
  promoCode?: string | null;
}

export interface SubmitWhatsAppOrderResult {
  started: boolean;
  error?: string;
  orderNumber?: string;
  outcome?: WhatsAppLaunchOutcome;
  reusedExistingOrder?: boolean;
}

/**
 * Validates the cart, creates or reuses an unconfirmed pending order record
 * (without clearing the cart or assuming delivery), and attempts to launch WhatsApp.
 */
export async function submitWhatsAppOrder(
  params: SubmitWhatsAppOrderParams
): Promise<SubmitWhatsAppOrderResult> {
  const store = useOrderConfirmationStore.getState();

  // Prevent duplicate concurrent submissions while WhatsApp handoff is running
  if (store.workflowStatus === 'forwarding') {
    return {
      started: false,
      error: 'Your order is already being forwarded to WhatsApp. Please wait a moment.',
    };
  }

  const validation = validateAndRecalculateCart({
    rawItems: params.items,
    orderType: params.orderType,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    customerAddress: params.customerAddress,
    tableNumber: params.orderType === 'DINE_IN' ? params.tableNumber : undefined,
    notes: params.notes,
    promoCode: params.promoCode,
  });

  if (!validation.valid || validation.errors.length > 0) {
    return {
      started: false,
      error: validation.errors[0] || 'Please verify your order details.',
    };
  }

  saveCustomerInfo({
    name: validation.sanitizedCustomerName,
    phone: validation.sanitizedCustomerPhone,
    address: validation.sanitizedCustomerAddress || '',
    email: params.customerEmail ? params.customerEmail.trim() : undefined,
  });

  const detailsWithoutNumber: Omit<WhatsAppOrderDetails, 'orderNumber'> = {
    customerName: validation.sanitizedCustomerName,
    customerPhone: validation.sanitizedCustomerPhone,
    customerAddress: validation.sanitizedCustomerAddress,
    orderType: params.orderType,
    tableNumber: validation.sanitizedTableNumber,
    notes: validation.sanitizedNotes,
    items: validation.items.map((item) => ({
      name: item.name,
      variantName: item.variantName,
      addons: item.addons,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      totalPrice: item.totalPrice,
      notes: item.notes,
      image: item.image,
    })),
    subtotal: validation.subtotal,
    deliveryFee: validation.deliveryFee,
    discount: validation.discount,
    tax: validation.tax,
    total: validation.total,
  };

  const { order, reusedExistingOrder } = store.prepareOrderAttempt(
    detailsWithoutNumber,
    () => validation.orderNumber
  );

  const launchResult = await attemptWhatsAppOrderLaunch(
    brandConfig.whatsappCleanNumber,
    order.whatsappMessage
  );

  const latestStore = useOrderConfirmationStore.getState();
  if (launchResult.outcome === 'OPENED') {
    latestStore.markPendingConfirmation();
  } else {
    latestStore.markUnavailable();
  }

  return {
    started: true,
    orderNumber: order.orderNumber,
    outcome: launchResult.outcome,
    reusedExistingOrder,
  };
}
