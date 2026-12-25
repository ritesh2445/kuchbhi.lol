'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';

function VerifyContent() {
  const sp = useSearchParams();
  const token = sp.get('token') || '';
  const { refresh } = useAuth();
  const [state, setState] = useState<'loading' | 'ok' | 'err'>('loading');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!token) {
      setState('err');
      setMsg('Missing verification token.');
      return;
    }
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then((r) => r.json())
      .then(async (j) => {
        if (j.ok) {
          setState('ok');
          await refresh();
        } else {
          setState('err');
          setMsg(j.error?.message || 'Verification failed.');
        }
      })
      .catch(() => {
        setState('err');
        setMsg('Network error.');
      });
  }, [token, refresh]);

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">
      <div className="kb-card p-8 bg-surface">
        {state === 'loading' && <p className="font-mono text-sm">Verifying token...</p>}
        {state === 'ok' && (
          <>
            <CheckCircle2 className="w-12 h-12 mx-auto text-ink bg-acid p-2 rounded-2xl border-2 border-border mb-4" />
            <h1 className="font-display font-black text-3xl mb-2">Email verified!</h1>
            <p className="text-sm text-muted mb-6">Your account is fully unlocked. Go make something weird happen.</p>
            <Link href="/dashboard" className="kb-btn bg-acid text-[#0f0f0f]">Open Dashboard →</Link>
          </>
        )}
        {state === 'err' && (
          <>
            <AlertTriangle className="w-12 h-12 mx-auto text-white bg-coral p-2 rounded-2xl border-2 border-border mb-4" />
            <h1 className="font-display font-black text-2xl mb-2">Link invalid</h1>
            <p className="text-sm text-muted mb-6">{msg}</p>
            <Link href="/dashboard" className="kb-btn bg-paper">Go Home</Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={<div className="max-w-md mx-auto px-4 py-16 font-mono text-sm">Loading...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
