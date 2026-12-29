'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame,
  MessageCircle,
  Repeat2,
  Send,
  Sparkles,
  BarChart2,
  EyeOff,
  Clock,
  Crown,
  Copy,
  Check,
  UserPlus,
  UserCheck,
  Share2,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/format';
import { GOLDEN_PIN_PRICES } from '@/lib/store';
import { useAuth } from './AuthProvider';
import { useCurrency } from './CurrencyProvider';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { GooglyEyes, WeirdnessDial } from './ChaosEngine';

interface PollOption {
  label: string;
  votes: number;
}

interface SocialPost {
  id: string;
  authorUserId: string | null;
  authorHandle: string;
  isAnonymous: boolean;
  postType: string;
  body: string;
  pollOptions: PollOption[];
  myPollVote: number | null;
  moodTag: string;
  isGoldenVip: boolean;
  likesCount: number;
  repliesCount: number;
  repostsCount: number;
  expiresAt: string | null;
  createdAt: string;
  isFollowingAuthor: boolean;
}

interface ReplyItem {
  id: string;
  authorHandle: string;
  isAnonymous: boolean;
  body: string;
  createdAt: string;
}

const TABS = [
  { id: 'for_you', label: '🔥 For You' },
  { id: 'following', label: '👥 Following' },
  { id: 'confessions', label: '🎭 Confessions' },
  { id: 'polls', label: '📊 Polls' },
] as const;

export function SocialFeedClient({
  liveUsersCount,
  liveDropsCount,
  initialPosts = [],
  initialHasMore = false,
}: {
  liveUsersCount: number;
  liveDropsCount: number;
  initialPosts?: SocialPost[];
  initialHasMore?: boolean;
}) {
  const { user } = useAuth();
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const vipPrice = formatPrice(GOLDEN_PIN_PRICES);

  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('for_you');
  const [posts, setPosts] = useState<SocialPost[]>(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(initialPosts.length === 0);
  const hasHydratedRef = React.useRef(false);

  // Composer state
  const [body, setBody] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [vanishIn7Days, setVanishIn7Days] = useState(false);
  const [goldenVip, setGoldenVip] = useState(false);
  const [showPoll, setShowPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [posting, setPosting] = useState(false);

  // Replies state
  const [openRepliesId, setOpenRepliesId] = useState<string | null>(null);
  const [repliesByPost, setRepliesByPost] = useState<Record<string, ReplyItem[]>>({});
  const [replyText, setReplyText] = useState('');
  const [replyAnon, setReplyAnon] = useState(false);
  const [copiedAsk, setCopiedAsk] = useState(false);

  const loadFeed = useCallback(async (activeTab: string, offset = 0, append = false) => {
    if (!append) setLoading(true);
    try {
      const res = await fetch(`/api/feed?tab=${encodeURIComponent(activeTab)}&limit=18&offset=${offset}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setPosts((prev) => (append ? [...prev, ...json.data.posts] : json.data.posts));
        setHasMore(Boolean(json.data.hasMore));
      }
    } catch {
      toast('Could not load feed.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    // Skip redundant loading flash on first paint when SSR already provided initialPosts
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      if (tab === 'for_you' && initialPosts.length > 0) return;
    }
    loadFeed(tab, 0, false);
  }, [tab, loadFeed, initialPosts.length]);

  const submitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || posting) return;
    const cleanedPoll = showPoll ? pollOptions.map((o) => o.trim()).filter(Boolean) : undefined;
    if (showPoll && (!cleanedPoll || cleanedPoll.length < 2)) {
      toast('Add at least 2 poll options.', 'error');
      return;
    }
    setPosting(true);
    try {
      const res = await fetch('/api/feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: body.trim(),
          postType: cleanedPoll ? 'poll' : isAnonymous ? 'confession' : 'thought',
          isAnonymous,
          pollOptions: cleanedPoll,
          vanishIn7Days,
          goldenVip,
          currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not publish post.', 'error');
        return;
      }
      play(goldenVip ? 'reveal' : 'stamp');
      setPosts((prev) => [json.data as SocialPost, ...prev]);
      setBody('');
      setShowPoll(false);
      setPollOptions(['', '']);
      setGoldenVip(false);
      toast(isAnonymous ? '🎭 Dropped anonymously!' : 'Live on Ajeeb! 🔥', 'success');
    } catch {
      toast('Network error publishing post.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const react = async (postId: string, action: 'like' | 'repost') => {
    play('pop');
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              likesCount: action === 'like' ? p.likesCount + 1 : p.likesCount,
              repostsCount: action === 'repost' ? p.repostsCount + 1 : p.repostsCount,
            }
          : p
      )
    );
    await fetch('/api/feed', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId, action }),
    }).catch(() => {});
  };

  const votePoll = async (postId: string, optionIndex: number) => {
    play('coin');
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const prevVote = p.myPollVote;
        const nextOpts = p.pollOptions.map((opt, idx) => {
          let v = opt.votes;
          if (prevVote === idx) v = Math.max(0, v - 1);
          if (idx === optionIndex) v += 1;
          return { ...opt, votes: v };
        });
        return { ...p, pollOptions: nextOpts, myPollVote: optionIndex };
      })
    );
    await fetch('/api/feed', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId, action: 'vote_poll', optionIndex }),
    }).catch(() => {});
  };

  const toggleFollow = async (targetUserId: string) => {
    if (!user) {
      toast('Sign in to follow creators!', 'info');
      return;
    }
    play('click');
    const res = await fetch('/api/follows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId }),
    });
    const json = await res.json();
    if (json.ok) {
      const following = Boolean(json.data.following);
      setPosts((prev) =>
        prev.map((p) => (p.authorUserId === targetUserId ? { ...p, isFollowingAuthor: following } : p))
      );
      toast(following ? 'Following!' : 'Unfollowed.', 'success');
    }
  };

  const toggleReplies = async (postId: string) => {
    if (openRepliesId === postId) {
      setOpenRepliesId(null);
      return;
    }
    setOpenRepliesId(postId);
    try {
      const res = await fetch(`/api/feed/${postId}/replies`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setRepliesByPost((prev) => ({ ...prev, [postId]: json.data.replies || [] }));
      }
    } catch {
      // ignore
    }
  };

  const sendReply = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    try {
      const res = await fetch(`/api/feed/${postId}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: replyText.trim(), isAnonymous: replyAnon }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not post reply.', 'error');
        return;
      }
      play('pop');
      setRepliesByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), json.data as ReplyItem],
      }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, repliesCount: p.repliesCount + 1 } : p))
      );
      setReplyText('');
    } catch {
      toast('Network error sending reply.', 'error');
    }
  };

  const myAskLink = user ? `https://ajeeb.lol/ask/${user.username}` : 'https://ajeeb.lol/ask';

  const copyAskLink = async () => {
    try {
      await navigator.clipboard.writeText(myAskLink);
      setCopiedAsk(true);
      play('stamp');
      toast('Copied! Paste your link on Instagram Stories or TikTok bio 🔥', 'success');
      setTimeout(() => setCopiedAsk(false), 2500);
    } catch {
      toast('Copy failed — tap the Ask Inbox button!', 'info');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
      {/* Compact Gen-Z Identity Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3 min-w-0">
          <GooglyEyes compact />
          <div className="min-w-0">
            <h1 className="font-display font-black text-2xl sm:text-4xl tracking-tight leading-none">
              Life is boring. <span className="bg-acid text-[#0f0f0f] px-1.5 rounded-md">Ajeeb</span> isn&apos;t.
            </h1>
            <p className="text-xs sm:text-sm text-muted font-mono mt-1">
              Unfiltered Gen-Z social feed · Post real or 🎭 anonymous · Zero judgment
            </p>
          </div>
        </div>

        {/* Quick Playground Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/thrift" className="kb-btn bg-mango text-[#0f0f0f] text-xs py-2 px-3.5">
            🛍️ Thrift Store
          </Link>
          <Link href="/ask" className="kb-btn bg-berry text-white text-xs py-2 px-3.5">
            🎭 Anon Ask Link
          </Link>
          <Link href="/dive" className="kb-btn bg-violet text-white text-xs py-2 px-3.5">
            🦑 Daily Dive
          </Link>
          <Link href="/memes" className="kb-btn bg-acid text-[#0f0f0f] text-xs py-2 px-3.5">
            ⚡ Meme Lab
          </Link>
          <Link href="/explore" className="kb-btn bg-surface text-ink text-xs py-2 px-3.5">
            🎁 Giveaways ({liveDropsCount})
          </Link>
        </div>
      </div>

      {/* Main 12-Col Social Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CENTER FEED (8 cols) */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Unfiltered Composer */}
          <form onSubmit={submitPost} className="kb-card p-4 sm:p-5 bg-surface space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f]">
                {isAnonymous || !user ? '🎭 Posting Anonymously' : `⚡ Posting as @${user.username}`}
              </span>
              <span className="font-mono text-[10px] text-muted">
                Slang welcome · Harassment &amp; doxxing auto-banned
              </span>
            </div>

            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Say what you actually think... confession, 2AM hot take, unpopular opinion, or poll..."
              maxLength={500}
              rows={3}
              required
              className="kb-input font-display font-bold text-base resize-none"
            />

            {showPoll && (
              <div className="p-3 rounded-xl bg-paper border-2 border-border space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase text-muted">Live Poll Options</p>
                {pollOptions.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={opt}
                    maxLength={60}
                    onChange={(e) =>
                      setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                    }
                    placeholder={`Option ${idx + 1}`}
                    className="kb-input text-sm py-1.5"
                  />
                ))}
                {pollOptions.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="font-mono text-xs font-bold underline text-coral"
                  >
                    + Add option
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    play('click');
                    setIsAnonymous((v) => !v);
                  }}
                  className={`kb-pill cursor-pointer py-1.5 px-2.5 ${
                    isAnonymous ? 'bg-violet text-white' : 'bg-paper text-ink'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" /> {isAnonymous ? 'Anon ON' : 'Go Anon'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play('click');
                    setShowPoll((v) => !v);
                  }}
                  className={`kb-pill cursor-pointer py-1.5 px-2.5 ${
                    showPoll ? 'bg-sky text-[#0f0f0f]' : 'bg-paper text-ink'
                  }`}
                >
                  <BarChart2 className="w-3.5 h-3.5" /> Poll
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play('click');
                    setVanishIn7Days((v) => !v);
                  }}
                  className={`kb-pill cursor-pointer py-1.5 px-2.5 ${
                    vanishIn7Days ? 'bg-coral text-white' : 'bg-paper text-ink'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" /> {vanishIn7Days ? '7d Vanish ON' : '7d Vanish'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    play('coin');
                    setGoldenVip((v) => !v);
                  }}
                  className={`kb-pill cursor-pointer py-1.5 px-2.5 ${
                    goldenVip ? 'bg-mango text-[#0f0f0f]' : 'bg-paper text-ink'
                  }`}
                >
                  <Crown className="w-3.5 h-3.5" /> {goldenVip ? `VIP · ${vipPrice}` : `Pin · ${vipPrice}`}
                </button>
              </div>

              <button
                type="submit"
                disabled={posting || !body.trim()}
                className={`kb-btn text-xs sm:text-sm py-2 px-5 ${
                  goldenVip ? 'bg-mango text-[#0f0f0f]' : 'bg-acid text-[#0f0f0f]'
                }`}
              >
                <Send className="w-4 h-4" />
                {posting ? 'Posting...' : 'Drop It'}
              </button>
            </div>
          </form>

          {/* Feed Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  play('click');
                  setTab(t.id);
                }}
                className={`kb-pill shrink-0 py-2 px-4 cursor-pointer text-xs ${
                  tab === t.id ? 'bg-[#0f0f0f] text-acid border-[#0f0f0f]' : 'bg-surface text-ink hover:bg-surface-2'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Live Feed Posts */}
          {loading ? (
            <div className="space-y-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="kb-card h-36 animate-pulse" />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="kb-card p-10 bg-surface text-center space-y-2">
              <p className="font-display font-black text-2xl">
                {tab === 'following' ? 'Follow someone to fill this feed!' : 'The feed is fresh — drop the first real post!'}
              </p>
              <p className="text-sm text-muted">
                Zero fake bot posts here. Say something unfiltered above or switch tabs.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((p) => {
                const totalPollVotes = p.pollOptions.reduce((sum, o) => sum + o.votes, 0);
                const repliesOpen = openRepliesId === p.id;
                const replies = repliesByPost[p.id] || [];

                return (
                  <motion.article
                    key={p.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`kb-card p-5 space-y-3.5 ${
                      p.isGoldenVip ? 'bg-mango text-[#0f0f0f] ring-4 ring-acid' : 'bg-surface text-ink'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className={`kb-pill text-[10px] ${
                            p.isAnonymous
                              ? 'bg-violet text-white'
                              : p.isGoldenVip
                              ? 'bg-[#0f0f0f] text-acid border-[#0f0f0f]'
                              : 'bg-paper text-ink'
                          }`}
                        >
                          {p.isAnonymous ? `🎭 ${p.authorHandle}` : p.authorHandle}
                        </span>
                        {p.isGoldenVip && (
                          <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f] text-[10px]">
                            👑 PINNED VIP
                          </span>
                        )}
                        {p.postType === 'ask_answer' && (
                          <span className="kb-pill bg-berry text-white text-[10px]">🎭 ANON ASK</span>
                        )}
                        {p.expiresAt && (
                          <span className="font-mono text-[10px] opacity-75">⏳ 7d vanish</span>
                        )}
                        <span className="font-mono text-[11px] opacity-70">{formatRelativeTime(p.createdAt)}</span>
                      </div>

                      {!p.isAnonymous && p.authorUserId && user?.id !== p.authorUserId && (
                        <button
                          type="button"
                          onClick={() => toggleFollow(p.authorUserId!)}
                          className={`kb-pill text-[10px] cursor-pointer ${
                            p.isFollowingAuthor ? 'bg-acid text-[#0f0f0f]' : 'bg-paper text-ink'
                          }`}
                        >
                          {p.isFollowingAuthor ? (
                            <>
                              <UserCheck className="w-3 h-3" /> Following
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3" /> Follow
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <p className="font-display font-bold text-base sm:text-lg leading-snug whitespace-pre-line break-words">
                      {p.body}
                    </p>

                    {/* Live Interactive Poll */}
                    {p.pollOptions.length >= 2 && (
                      <div className="space-y-2 pt-1">
                        {p.pollOptions.map((opt, idx) => {
                          const pct = totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;
                          const picked = p.myPollVote === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => votePoll(p.id, idx)}
                              className={`w-full text-left relative overflow-hidden rounded-xl border-2 px-3.5 py-2.5 font-mono text-xs sm:text-sm font-black cursor-pointer transition-transform active:scale-[0.99] ${
                                picked
                                  ? 'bg-acid text-[#0f0f0f] border-[#0f0f0f] shadow-sticker-sm'
                                  : 'bg-[#121216] text-[#faf6eb] border-[#0f0f0f] hover:bg-[#1c1c24]'
                              }`}
                            >
                              {!picked && p.myPollVote !== null && pct > 0 && (
                                <div
                                  className="absolute inset-y-0 left-0 bg-white/15 transition-all duration-300 pointer-events-none"
                                  style={{ width: `${pct}%` }}
                                />
                              )}
                              <div className="relative flex items-center justify-between gap-2">
                                <span>
                                  {picked ? '✓ ' : ''}
                                  {opt.label}
                                </span>
                                {p.myPollVote !== null && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[11px] font-black ${
                                      picked ? 'bg-[#0f0f0f] text-acid' : 'bg-white/15 text-white'
                                    }`}
                                  >
                                    {pct}%
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                        <p className="font-mono text-[11px] font-bold opacity-80">
                          {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
                        </p>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t-2 border-dashed border-border/20">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => react(p.id, 'like')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/10 hover:bg-black/20 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                        >
                          <Flame className="w-3.5 h-3.5 text-coral" /> {p.likesCount}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleReplies(p.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/10 hover:bg-black/20 font-mono text-xs font-bold cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> {p.repliesCount}
                        </button>
                        <button
                          type="button"
                          onClick={() => react(p.id, 'repost')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/10 hover:bg-black/20 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                        >
                          <Repeat2 className="w-3.5 h-3.5" /> {p.repostsCount}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(`https://ajeeb.lol`);
                          toast('Link copied!', 'success');
                        }}
                        aria-label="Share post"
                        className="p-1.5 rounded-lg hover:bg-black/10 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Threaded Replies Drawer */}
                    <AnimatePresence>
                      {repliesOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="pt-3 border-t-2 border-border/20 space-y-3 overflow-hidden"
                        >
                          <form onSubmit={(e) => sendReply(e, p.id)} className="flex flex-wrap gap-2">
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Drop an unfiltered reply..."
                              maxLength={320}
                              className="kb-input flex-1 text-xs py-2"
                            />
                            <button
                              type="button"
                              onClick={() => setReplyAnon((v) => !v)}
                              className={`kb-pill text-[10px] cursor-pointer ${
                                replyAnon ? 'bg-violet text-white' : 'bg-paper text-ink'
                              }`}
                            >
                              🎭 {replyAnon ? 'Anon' : 'Real'}
                            </button>
                            <button type="submit" className="kb-btn bg-acid text-[#0f0f0f] text-xs py-1.5 px-3">
                              Reply
                            </button>
                          </form>

                          <div className="space-y-2">
                            {replies.length === 0 ? (
                              <p className="font-mono text-[11px] opacity-70">No replies yet — start the chaos.</p>
                            ) : (
                              replies.map((r) => (
                                <div key={r.id} className="p-2.5 rounded-xl bg-paper border border-border/30 text-ink">
                                  <div className="flex items-center justify-between text-[10px] font-mono mb-0.5">
                                    <span className="font-bold">
                                      {r.isAnonymous ? `🎭 ${r.authorHandle}` : r.authorHandle}
                                    </span>
                                    <span className="text-muted">{formatRelativeTime(r.createdAt)}</span>
                                  </div>
                                  <p className="text-xs sm:text-sm">{r.body}</p>
                                </div>
                              ))
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.article>
                );
              })}

              {hasMore && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => loadFeed(tab, posts.length, true)}
                    className="kb-btn bg-acid text-[#0f0f0f] text-sm px-6"
                  >
                    Load More Unfiltered Posts
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT SIDEBAR (4 cols) */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Viral Personal Anonymous Ask Link Card */}
          <div className="kb-card p-5 bg-[#0f0f12] text-[#faf6eb] space-y-3.5">
            <span className="kb-pill bg-berry text-white">🎭 VIRAL IG STORY LINK</span>
            <h2 className="font-display font-black text-2xl leading-tight text-white">
              Get Anonymous Confessions &amp; Dares
            </h2>
            <p className="text-xs text-[#faf6eb]/80 leading-relaxed">
              Paste your personal Ajeeb link in your Instagram Story or TikTok bio. Friends drop anonymous messages with zero login — you export 1080×1080 Story Answer Cards!
            </p>
            <div className="p-2.5 rounded-xl bg-white/10 font-mono text-xs text-acid truncate">
              {myAskLink}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyAskLink}
                className="kb-btn bg-acid text-[#0f0f0f] border-[#0f0f0f] text-xs py-2 flex-1"
              >
                {copiedAsk ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedAsk ? 'Copied Link!' : 'Copy Ask Link'}
              </button>
              <Link
                href={user ? `/ask/${user.username}` : '/ask'}
                className="kb-btn bg-berry text-white border-[#0f0f0f] text-xs py-2"
              >
                Open Inbox →
              </Link>
            </div>
          </div>

          {/* Live Mood Switcher */}
          <WeirdnessDial />

          {/* Platform Stats + Upgrade CTA */}
          <div className="kb-card p-5 bg-surface space-y-3">
            <div className="flex items-center justify-between">
              <span className="kb-pill bg-sky text-[#0f0f0f]">
                <Sparkles className="w-3 h-3" /> Live Community
              </span>
              <span className="font-mono text-xs font-bold">{liveUsersCount} Humans</span>
            </div>
            <p className="text-xs text-muted">
              Unlock Founder Chaos Pass, watermark-free Meme Lab, all Dive Packs, and 24h Billboard Takeovers.
            </p>
            <Link href="/sponsor" className="kb-btn bg-coral text-white text-xs w-full">
              <Crown className="w-4 h-4" /> Explore Ajeeb+ Store →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
