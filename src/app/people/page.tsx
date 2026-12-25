'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, UserPlus, MessageSquare, ShieldCheck, MapPin, Check, Heart } from 'lucide-react';
import { Avatar } from '@/components/ui/Primitives';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

interface PersonCard {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  locationCity: string;
  interests: string[];
  mutualInterests: string[];
  datingOptIn: boolean;
  avgRating: number;
  completedTasksCount: number;
  connectionStatus: string;
}

export default function PeoplePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [people, setPeople] = useState<PersonCard[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<Array<{ id: string; otherUser: { id: string; displayName: string; username: string } }>>([]);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [datingOnly, setDatingOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const prev = JSON.parse(localStorage.getItem('kb_quest_stamps') || '{}');
      localStorage.setItem('kb_quest_stamps', JSON.stringify({ ...prev, people: true }));
      window.dispatchEvent(new Event('kb:stamp'));
    } catch {
      // ignore
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (city.trim()) qs.set('city', city.trim());
    if (datingOnly) qs.set('datingOnly', 'true');
    const res = await fetch(`/api/users?${qs.toString()}`, { cache: 'no-store' });
    const json = await res.json();
    if (json.ok) setPeople(json.data.users);
    if (user) {
      const cRes = await fetch('/api/connections', { cache: 'no-store' });
      const cJson = await cRes.json();
      if (cJson.ok) {
        setPendingIncoming(
          cJson.data.connections.filter((c: { direction: string; status: string }) => c.direction === 'incoming' && c.status === 'pending')
        );
      }
    }
    setLoading(false);
  }, [q, city, datingOnly, user]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const sendConnect = async (targetUserId: string) => {
    if (!user) return toast('Sign in to send connection requests.', 'info');
    const res = await fetch('/api/connections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId }),
    });
    const json = await res.json();
    if (json.ok) {
      toast('Connection request sent!', 'success');
      load();
    } else {
      toast(json.error?.message || 'Could not send request.', 'error');
    }
  };

  const respondConnect = async (connectionId: string, action: 'accept' | 'reject') => {
    const res = await fetch('/api/connections', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, action }),
    });
    const json = await res.json();
    if (json.ok) {
      toast(action === 'accept' ? 'Connected! Say hi in messages.' : 'Request declined.', 'success');
      load();
    }
  };

  const startMessage = async (recipientId: string) => {
    if (!user) return toast('Sign in to start a chat.', 'info');
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipientId }),
    });
    const json = await res.json();
    if (json.ok) router.push(`/messages?conversation=${json.data.id}`);
    else toast(json.error?.message || 'Messaging restricted by user settings.', 'error');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      <div className="mb-8">
        <span className="kb-pill bg-violet text-white mb-2 -rotate-1">Social Discovery</span>
        <h1 className="font-display font-black text-4xl md:text-5xl tracking-tight">
          Meet interesting humans.
        </h1>
        <p className="text-sm text-muted mt-1">
          Find collaborators, quest buddies, or strictly opt-in 18+ meetup connections with mutual consent.
        </p>
      </div>

      {pendingIncoming.length > 0 && (
        <div className="kb-card p-5 bg-acid text-[#0f0f0f] mb-6 space-y-2">
          <p className="font-display font-black text-sm">Pending Connection Requests ({pendingIncoming.length})</p>
          <div className="flex flex-wrap gap-3">
            {pendingIncoming.map((req) => (
              <div key={req.id} className="flex items-center gap-2 bg-surface px-3 py-2 rounded-xl border-2 border-border">
                <span className="font-display font-bold text-sm">{req.otherUser.displayName}</span>
                <button type="button" onClick={() => respondConnect(req.id, 'accept')} className="kb-btn bg-acid text-[#0f0f0f] py-1 px-2 text-xs">
                  <Check className="w-3 h-3" /> Accept
                </button>
                <button type="button" onClick={() => respondConnect(req.id, 'reject')} className="kb-btn bg-paper py-1 px-2 text-xs">
                  Ignore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="kb-card p-4 bg-surface mb-7 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-0 sm:min-w-[200px] w-full relative">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, username, bio..." className="kb-input pl-10" />
        </div>
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="kb-input w-40" />
        <label className="inline-flex items-center gap-2 text-xs font-mono font-bold cursor-pointer px-2">
          <input type="checkbox" checked={datingOnly} onChange={(e) => setDatingOnly(e.target.checked)} className="accent-berry w-4 h-4" />
          <Heart className="w-3.5 h-3.5 text-berry" /> Opt-in Meetups Only
        </label>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => <div key={i} className="kb-card h-56 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {people.map((p, idx) => (
            <div key={p.id} className={`kb-card kb-card-hover p-5 bg-surface flex flex-col ${idx % 2 === 0 ? 'sm:-rotate-[0.6deg]' : 'sm:rotate-[0.6deg]'}`}>
              <div className="flex items-start gap-3 mb-3">
                <Avatar src={p.avatarUrl} name={p.displayName} size="lg" />
                <div className="min-w-0 flex-1">
                  <Link href={`/users/${p.username}`} className="font-display font-black text-lg hover:underline truncate block">
                    {p.displayName}
                  </Link>
                  <p className="font-mono text-xs text-muted">@{p.username}</p>
                  {p.locationCity && (
                    <p className="text-xs font-mono text-muted inline-flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {p.locationCity}
                    </p>
                  )}
                </div>
                {p.datingOptIn && (
                  <span className="kb-pill bg-berry text-white text-[10px]">
                    <ShieldCheck className="w-3 h-3" /> Opt-in
                  </span>
                )}
              </div>

              <p className="text-sm text-muted line-clamp-2 mb-3 flex-1">{p.bio || 'No bio yet — probably busy doing a side quest.'}</p>

              {p.mutualInterests.length > 0 && (
                <p className="text-[11px] font-mono font-bold text-coral mb-2">
                  Mutual: {p.mutualInterests.join(', ')}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5 mb-4">
                {p.interests.slice(0, 4).map((i) => (
                  <span key={i} className="px-2 py-0.5 rounded-full bg-paper border border-border text-[10px] font-mono font-bold">
                    {i}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-3 border-t-2 border-dashed border-border/25">
                {p.connectionStatus === 'accepted' ? (
                  <span className="kb-pill bg-acid text-[#0f0f0f] flex-1 justify-center py-2">Connected</span>
                ) : p.connectionStatus === 'pending_sent' ? (
                  <span className="kb-pill bg-surface-2 flex-1 justify-center py-2">Requested</span>
                ) : (
                  <button type="button" onClick={() => sendConnect(p.id)} className="kb-btn bg-acid text-[#0f0f0f] flex-1 py-2 text-xs">
                    <UserPlus className="w-3.5 h-3.5" /> Connect
                  </button>
                )}
                <button type="button" onClick={() => startMessage(p.id)} className="kb-btn bg-paper py-2 px-3 text-xs" aria-label="Message user">
                  <MessageSquare className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
