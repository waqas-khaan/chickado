import React from 'react';
import OrderSuccessView from '@/components/order-success-view';

interface OrderSuccessProps {
  params: Promise<{ orderNumber: string }>;
}

export function generateStaticParams() {
  return [
    { orderNumber: 'confirmed' },
  ];
}

export const dynamicParams = false;

export default async function OrderSuccessPage({ params }: OrderSuccessProps) {
  await params;
  return <OrderSuccessView />;
}
