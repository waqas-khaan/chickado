'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X, ArrowRight, Flame } from 'lucide-react';
import { useOrderConfirmationStore } from '@/lib/order-confirmation-store';

const RESTRICTED_PREFIXES = ['/cart', '/checkout', '/order-success', '/admin', '/pos'];
const POSTER_IMAGE_PATH = '/assets/banners/chickado-sp-soup-poster.webp';

function isRestrictedPath(rawPath: string): boolean {
  const path = (rawPath || '/').toLowerCase().replace(/\/+$/, '') || '/';
  return RESTRICTED_PREFIXES.some(
    (prefix) => path === prefix || path === `${prefix}.html` || path.startsWith(`${prefix}/`)
  );
}

export default function PromoPosterModal() {
  const pathname = usePathname() || '/';
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    const currentPath =
      typeof window !== 'undefined' && window.location.pathname
        ? window.location.pathname
        : pathname;
    const isNotFoundPage =
      typeof document !== 'undefined' && Boolean(document.querySelector('[data-not-found="true"]'));
    const hasPendingOrderModal = Boolean(
      useOrderConfirmationStore.getState().activeOrder ||
        useOrderConfirmationStore.getState().isModalOpen
    );

    if (!isRestrictedPath(currentPath) && !isNotFoundPage && !hasPendingOrderModal) {
      setIsOpen(true);
    }

    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
    // Run once on initial mount so navigating across pages doesn't re-open the ad
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hide immediately if user navigates into checkout, cart, or 404
  useEffect(() => {
    const isNotFoundPage =
      typeof document !== 'undefined' && Boolean(document.querySelector('[data-not-found="true"]'));
    if (isOpen && (isRestrictedPath(pathname) || isNotFoundPage)) {
      setIsOpen(false);
      setIsClosing(false);
    }
  }, [pathname, isOpen]);

  const handleClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
    }, 200);
  }, [isClosing]);

  // Lock body scroll, hide floating mobile bars, and support Escape key
  useEffect(() => {
    if (!mounted || !isOpen) {
      document.body.classList.remove('ad-poster-open');
      document.body.style.overflow = '';
      return;
    }

    document.body.classList.add('ad-poster-open');
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('ad-poster-open');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mounted, isOpen, handleClose]);

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      id="promo-poster-modal"
      data-ad-poster-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label="Chickado Special Soup Promotional Poster"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      className={`fixed inset-0 z-[999] flex items-center justify-center overflow-y-auto p-3 sm:p-6 bg-black/75 backdrop-blur-sm select-none transition-opacity duration-200 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100 animate-fadeIn'
      }`}
    >
      {/* Universally compatible responsive card for all mobile screens, tablets, and desktops */}
      <div
        className={`relative my-auto w-full max-w-[360px] sm:max-w-[430px] rounded-2xl sm:rounded-3xl overflow-hidden bg-[#3a050b] border border-amber-300/40 shadow-[0_24px_64px_rgba(0,0,0,0.75)] transition-transform duration-200 ${
          isClosing ? 'scale-95' : 'scale-100'
        }`}
      >
        {/* Top-right Close (X) Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close promotional poster"
          className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-black/70 hover:bg-black/90 active:scale-90 text-white border border-white/35 shadow-lg flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
        </button>

        {/* Clickable Ad Poster Image with intrinsic dimensions & universal max-height */}
        <Link
          href="/menu?category=soups"
          onClick={handleClose}
          className="block w-full bg-[#3a050b] overflow-hidden group focus:outline-none"
          aria-label="Order Chickado Special Soup for Rs 880"
        >
          <Image
            src={POSTER_IMAGE_PATH}
            alt="Warm & Comforting Chickado Special Soup — Rs. 880 Per Bowl. Order online at chickadopk.com"
            width={768}
            height={1024}
            unoptimized
            priority
            loading="eager"
            decoding="async"
            className="block w-full h-auto max-h-[74vh] object-contain mx-auto transition-transform duration-500 group-hover:scale-[1.015]"
          />
        </Link>

        {/* Responsive Bottom CTA Action Strip */}
        <div className="bg-gradient-to-r from-[#240307] via-[#34060b] to-[#240307] border-t border-amber-400/25 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2.5">
          <div className="min-w-0 flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 shrink-0">
              <Flame className="w-3.5 h-3.5 fill-amber-300" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-black text-white truncate uppercase tracking-wide">
                Chickado SP Soup
              </p>
              <p className="text-[10px] sm:text-[11px] font-bold text-amber-300 leading-tight">
                Rs 880 / Bowl
              </p>
            </div>
          </div>

          <Link
            href="/menu?category=soups"
            onClick={handleClose}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-500 hover:from-red-500 hover:to-amber-400 active:scale-95 text-white text-[11px] sm:text-xs font-black uppercase tracking-wider shadow-md shadow-red-600/30 transition"
          >
            <span>Order Now</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
          </Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
