'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  ExternalLink,
  Plus,
  Upload,
  Sparkles,
  Flame,
  Crown,
  X,
  MousePointerClick,
} from 'lucide-react';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { compressImageForUpload } from '@/lib/image-compress';

interface ThriftProduct {
  id: string;
  brandName: string;
  brandHandle: string;
  title: string;
  description: string;
  priceLabel: string;
  category: string;
  imageUrl: string | null;
  buyUrl: string;
  isFeatured: boolean;
  clicksCount: number;
  createdAt: string;
}

const CATEGORIES = [
  'All',
  'Streetwear',
  'Thrift Vintage',
  'Sneakers',
  'Accessories',
  'Tech & Desk',
  'Art & Zines',
] as const;

const CARD_ACCENTS = [
  'linear-gradient(135deg, #171722 0%, #2b0d29 100%)',
  'linear-gradient(135deg, #0f1b24 0%, #1d1233 100%)',
  'linear-gradient(135deg, #1a180d 0%, #2e150c 100%)',
  'linear-gradient(135deg, #0f1f18 0%, #111322 100%)',
];

export function ThriftStoreClient() {
  const { play } = useSound();
  const { toast } = useToast();

  const [products, setProducts] = useState<ThriftProduct[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [openComposer, setOpenComposer] = useState(false);

  // Brand listing form
  const [brandName, setBrandName] = useState('');
  const [brandHandle, setBrandHandle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [formCategory, setFormCategory] = useState<string>('Streetwear');
  const [imageUrl, setImageUrl] = useState('');
  const [buyUrl, setBuyUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (cat: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/thrift?category=${encodeURIComponent(cat)}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setProducts(json.data.products || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(category);
  }, [category, load]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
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
        toast(signJson.error?.message || 'Sign in to upload, or paste any product image URL!', 'info');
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
        if (!postRes.ok) return toast('Upload failed.', 'error');
        const uploaded = (await postRes.json()) as { url?: string; secure_url?: string };
        if (uploaded.url || uploaded.secure_url) finalUrl = (uploaded.url || uploaded.secure_url)!;
      } else {
        const putRes = await fetch(signJson.data.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) return toast('Upload failed.', 'error');
      }
      setImageUrl(finalUrl);
      play('pop');
      toast('Product image uploaded! 🔥', 'success');
    } catch {
      toast('Could not upload image — paste an image URL instead.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim() || !title.trim() || !priceLabel.trim() || !buyUrl.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/thrift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brandName.trim(),
          brandHandle: brandHandle.trim(),
          title: title.trim(),
          description: description.trim(),
          priceLabel: priceLabel.trim(),
          category: formCategory,
          imageUrl: imageUrl.trim(),
          buyUrl: buyUrl.trim(),
          isFeatured,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not list product.', 'error');
        return;
      }
      play('reveal');
      setProducts((prev) => [json.data as ThriftProduct, ...prev]);
      setBrandName('');
      setBrandHandle('');
      setTitle('');
      setDescription('');
      setPriceLabel('');
      setImageUrl('');
      setBuyUrl('');
      setIsFeatured(false);
      setOpenComposer(false);
      toast('Your brand drop is LIVE on Ajeeb Thrift! 🛍️', 'success');
    } catch {
      toast('Network error listing product.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const trackAndOpen = (p: ThriftProduct) => {
    play('coin');
    setProducts((prev) =>
      prev.map((item) => (item.id === p.id ? { ...item, clicksCount: item.clicksCount + 1 } : item))
    );
    fetch('/api/thrift', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id }),
    }).catch(() => {});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <span className="kb-pill bg-acid text-[#0f0f0f] -rotate-1 mb-3">
            <ShoppingBag className="w-3.5 h-3.5" /> Gen-Z Thrift &amp; Indie Brand Mall
          </span>
          <h1 className="font-display font-black text-4xl sm:text-5xl md:text-6xl tracking-tight leading-[0.95]">
            Ajeeb <span className="text-coral">Thrift</span> Store
          </h1>
          <p className="text-sm sm:text-base text-muted mt-2">
            Discover underground streetwear, 1-of-1 thrift flips, and indie D2C drops. Tap <strong>Buy Now</strong> to shop directly on the brand&apos;s store — zero middleman markup.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            play('pop');
            setOpenComposer((v) => !v);
          }}
          className="kb-btn kb-btn-shine bg-coral text-white text-sm px-5 py-3 shrink-0 w-fit"
        >
          {openComposer ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4 stroke-[3]" />}
          {openComposer ? 'Close Form' : 'List Your Brand / Product'}
        </button>
      </div>

      {/* Brand Listing Composer */}
      <AnimatePresence>
        {openComposer && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={submitProduct}
            className="kb-card p-5 sm:p-7 bg-surface space-y-4 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-black text-2xl flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-coral" /> Put Your Product in Front of Gen Z
              </h2>
              <span className="kb-pill bg-sky text-[#0f0f0f]">DIRECT REDIRECT · LIVE CLICK TRACKING</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="kb-label" htmlFor="bName">Brand / Shop Name *</label>
                <input
                  id="bName"
                  required
                  maxLength={50}
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Kaos Vintage Club"
                  className="kb-input"
                />
              </div>
              <div>
                <label className="kb-label" htmlFor="bHandle">Brand @handle</label>
                <input
                  id="bHandle"
                  maxLength={32}
                  value={brandHandle}
                  onChange={(e) => setBrandHandle(e.target.value)}
                  placeholder="@yourbrand"
                  className="kb-input font-mono"
                />
              </div>
              <div>
                <label className="kb-label" htmlFor="bCat">Category</label>
                <select
                  id="bCat"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="kb-input"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="kb-label" htmlFor="pTitle">Product Title *</label>
                <input
                  id="pTitle"
                  required
                  maxLength={90}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Heavyweight Washed 90s Graphic Tee"
                  className="kb-input font-display font-bold"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="kb-label" htmlFor="pPrice">Price Label *</label>
                <input
                  id="pPrice"
                  required
                  maxLength={24}
                  value={priceLabel}
                  onChange={(e) => setPriceLabel(e.target.value)}
                  placeholder="e.g. ₹899 or $24"
                  className="kb-input font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="kb-label" htmlFor="pDesc">Short Vibe / Description</label>
              <input
                id="pDesc"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="1-of-1 drop, ships worldwide, limited stock..."
                className="kb-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="kb-label" htmlFor="pBuy">Buy Now Redirect URL (Your Website / Shopify / IG) *</label>
                <input
                  id="pBuy"
                  type="url"
                  required
                  value={buyUrl}
                  onChange={(e) => setBuyUrl(e.target.value)}
                  placeholder="https://yourstore.com/product"
                  className="kb-input font-mono text-xs"
                />
              </div>
              <div>
                <label className="kb-label">Product Photo</label>
                <div className="flex gap-2">
                  <label className="kb-btn bg-sky text-[#0f0f0f] text-xs py-2 px-3 shrink-0">
                    <Upload className="w-3.5 h-3.5" /> {uploading ? '...' : 'Upload'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="kb-input font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-mono font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 accent-coral"
                />
                <span>👑 Request Featured Brand Slot (Pinned at top — daily sponsor rates coming soon)</span>
              </label>

              <button
                type="submit"
                disabled={submitting || uploading}
                className="kb-btn bg-acid text-[#0f0f0f] text-sm px-6"
              >
                {submitting ? 'Publishing...' : 'Publish Product to Store →'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Category Filter Bar */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              play('click');
              setCategory(c);
            }}
            className={`kb-pill shrink-0 py-2 px-4 cursor-pointer text-xs ${
              category === c ? 'bg-[#0f0f0f] text-acid border-[#0f0f0f]' : 'bg-surface text-ink hover:bg-surface-2'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="kb-card h-80 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="kb-card p-10 bg-surface text-center space-y-3">
          <p className="font-display font-black text-2xl">No drops in {category} yet!</p>
          <p className="text-sm text-muted">Own a thrift page or indie brand? List your first product above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p, idx) => (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={`kb-card kb-card-hover bg-surface overflow-hidden flex flex-col ${
                p.isFeatured ? 'ring-4 ring-acid' : ''
              }`}
            >
              {/* Product Media Stage */}
              <div
                className="relative aspect-[4/3] w-full overflow-hidden border-b-2 border-border flex items-center justify-center"
                style={!p.imageUrl ? { backgroundImage: CARD_ACCENTS[idx % CARD_ACCENTS.length] } : undefined}
              >
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="p-6 text-center space-y-2">
                    <span className="text-4xl block">🛍️</span>
                    <p className="font-logo text-lg text-acid tracking-wide">{p.brandName}</p>
                    <p className="font-mono text-[10px] text-white/70 uppercase tracking-widest">{p.category}</p>
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                  {p.isFeatured && (
                    <span className="kb-pill bg-mango text-[#0f0f0f]">
                      <Crown className="w-3 h-3" /> Featured Brand
                    </span>
                  )}
                  <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f]">{p.category}</span>
                </div>

                <span className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-xl bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-sm shadow-sticker-sm">
                  {p.priceLabel}
                </span>
              </div>

              {/* Product Details */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted">
                    <span className="font-bold text-ink truncate">
                      {p.brandName} {p.brandHandle && <span className="text-coral">{p.brandHandle}</span>}
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <MousePointerClick className="w-3 h-3" /> {p.clicksCount}
                    </span>
                  </div>
                  <h3 className="font-display font-black text-xl leading-snug">{p.title}</h3>
                  {p.description && <p className="text-xs text-muted line-clamp-2">{p.description}</p>}
                </div>

                <a
                  href={p.buyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAndOpen(p)}
                  className="kb-btn kb-btn-shine bg-[#0f0f0f] text-acid border-[#0f0f0f] w-full text-sm py-2.5"
                >
                  <Flame className="w-4 h-4 text-coral" /> Buy Now on Brand Site <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
