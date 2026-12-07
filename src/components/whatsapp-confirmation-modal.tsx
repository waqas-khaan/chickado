'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react';
import { brandConfig } from '@/lib/brand';
import { formatCurrency } from '@/lib/format';
import { useCartStore } from '@/lib/cart-store';
import { WhatsAppIcon } from '@/components/social-icons';
import {
  useOrderConfirmationStore,
  WHATSAPP_UNAVAILABLE_MESSAGE,
} from '@/lib/order-confirmation-store';
import { attemptWhatsAppOrderLaunch, buildWhatsAppWebUrl } from '@/lib/whatsapp';

export default function WhatsAppConfirmationModal() {
  const router = useRouter();
  const clearCart = useCartStore((s) => s.clearCart);
  const closeCartDrawer = useCartStore((s) => s.closeCartDrawer);

  const {
    workflowStatus,
    activeOrder,
    isModalOpen,
    errorMessage,
    markForwarding,
    markPendingConfirmation,
    markUnavailable,
    markConfirmed,
    markCancelled,
    dismissModalKeepPending,
  } = useOrderConfirmationStore();

  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [otherDeviceChecked, setOtherDeviceChecked] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOtherDeviceChecked(false);
    setCopied(false);
  }, [activeOrder?.orderNumber, workflowStatus]);

  useEffect(() => {
    if (!mounted || !isModalOpen) {
      document.body.classList.remove('whatsapp-modal-open');
      return;
    }
    document.body.classList.add('whatsapp-modal-open');
    return () => {
      document.body.classList.remove('whatsapp-modal-open');
    };
  }, [mounted, isModalOpen]);

  if (!mounted || !isModalOpen || !activeOrder) {
    return null;
  }

  const handleRetryLaunch = async () => {
    if (workflowStatus === 'forwarding') return;
    markForwarding();

    const result = await attemptWhatsAppOrderLaunch(
      brandConfig.whatsappCleanNumber,
      activeOrder.whatsappMessage
    );

    if (result.outcome === 'OPENED') {
      markPendingConfirmation();
    } else {
      markUnavailable(WHATSAPP_UNAVAILABLE_MESSAGE);
    }
  };

  const handleOpenWhatsAppWeb = () => {
    const webUrl = buildWhatsAppWebUrl(
      brandConfig.whatsappCleanNumber,
      activeOrder.whatsappMessage
    );
    const opened = window.open(webUrl, '_blank', 'noopener,noreferrer');
    if (opened) {
      markPendingConfirmation();
    } else {
      window.location.href = webUrl;
      markPendingConfirmation();
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(activeOrder.whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleConfirmSent = () => {
    const confirmed = markConfirmed();
    if (!confirmed) return;
    clearCart();
    closeCartDrawer();
    router.push('/order-success/confirmed');
  };

  const handleCancelWithoutSending = () => {
    markCancelled();
  };

  const isForwarding = workflowStatus === 'forwarding';
  const isUnavailable = workflowStatus === 'unavailable';
  const isPending = workflowStatus === 'pending_confirmation';

  return createPortal(
    <div
      id="whatsapp-confirmation-modal"
      data-whatsapp-confirmation-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label="WhatsApp Order Confirmation"
      className="fixed inset-0 z-[120] overflow-y-auto bg-neutral-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div className="glass-modal max-w-md w-full overflow-hidden shadow-2xl border border-white/70 text-neutral-900 my-auto">
        {/* Modal Header */}
        <div
          className={`px-5 py-4 flex items-center justify-between border-b ${
            isUnavailable
              ? 'bg-red-50/90 border-red-200/80'
              : isPending
              ? 'bg-amber-50/90 border-amber-200/80'
              : 'bg-emerald-50/90 border-emerald-200/80'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isUnavailable
                  ? 'bg-red-100 text-red-600'
                  : isPending
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-600'
              }`}
            >
              {isForwarding ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isUnavailable ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <Clock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                Ref: {activeOrder.orderNumber} • Attempt #{activeOrder.attemptCount}
              </span>
              <h2 className="text-sm sm:text-base font-black text-neutral-900 truncate">
                {isForwarding
                  ? 'Opening WhatsApp...'
                  : isUnavailable
                  ? 'WhatsApp Unavailable'
                  : 'Confirm WhatsApp Order'}
              </h2>
            </div>
          </div>

          {!isForwarding && (
            <button
              type="button"
              onClick={
                isUnavailable ? dismissModalKeepPending : handleCancelWithoutSending
              }
              aria-label="Close confirmation dialog"
              className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white text-neutral-500 hover:text-neutral-900 flex items-center justify-center transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Compact Order Snapshot */}
          <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200/80 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-neutral-900 truncate">
                {activeOrder.details.customerName} ({activeOrder.details.orderType})
              </p>
              <p className="text-[11px] text-neutral-500">
                {activeOrder.details.items.reduce((acc, i) => acc + i.quantity, 0)} items • To +{brandConfig.whatsappCleanNumber}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[10px] uppercase font-bold text-neutral-400 block">
                Total
              </span>
              <span className="text-sm font-black text-red-600">
                {formatCurrency(activeOrder.details.total)}
              </span>
            </div>
          </div>

          {/* STATE 1: FORWARDING / CHECKING */}
          {isForwarding && (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-black text-neutral-900">
                  Launching WhatsApp with your order...
                </p>
                <p className="text-[11px] text-neutral-500 max-w-xs mx-auto leading-relaxed">
                  Please wait while we check if WhatsApp can be opened on this device. Do not refresh or submit again.
                </p>
              </div>
            </div>
          )}

          {/* STATE 2: WHATSAPP UNAVAILABLE */}
          {isUnavailable && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-1.5">
                <p className="font-black text-xs leading-snug">
                  {errorMessage || WHATSAPP_UNAVAILABLE_MESSAGE}
                </p>
                <p className="text-[11px] text-red-700 font-medium">
                  Status: <strong>Not Confirmed</strong> — Your cart items are still saved and no duplicate order was created.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleRetryLaunch}
                  className="btn-whatsapp py-3 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenWhatsAppWeb}
                  className="py-3 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Use WhatsApp Web</span>
                </button>
              </div>

              {/* Use Another Device Instructions */}
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-2.5">
                <div className="flex items-center gap-2 font-black text-neutral-900">
                  <Smartphone className="w-4 h-4 text-red-600 shrink-0" />
                  <span>Using another device?</span>
                </div>
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  Copy your order message below and send it via WhatsApp to{' '}
                  <strong className="text-neutral-900">
                    +{brandConfig.whatsappCleanNumber}
                  </strong>{' '}
                  from your phone.
                </p>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Order Message Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Order Message</span>
                    </>
                  )}
                </button>

                <label className="flex items-start gap-2 pt-1 cursor-pointer text-[11px] text-neutral-700 font-medium">
                  <input
                    type="checkbox"
                    checked={otherDeviceChecked}
                    onChange={(e) => setOtherDeviceChecked(e.target.checked)}
                    className="mt-0.5 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>I have sent this order message from another device</span>
                </label>

                {otherDeviceChecked && (
                  <button
                    type="button"
                    onClick={handleConfirmSent}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm Order Sent</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={dismissModalKeepPending}
                className="w-full py-2.5 text-neutral-500 hover:text-neutral-900 font-bold text-[11px] transition cursor-pointer"
              >
                Back to Order (Keep Cart Saved)
              </button>
            </div>
          )}

          {/* STATE 3: PENDING EXPLICIT CUSTOMER CONFIRMATION */}
          {isPending && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1.5">
                <p className="font-black text-xs">
                  Order Pending — Not Confirmed Yet
                </p>
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  WhatsApp opened with your order message. Please tap{' '}
                  <strong>Send</strong> inside WhatsApp, then confirm below so we can mark your order as confirmed.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleConfirmSent}
                  className="w-full btn-whatsapp py-3.5 px-4 text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Yes, I Sent the WhatsApp Message</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetryLaunch}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-300 text-neutral-800 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <WhatsAppIcon className="w-4 h-4 text-emerald-600" />
                  <span>I Didn&apos;t Send It — Re-open WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCancelWithoutSending}
                  className="w-full py-2.5 px-4 rounded-xl bg-red-50/70 hover:bg-red-100/70 border border-red-200/70 text-red-700 font-bold text-[11px] transition cursor-pointer"
                >
                  Cancel &amp; Keep My Cart (Order Not Confirmed)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
