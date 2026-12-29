'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Globe,
  Clock,
  Heart,
  Flag,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  CreditCard,
  Star,
  ArrowLeft,
  MessageSquare,
  Share2,
} from 'lucide-react';
import { formatMoney, formatRelativeTime, formatTimeLeft, getContrastTextColor } from '@/lib/format';
import { Avatar } from './ui/Primitives';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';
import { TaskGiveawayProofPanel } from './TaskGiveawayProofPanel';

interface TaskPayload {
  task: {
    id: string;
    title: string;
    description: string;
    completionRequirements: string;
    taskType: 'paid' | 'free';
    rewardAmountMinor: number;
    currency: string;
    locationMode: string;
    city: string;
    status: string;
    isExpired: boolean;
    consentRequired: boolean;
    priorityTier?: number;
    giftTitle?: string | null;
    starsReward?: number;
    giveawayWinnerUsername?: string | null;
    expiresAt: string | null;
    applicationsCount: number;
    viewsCount: number;
    isSaved: boolean;
    category: { name: string; color: string; slug: string };
    creator: {
      id: string;
      username: string;
      displayName: string;
      avatarUrl: string | null;
      avgRating: number;
      completedTasksCount: number;
    };
    media: Array<{ id: string; publicUrl: string }>;
  };
  assignment: {
    id: string;
    assigneeId: string;
    assigneeUsername: string;
    assigneeDisplayName: string;
    status: string;
    completionNote: string | null;
  } | null;
  applications: Array<{
    id: string;
    applicantId: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string | null;
    pitch: string;
    status: string;
    createdAt: string;
  }>;
  transaction: {
    id: string;
    provider: string;
    grossAmountMinor: number;
    commissionAmountMinor: number;
    netAmountMinor: number;
    currency: string;
    status: string;
  } | null;
  reviews: Array<{
    id: string;
    reviewerId: string;
    reviewerName: string;
    reviewerUsername: string;
    rating: number;
    comment: string;
    createdAt: string;
  }>;
  isCreator: boolean;
  isAssignee: boolean;
}

export function TaskDetailClient({ taskId }: { taskId: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState<TaskPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [pitch, setPitch] = useState('');
  const [consentAck, setConsentAck] = useState(false);
  const [completionNote, setCompletionNote] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok) setData(json.data as TaskPayload);
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="kb-card p-10 animate-pulse h-80" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8">
          <h1 className="font-display font-black text-2xl mb-2">Task vanished</h1>
          <p className="text-sm text-muted mb-5">This drop may have expired or been removed.</p>
          <Link href="/explore" className="kb-btn bg-acid text-[#0f0f0f]">Back to Explore</Link>
        </div>
      </div>
    );
  }

  const { task, assignment, applications, transaction, reviews, isCreator, isAssignee } = data;
  const timeInfo = formatTimeLeft(task.expiresAt);
  const myApp = applications.find((a) => a.applicantId === user?.id);
  const alreadyReviewed = reviews.some((r) => r.reviewerId === user?.id);

  const handleSave = async () => {
    if (!user) return toast('Sign in to save tasks.', 'info');
    const res = await fetch(`/api/tasks/${task.id}/save`, { method: 'POST' });
    const json = await res.json();
    if (json.ok) {
      toast(json.data.saved ? 'Saved!' : 'Removed from saved.', 'success');
      load();
    }
  };

  const handleShareReel = async () => {
    const rewardLabel =
      task.taskType === 'paid'
        ? formatMoney(task.rewardAmountMinor, task.currency)
        : 'a free chaos dare';
    const url = typeof window !== 'undefined' ? window.location.href : `https://ajeeb.lol/tasks/${task.id}`;
    const caption = `Someone on Ajeeb.lol dropped ${rewardLabel} for: "${task.title}" (${timeInfo.label}) 👀\n${url}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: task.title, text: caption, url });
        return;
      }
    } catch {
      // User dismissed native share sheet — fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(caption);
      toast('Reel hook & link copied! Paste into Instagram/Shorts.', 'success');
    } catch {
      toast('Could not copy link. Copy the URL from your browser bar.', 'error');
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pitch, consentAcknowledged: consentAck }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Could not apply.', 'error');
      toast('Application sent! Good luck!', 'success');
      setPitch('');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (appId: string, action: 'accept' | 'reject') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/applications/${appId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Action failed.', 'error');
      toast(action === 'accept' ? 'Applicant accepted! Chat unlocked.' : 'Application declined.', 'success');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleInitiatePayment = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/payments/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: task.id }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Could not create payment.', 'error');
      toast('Payment order created in sandbox mode!', 'success');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleSandboxConfirm = async (outcome: 'captured' | 'failed') => {
    if (!transaction) return;
    setBusy(true);
    try {
      const res = await fetch('/api/payments/mock-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: transaction.id, outcome }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Webhook failed.', 'error');
      toast(outcome === 'captured' ? 'Payment verified via signed webhook!' : 'Marked payment failed.', outcome === 'captured' ? 'success' : 'error');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async (action: 'submit' | 'confirm') => {
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, completionNote }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Failed to update.', 'error');
      toast(action === 'confirm' ? 'Quest completed! Drop a review.' : 'Submitted for creator review!', 'success');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment }),
      });
      const json = await res.json();
      if (!json.ok) return toast(json.error?.message || 'Review failed.', 'error');
      toast('Review posted!', 'success');
      setComment('');
      load();
    } finally {
      setBusy(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetType: 'task', targetId: task.id, reason: reportReason, details: reportDetails }),
    });
    const json = await res.json();
    if (json.ok) {
      toast('Report sent to moderation team.', 'success');
      setReportOpen(false);
      setReportDetails('');
    } else {
      toast(json.error?.message || 'Sign in to report.', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
      <Link href="/explore" className="inline-flex items-center gap-1.5 font-mono text-xs font-bold mb-6 hover:text-coral">
        <ArrowLeft className="w-4 h-4" /> Back to Explore
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main content */}
        <div className="lg:col-span-8 space-y-6">
          <div className="kb-card p-6 md:p-8 bg-surface relative">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex flex-wrap gap-2">
                <span
                  className="kb-pill"
                  style={{
                    backgroundColor: task.category.color,
                    color: getContrastTextColor(task.category.color),
                  }}
                >
                  {task.category.name}
                </span>
                <span className={`kb-pill ${task.status === 'completed' ? 'bg-acid text-[#0f0f0f]' : task.isExpired ? 'bg-[#0f0f0f] text-white' : 'bg-surface-2'}`}>
                  {task.isExpired && task.status === 'active' ? 'EXPIRED' : task.status.toUpperCase()}
                </span>
                {task.consentRequired && (
                  <span className="kb-pill bg-berry text-white">
                    <ShieldCheck className="w-3 h-3" /> Mutual Consent 18+
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleShareReel}
                  className="kb-btn py-1.5 px-3 text-xs bg-acid text-[#0f0f0f]"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className={`kb-btn py-1.5 px-3 text-xs ${task.isSaved ? 'bg-berry text-white' : 'bg-paper'}`}
                >
                  <Heart className={`w-3.5 h-3.5 ${task.isSaved ? 'fill-current' : ''}`} />
                  {task.isSaved ? 'Saved' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen((v) => !v)}
                  aria-label="Report task"
                  className="kb-btn py-1.5 px-2.5 text-xs bg-paper"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <h1 className="font-display font-black text-3xl md:text-4xl leading-tight tracking-tight mb-4">
              {task.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-muted mb-6">
              <span className="inline-flex items-center gap-1">
                {task.locationMode === 'remote' ? <Globe className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                {task.locationMode === 'remote' ? 'Remote' : task.city || task.locationMode}
              </span>
              <span className={`inline-flex items-center gap-1 font-bold ${timeInfo.urgent ? 'text-coral' : 'text-ink'}`}>
                <Clock className="w-4 h-4" /> {timeInfo.label}
              </span>
              <span>{task.applicationsCount} applicants</span>
              <span>{task.viewsCount} views</span>
            </div>

            {task.media.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                {task.media.map((m) => (
                  <img
                    key={m.id}
                    src={m.publicUrl}
                    alt={task.title}
                    className="w-full h-56 object-cover rounded-xl border-2 border-border"
                  />
                ))}
              </div>
            )}

            <p className="text-base leading-relaxed whitespace-pre-wrap mb-6">{task.description}</p>

            {task.completionRequirements && (
              <div className="p-4 rounded-xl bg-paper border-2 border-border">
                <p className="font-display font-black text-sm mb-1">Completion Requirements</p>
                <p className="text-sm text-muted whitespace-pre-wrap">{task.completionRequirements}</p>
              </div>
            )}

            {reportOpen && (
              <form onSubmit={handleReport} className="mt-5 p-4 rounded-xl bg-paper border-2 border-coral space-y-3">
                <p className="font-display font-black text-sm">Report this task</p>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="kb-input">
                  <option value="illegal_activity">Illegal activity</option>
                  <option value="harassment">Harassment</option>
                  <option value="scam_or_fraud">Scam or fraud</option>
                  <option value="non_consensual">Non-consensual activity</option>
                  <option value="dangerous_challenge">Dangerous challenge</option>
                  <option value="spam">Spam</option>
                  <option value="inappropriate_content">Inappropriate content</option>
                </select>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Optional details for moderators..."
                  className="kb-input"
                />
                <button type="submit" className="kb-btn bg-coral text-white text-xs">Submit Report</button>
              </form>
            )}
          </div>

          {/* Creator applications inbox */}
          {isCreator && applications.length > 0 && (
            <div className="kb-card p-6 bg-surface">
              <h2 className="font-display font-black text-xl mb-4">
                Applications ({applications.length})
              </h2>
              <div className="space-y-3">
                {applications.map((app) => (
                  <div key={app.id} className="p-4 rounded-xl border-2 border-border bg-paper flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-display font-bold text-sm">{app.displayName || 'Applicant'}</span>
                        <span className="font-mono text-xs text-muted">@{app.username}</span>
                        <span className="kb-pill bg-surface text-[10px]">{app.status}</span>
                      </div>
                      <p className="text-sm">{app.pitch}</p>
                    </div>
                    {app.status === 'pending' && task.status === 'active' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDecision(app.id, 'accept')}
                          className="kb-btn bg-acid text-[#0f0f0f] py-1.5 px-3 text-xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDecision(app.id, 'reject')}
                          className="kb-btn bg-surface py-1.5 px-3 text-xs"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Completion & Assignment panel */}
          {assignment && (isCreator || isAssignee) && (
            <div className="kb-card p-6 bg-surface space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-black text-xl">Active Mission</h2>
                <span className="kb-pill bg-acid text-[#0f0f0f]">{assignment.status}</span>
              </div>
              <p className="text-sm">
                Assigned to <strong>{assignment.assigneeDisplayName}</strong> (@{assignment.assigneeUsername})
              </p>
              {assignment.completionNote && (
                <div className="p-3 rounded-xl bg-paper border-2 border-border text-sm">
                  <strong>Submission note:</strong> {assignment.completionNote}
                </div>
              )}

              {isAssignee && assignment.status === 'active' && (
                <div className="space-y-3">
                  <textarea
                    value={completionNote}
                    onChange={(e) => setCompletionNote(e.target.value)}
                    placeholder="Add delivery link or completion proof..."
                    className="kb-input"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleComplete('submit')}
                    className="kb-btn bg-acid text-[#0f0f0f] text-sm"
                  >
                    Mark Submitted for Review
                  </button>
                </div>
              )}

              {isCreator && task.status !== 'completed' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleComplete('confirm')}
                  className="kb-btn bg-acid text-[#0f0f0f] text-sm"
                >
                  <CheckCircle2 className="w-4 h-4" /> Confirm Completed & Settle
                </button>
              )}

              <Link href="/messages" className="inline-flex items-center gap-1.5 font-mono text-xs font-bold underline">
                <MessageSquare className="w-3.5 h-3.5" /> Open Task Messages
              </Link>
            </div>
          )}

          {/* Brand / Creator Gift Giveaway + Tag-to-Earn Ajeeb Stars */}
          <TaskGiveawayProofPanel
            taskId={task.id}
            creatorUsername={task.creator.username}
            isCreator={isCreator}
            giftTitle={task.giftTitle ?? null}
            starsReward={task.starsReward ?? 25}
            initialWinnerUsername={task.giveawayWinnerUsername ?? null}
          />

          {/* Reviews */}
          {(reviews.length > 0 || (task.status === 'completed' && (isCreator || isAssignee) && !alreadyReviewed)) && (
            <div className="kb-card p-6 bg-surface space-y-4">
              <h2 className="font-display font-black text-xl">Reviews</h2>
              {task.status === 'completed' && (isCreator || isAssignee) && !alreadyReviewed && (
                <form onSubmit={handleReview} className="p-4 rounded-xl bg-paper border-2 border-border space-y-3">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" onClick={() => setRating(n)} aria-label={`Rate ${n} stars`}>
                        <Star className={`w-6 h-6 ${n <= rating ? 'fill-mango text-mango' : 'text-muted'}`} />
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="How was the vibe?"
                    className="kb-input"
                  />
                  <button type="submit" disabled={busy} className="kb-btn bg-acid text-[#0f0f0f] text-sm">
                    Post Review
                  </button>
                </form>
              )}
              {reviews.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-paper border-2 border-border">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-display font-bold">{r.reviewerName} (@{r.reviewerUsername})</span>
                    <span className="font-mono font-bold text-mango">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-sm">{r.comment}</p>
                  <p className="text-[10px] font-mono text-muted mt-1">{formatRelativeTime(r.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right sidebar: Reward, Payment, Apply, Creator */}
        <div className="lg:col-span-4 space-y-5">
          {/* Reward box */}
          <div className="kb-card p-6 bg-acid text-[#0f0f0f]">
            <p className="font-mono text-xs font-bold uppercase tracking-wider opacity-80">Reward</p>
            <p className="font-display font-black text-4xl mt-1">
              {task.taskType === 'paid'
                ? formatMoney(task.rewardAmountMinor, task.currency)
                : 'FREE QUEST'}
            </p>
            <p className="font-mono text-xs mt-2 opacity-80">
              {task.taskType === 'paid'
                ? 'Verified webhook payment tracking (not regulated escrow).'
                : 'Zero rupees. Pure experience & bragging rights.'}
            </p>
          </div>

          {/* Payment panel for paid assigned tasks */}
          {task.taskType === 'paid' && assignment && (isCreator || isAssignee) && (
            <div className="kb-card p-5 bg-surface space-y-3">
              <div className="flex items-center gap-2 font-display font-black">
                <CreditCard className="w-5 h-5 text-coral" /> Payment Tracker
              </div>
              {transaction ? (
                <div className="text-xs font-mono space-y-1.5">
                  <p>Status: <strong className="uppercase text-coral">{transaction.status}</strong></p>
                  <p>Gross: {formatMoney(transaction.grossAmountMinor, transaction.currency)}</p>
                  <p>Platform Fee: {formatMoney(transaction.commissionAmountMinor, transaction.currency)}</p>
                  <p>Net Payout: {formatMoney(transaction.netAmountMinor, transaction.currency)}</p>
                  <p className="text-muted">Provider: {transaction.provider} (sandbox)</p>

                  {isCreator && transaction.provider === 'mock' && transaction.status === 'pending_payment' && (
                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSandboxConfirm('captured')}
                        className="kb-btn bg-acid text-[#0f0f0f] text-xs"
                      >
                        Simulate Paid Webhook (Sandbox)
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSandboxConfirm('failed')}
                        className="kb-btn bg-surface text-xs"
                      >
                        Simulate Failed Webhook
                      </button>
                    </div>
                  )}
                </div>
              ) : isCreator ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleInitiatePayment}
                  className="kb-btn bg-coral text-white w-full text-sm"
                >
                  Initiate Payment (Sandbox)
                </button>
              ) : (
                <p className="text-xs text-muted">Waiting for creator to initiate payment order.</p>
              )}
            </div>
          )}

          {/* Apply box */}
          {!isCreator && !isAssignee && (
            <div className="kb-card p-5 bg-surface">
              <h3 className="font-display font-black text-lg mb-3">Jump on this drop</h3>
              {task.isExpired || task.status !== 'active' ? (
                <p className="text-sm text-muted">
                  This task is no longer accepting new applications.
                </p>
              ) : myApp ? (
                <div className="p-3 rounded-xl bg-paper border-2 border-border text-sm">
                  <p className="font-bold">Applied! Status: <span className="uppercase">{myApp.status}</span></p>
                  <p className="text-xs text-muted mt-1">{myApp.pitch}</p>
                </div>
              ) : !user ? (
                <Link href={`/auth/login?next=/tasks/${task.id}`} className="kb-btn bg-coral text-white w-full text-sm">
                  Sign in to Apply
                </Link>
              ) : (
                <form onSubmit={handleApply} className="space-y-3">
                  <textarea
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    required
                    minLength={10}
                    placeholder="Pitch why you're the right human for this..."
                    className="kb-input min-h-[90px]"
                  />
                  {task.consentRequired && (
                    <label className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentAck}
                        onChange={(e) => setConsentAck(e.target.checked)}
                        required
                        className="mt-0.5 accent-berry"
                      />
                      <span>I am 18+ and agree this is strictly opt-in and mutually consensual.</span>
                    </label>
                  )}
                  <button type="submit" disabled={busy} className="kb-btn bg-coral text-white w-full text-sm">
                    {busy ? 'Sending...' : 'Apply Now'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Creator card */}
          <Link href={`/users/${task.creator.username}`} className="kb-card kb-card-hover p-5 bg-surface block">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted mb-3">Posted By</p>
            <div className="flex items-center gap-3">
              <Avatar src={task.creator.avatarUrl} name={task.creator.displayName} size="lg" />
              <div className="min-w-0">
                <p className="font-display font-black text-base truncate">{task.creator.displayName}</p>
                <p className="font-mono text-xs text-muted">@{task.creator.username}</p>
                <p className="font-mono text-xs mt-1">
                  ★ {task.creator.avgRating || 'New'} · {task.creator.completedTasksCount} completed
                </p>
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
