'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Upload, Plus, ShieldCheck, Clock, X } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { useCurrency } from '@/components/CurrencyProvider';
import { compressImageForUpload } from '@/lib/image-compress';
import { STORE_PRODUCTS } from '@/lib/store';
import { openRazorpayCheckout } from '@/lib/razorpay-client';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  isSensitiveOptIn: boolean;
}

interface UploadedMedia {
  storageKey: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
}

function CreateTaskForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [title, setTitle] = useState(sp.get('title') || '');
  const [description, setDescription] = useState(sp.get('description') || '');
  const [completionRequirements, setCompletionRequirements] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [boostSku, setBoostSku] = useState<string>('none');
  const [giftTitle, setGiftTitle] = useState('');
  const [locationMode, setLocationMode] = useState<'remote' | 'in_person' | 'hybrid'>('remote');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'restricted'>('public');
  const [consentRequired, setConsentRequired] = useState(false);
  const [media, setMedia] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) {
          setCategories(j.data.categories);
          if (j.data.categories[0] && !categoryId) setCategoryId(j.data.categories[0].id);
        }
      });
  }, [categoryId]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    if (media.length >= 4) {
      toast('Max 4 images per task.', 'error');
      return;
    }
    setUploading(true);
    try {
      const file = await compressImageForUpload(rawFile);
      const signRes = await fetch('/api/uploads/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'tasks', mimeType: file.type, sizeBytes: file.size }),
      });
      const signJson = await signRes.json();
      if (!signJson.ok) {
        toast(signJson.error?.message || 'Upload failed.', 'error');
        return;
      }

      let finalUrl = signJson.data.publicUrl as string;
      if (signJson.data.method === 'POST' && signJson.data.formFields) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(signJson.data.formFields as Record<string, string>)) {
          fd.append(k, v);
        }
        fd.append('file', file);
        const postRes = await fetch(signJson.data.uploadUrl, { method: 'POST', body: fd });
        if (!postRes.ok) {
          toast('Could not upload image to CDN.', 'error');
          return;
        }
        const uploaded = (await postRes.json()) as { url?: string; secure_url?: string };
        if (uploaded.url || uploaded.secure_url) finalUrl = (uploaded.url || uploaded.secure_url)!;
      } else {
        const putRes = await fetch(signJson.data.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          toast('Could not store image. Check size (<5MB) and type.', 'error');
          return;
        }
      }

      setMedia((prev) => [
        ...prev,
        {
          storageKey: signJson.data.storageKey,
          publicUrl: finalUrl,
          mimeType: file.type,
          sizeBytes: file.size,
        },
      ]);
      toast('Compressed & pinned!', 'success');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          completionRequirements,
          categoryId,
          taskType: 'free',
          rewardAmountMajor: 0,
          currency,
          locationMode,
          city,
          region,
          country: 'IN',
          visibility,
          consentRequired,
          giftTitle: giftTitle.trim(),
          status: 'active',
          media,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message || 'Please check the form fields.');
        return;
      }

      const createdTaskId = String(json.data.id);

      // Optional paid visibility boost — 100% revenue goes directly to Ajeeb.lol
      if (boostSku !== 'none') {
        const boostRes = await fetch('/api/store/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sku: boostSku, currency, taskId: createdTaskId }),
        });
        const boostJson = await boostRes.json();
        if (boostJson.ok && boostJson.data.razorpayOrderId && boostJson.data.razorpayKeyId) {
          await openRazorpayCheckout({
            keyId: boostJson.data.razorpayKeyId,
            orderId: boostJson.data.razorpayOrderId,
            amountMinor: boostJson.data.amountMinor,
            currency: boostJson.data.currency,
            description: boostJson.data.name,
            onSuccess: async (payload) => {
              await fetch('/api/payments/razorpay/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  purchaseId: boostJson.data.purchaseId,
                  razorpayOrderId: payload.razorpay_order_id,
                  razorpayPaymentId: payload.razorpay_payment_id,
                  razorpaySignature: payload.razorpay_signature,
                }),
              });
              toast('Drop published & boosted live! 🔥', 'success');
              router.push(`/tasks/${createdTaskId}`);
            },
            onFailure: (msg) => {
              toast(msg, 'error');
              router.push(`/tasks/${createdTaskId}`);
            },
          });
          return;
        }
      }

      try {
        const prev = JSON.parse(localStorage.getItem('kb_quest_stamps') || '{}');
        localStorage.setItem('kb_quest_stamps', JSON.stringify({ ...prev, create: true }));
        window.dispatchEvent(new Event('kb:stamp'));
      } catch {
        // ignore
      }
      toast(
        boostSku !== 'none' ? 'Drop is live & boosted for 7 days! 🔥' : 'Drop is live for 7 days! 🎉',
        'success'
      );
      router.push(`/tasks/${createdTaskId}`);
    } catch {
      setError('Network error while publishing task.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="kb-card p-8 bg-surface">
          <h1 className="font-display font-black text-3xl mb-3">Sign in to pin a task</h1>
          <p className="text-sm text-muted mb-6">
            You need an 18+ Ajeeb account so applicants can apply, chat, and get paid safely.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/auth/login?next=/tasks/new" className="kb-btn bg-surface">
              Log in
            </Link>
            <Link href="/auth/register" className="kb-btn bg-acid text-[#0f0f0f]">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const selectedCat = categories.find((c) => c.id === categoryId);

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 md:py-14">
      <div className="mb-8">
        <span className="kb-pill bg-coral text-white mb-2 -rotate-1">
          <Clock className="w-3.5 h-3.5" /> Lives Publicly for 7 Days
        </span>
        <h1 className="font-display font-black text-4xl md:text-5xl tracking-tight">
          Post a Ajeeb Task
        </h1>
        <p className="text-sm text-muted mt-1">
          Weird side quests, real paid gigs, creative dares, café hops. Keep it legal, safe, and consensual.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="kb-card p-6 md:p-8 bg-surface space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-coral text-white border-2 border-border text-sm font-bold">
            {error}
          </div>
        )}

        <div>
          <label className="kb-label" htmlFor="title">Task Title *</label>
          <input
            id="title"
            className="kb-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            minLength={5}
            maxLength={100}
            placeholder="e.g. Brutally roast my portfolio in 2 minutes"
          />
        </div>

        <div>
          <label className="kb-label" htmlFor="desc">Description *</label>
          <textarea
            id="desc"
            className="kb-input min-h-[120px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            minLength={20}
            maxLength={3000}
            placeholder="Explain the mission, vibe, and what makes it fun or worth doing."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="kb-label" htmlFor="category">Category *</label>
            <select
              id="category"
              className="kb-input"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.isSensitiveOptIn ? '(18+ Opt-in)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="kb-label" htmlFor="locationMode">Where?</label>
            <select
              id="locationMode"
              className="kb-input"
              value={locationMode}
              onChange={(e) => setLocationMode(e.target.value as 'remote' | 'in_person' | 'hybrid')}
            >
              <option value="remote">Remote / Online</option>
              <option value="in_person">In-Person Meetup</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="kb-label" htmlFor="city">City</label>
            <input
              id="city"
              className="kb-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Bengaluru, Mumbai, Pune"
            />
          </div>
          <div>
            <label className="kb-label" htmlFor="visibility">Visibility</label>
            <select
              id="visibility"
              className="kb-input"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'restricted')}
            >
              <option value="public">Public (discoverable for 7 days)</option>
              <option value="restricted">Restricted (link only)</option>
            </select>
          </div>
        </div>

        {/* Optional Direct-to-Brand Priority Tier (₹49 / ₹99) */}
        <div>
          <span className="kb-label">Drop Priority Tier (Low-Cost Boost — 100% Free Option Included)</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setBoostSku('none')}
              className={`kb-btn text-left justify-between text-xs sm:text-sm ${
                boostSku === 'none' ? 'bg-acid text-[#0f0f0f] border-[#0f0f0f]' : 'bg-paper text-ink'
              }`}
            >
              <span>Standard (+25 ⭐)</span>
              <span className="font-mono font-black">FREE</span>
            </button>
            {STORE_PRODUCTS.filter((p) => p.sku.startsWith('priority_drop_')).map((p) => (
              <button
                key={p.sku}
                type="button"
                onClick={() => setBoostSku(p.sku)}
                className={`kb-btn text-left justify-between text-xs sm:text-sm ${
                  boostSku === p.sku ? 'bg-coral text-white border-[#0f0f0f]' : 'bg-paper text-ink'
                }`}
              >
                <span className="truncate">{p.sku === 'priority_drop_1' ? 'Priority (+50 ⭐)' : 'Super Priority (+100 ⭐)'}</span>
                <span className="font-mono font-black shrink-0">{formatPrice(p.prices)}</span>
              </button>
            ))}
          </div>
          <p className="text-xs font-mono text-muted mt-1.5">
            Priority drops rank at the top of Explore &amp; award more ⭐ Ajeeb Stars when people complete your challenge and tag you.
          </p>
        </div>

        {/* Optional Brand / Creator Gift Giveaway */}
        <div className="p-4 rounded-xl bg-paper border-2 border-border space-y-2">
          <label className="kb-label mb-0" htmlFor="giftTitle">
            🎁 Optional Gift / Giveaway Prize (Free for Participants to Enter!)
          </label>
          <input
            id="giftTitle"
            type="text"
            maxLength={100}
            value={giftTitle}
            onChange={(e) => setGiftTitle(e.target.value)}
            placeholder="e.g. Free Brand Merch Box, ₹500 Coffee Voucher, Signed Polaroid, or IG Shoutout"
            className="kb-input"
          />
          <p className="text-[11px] font-mono text-muted">
            Participants tag @ajeeb.lol + your @handle to earn ⭐ Stars &amp; enter your free giveaway. Use our built-in Fair Winner Picker anytime to draw a random winner!
          </p>
        </div>

        <div>
          <label className="kb-label" htmlFor="req">Completion Requirements</label>
          <textarea
            id="req"
            className="kb-input min-h-[80px]"
            value={completionRequirements}
            onChange={(e) => setCompletionRequirements(e.target.value)}
            placeholder="How will you verify the bounty is done? (e.g. Instagram Reel link, YouTube Short, Loom video, screenshot)"
          />
        </div>

        {/* Image upload */}
        <div>
          <span className="kb-label">Images (optional, max 4 · JPEG/PNG/WebP/GIF, ≤5MB)</span>
          <div className="flex flex-wrap items-center gap-3">
            {media.map((m) => (
              <div key={m.storageKey} className="relative w-20 h-20 rounded-xl border-2 border-border overflow-hidden">
                <img src={m.publicUrl} alt="Upload preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setMedia((prev) => prev.filter((x) => x.storageKey !== m.storageKey))}
                  aria-label="Remove image"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#0f0f0f] text-white border border-white/40 flex items-center justify-center"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
            {media.length < 4 && (
              <label className="kb-btn bg-paper text-xs cursor-pointer">
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Add Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
            )}
          </div>
        </div>

        {/* Consent checkbox */}
        <label className="flex items-start gap-2.5 p-3.5 rounded-xl border-2 border-border bg-paper text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={consentRequired || Boolean(selectedCat?.isSensitiveOptIn)}
            onChange={(e) => setConsentRequired(e.target.checked)}
            disabled={Boolean(selectedCat?.isSensitiveOptIn)}
            className="mt-0.5 w-4 h-4 accent-berry"
          />
          <span>
            <strong className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-berry" /> Explicit mutual consent required
            </strong>{' '}
            — Check this for in-person social meetups or dating-adjacent drops. Both parties must agree before meeting.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <span className="text-xs font-mono text-muted">
            Auto-expires from public discovery in 7 days.
          </span>
          <button type="submit" disabled={submitting} className="kb-btn bg-coral text-white text-base px-6 py-3">
            <Plus className="w-5 h-5 stroke-[3]" />
            {submitting ? 'Pinning Drop...' : 'Publish 7-Day Drop'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function NewTaskPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-12 font-mono text-sm">Loading form...</div>}>
      <CreateTaskForm />
    </Suspense>
  );
}
