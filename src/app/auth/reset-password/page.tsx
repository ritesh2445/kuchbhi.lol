'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function ResetForm() {
  const sp = useSearchParams();
  const token = sp.get('token') || '';
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message || 'Reset failed.');
        return;
      }
      setDone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="kb-card p-8 bg-surface">
        <h1 className="font-display font-black text-3xl mb-3">Set new password</h1>
        {done ? (
          <div className="space-y-4">
            <p className="p-3 rounded-xl bg-acid text-[#0f0f0f] border-2 border-border text-sm font-bold">
              Password updated! All old sessions signed out.
            </p>
            <Link href="/auth/login" className="kb-btn bg-coral text-white w-full">Log in →</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="p-3 rounded-xl bg-coral text-white text-xs font-bold">{error}</div>}
            <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="kb-input" placeholder="New password (8+ chars, 1 number)" />
            <button type="submit" disabled={busy} className="kb-btn bg-acid text-[#0f0f0f] w-full">
              {busy ? 'Updating...' : 'Save Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto px-4 py-14 font-mono text-sm">Loading...</div>}>
      <ResetForm />
    </Suspense>
  );
}
