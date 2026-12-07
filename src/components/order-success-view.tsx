'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Clock,
  Loader2,
  ShoppingBag,
} from 'lucide-react';
import { brandConfig } from '@/lib/brand';
import { formatCurrency } from '@/lib/format';
import { WhatsAppIcon } from '@/components/social-icons';
import WhatsAppDirectLink from '@/components/whatsapp-direct-link';
import {
  getLatestConfirmedOrderFromStorage,
  TrackedOrderRecord,
  useOrderConfirmationStore,
} from '@/lib/order-confirmation-store';

export default function OrderSuccessView() {
  const [mounted, setMounted] = useState(false);
  const storeConfirmedOrder = useOrderConfirmationStore((s) => s.confirmedOrder);
  const workflowStatus = useOrderConfirmationStore((s) => s.workflowStatus);
  const activeOrder = useOrderConfirmationStore((s) => s.activeOrder);
  const reopenPendingModal = useOrderConfirmationStore((s) => s.reopenPendingModal);
  const [storageConfirmed, setStorageConfirmed] = useState<TrackedOrderRecord | null>(
    null
  );

  useEffect(() => {
    setMounted(true);
    setStorageConfirmed(getLatestConfirmedOrderFromStorage());
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-md w-full glass-card rounded-[28px] p-8 text-center space-y-3 shadow-xl">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mx-auto" />
          <p className="text-xs font-bold text-neutral-600">
            Verifying your WhatsApp order confirmation...
          </p>
        </div>
      </div>
    );
  }

  const confirmedOrder =
    !activeOrder && workflowStatus === 'confirmed'
      ? storeConfirmedOrder?.status === 'CONFIRMED'
        ? storeConfirmedOrder
        : storageConfirmed
      : null;

  // Never show "Thank You for Ordering!" unless a confirmed WhatsApp order exists
  if (!confirmedOrder) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl mx-auto">
          <div className="glass-card rounded-[28px] p-8 sm:p-10 text-center space-y-4 shadow-xl border border-amber-200/80">
            <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto ring-4 ring-amber-500/10">
              {activeOrder ? (
                <Clock className="w-9 h-9" />
              ) : (
                <AlertCircle className="w-9 h-9" />
              )}
            </div>

            <div>
              <span className="text-xs font-black uppercase tracking-widest text-amber-600">
                Order Not Confirmed Yet
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 mt-1">
                WhatsApp Confirmation Required
              </h1>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto mt-2">
                {activeOrder
                  ? `Your order (${activeOrder.orderNumber}) has not been confirmed yet. Please send your order message on WhatsApp and confirm it to complete your order.`
                  : 'We could not verify a confirmed WhatsApp order. Please place your order from the cart or checkout and confirm once sent on WhatsApp.'}
              </p>
            </div>

            <div className="pt-3 flex flex-col sm:flex-row gap-3 justify-center">
              {activeOrder && (
                <button
                  type="button"
                  onClick={reopenPendingModal}
                  className="btn-whatsapp inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-black shadow-md cursor-pointer"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>Complete WhatsApp Confirmation</span>
                </button>
              )}

              <Link
                href="/checkout"
                className="btn-red inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-black shadow-md"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Checkout</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-8">
        {/* Celebration Header Card (Only after verified WhatsApp confirmation) */}
        <div className="glass-card rounded-[28px] p-8 sm:p-10 text-center space-y-4 shadow-xl">
          <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm ring-4 ring-emerald-500/10">
            <CheckCircle className="w-12 h-12 stroke-[2.5]" />
          </div>

          <div>
            <span className="text-xs font-black uppercase tracking-widest text-emerald-600">
              Order Confirmed via WhatsApp • {confirmedOrder.orderNumber}
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-neutral-900 mt-1">
              Thank You for Ordering!
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto mt-2 font-normal">
              Your order ({formatCurrency(confirmedOrder.details.total)}) has been confirmed. Our kitchen team is preparing your feast fresh and hot!
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
            <WhatsAppDirectLink
              phone={brandConfig.whatsappCleanNumber}
              message={`Hi ${brandConfig.name}! Following up on my confirmed order ${confirmedOrder.orderNumber}.`}
              className="btn-whatsapp inline-flex items-center justify-center gap-2 px-6 py-3.5 text-xs font-black shadow-md cursor-pointer"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span>Open WhatsApp Chat</span>
            </WhatsAppDirectLink>

            <Link
              href="/menu"
              className="glass-card hover:border-red-500 inline-flex items-center justify-center gap-2 px-6 py-3.5 text-neutral-800 rounded-xl font-bold text-xs transition"
            >
              <ShoppingBag className="w-4 h-4 text-red-600" />
              <span>Explore Menu</span>
            </Link>
          </div>
        </div>

        {/* Quick Contact & Store Info */}
        <div className="glass-card rounded-[24px] p-6 space-y-4 text-xs text-neutral-600">
          <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3">
            <h2 className="text-sm font-black uppercase text-neutral-900 tracking-wider">
              Store & Kitchen Contact
            </h2>
            <span className="text-emerald-600 font-bold">Open Daily</span>
          </div>
          <div className="space-y-2">
            <p><strong>Order Ref:</strong> {confirmedOrder.orderNumber}</p>
            <p><strong>Hotline:</strong> {brandConfig.phone}</p>
            <p><strong>WhatsApp:</strong> +{brandConfig.whatsappCleanNumber}</p>
            <p><strong>Address:</strong> {brandConfig.address}</p>
            <p><strong>Hours:</strong> {brandConfig.openingHours}</p>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="text-center">
          <Link
            href="/"
            className="text-xs text-neutral-500 hover:text-red-600 font-bold underline transition"
          >
            ← Back to Chickado Home
          </Link>
        </div>
      </div>
    </div>
  );
}
