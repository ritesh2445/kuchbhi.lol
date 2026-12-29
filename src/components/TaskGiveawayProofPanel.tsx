'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Gift, Star, ExternalLink, CheckCircle2, Dices, Sparkles } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { formatRelativeTime } from '@/lib/format';

interface ProofItem {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  postUrl: string;
  caption: string;
  status: string;
  starsAwarded: number;
  createdAt: string;
}

export function TaskGiveawayProofPanel({
  taskId,
  creatorUsername,
  isCreator,
  giftTitle,
  starsReward,
  initialWinnerUsername,
}: {
  taskId: string;
  creatorUsername: string;
  isCreator: boolean;
  giftTitle: string | null;
  starsReward: number;
  initialWinnerUsername: string | null;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { play } = useSound();

  const [proofs, setProofs] = useState<ProofItem[]>([]);
  const [postUrl, setPostUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [winnerUsername, setWinnerUsername] = useState<string | null>(initialWinnerUsername);

  const loadProofs = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/proof`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setProofs(json.data.proofs || []);
      }
    } catch {
      // ignore
    }
  }, [taskId]);

  useEffect(() => {
    loadProofs();
  }, [loadProofs]);

  const submitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postUrl.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/proof`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postUrl: postUrl.trim(), caption: caption.trim(), taggedBrand: true }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not submit proof.', 'error');
        return;
      }
      play('stamp');
      toast(`Proof submitted! Once approved you earn +${starsReward} ⭐ Ajeeb Stars!`, 'success');
      setPostUrl('');
      setCaption('');
      loadProofs();
    } catch {
      toast('Network error submitting proof.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const reviewProof = async (proofId: string, action: 'approve' | 'reject') => {
    try {
      const res = await fetch(`/api/tasks/${taskId}/proof`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proofId, action }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not review proof.', 'error');
        return;
      }
      play(action === 'approve' ? 'coin' : 'click');
      toast(
        action === 'approve' ? `Approved! Awarded +${json.data.starsAwarded} ⭐ Stars!` : 'Entry marked rejected.',
        'success'
      );
      loadProofs();
    } catch {
      toast('Network error reviewing proof.', 'error');
    }
  };

  const runDraw = async () => {
    if (drawing) return;
    setDrawing(true);
    play('whoosh');
    try {
      const res = await fetch(`/api/tasks/${taskId}/draw`, { method: 'POST' });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not run giveaway draw.', 'error');
        return;
      }
      play('reveal');
      setWinnerUsername(json.data.winnerUsername);
      toast(`🎉 Winner drawn: @${json.data.winnerUsername} (+100 bonus ⭐)!`, 'success');
    } catch {
      toast('Network error running draw.', 'error');
    } finally {
      setDrawing(false);
    }
  };

  return (
    <div className="kb-card p-6 bg-surface space-y-5">
      {/* Brand / Creator Free Gift Giveaway Banner */}
      {(giftTitle || winnerUsername || isCreator) && (
        <div className="p-4 rounded-xl bg-mango text-[#0f0f0f] border-2 border-[#0f0f0f] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f]">
              <Gift className="w-3.5 h-3.5" /> Free Gift Giveaway
            </span>
            <span className="font-mono text-[11px] font-bold">100% Free to Enter</span>
          </div>

          {giftTitle && (
            <p className="font-display font-black text-xl leading-snug">
              🎁 Prize: {giftTitle}
            </p>
          )}

          {winnerUsername ? (
            <div className="p-3 rounded-lg bg-[#0f0f0f] text-acid font-mono text-sm font-black flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Winner Drawn: @{winnerUsername} (+100 bonus ⭐)</span>
            </div>
          ) : isCreator ? (
            <button
              type="button"
              disabled={drawing}
              onClick={runDraw}
              className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-xs py-2.5 px-4"
            >
              <Dices className="w-4 h-4" />
              {drawing ? 'Spinning Fair Wheel...' : 'Run Fair Random Winner Draw'}
            </button>
          ) : null}

          <p className="text-[11px] font-mono opacity-85">
            Gift is fulfilled directly by @{creatorUsername}. Ajeeb.lol powers the transparent random winner draw.
          </p>
        </div>
      )}

      {/* Tag-to-Earn Ajeeb Stars Proof Submission */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-black text-xl flex items-center gap-2">
            <Star className="w-5 h-5 text-mango fill-mango" /> Tag &amp; Earn +{starsReward} ⭐ Stars
          </h2>
          <span className="kb-pill bg-acid text-[#0f0f0f]">
            {proofs.length} {proofs.length === 1 ? 'Entry' : 'Entries'}
          </span>
        </div>
        <p className="text-xs text-muted">
          Complete the challenge, post it on Instagram Reels, X, or YouTube Shorts tagging{' '}
          <strong className="text-ink">@ajeeb.lol</strong> &amp;{' '}
          <strong className="text-ink">@{creatorUsername}</strong>, then paste your post link below to earn ⭐ Ajeeb Stars &amp; enter the gift draw!
        </p>

        {user && !isCreator && (
          <form onSubmit={submitProof} className="p-4 rounded-xl bg-paper border-2 border-border space-y-3">
            <input
              type="url"
              required
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="Paste your Reels / X / Shorts post URL (https://...)"
              className="kb-input text-sm"
            />
            <input
              type="text"
              maxLength={240}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Quick note (optional)"
              className="kb-input text-sm"
            />
            <button type="submit" disabled={submitting} className="kb-btn bg-acid text-[#0f0f0f] text-xs py-2.5">
              {submitting ? 'Submitting...' : `Submit Proof for +${starsReward} ⭐`}
            </button>
          </form>
        )}

        {proofs.length > 0 && (
          <div className="space-y-2.5">
            {proofs.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-paper border-2 border-border flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm">@{p.username}</span>
                    <span
                      className={`kb-pill text-[10px] ${
                        p.status === 'approved'
                          ? 'bg-acid text-[#0f0f0f]'
                          : p.status === 'rejected'
                          ? 'bg-coral text-white'
                          : 'bg-surface text-ink'
                      }`}
                    >
                      {p.status === 'approved' ? `APPROVED (+${p.starsAwarded} ⭐)` : p.status}
                    </span>
                    <span className="font-mono text-[10px] text-muted">{formatRelativeTime(p.createdAt)}</span>
                  </div>
                  <a
                    href={p.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs underline text-coral break-all"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" /> {p.postUrl}
                  </a>
                  {p.caption && <p className="text-xs text-muted">{p.caption}</p>}
                </div>

                {isCreator && p.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => reviewProof(p.id, 'approve')}
                    className="kb-btn bg-acid text-[#0f0f0f] text-xs py-1.5 px-3 shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve (+{starsReward} ⭐)
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
