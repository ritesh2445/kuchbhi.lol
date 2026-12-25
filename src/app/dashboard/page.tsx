'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Bell, CheckCheck, Trash2, Save, ExternalLink } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { formatMoney, formatRelativeTime, formatTimeLeft } from '@/lib/format';

type Tab = 'overview' | 'my-tasks' | 'applications' | 'assignments' | 'saved' | 'transactions' | 'notifications' | 'settings';

interface DashboardData {
  summary: {
    earningsMinor: number;
    spendingMinor: number;
    activeTasksCount: number;
    completedTasksCount: number;
    avgRating: number;
    reputationScore: number;
  };
  myTasks: Array<{ id: string; title: string; status: string; taskType: string; rewardAmountMinor: number; currency: string; applicationsCount: number; expiresAt: string | null; categoryName: string; categoryColor: string }>;
  myApplications: Array<{ id: string; taskId: string; taskTitle: string; taskStatus: string; status: string; pitch: string; taskType: string; rewardAmountMinor: number; currency: string; createdAt: string }>;
  assignments: Array<{ id: string; taskId: string; taskTitle: string; taskStatus: string; assignmentStatus: string; role: string; taskType: string; rewardAmountMinor: number; currency: string }>;
  savedTasks: Array<{ id: string; title: string; status: string; taskType: string; rewardAmountMinor: number; currency: string; expiresAt: string | null; categoryName: string; categoryColor: string }>;
  transactions: Array<{ id: string; taskId: string; taskTitle: string; direction: string; counterparty: string; provider: string; grossAmountMinor: number; commissionAmountMinor: number; netAmountMinor: number; currency: string; status: string; createdAt: string }>;
  notifications: Array<{ id: string; title: string; body: string; linkUrl: string | null; isRead: boolean; createdAt: string }>;
}

function DashboardClient() {
  const sp = useSearchParams();
  const { user, refresh: refreshAuth } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>((sp.get('tab') as Tab) || 'overview');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = sp.get('tab') as Tab | null;
    if (t && ['overview', 'my-tasks', 'applications', 'assignments', 'saved', 'transactions', 'notifications', 'settings'].includes(t)) {
      setTab(t);
    }
  }, [sp]);

  // Settings state
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [locationCity, setLocationCity] = useState('');
  const [interestsRaw, setInterestsRaw] = useState('');
  const [skillsRaw, setSkillsRaw] = useState('');
  const [profileVisibility, setProfileVisibility] = useState<'public' | 'connections' | 'private'>('public');
  const [allowMessagesFrom, setAllowMessagesFrom] = useState<'everyone' | 'connections' | 'task_participants'>('everyone');
  const [datingOptIn, setDatingOptIn] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [dRes, pRes] = await Promise.all([
        fetch('/api/dashboard', { cache: 'no-store' }),
        fetch('/api/profile', { cache: 'no-store' }),
      ]);
      const dJson = await dRes.json();
      if (dJson.ok) setData(dJson.data);
      const pJson = await pRes.json();
      if (pJson.ok && pJson.data) {
        setDisplayName(pJson.data.displayName || '');
        setBio(pJson.data.bio || '');
        setLocationCity(pJson.data.locationCity || '');
        setInterestsRaw((pJson.data.interests || []).join(', '));
        setSkillsRaw((pJson.data.skills || []).join(', '));
        setProfileVisibility(pJson.data.profileVisibility || 'public');
        setAllowMessagesFrom(pJson.data.allowMessagesFrom || 'everyone');
        setDatingOptIn(Boolean(pJson.data.datingOptIn));
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await fetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    toast('All notifications marked read.', 'success');
    load();
    refreshAuth();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName,
        bio,
        locationCity,
        interests: interestsRaw.split(',').map((s) => s.trim()).filter(Boolean),
        skills: skillsRaw.split(',').map((s) => s.trim()).filter(Boolean),
        profileVisibility,
        allowMessagesFrom,
        datingOptIn,
      }),
    });
    if ((await res.json()).ok) {
      toast('Profile & privacy settings saved!', 'success');
      refreshAuth();
    } else {
      toast('Could not save settings.', 'error');
    }
  };

  const deleteAccount = async () => {
    if (!confirm('Delete your account? Your public profile and PII will be anonymized. Legal and financial records remain archived per retention rules.')) return;
    const res = await fetch('/api/account', { method: 'DELETE' });
    if ((await res.json()).ok) {
      window.location.href = '/';
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8 bg-surface">
          <h1 className="font-display font-black text-2xl mb-3">Sign in to view your dashboard</h1>
          <Link href="/auth/login?next=/dashboard" className="kb-btn bg-acid text-[#0f0f0f]">Log in →</Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'my-tasks', label: 'My Tasks' },
    { id: 'applications', label: 'Applications' },
    { id: 'assignments', label: 'Active' },
    { id: 'saved', label: 'Saved' },
    { id: 'transactions', label: 'Payments' },
    { id: 'notifications', label: 'Alerts' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs text-muted uppercase">@{user.username} · {user.emailVerified ? 'Verified' : 'Unverified email'}</p>
          <h1 className="font-display font-black text-3xl md:text-4xl tracking-tight">
            Yo, {user.displayName}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link href="/tasks/new" className="kb-btn bg-coral text-white text-sm">+ Post Task</Link>
          <Link href="/messages" className="kb-btn bg-surface text-sm">Messages</Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`kb-pill shrink-0 cursor-pointer py-2 px-3.5 ${
              tab === t.id ? 'bg-[#0f0f0f] text-acid' : 'bg-surface hover:bg-surface-2'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="kb-card p-10 animate-pulse h-64" />
      ) : (
        <>
          {tab === 'overview' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <div className="kb-card p-5 bg-acid text-[#0f0f0f]">
                <p className="font-mono text-xs uppercase opacity-75">Net Earnings</p>
                <p className="font-display font-black text-3xl mt-1">{formatMoney(data.summary.earningsMinor, 'INR')}</p>
              </div>
              <div className="kb-card p-5 bg-surface">
                <p className="font-mono text-xs uppercase text-muted">Total Spent</p>
                <p className="font-display font-black text-3xl mt-1">{formatMoney(data.summary.spendingMinor, 'INR')}</p>
              </div>
              <div className="kb-card p-5 bg-sky text-[#0f0f0f]">
                <p className="font-mono text-xs uppercase opacity-75">Completed Quests</p>
                <p className="font-display font-black text-3xl mt-1">{data.summary.completedTasksCount}</p>
              </div>
              <div className="kb-card p-5 bg-surface">
                <p className="font-mono text-xs uppercase text-muted">Reputation</p>
                <p className="font-display font-black text-3xl mt-1">{data.summary.reputationScore} <span className="text-sm font-mono">★{data.summary.avgRating || '—'}</span></p>
              </div>
            </div>
          )}

          {(tab === 'overview' || tab === 'my-tasks') && (
            <div className="kb-card p-6 bg-surface mb-6">
              <h2 className="font-display font-black text-xl mb-4">My Posted Tasks ({data.myTasks.length})</h2>
              {data.myTasks.length === 0 ? (
                <p className="text-sm text-muted">No tasks posted yet. <Link href="/tasks/new" className="underline font-bold">Drop your first one!</Link></p>
              ) : (
                <div className="space-y-2.5">
                  {data.myTasks.map((t) => (
                    <Link key={t.id} href={`/tasks/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-paper border-2 border-border hover:bg-acid hover:text-[#0f0f0f] transition-colors">
                      <div>
                        <p className="font-display font-bold text-sm">{t.title}</p>
                        <p className="text-xs font-mono opacity-75">{t.categoryName} · {t.applicationsCount} applicants · {formatTimeLeft(t.expiresAt).label}</p>
                      </div>
                      <span className="kb-pill bg-surface text-ink">{t.status}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'applications' && (
            <div className="kb-card p-6 bg-surface space-y-3">
              <h2 className="font-display font-black text-xl">My Applications ({data.myApplications.length})</h2>
              {data.myApplications.length === 0 && <p className="text-sm text-muted">You haven&apos;t applied to any drops yet.</p>}
              {data.myApplications.map((a) => (
                <Link key={a.id} href={`/tasks/${a.taskId}`} className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-paper border-2 border-border">
                  <div>
                    <p className="font-display font-bold text-sm">{a.taskTitle}</p>
                    <p className="text-xs text-muted line-clamp-1">{a.pitch}</p>
                  </div>
                  <span className="kb-pill bg-acid text-[#0f0f0f]">{a.status}</span>
                </Link>
              ))}
            </div>
          )}

          {tab === 'assignments' && (
            <div className="kb-card p-6 bg-surface space-y-3">
              <h2 className="font-display font-black text-xl">Active & Completed Assignments ({data.assignments.length})</h2>
              {data.assignments.length === 0 && <p className="text-sm text-muted">No active assignments yet.</p>}
              {data.assignments.map((a) => (
                <Link key={a.id} href={`/tasks/${a.taskId}`} className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-paper border-2 border-border">
                  <div>
                    <p className="font-display font-bold text-sm">{a.taskTitle}</p>
                    <p className="text-xs font-mono text-muted">Role: {a.role} · Task: {a.taskStatus}</p>
                  </div>
                  <span className="kb-pill bg-sky text-[#0f0f0f]">{a.assignmentStatus}</span>
                </Link>
              ))}
            </div>
          )}

          {tab === 'saved' && (
            <div className="kb-card p-6 bg-surface space-y-3">
              <h2 className="font-display font-black text-xl">Saved Tasks ({data.savedTasks.length})</h2>
              {data.savedTasks.length === 0 && <p className="text-sm text-muted">Heart a task or save a Surprise Me spin to stash it here.</p>}
              {data.savedTasks.map((t) => (
                <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center justify-between gap-2 p-3.5 rounded-xl bg-paper border-2 border-border">
                  <div>
                    <p className="font-display font-bold text-sm">{t.title}</p>
                    <p className="text-xs font-mono text-muted">{t.categoryName} · {formatTimeLeft(t.expiresAt).label}</p>
                  </div>
                  <ExternalLink className="w-4 h-4" />
                </Link>
              ))}
            </div>
          )}

          {tab === 'transactions' && (
            <div className="kb-card p-6 bg-surface space-y-3 overflow-x-auto">
              <h2 className="font-display font-black text-xl">Transactions & Earnings ({data.transactions.length})</h2>
              <p className="text-xs font-mono text-muted">Verified webhook ledger. Sandbox mode does not process real money.</p>
              {data.transactions.length === 0 ? (
                <p className="text-sm text-muted">No transactions recorded yet.</p>
              ) : (
                <table className="w-full text-left text-xs font-mono">
                  <thead className="border-b-2 border-border">
                    <tr>
                      <th className="py-2 pr-3">Task</th>
                      <th className="py-2 pr-3">Direction</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2 pr-3">Fee</th>
                      <th className="py-2 pr-3">Net</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.transactions.map((tx) => (
                      <tr key={tx.id} className="border-b border-border/20">
                        <td className="py-2.5 pr-3 font-sans font-bold"><Link href={`/tasks/${tx.taskId}`} className="hover:underline">{tx.taskTitle}</Link></td>
                        <td className="py-2.5 pr-3">{tx.direction} ({tx.counterparty})</td>
                        <td className="py-2.5 pr-3">{formatMoney(tx.grossAmountMinor, tx.currency)}</td>
                        <td className="py-2.5 pr-3">{formatMoney(tx.commissionAmountMinor, tx.currency)}</td>
                        <td className="py-2.5 pr-3 font-bold">{formatMoney(tx.netAmountMinor, tx.currency)}</td>
                        <td className="py-2.5 uppercase font-bold text-coral">{tx.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="kb-card p-6 bg-surface space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-black text-xl flex items-center gap-2"><Bell className="w-5 h-5" /> Notifications</h2>
                <button type="button" onClick={markAllRead} className="kb-btn bg-paper py-1.5 px-3 text-xs">
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
              </div>
              {data.notifications.length === 0 && <p className="text-sm text-muted">All quiet for now.</p>}
              {data.notifications.map((n) => (
                <div key={n.id} className={`p-3.5 rounded-xl border-2 border-border ${n.isRead ? 'bg-paper opacity-75' : 'bg-acid/30'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-sm">{n.title}</p>
                    <span className="text-[10px] font-mono text-muted">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                  <p className="text-xs text-muted mt-0.5">{n.body}</p>
                  {n.linkUrl && <Link href={n.linkUrl} className="text-xs font-mono font-bold underline mt-1 inline-block">Open →</Link>}
                </div>
              ))}
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-6">
              <form onSubmit={saveSettings} className="kb-card p-6 bg-surface space-y-4">
                <h2 className="font-display font-black text-xl">Profile & Privacy Settings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="kb-label">Display Name</label>
                    <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="kb-input" />
                  </div>
                  <div>
                    <label className="kb-label">City</label>
                    <input value={locationCity} onChange={(e) => setLocationCity(e.target.value)} className="kb-input" />
                  </div>
                </div>
                <div>
                  <label className="kb-label">Bio</label>
                  <textarea value={bio} onChange={(e) => setBio(e.target.value)} className="kb-input" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="kb-label">Interests (comma-separated)</label>
                    <input value={interestsRaw} onChange={(e) => setInterestsRaw(e.target.value)} className="kb-input" placeholder="Photography, Gaming, Chai" />
                  </div>
                  <div>
                    <label className="kb-label">Skills (comma-separated)</label>
                    <input value={skillsRaw} onChange={(e) => setSkillsRaw(e.target.value)} className="kb-input" placeholder="Figma, Video Editing" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="kb-label">Profile Visibility</label>
                    <select value={profileVisibility} onChange={(e) => setProfileVisibility(e.target.value as 'public' | 'connections' | 'private')} className="kb-input">
                      <option value="public">Public</option>
                      <option value="connections">Connections only</option>
                      <option value="private">Private</option>
                    </select>
                  </div>
                  <div>
                    <label className="kb-label">Who can message me?</label>
                    <select value={allowMessagesFrom} onChange={(e) => setAllowMessagesFrom(e.target.value as 'everyone' | 'connections' | 'task_participants')} className="kb-input">
                      <option value="everyone">Everyone</option>
                      <option value="connections">Connections only</option>
                      <option value="task_participants">Task participants & connections</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                  <input type="checkbox" checked={datingOptIn} onChange={(e) => setDatingOptIn(e.target.checked)} className="w-4 h-4 accent-berry" />
                  Opt into Dating & Meetups (18+ strictly mutual consent)
                </label>
                <button type="submit" className="kb-btn bg-acid text-[#0f0f0f] text-sm">
                  <Save className="w-4 h-4" /> Save Settings
                </button>
              </form>

              <div className="kb-card p-6 bg-surface border-coral">
                <h3 className="font-display font-black text-lg text-coral mb-2">Danger Zone — Account Deletion</h3>
                <p className="text-xs text-muted mb-4">
                  Anonymizes your profile, email, and sessions while keeping financial transactions and security audit logs per legal retention rules.
                </p>
                <button type="button" onClick={deleteAccount} className="kb-btn bg-coral text-white text-xs">
                  <Trash2 className="w-3.5 h-3.5" /> Delete My Account
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-10 font-mono text-sm">Loading dashboard...</div>}>
      <DashboardClient />
    </Suspense>
  );
}
