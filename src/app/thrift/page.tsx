import React from 'react';
import type { Metadata } from 'next';
import { ThriftStoreClient } from '@/components/ThriftStoreClient';

export const metadata: Metadata = {
  title: 'Ajeeb Thrift Store — Underground Streetwear & Indie Brand Drops',
  description:
    'Discover indie streetwear, 1-of-1 thrift flips, sneakers, and Gen-Z brand drops on Ajeeb.lol. Brands can list products and drive direct Buy Now traffic.',
  alternates: { canonical: '/thrift' },
};

export default function ThriftPage() {
  return <ThriftStoreClient />;
}
