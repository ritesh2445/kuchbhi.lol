'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const { toast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [age18, setAge18] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifyPath, setVerifyPath] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          username: username.toLowerCase(),
          email,
          city,
          country: 'IN',
          password,
          ageVerified18Plus: age18,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message || 'Registration failed.');
        return;
      }
      await refresh();
      toast('Account created! Verify your email to unlock full trust.', 'success');
      if (json.data?.verificationPreviewPath) {
        setVerifyPath(json.data.verificationPreviewPath);
      } else {
        router.push('/dashboard');
      }
    } catch {
      setError('Network error.');
    } finally {
      setBusy(false);
    }
  };

  if (verifyPath) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="kb-card p-8 bg-surface text-center space-y-4">
          <span className="kb-pill bg-acid text-[#0f0f0f]">You&apos;re In!</span>
          <h1 className="font-display font-black text-3xl">Verify your email</h1>
          <p className="text-sm text-muted">
            In production, we send this link via Resend. In local dev mode, click below to verify right away:
          </p>
          <div className="flex flex-col gap-2">
            <Link href={verifyPath} className="kb-btn bg-acid text-[#0f0f0f]">
              Verify Email Now →
            </Link>
            <Link href="/dashboard" className="kb-btn bg-paper text-sm">
              Skip to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="kb-card p-7 md:p-8 bg-surface">
        <span className="kb-pill bg-coral text-white mb-3 rotate-1">Adults 18+ Only</span>
        <h1 className="font-display font-black text-3xl tracking-tight mb-2">Join Ajeeb</h1>
        <p className="text-sm text-muted mb-6">
          Post wild 7-day drops, play Daily Dive, meet cool humans, never scroll in vain.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-coral text-white border-2 border-border text-xs font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="kb-label" htmlFor="name">Display Name</label>
              <input id="name" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="kb-input" placeholder="Riya Verma" />
            </div>
            <div>
              <label className="kb-label" htmlFor="username">Username</label>
              <input id="username" required value={username} onChange={(e) => setUsername(e.target.value)} className="kb-input font-mono" placeholder="riya_chaos" />
            </div>
          </div>

          <div>
            <label className="kb-label" htmlFor="email">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="kb-input" placeholder="you@domain.com" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="kb-label" htmlFor="city">City (optional)</label>
              <input id="city" value={city} onChange={(e) => setCity(e.target.value)} className="kb-input" placeholder="Mumbai" />
            </div>
            <div>
              <label className="kb-label" htmlFor="password">Password</label>
              <input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="kb-input" placeholder="8+ chars, 1 number" />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border-2 border-border bg-paper text-xs cursor-pointer">
            <input type="checkbox" required checked={age18} onChange={(e) => setAge18(e.target.checked)} className="mt-0.5 accent-coral w-4 h-4" />
            <span>I confirm I am <strong>18 years or older</strong> and agree to the <Link href="/terms" className="underline font-bold">Terms</Link> and <Link href="/safety" className="underline font-bold">Safety Policy</Link>.</span>
          </label>

          <button type="submit" disabled={busy} className="kb-btn bg-acid text-[#0f0f0f] w-full text-base">
            <Sparkles className="w-4 h-4" />
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-center text-muted mt-6">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-bold text-ink underline decoration-coral decoration-2">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
