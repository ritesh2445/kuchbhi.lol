'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, RefreshCw, Star, Trash2, Check, Ban } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { formatMoney, formatRelativeTime, getContrastTextColor } from '@/lib/format';

type AdminTab = 'overview' | 'users' | 'tasks' | 'reports' | 'transactions' | 'categories' | 'settings' | 'audit';

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<Record<string, number> | null>(null);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [tasks, setTasks] = useState<Array<Record<string, unknown>>>([]);
  const [reports, setReports] = useState<Array<Record<string, unknown>>>([]);
  const [transactions, setTransactions] = useState<Array<Record<string, unknown>>>([]);
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [commissionBps, setCommissionBps] = useState(1500);
  const [bannerText, setBannerText] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#C8FF00');
  const [searchQ, setSearchQ] = useState('');

  const isStaff = user && ['support_agent', 'moderator', 'admin', 'super_admin'].includes(user.role);

  const loadTab = useCallback(async () => {
    if (!isStaff) return;
    if (tab === 'overview') {
      const r = await (await fetch('/api/admin/overview', { cache: 'no-store' })).json();
      if (r.ok) setOverview(r.data);
    } else if (tab === 'users') {
      const r = await (await fetch(`/api/admin/users?q=${encodeURIComponent(searchQ)}`, { cache: 'no-store' })).json();
      if (r.ok) setUsers(r.data.users);
    } else if (tab === 'tasks') {
      const r = await (await fetch('/api/admin/tasks', { cache: 'no-store' })).json();
      if (r.ok) setTasks(r.data.tasks);
    } else if (tab === 'reports') {
      const r = await (await fetch('/api/admin/reports', { cache: 'no-store' })).json();
      if (r.ok) setReports(r.data.reports);
    } else if (tab === 'transactions') {
      const r = await (await fetch('/api/admin/transactions', { cache: 'no-store' })).json();
      if (r.ok) setTransactions(r.data.transactions);
    } else if (tab === 'categories') {
      const r = await (await fetch('/api/admin/categories', { cache: 'no-store' })).json();
      if (r.ok) setCategories(r.data.categories);
    } else if (tab === 'settings') {
      const r = await (await fetch('/api/admin/settings', { cache: 'no-store' })).json();
      if (r.ok) {
        setCommissionBps(r.data.commissionRateBps);
        setBannerText(r.data.homepageAnnouncement?.text || '');
      }
    } else if (tab === 'audit') {
      const r = await (await fetch('/api/admin/audit', { cache: 'no-store' })).json();
      if (r.ok) setAuditLogs(r.data.auditLogs);
    }
  }, [isStaff, tab, searchQ]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  if (!authLoading && (!user || !isStaff)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8 bg-surface">
          <ShieldAlert className="w-10 h-10 mx-auto text-coral mb-3" />
          <h1 className="font-display font-black text-2xl mb-2">Staff access only</h1>
          <p className="text-sm text-muted mb-5">This console requires an authorized Ajeeb staff role.</p>
          <Link href="/" className="kb-btn bg-acid text-[#0f0f0f]">Return Home</Link>
        </div>
      </div>
    );
  }

  const runExpiry = async () => {
    const r = await (await fetch('/api/cron/expire', { method: 'POST' })).json();
    if (r.ok) {
      toast(`Expiry sweep done: ${r.data.expiredTasks} tasks, ${r.data.expiredApplications} apps expired.`, 'success');
      loadTab();
    } else {
      toast(r.error?.message || 'Expiry job failed.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <span className="kb-pill bg-coral text-white mb-1">Role: {user?.role}</span>
          <h1 className="font-display font-black text-3xl md:text-4xl">Ajeeb Admin Console</h1>
        </div>
        <button type="button" onClick={runExpiry} className="kb-btn bg-acid text-[#0f0f0f] text-xs">
          <RefreshCw className="w-4 h-4" /> Run 7-Day Expiry Sweep
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {(['overview', 'users', 'tasks', 'reports', 'transactions', 'categories', 'settings', 'audit'] as AdminTab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`kb-pill shrink-0 cursor-pointer py-2 px-3.5 ${
              tab === t ? 'bg-[#0f0f0f] text-acid' : 'bg-surface hover:bg-surface-2'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="kb-card p-5 bg-surface"><p className="font-mono text-xs text-muted">Users</p><p className="font-display font-black text-3xl">{overview.totalUsers}</p></div>
          <div className="kb-card p-5 bg-acid text-[#0f0f0f]"><p className="font-mono text-xs">Active Tasks</p><p className="font-display font-black text-3xl">{overview.activeTasks}</p></div>
          <div className="kb-card p-5 bg-surface"><p className="font-mono text-xs text-muted">Expired Tasks</p><p className="font-display font-black text-3xl">{overview.expiredTasks}</p></div>
          <div className="kb-card p-5 bg-coral text-white"><p className="font-mono text-xs">Open Reports</p><p className="font-display font-black text-3xl">{overview.openReports}</p></div>
          <div className="kb-card p-5 bg-surface"><p className="font-mono text-xs text-muted">Total Transactions</p><p className="font-display font-black text-3xl">{overview.totalTransactions}</p></div>
          <div className="kb-card p-5 bg-sky text-[#0f0f0f]"><p className="font-mono text-xs">Total Orders</p><p className="font-display font-black text-3xl">{overview.totalTransactions || 0}</p></div>
          <div className="kb-card p-5 bg-surface"><p className="font-mono text-xs text-muted">100% Brand Revenue</p><p className="font-display font-black text-3xl">{formatMoney(overview.brandRevenueMinor || overview.commissionRevenueMinor || 0, 'INR')}</p></div>
        </div>
      )}

      {tab === 'users' && (
        <div className="kb-card p-5 bg-surface space-y-4 overflow-x-auto">
          <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search email, username, display name..." className="kb-input max-w-sm" />
          <table className="w-full text-xs font-mono text-left">
            <thead className="border-b-2 border-border"><tr><th className="py-2 pr-3">User</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={String(u.id)} className="border-b border-border/20">
                  <td className="py-2.5 pr-3"><div className="font-sans font-bold">{String(u.displayName)}</div><div>@{String(u.username)} · {String(u.email)}</div></td>
                  <td className="py-2.5 pr-3 uppercase">{String(u.role)}</td>
                  <td className="py-2.5 pr-3 uppercase">{String(u.status)}</td>
                  <td className="py-2.5 flex gap-2">
                    {u.status === 'active' ? (
                      <button type="button" onClick={async () => {
                        const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: u.id, action: 'suspend', reason: 'Admin review' }) });
                        if ((await res.json()).ok) { toast('User suspended', 'success'); loadTab(); } else toast('Insufficient role', 'error');
                      }} className="kb-btn bg-coral text-white py-1 px-2 text-[10px]"><Ban className="w-3 h-3" /> Suspend</button>
                    ) : (
                      <button type="button" onClick={async () => {
                        const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: u.id, action: 'restore' }) });
                        if ((await res.json()).ok) { toast('User restored', 'success'); loadTab(); }
                      }} className="kb-btn bg-acid text-[#0f0f0f] py-1 px-2 text-[10px]">Restore</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="kb-card p-5 bg-surface space-y-3 overflow-x-auto">
          <table className="w-full text-xs font-mono text-left">
            <thead className="border-b-2 border-border"><tr><th className="py-2 pr-3">Task</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Reward</th><th className="py-2">Moderation</th></tr></thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={String(t.id)} className="border-b border-border/20">
                  <td className="py-2.5 pr-3"><Link href={`/tasks/${String(t.id)}`} className="font-sans font-bold hover:underline">{String(t.title)}</Link><div className="text-muted">@{String(t.creatorUsername)} · {String(t.categoryName)} {t.isDemoSeed ? '(seed)' : ''}</div></td>
                  <td className="py-2.5 pr-3 uppercase">{String(t.status)}</td>
                  <td className="py-2.5 pr-3">{t.taskType === 'paid' ? formatMoney(Number(t.rewardAmountMinor), String(t.currency)) : 'FREE'}</td>
                  <td className="py-2.5 flex gap-2">
                    <button type="button" onClick={async () => {
                      await fetch('/api/admin/tasks', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ taskId: t.id, action: t.isFeatured ? 'unfeature' : 'feature' }) });
                      loadTab();
                    }} className={`kb-btn py-1 px-2 text-[10px] ${t.isFeatured ? 'bg-acid text-[#0f0f0f]' : 'bg-paper'}`}><Star className="w-3 h-3" /> {t.isFeatured ? 'Featured' : 'Feature'}</button>
                    {t.status !== 'removed' && (
                      <button type="button" onClick={async () => {
                        await fetch('/api/admin/tasks', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ taskId: t.id, action: 'remove', reason: 'Moderator action' }) });
                        toast('Task removed', 'success'); loadTab();
                      }} className="kb-btn bg-coral text-white py-1 px-2 text-[10px]"><Trash2 className="w-3 h-3" /> Remove</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="kb-card p-5 bg-surface space-y-3">
          {reports.length === 0 && <p className="text-sm text-muted">Clean queue! Zero reports.</p>}
          {reports.map((r) => (
            <div key={String(r.id)} className="p-4 rounded-xl bg-paper border-2 border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display font-bold text-sm">{String(r.targetType).toUpperCase()} · {String(r.reason)}</p>
                <p className="text-xs font-mono text-muted">By @{String(r.reporterUsername)} · Target: {String(r.targetId)} · {String(r.status)}</p>
                {Boolean(r.details) && <p className="text-xs mt-1">{String(r.details)}</p>}
              </div>
              {r.status === 'open' && (
                <div className="flex gap-2">
                  <button type="button" onClick={async () => {
                    await fetch('/api/admin/reports', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId: r.id, status: 'resolved', resolutionNote: 'Reviewed & resolved' }) });
                    loadTab();
                  }} className="kb-btn bg-acid text-[#0f0f0f] py-1 px-3 text-xs"><Check className="w-3.5 h-3.5" /> Resolve</button>
                  <button type="button" onClick={async () => {
                    await fetch('/api/admin/reports', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reportId: r.id, status: 'dismissed' }) });
                    loadTab();
                  }} className="kb-btn bg-surface py-1 px-3 text-xs">Dismiss</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'transactions' && (
        <div className="kb-card p-5 bg-surface overflow-x-auto">
          {transactions.length === 0 ? <p className="text-sm text-muted">No transactions yet.</p> : (
            <table className="w-full text-xs font-mono text-left">
              <thead className="border-b-2 border-border"><tr><th className="py-2 pr-3">Task</th><th className="py-2 pr-3">Parties</th><th className="py-2 pr-3">Gross / Fee</th><th className="py-2 pr-3">Status</th><th className="py-2">Admin</th></tr></thead>
              <tbody>
                {transactions.map((tx) => (
                  <tr key={String(tx.id)} className="border-b border-border/20">
                    <td className="py-2.5 pr-3 font-sans font-bold">{String(tx.taskTitle)}</td>
                    <td className="py-2.5 pr-3">@{String(tx.payerUsername)} → @{String(tx.payeeUsername)}</td>
                    <td className="py-2.5 pr-3">{formatMoney(Number(tx.grossAmountMinor), String(tx.currency))} / {formatMoney(Number(tx.commissionAmountMinor), String(tx.currency))}</td>
                    <td className="py-2.5 pr-3 uppercase font-bold">{String(tx.status)}</td>
                    <td className="py-2.5 flex gap-2">
                      {['paid', 'completion_pending', 'settled'].includes(String(tx.status)) && (
                        <button type="button" onClick={async () => {
                          await fetch('/api/admin/transactions', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ transactionId: tx.id, action: 'refund', reason: 'Admin refund' }) });
                          toast('Refunded', 'success'); loadTab();
                        }} className="kb-btn bg-coral text-white py-1 px-2 text-[10px]">Refund</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'categories' && (
        <div className="kb-card p-5 bg-surface space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await (await fetch('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newCatName, color: newCatColor }) })).json();
              if (r.ok) { toast('Category added!', 'success'); setNewCatName(''); loadTab(); }
            }}
            className="flex flex-wrap gap-2"
          >
            <input required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="New category name" className="kb-input max-w-xs" />
            <input type="color" value={newCatColor} onChange={(e) => setNewCatColor(e.target.value)} className="w-12 h-11 rounded-xl border-2 border-border cursor-pointer" />
            <button type="submit" className="kb-btn bg-acid text-[#0f0f0f] text-xs">Add Category</button>
          </form>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <span
                key={String(c.id)}
                className="kb-pill"
                style={{
                  backgroundColor: String(c.color),
                  color: getContrastTextColor(String(c.color)),
                }}
              >
                {String(c.name)}
              </span>
            ))}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await (await fetch('/api/admin/settings', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                commissionRateBps: Number(commissionBps),
                homepageAnnouncement: { enabled: true, text: bannerText, ctaLabel: 'Drop a task', ctaHref: '/tasks/new' },
              }),
            })).json();
            if (r.ok) toast('Platform settings updated!', 'success');
            else toast(r.error?.message || 'Admin role required.', 'error');
          }}
          className="kb-card p-6 bg-surface space-y-4 max-w-xl"
        >
          <div>
            <label className="kb-label">Platform Commission (basis points, 1500 = 15%)</label>
            <input type="number" min={0} max={5000} value={commissionBps} onChange={(e) => setCommissionBps(Number(e.target.value))} className="kb-input font-mono" />
          </div>
          <div>
            <label className="kb-label">Homepage Top Banner Copy</label>
            <input value={bannerText} onChange={(e) => setBannerText(e.target.value)} className="kb-input" />
          </div>
          <button type="submit" className="kb-btn bg-acid text-[#0f0f0f] text-sm">Save Settings</button>
        </form>
      )}

      {tab === 'audit' && (
        <div className="kb-card p-5 bg-surface space-y-2 max-h-[550px] overflow-y-auto font-mono text-xs">
          {auditLogs.map((l) => (
            <div key={String(l.id)} className="p-2.5 rounded-lg bg-paper border border-border/40 flex flex-wrap justify-between gap-2">
              <span><strong>{String(l.action)}</strong> · {String(l.entityType)}/{String(l.entityId || '—')} · role={String(l.actorRole || 'anon')}</span>
              <span className="text-muted">{formatRelativeTime(String(l.createdAt))}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
