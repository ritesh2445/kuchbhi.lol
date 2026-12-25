'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);
  const [devPath, setDevPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      setDone(true);
      if (json.data?.devPreviewPath) setDevPath(json.data.devPreviewPath);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="kb-card p-8 bg-surface">
        <h1 className="font-display font-black text-3xl mb-2">Forgot password?</h1>
        <p className="text-sm text-muted mb-6">Happens to the best humans. Drop your email for a reset link.</p>
        {done ? (
          <div className="space-y-4">
            <p className="p-3 rounded-xl bg-acid text-[#0f0f0f] border-2 border-border text-sm font-bold">
              If that email exists on KuchBhi, a reset link is on its way.
            </p>
            {devPath && (
              <Link href={devPath} className="kb-btn bg-coral text-white w-full text-sm">
                Dev Preview: Open Reset Link →
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="kb-input" placeholder="you@domain.com" />
            <button type="submit" disabled={busy} className="kb-btn bg-coral text-white w-full">
              {busy ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
