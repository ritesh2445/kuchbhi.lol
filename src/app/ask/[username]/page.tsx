import React from 'react';
import type { Metadata } from 'next';
import { AnonAskClient } from '@/components/AnonAskClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `Send @${username} an Anonymous Ask | Ajeeb.lol`,
    description: `Drop an anonymous confession, question, or dare for @${username} on Ajeeb.lol — zero login required.`,
  };
}

export default async function UserAskPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  return <AnonAskClient username={username} />;
}
