'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { refresh } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    sp.get('error') === 'google_not_configured'
      ? 'Google OAuth requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment variables.'
      : ''
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message || 'Could not log in.');
        return;
      }
      await refresh();
      toast('Welcome back to the chaos!', 'success');
      router.push(sp.get('next') || '/dashboard');
    } catch {
      setError('Network error.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="kb-card p-7 md:p-8 bg-surface">
        <span className="kb-pill bg-acid text-[#0f0f0f] mb-3 -rotate-2">Back for more?</span>
        <h1 className="font-display font-black text-3xl tracking-tight mb-2">Log in to KuchBhi</h1>
        <p className="text-sm text-muted mb-6">Life is boring. KuchBhi isn&apos;t.</p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-coral text-white border-2 border-border text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="kb-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="kb-input"
              placeholder="you@domain.com"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="kb-label mb-0" htmlFor="password">Password</label>
              <Link href="/auth/forgot-password" className="text-xs font-mono font-bold underline hover:text-coral">
                Forgot?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="kb-input"
              placeholder="••••••••"
            />
          </div>
          <button type="submit" disabled={busy} className="kb-btn bg-coral text-white w-full">
            <LogIn className="w-4 h-4" />
            {busy ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs font-mono text-muted">
          <span className="flex-1 h-0.5 bg-border/20" />
          OR
          <span className="flex-1 h-0.5 bg-border/20" />
        </div>

        <a href="/api/auth/google" className="kb-btn bg-paper w-full text-sm">
          Continue with Google
        </a>

        <p className="text-xs text-center text-muted mt-6">
          New here?{' '}
          <Link href="/auth/register" className="font-bold text-ink underline decoration-coral decoration-2">
            Create an 18+ account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto px-4 py-14 font-mono text-sm">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
