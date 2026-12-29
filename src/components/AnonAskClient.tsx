'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Send, Copy, Check, Download, Sparkles, Trash2 } from 'lucide-react';
import { formatRelativeTime } from '@/lib/format';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';

interface AskItem {
  id: string;
  promptText: string;
  senderHint: string;
  answerText: string | null;
  status: string;
  createdAt: string;
  answeredAt: string | null;
}

interface RecipientInfo {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  followersCount: number;
}

export function AnonAskClient({ username }: { username: string }) {
  const { play } = useSound();
  const { toast } = useToast();

  const [recipient, setRecipient] = useState<RecipientInfo | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [asks, setAsks] = useState<AskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [promptText, setPromptText] = useState('');
  const [sending, setSending] = useState(false);
  const [sentDone, setSentDone] = useState(false);
  const [copied, setCopied] = useState(false);

  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/ask/${encodeURIComponent(username)}`, { cache: 'no-store' });
      const json = await res.json();
      if (!json.ok) {
        setNotFound(true);
        return;
      }
      setRecipient(json.data.recipient);
      setIsOwner(Boolean(json.data.isOwner));
      setAsks(json.data.asks || []);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    load();
  }, [load]);

  const sendAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/ask/${encodeURIComponent(username)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptText: promptText.trim() }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not send anonymous ask.', 'error');
        return;
      }
      play('reveal');
      setPromptText('');
      setSentDone(true);
      toast(`Sent anonymously to @${username}! 🎭`, 'success');
    } catch {
      toast('Network error sending ask.', 'error');
    } finally {
      setSending(false);
    }
  };

  const submitAnswer = async (e: React.FormEvent, askId: string) => {
    e.preventDefault();
    if (!answerText.trim() || submittingAnswer) return;
    setSubmittingAnswer(true);
    try {
      const res = await fetch(`/api/ask/${encodeURIComponent(username)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          askId,
          action: 'answer',
          answerText: answerText.trim(),
          publishToFeed: true,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not publish answer.', 'error');
        return;
      }
      play('stamp');
      toast('Answered & published to the live Ajeeb feed! 🔥', 'success');
      setAnsweringId(null);
      setAnswerText('');
      load();
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const dismissAsk = async (askId: string) => {
    await fetch(`/api/ask/${encodeURIComponent(username)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ askId, action: 'dismiss' }),
    });
    setAsks((prev) => prev.filter((a) => a.id !== askId));
    toast('Dismissed.', 'info');
  };

  const downloadStoryCard = (ask: AskItem) => {
    play('stamp');
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Vibrant dark gradient background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#140d2b');
    grad.addColorStop(1, '#0f0f12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Top Question Card (Hot Pink)
    ctx.fillStyle = '#FF2E93';
    ctx.fillRect(72, 96, 936, 320);
    ctx.strokeStyle = '#C8FF00';
    ctx.lineWidth = 10;
    ctx.strokeRect(72, 96, 936, 320);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('🎭 ANONYMOUS ASK', 112, 162);

    const wrap = (text: string, x: number, y: number, maxW: number, lh: number, font: string, color: string) => {
      ctx.font = font;
      ctx.fillStyle = color;
      const words = text.split(' ');
      let line = '';
      let cy = y;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x, cy);
          line = w;
          cy += lh;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, cy);
    };

    wrap(`"${ask.promptText}"`, 112, 232, 856, 58, '900 46px sans-serif', '#FFFFFF');

    // Answer Card (Acid Neon)
    ctx.fillStyle = '#C8FF00';
    ctx.fillRect(72, 460, 936, 400);
    ctx.fillStyle = '#0F0F0F';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(`@${username.toUpperCase()} REPLIED:`, 112, 524);
    wrap(ask.answerText || '', 112, 594, 856, 62, '900 50px sans-serif', '#0F0F0F');

    // Viral link footer
    ctx.fillStyle = '#FAF6EB';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`SEND ME AN ANON ASK → AJEEB.LOL/ASK/${username.toUpperCase()}`, 72, 972);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ajeeb-ask-${username}.png`;
    a.click();
    toast('Downloaded 1080×1080 Story Answer Card! Post it to IG Stories 🔥', 'success');
  };

  if (loading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="kb-card h-72 animate-pulse" />
      </div>
    );
  }

  if (notFound || !recipient) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8 bg-surface space-y-4">
          <h1 className="font-display font-black text-3xl">User @{username} not found</h1>
          <p className="text-sm text-muted">Claim your own anonymous Ask link on Ajeeb.lol in 10 seconds.</p>
          <Link href="/auth/register" className="kb-btn bg-acid text-[#0f0f0f]">
            Claim Your Link →
          </Link>
        </div>
      </div>
    );
  }

  const shareUrl = `https://ajeeb.lol/ask/${recipient.username}`;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 md:py-12 space-y-8">
      {/* Main NGL-Style Viral Card */}
      <div className="kb-card p-6 sm:p-8 bg-[#0f0f12] text-[#faf6eb] border-border space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="kb-pill bg-berry text-white">🎭 100% ANONYMOUS ASK</span>
          <span className="font-mono text-xs text-acid font-bold">@{recipient.username}</span>
        </div>

        <div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-white leading-tight">
            {isOwner
              ? 'Your Anonymous Ask Inbox'
              : `Send @${recipient.username} an anonymous confession or dare`}
          </h1>
          <p className="text-xs sm:text-sm text-[#faf6eb]/75 mt-1.5">
            {isOwner
              ? 'Share your link on Instagram Stories, TikTok, or X. Answer below to post to the feed or export a Story Card PNG!'
              : 'Zero login required. Your identity stays hidden — say what you actually think.'}
          </p>
        </div>

        {isOwner ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="flex-1 min-w-0 p-2.5 rounded-xl bg-white/10 font-mono text-xs text-acid truncate">
              {shareUrl}
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl);
                setCopied(true);
                play('stamp');
                toast('Copied! Paste it into your IG Story Link sticker 🔥', 'success');
                setTimeout(() => setCopied(false), 2500);
              }}
              className="kb-btn bg-acid text-[#0f0f0f] border-[#0f0f0f] text-xs py-2.5"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied!' : 'Copy My Link'}
            </button>
          </div>
        ) : sentDone ? (
          <div className="p-5 rounded-xl bg-acid text-[#0f0f0f] space-y-3 text-center">
            <p className="font-display font-black text-2xl">🎭 Sent Anonymously!</p>
            <p className="text-xs font-mono">Want your own anonymous inbox for Instagram Stories?</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setSentDone(false)}
                className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-xs"
              >
                Send Another
              </button>
              <Link href="/auth/register" className="kb-btn bg-white text-[#0f0f0f] border-[#0f0f0f] text-xs">
                Get My Own Link →
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={sendAsk} className="space-y-3">
            <textarea
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder={`Ask @${recipient.username} anything anonymously...`}
              maxLength={260}
              rows={3}
              required
              className="kb-input bg-white text-[#0f0f0f] font-display font-bold text-base resize-none"
            />
            <button
              type="submit"
              disabled={sending || !promptText.trim()}
              className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] w-full text-base py-3"
            >
              <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send Anonymously 🎭'}
            </button>
          </form>
        )}
      </div>

      {/* Inbox / Answered List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-black text-2xl flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-coral" />
            {isOwner ? `Your Inbox (${asks.length})` : `Answered by @${recipient.username}`}
          </h2>
        </div>

        {asks.length === 0 ? (
          <div className="kb-card p-8 bg-surface text-center space-y-2">
            <p className="font-display font-black text-xl">
              {isOwner ? 'No anonymous asks yet!' : 'No answered asks yet!'}
            </p>
            <p className="text-sm text-muted">
              {isOwner
                ? 'Copy your link above and drop it on your Instagram Story or X bio — replies appear here live.'
                : 'Send the first anonymous question above!'}
            </p>
          </div>
        ) : (
          asks.map((a) => (
            <div key={a.id} className="kb-card p-5 bg-surface space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="kb-pill bg-berry text-white text-[10px]">🎭 {a.senderHint}</span>
                <span className="font-mono text-[11px] text-muted">{formatRelativeTime(a.createdAt)}</span>
              </div>

              <p className="font-display font-black text-xl leading-snug">&ldquo;{a.promptText}&rdquo;</p>

              {a.answerText ? (
                <div className="p-4 rounded-xl bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] space-y-2">
                  <p className="font-mono text-[10px] font-black uppercase">@{recipient.username} replied:</p>
                  <p className="font-display font-bold text-base">{a.answerText}</p>
                  <button
                    type="button"
                    onClick={() => downloadStoryCard(a)}
                    className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-xs py-1.5 px-3 mt-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download IG Story Card PNG
                  </button>
                </div>
              ) : isOwner ? (
                answeringId === a.id ? (
                  <form onSubmit={(e) => submitAnswer(e, a.id)} className="space-y-2.5">
                    <textarea
                      value={answerText}
                      onChange={(e) => setAnswerText(e.target.value)}
                      placeholder="Write your unfiltered reply (publishes to the live Ajeeb feed)..."
                      maxLength={380}
                      rows={2}
                      required
                      className="kb-input text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={submittingAnswer}
                        className="kb-btn bg-acid text-[#0f0f0f] text-xs py-2"
                      >
                        {submittingAnswer ? 'Posting...' : 'Post Answer to Feed 🔥'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAnsweringId(null)}
                        className="kb-btn bg-paper text-ink text-xs py-2"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAnsweringId(a.id);
                        setAnswerText('');
                      }}
                      className="kb-btn bg-acid text-[#0f0f0f] text-xs py-2"
                    >
                      Answer &amp; Share
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissAsk(a.id)}
                      className="kb-btn bg-paper text-ink text-xs py-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Dismiss
                    </button>
                  </div>
                )
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
