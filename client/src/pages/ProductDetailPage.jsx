import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Heart,
  Images,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck
} from 'lucide-react';
import { RollingPhotoDeck } from '../components/RollingPhotoDeck';
import { HorizontalScrollRail } from '../components/HorizontalScrollRail';
import { InstagramReelsStrip } from '../components/InstagramReelsStrip';

const Product3DPreview = lazy(() =>
  import('../components/Product3DPreview').then((m) => ({ default: m.Product3DPreview }))
);
import { useStore } from '../context/StoreContext';
import { CATEGORY_LABELS, formatINR, getCategoryLabel, parseOccasions } from '../utils/format';
import { getProductExperience } from '../utils/productExperience';
import { extractDominantThemeHex, resolveProductTheme } from '../utils/productTheme';

function parseUnitPrice(variant) {
  if (!variant?.label || !variant?.price) return '';
  const match = String(variant.label).match(/(\d+(?:\.\d+)?)\s*(ml|gm|g)/i);
  if (!match) return '';
  const qty = Number(match[1]);
  const unit = match[2].toLowerCase() === 'gm' ? 'g' : match[2].toLowerCase();
  if (!qty) return '';
  const perUnit = Math.round(variant.price / qty);
  return `₹${perUnit.toLocaleString('en-IN')} / ${unit}`;
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    products,
    loading,
    settings,
    addToCart,
    toggleWishlist,
    isWishlisted,
    compareIds,
    toggleCompare
  } = useStore();

  const currentIdx = useMemo(
    () => products.findIndex((p) => p.slug === slug),
    [products, slug]
  );
  const product = currentIdx >= 0 ? products[currentIdx] : null;
  const prevProduct =
    products.length > 1 && currentIdx >= 0
      ? products[(currentIdx - 1 + products.length) % products.length]
      : null;
  const nextProduct =
    products.length > 1 && currentIdx >= 0
      ? products[(currentIdx + 1) % products.length]
      : null;

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [longevityOpen, setLongevityOpen] = useState(false);
  const [activeWearSpot, setActiveWearSpot] = useState(0);
  const [activeNoteStage, setActiveNoteStage] = useState(0);
  const [browseCategory, setBrowseCategory] = useState('all');
  const [extractedHex, setExtractedHex] = useState('');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [previewMode, setPreviewMode] = useState('gallery');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setQty(1);
    setLongevityOpen(false);
    setActiveWearSpot(0);
    setActiveNoteStage(0);
    setExtractedHex('');
  }, [slug]);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyBar(window.scrollY > 680);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (product) {
      const vars = product.variants || [];
      const defaultVar =
        vars.length > 1 && product.category === 'perfume' ? vars[1] : vars[0];
      setSelectedVariantId(defaultVar?.id || null);
      setBrowseCategory(product.category);
    }
  }, [product]);

  // Auto-extract bottle/sticker color when product uses 'auto' theme and no custom hex
  useEffect(() => {
    let active = true;
    if (
      product &&
      (product.theme_preset || 'auto') === 'auto' &&
      !product.theme_color &&
      product.image_url
    ) {
      extractDominantThemeHex(product.image_url).then((res) => {
        if (active && res?.hex) {
          setExtractedHex(res.hex);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [product]);

  const theme = useMemo(
    () => resolveProductTheme(product, extractedHex),
    [product, extractedHex]
  );

  const exp = useMemo(() => getProductExperience(product), [product]);

  const complementaryProducts = useMemo(() => {
    if (!product) return [];
    const others = products.filter((p) => p.id !== product.id);
    const diffCat = others.filter((p) => p.category !== product.category);
    const sameCat = others.filter((p) => p.category === product.category);
    return [...diffCat, ...sameCat].slice(0, 3);
  }, [products, product]);

  const browseProducts = useMemo(() => {
    if (browseCategory === 'all') return products;
    return products.filter((p) => p.category === browseCategory);
  }, [products, browseCategory]);

  const variants = product?.variants || [];
  const activeVariant =
    variants.find((v) => v.id === selectedVariantId) || variants[0] || null;

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const base =
      product.gallery && product.gallery.length > 0
        ? product.gallery
        : [product.image_url];
    const vImg = activeVariant?.image_url?.trim();
    if (!vImg) return base;
    return [vImg, ...base.filter((u) => u !== vImg)];
  }, [product, activeVariant]);

  if (loading) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center text-[#53604E] bg-[#F7F5EF]">
        Loading fragrance...
      </div>
    );
  }

  if (!product || !exp) {
    return (
      <main className="min-h-[65vh] max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-3xl font-extrabold text-[#1E261B]">Fragrance not found</h1>
        <p className="text-sm text-[#53604E]">
          This product may have been archived or moved.
        </p>
        <Link
          to="/#shop"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold hover:bg-[#E8412C] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to shop
        </Link>
      </main>
    );
  }

  const wishlisted = isWishlisted(product.id);

  const unitSavings =
    activeVariant?.compare_at_price && activeVariant.compare_at_price > activeVariant.price
      ? (activeVariant.compare_at_price - activeVariant.price) * qty
      : 0;
  const activeDiscountPct =
    activeVariant?.compare_at_price && activeVariant.compare_at_price > activeVariant.price
      ? Math.round(
          ((activeVariant.compare_at_price - activeVariant.price) /
            activeVariant.compare_at_price) *
            100
        )
      : 0;

  const isArchitectural = theme.layoutVariant === 'architect';
  const cardRadius = isArchitectural ? 'rounded-2xl' : 'rounded-3xl';
  const btnRadius = isArchitectural ? 'rounded-xl' : 'rounded-full';
  const curveGradId = `ufCurveGrad-${product.slug}`;

  const noteStages = [
    {
      step: '01 · FIRST IMPRESSION',
      timing: 'First 15–30 mins',
      title: 'Top Notes',
      notes: product.top_notes || product.short_notes
    },
    {
      step: '02 · IN FULL BLOOM',
      timing: '1 to 4 hours',
      title: 'Heart Notes',
      notes: product.heart_notes || product.description
    },
    {
      step: '03 · WHAT STAYS',
      timing: `4 to ${exp.longevityHours}+ ${exp.longevityUnit || 'hrs'}`,
      title: 'Base Notes',
      notes: product.base_notes || 'Warm sandalwood · skin musk'
    }
  ];

  const handleBuyNow = () => {
    if (!activeVariant || activeVariant.stock <= 0) return;
    addToCart(product, activeVariant, qty, false);
    navigate('/checkout');
  };

  return (
    <div
      key={product.slug}
      className="relative transition-colors duration-500 pb-20 sm:pb-8 overflow-x-clip"
      style={{
        background: `linear-gradient(180deg, ${theme.bgTop} 0%, ${theme.bgMid} 34%, ${theme.bgBottom} 100%)`,
        color: theme.ink
      }}
    >
      {/* Soft top-left ambient tint wash harmonizing bottle photo with page */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-60 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at 26% 32%, ${theme.glow}, transparent 58%)`
        }}
      />

      {/* SECTION 1: Hero Product Showcase (Rolling 5-Photo Deck + Adaptive Themed Conversion Card) */}
      <section className="relative py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Bar: Back + Theme Aura Badge + Shift Prev/Next Product */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/#shop"
                className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase transition-opacity hover:opacity-75"
                style={{ color: theme.ink }}
              >
                <ArrowLeft className="w-4 h-4" />
                Back to all products
              </Link>

              <span
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold border"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.border,
                  color: theme.muted
                }}
              >
                <Palette className="w-3 h-3" style={{ color: theme.accent }} />
                Theme:
                <span style={{ color: theme.accent }}>{theme.name}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 max-w-full">
              {prevProduct && (
                <Link
                  to={`/product/${prevProduct.slug}`}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.border,
                    color: theme.ink
                  }}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full border text-xs font-semibold hover:opacity-85 transition-opacity max-w-[165px] sm:max-w-none truncate"
                >
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{prevProduct.name}</span>
                </Link>
              )}
              {nextProduct && (
                <Link
                  to={`/product/${nextProduct.slug}`}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.border,
                    color: theme.ink
                  }}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full border text-xs font-semibold hover:opacity-85 transition-opacity max-w-[165px] sm:max-w-none truncate"
                >
                  <span className="truncate">{nextProduct.name}</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left: 5-Photo + Video 3D Rolling Deck OR Interactive 3D Studio Bottle */}
            <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
              <div className="flex items-center justify-center sm:justify-start">
                <div
                  className="inline-flex items-center gap-1 p-1 rounded-full border shadow-2xs"
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.border
                  }}
                  role="tablist"
                  aria-label="Product showcase mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === 'gallery'}
                    onClick={() => setPreviewMode('gallery')}
                    style={{
                      backgroundColor: previewMode === 'gallery' ? theme.btnBg : 'transparent',
                      color: previewMode === 'gallery' ? '#FFFFFF' : theme.muted
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer"
                  >
                    <Images className="w-3.5 h-3.5" />
                    Gallery Deck
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewMode === '3d'}
                    onClick={() => setPreviewMode('3d')}
                    style={{
                      backgroundColor: previewMode === '3d' ? theme.accent : 'transparent',
                      color: previewMode === '3d' ? '#FFFFFF' : theme.ink
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer"
                  >
                    <Box className="w-3.5 h-3.5" />
                    3D Bottle Preview
                  </button>
                </div>
              </div>

              {previewMode === '3d' ? (
                <Suspense
                  fallback={
                    <div
                      className="h-[420px] rounded-3xl border flex items-center justify-center text-sm font-semibold animate-pulse"
                      style={{
                        backgroundColor: theme.surfaceBg,
                        borderColor: theme.border,
                        color: theme.muted
                      }}
                    >
                      Loading 3D Fragrance Studio...
                    </div>
                  }
                >
                  <Product3DPreview
                    product={product}
                    activeVariant={activeVariant}
                    theme={theme}
                  />
                </Suspense>
              ) : (
                <RollingPhotoDeck
                  images={galleryImages}
                  videoUrl={product.video_url || ''}
                  product={product}
                  productName={product.name}
                  theme={theme}
                  resetKey={`${product.slug}-${activeVariant?.id || ''}`}
                />
              )}
            </div>

            {/* Right: Adaptive Conversion Card */}
            <div className="lg:col-span-6">
              <div
                className={`${cardRadius} backdrop-blur-md border p-6 sm:p-8 shadow-xl space-y-6 transition-all duration-500`}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.border,
                  boxShadow: `0 20px 50px -20px ${theme.glow}`
                }}
              >
                {/* 1. Category, Rating & Title + Personality Mood Pills */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-[0.16em]"
                        style={{
                          backgroundColor: theme.chipBg,
                          color: theme.chipText
                        }}
                      >
                        {product.format_label || getCategoryLabel(product.category)}
                      </span>
                      {product.badge && (
                        <span
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border"
                          style={{
                            borderColor: theme.border,
                            color: theme.accent,
                            backgroundColor: theme.surfaceBg
                          }}
                        >
                          {product.badge}
                        </span>
                      )}
                    </div>

                    <a
                      href="#reviews"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold hover:opacity-80 transition-opacity"
                      style={{ color: theme.ink }}
                    >
                      <Star
                        className="w-3.5 h-3.5"
                        style={{ fill: theme.accent, color: theme.accent }}
                      />
                      <span>{exp.rating}</span>
                      <span className="underline" style={{ color: theme.muted, textDecorationColor: theme.border }}>
                        ({exp.reviewCount} reviews)
                      </span>
                    </a>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h1
                      className="text-3xl sm:text-4xl font-extrabold tracking-tight"
                      style={{ color: theme.ink }}
                    >
                      {product.name}
                    </h1>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!compareIds.includes(product.id)) toggleCompare(product);
                          navigate('/compare');
                        }}
                        style={{
                          backgroundColor: theme.surfaceBg,
                          borderColor: theme.border,
                          color: theme.ink
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold hover:opacity-85 transition-opacity cursor-pointer"
                        title="Compare this fragrance"
                      >
                        <GitCompare className="w-3.5 h-3.5" style={{ color: theme.accent }} />
                        Compare
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(product)}
                        style={{
                          backgroundColor: wishlisted ? theme.accent : theme.cardBg,
                          borderColor: wishlisted ? theme.accent : theme.border,
                          color: wishlisted ? '#FFFFFF' : theme.ink
                        }}
                        className="p-2.5 rounded-full border transition-colors cursor-pointer"
                        aria-label="Save to wishlist"
                      >
                        <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: theme.muted }}>
                    {product.description}
                  </p>

                  {/* Personality / Mood Pills */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {exp.moodTags.map((tag) => (
                      <span
                        key={tag}
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderColor: theme.border,
                          color: theme.ink
                        }}
                        className="px-3 py-1 rounded-full border text-[11px] font-semibold"
                      >
                        {tag}
                      </span>
                    ))}
                    <span
                      style={{
                        backgroundColor: theme.surfaceBg,
                        borderColor: theme.border,
                        color: theme.muted
                      }}
                      className="px-3 py-1 rounded-full border text-[11px] font-medium"
                    >
                      {product.short_notes}
                    </span>
                  </div>
                </div>

                {/* Price Readout */}
                <div
                  className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b"
                  style={{ borderColor: theme.borderSoft }}
                >
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      className="text-3xl font-extrabold tabular-nums"
                      style={{ color: theme.ink }}
                    >
                      {formatINR((activeVariant?.price || 0) * qty)}
                    </span>
                    {activeVariant?.compare_at_price && (
                      <span
                        className="text-sm line-through tabular-nums"
                        style={{ color: theme.muted }}
                      >
                        {formatINR(activeVariant.compare_at_price * qty)}
                      </span>
                    )}
                    {activeDiscountPct > 0 && (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10.5px] font-extrabold"
                        style={{
                          backgroundColor: theme.chipBg,
                          color: theme.chipText
                        }}
                      >
                        {activeDiscountPct}% OFF
                      </span>
                    )}
                    <span className="text-xs" style={{ color: theme.muted }}>
                      incl. all taxes
                    </span>
                  </div>
                  {parseUnitPrice(activeVariant) && (
                    <span className="text-xs font-bold" style={{ color: theme.accent }}>
                      {parseUnitPrice(activeVariant)}
                    </span>
                  )}
                </div>

                {/* 2. Scent Intensity Indicator (5-segment bar) */}
                <div
                  className="rounded-2xl border p-4 space-y-2 transition-colors duration-300"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    borderColor: theme.border
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[10.5px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: theme.muted }}
                    >
                      SCENT INTENSITY
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-white text-[11px] font-bold"
                      style={{ backgroundColor: theme.accent }}
                    >
                      {exp.intensityLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((step) => (
                      <div
                        key={step}
                        className="h-2 rounded-full transition-colors duration-300"
                        style={{
                          backgroundColor:
                            step <= exp.intensityLevel ? theme.accent : theme.border
                        }}
                      />
                    ))}
                  </div>
                  <p className="text-xs" style={{ color: theme.muted }}>
                    {exp.intensityDesc}
                  </p>
                </div>

                {/* 3. Bundle & Save Size Cards */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold" style={{ color: theme.ink }}>
                      Choose your size
                    </span>
                    <span className="font-semibold" style={{ color: theme.accent }}>
                      Bundle &amp; save
                    </span>
                  </div>

                  <div
                    className={`grid gap-2.5 ${
                      variants.length === 1
                        ? 'grid-cols-1'
                        : variants.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-3'
                    }`}
                  >
                    {variants.map((v, idx) => {
                      const selected = v.id === activeVariant?.id;
                      const discountPct =
                        v.compare_at_price && v.compare_at_price > v.price
                          ? Math.round(((v.compare_at_price - v.price) / v.compare_at_price) * 100)
                          : 0;
                      const tagLabel =
                        variants.length >= 3 && idx === 1
                          ? 'MOST POPULAR'
                          : variants.length >= 3 && idx === 2
                          ? 'BEST VALUE'
                          : discountPct > 0
                          ? `SAVE ${discountPct}%`
                          : '';

                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          style={{
                            borderColor: selected ? theme.accent : theme.border,
                            backgroundColor: selected ? '#FFFFFF' : 'rgba(255,255,255,0.72)',
                            boxShadow: selected ? `0 0 0 2px ${theme.glow}` : undefined
                          }}
                          className={`relative ${
                            isArchitectural ? 'rounded-xl' : 'rounded-2xl'
                          } border p-3 text-left transition-all cursor-pointer flex flex-col justify-between gap-2`}
                        >
                          {tagLabel && (
                            <span
                              style={{
                                backgroundColor: selected ? theme.accent : theme.chipBg,
                                color: selected ? '#FFFFFF' : theme.chipText
                              }}
                              className="self-start px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase"
                            >
                              {tagLabel}
                            </span>
                          )}

                          <div className="flex items-center gap-2">
                            <img
                              src={v.image_url || product.image_url}
                              alt=""
                              className="w-8 h-10 rounded-lg object-cover shrink-0"
                              style={{ backgroundColor: theme.surfaceBg }}
                            />
                            <div className="min-w-0">
                              <p
                                className="text-xs font-extrabold"
                                style={{ color: theme.ink }}
                              >
                                {v.label}
                              </p>
                              <p
                                className="text-sm font-extrabold tabular-nums"
                                style={{ color: theme.accent }}
                              >
                                {formatINR(v.price)}
                              </p>
                            </div>
                          </div>

                          <div
                            className="flex items-center justify-between text-[10px] pt-1 border-t"
                            style={{
                              borderColor: theme.borderSoft,
                              color: theme.muted
                            }}
                          >
                            <span>{parseUnitPrice(v) || `${v.stock} in stock`}</span>
                            {discountPct > 0 && (
                              <span
                                className="font-bold"
                                style={{ color: theme.positive }}
                              >
                                Save {discountPct}%
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {unitSavings > 0 && (
                    <p
                      className="text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: theme.positive }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      You save {formatINR(unitSavings)} on this selection
                    </p>
                  )}
                </div>

                {/* Quantity & Add to Bag / Buy Now */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center gap-3">
                    <div
                      className={`inline-flex items-center border ${btnRadius} bg-white px-1.5 py-1`}
                      style={{ borderColor: theme.border }}
                    >
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="p-2 cursor-pointer transition-opacity hover:opacity-70"
                        style={{ color: theme.ink }}
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-3 text-sm font-bold tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(10, q + 1))}
                        className="p-2 cursor-pointer transition-opacity hover:opacity-70"
                        style={{ color: theme.ink }}
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={!activeVariant || activeVariant.stock <= 0}
                      onClick={() => addToCart(product, activeVariant, qty, true)}
                      style={{ backgroundColor: theme.btnBg }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = theme.btnHover;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = theme.btnBg;
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 ${btnRadius} text-white text-sm font-bold disabled:opacity-40 transition-colors cursor-pointer shadow-sm`}
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {activeVariant?.stock > 0
                        ? `ADD TO BAG · ${formatINR((activeVariant?.price || 0) * qty)}`
                        : 'OUT OF STOCK'}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!activeVariant || activeVariant.stock <= 0}
                    onClick={handleBuyNow}
                    style={{ backgroundColor: theme.accent }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = theme.accentDeep;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = theme.accent;
                    }}
                    className={`w-full py-3 ${btnRadius} text-white text-sm font-bold disabled:opacity-40 transition-colors cursor-pointer`}
                  >
                    Buy now instantly · {formatINR((activeVariant?.price || 0) * qty)}
                  </button>
                </div>

                {/* Trust Row */}
                <div
                  className="pt-3 border-t grid grid-cols-3 gap-2 text-[11px]"
                  style={{ borderColor: theme.borderSoft, color: theme.muted }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                    Free shipping ₹{settings.free_shipping_threshold}+
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                    Easy 7-day support
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: theme.accent }} />
                    100% authentic
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Interactive Fragrance Pyramid */}
      <section
        className="py-10 sm:py-14 border-t"
        style={{ borderColor: theme.borderSoft }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <p
                className="text-[11px] font-bold tracking-[0.24em] uppercase mb-2 flex items-center gap-2"
                style={{ color: theme.accent }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {product.name.toUpperCase()} · SCENT ARCHITECTURE
              </p>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: theme.ink }}
              >
                Made to linger. Never to shout.
              </h2>
            </div>

            {product.feeling && (
              <span
                className="self-start sm:self-auto px-3.5 py-1.5 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.border,
                  color: theme.accent
                }}
              >
                Feel: {product.feeling}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {noteStages.map((stage, idx) => {
              const active = activeNoteStage === idx;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveNoteStage(idx)}
                  style={{
                    backgroundColor: active ? '#FFFFFF' : theme.cardBg,
                    borderColor: active ? theme.accent : theme.border,
                    boxShadow: active ? `0 12px 28px -14px ${theme.glow}` : undefined
                  }}
                  className={`text-left ${cardRadius} border p-6 space-y-2.5 transition-all cursor-pointer`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold tracking-[0.18em] uppercase"
                      style={{ color: theme.accent }}
                    >
                      {stage.step}
                    </span>
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                      style={{
                        backgroundColor: theme.surfaceBg,
                        color: theme.muted
                      }}
                    >
                      {stage.timing}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold" style={{ color: theme.ink }}>
                    {stage.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: theme.muted }}>
                    {stage.notes}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: Performance — Longevity Curve, Projection & Occasion Fit */}
      <section
        className="py-10 sm:py-14 border-t"
        style={{ borderColor: theme.borderSoft }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <p
              className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1.5"
              style={{ color: theme.accent }}
            >
              PERFORMANCE
            </p>
            <h2
              className="text-2xl sm:text-3xl font-extrabold tracking-tight"
              style={{ color: theme.ink }}
            >
              Longevity &amp; projection
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Longevity Curve Card */}
            <div
              className={`lg:col-span-7 ${cardRadius} border p-6 sm:p-7 space-y-4`}
              style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
            >
              <div className="flex items-baseline justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: theme.muted }}
                >
                  LONGEVITY CURVE
                </span>
                <span
                  className="text-xl sm:text-2xl font-extrabold"
                  style={{ color: theme.ink }}
                >
                  Up to {exp.longevityHours} {exp.longevityUnit || 'hrs'}
                </span>
              </div>

              {/* Clean SVG Scent Evolution Curve */}
              <div className="pt-2">
                <svg viewBox="0 0 400 116" className="w-full h-30 overflow-visible" aria-hidden="true">
                  <defs>
                    <linearGradient id={curveGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={theme.chartStop} stopOpacity="0.28" />
                      <stop offset="100%" stopColor={theme.chartStop} stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {/* Subtle guide lines */}
                  <line
                    x1="10"
                    y1="25"
                    x2="390"
                    y2="25"
                    stroke={theme.borderSoft}
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <line
                    x1="10"
                    y1="62"
                    x2="390"
                    y2="62"
                    stroke={theme.borderSoft}
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <path
                    d="M 10,88 C 70,25 140,14 200,20 C 270,28 330,56 390,74 L 390,104 L 10,104 Z"
                    fill={`url(#${curveGradId})`}
                  />
                  <path
                    d="M 10,88 C 70,25 140,14 200,20 C 270,28 330,56 390,74"
                    fill="none"
                    stroke={theme.accent}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle cx="10" cy="88" r="4.2" fill={theme.accent} />
                  <circle cx="200" cy="20" r="8" fill={theme.glow} />
                  <circle cx="200" cy="20" r="4.8" fill={theme.accent} />
                  <circle cx="390" cy="74" r="4.2" fill={theme.accent} />
                  <text
                    x="200"
                    y="9"
                    textAnchor="middle"
                    fill={theme.accent}
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    Heart Bloom Peak
                  </text>
                </svg>
                <div
                  className="flex justify-between text-[10.5px] font-bold uppercase tracking-wider pt-1.5 border-t"
                  style={{ borderColor: theme.borderSoft, color: theme.muted }}
                >
                  {exp.longevityLabels.map((lbl) => (
                    <span key={lbl}>{lbl}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Projection + Occasion Card */}
            <div
              className={`lg:col-span-5 ${cardRadius} border p-6 sm:p-7 flex flex-col justify-between gap-5`}
              style={{
                backgroundColor: theme.surfaceBg,
                borderColor: theme.border
              }}
            >
              <div>
                <span
                  className="text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: theme.accent }}
                >
                  PROJECTION &amp; OCCASION
                </span>
                <h3
                  className="text-2xl sm:text-3xl font-extrabold mt-1"
                  style={{ color: theme.ink }}
                >
                  {exp.projectionLabel}
                </h3>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: 'intimate', label: 'Close to skin' },
                    { key: 'moderate', label: 'Arm’s length' },
                    { key: 'strong', label: 'Fills a room' }
                  ].map((tier) => {
                    const active = exp.projectionLevel === tier.key;
                    return (
                      <div key={tier.key} className="space-y-1.5">
                        <div
                          className="h-2 rounded-full transition-colors"
                          style={{
                            backgroundColor: active ? theme.accent : theme.border
                          }}
                        />
                        <p
                          className="text-[10.5px] font-semibold"
                          style={{ color: active ? theme.ink : theme.muted }}
                        >
                          {tier.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: theme.muted }}>
                  {exp.projectionDesc}
                </p>

                {(parseOccasions(product.occasions).length > 0 || exp.occasions) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(parseOccasions(product.occasions).length > 0
                      ? parseOccasions(product.occasions)
                      : exp.occasions
                    ).map((occ) => (
                      <span
                        key={occ}
                        className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold border bg-white/80"
                        style={{ borderColor: theme.border, color: theme.ink }}
                      >
                        {occ}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Expandable FAQ Accordion */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setLongevityOpen((o) => !o)}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: longevityOpen ? theme.accent : theme.border,
                color: theme.ink
              }}
              className="w-full rounded-2xl border px-5 py-4 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
            >
              <span className="text-sm font-bold">How long will it last?</span>
              <ChevronDown
                style={{ color: theme.accent }}
                className={`w-4 h-4 transition-transform ${
                  longevityOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            {longevityOpen && (
              <div
                className="rounded-2xl bg-white border px-5 py-4 text-sm flex items-start gap-2.5"
                style={{ borderColor: theme.border, color: theme.muted }}
              >
                <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accent }} />
                <span>{exp.longevityFaq}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 4: How to Wear It */}
      <section
        className="py-10 sm:py-14 border-t"
        style={{ borderColor: theme.borderSoft }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`${cardRadius} border p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}
            style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
          >
            <div className="lg:col-span-5">
              <div
                className="aspect-[4/3] rounded-2xl overflow-hidden border"
                style={{ backgroundColor: theme.surfaceBg, borderColor: theme.border }}
              >
                <img
                  src={galleryImages[1] || product.image_url}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div>
                <p
                  className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1"
                  style={{ color: theme.accent }}
                >
                  HOW TO WEAR IT
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold" style={{ color: theme.ink }}>
                  {exp.wearTitle}
                </h2>
              </div>

              <div className="space-y-2.5">
                {exp.wearSteps.map((step, idx) => (
                  <div
                    key={idx}
                    style={{ borderColor: theme.border }}
                    className="flex items-center gap-3.5 p-3 rounded-2xl bg-white border"
                  >
                    <span
                      style={{ backgroundColor: theme.accent }}
                      className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium" style={{ color: theme.ink }}>
                      {step}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: theme.muted }}
                >
                  Where to apply
                </p>
                <div className="flex flex-wrap gap-2">
                  {exp.wearSpots.map((spot, idx) => {
                    const active = activeWearSpot === idx;
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => setActiveWearSpot(idx)}
                        style={{
                          backgroundColor: active ? theme.accent : '#FFFFFF',
                          borderColor: active ? theme.accent : theme.border,
                          color: active ? '#FFFFFF' : theme.ink
                        }}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                      >
                        {idx + 1}. {spot.label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs pt-1 font-medium" style={{ color: theme.muted }}>
                  {exp.wearSpots[activeWearSpot]?.tip}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: Pairs Well With + Category Explorer */}
      <section
        className="py-10 sm:py-14 border-t"
        style={{ borderColor: theme.borderSoft }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Pairs Well With */}
          {complementaryProducts.length > 0 && (
            <div className="space-y-5">
              <div>
                <p
                  className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1"
                  style={{ color: theme.accent }}
                >
                  COMPLETE THE RITUAL
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold" style={{ color: theme.ink }}>
                  Pairs well with
                </h2>
              </div>

              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 no-scrollbar sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:pb-0">
                {complementaryProducts.map((cp) => {
                  const firstVar = cp.variants?.[0];
                  const cpTheme = resolveProductTheme(cp);
                  return (
                    <div
                      key={cp.id}
                      style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                      className={`${cardRadius} shrink-0 w-[82vw] sm:w-auto snap-start border p-4 flex items-center justify-between gap-3.5 transition-all hover:shadow-md`}
                    >
                      <Link
                        to={`/product/${cp.slug}`}
                        className="flex items-center gap-3.5 min-w-0 flex-1"
                      >
                        <img
                          src={cp.image_url}
                          alt={cp.name}
                          className="w-16 h-20 rounded-2xl object-cover shrink-0"
                          style={{ backgroundColor: cpTheme.surfaceBg }}
                        />
                        <div className="min-w-0">
                          <p
                            className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                            style={{ color: cpTheme.accent }}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: cpTheme.accent }}
                            />
                            {getCategoryLabel(cp.category)} · {firstVar?.label}
                          </p>
                          <p
                            className="text-sm font-bold truncate"
                            style={{ color: theme.ink }}
                          >
                            {cp.name}
                          </p>
                          <p
                            className="text-xs font-extrabold mt-0.5 tabular-nums"
                            style={{ color: theme.ink }}
                          >
                            {formatINR(firstVar?.price)}
                          </p>
                        </div>
                      </Link>

                      <button
                        type="button"
                        onClick={() => firstVar && addToCart(cp, firstVar, 1, false)}
                        style={{ backgroundColor: theme.btnBg }}
                        className={`px-4 py-2 ${btnRadius} text-white text-xs font-bold shrink-0 cursor-pointer hover:opacity-90 transition-opacity`}
                      >
                        + Add
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Explorer */}
          <div className="space-y-5 pt-4 border-t" style={{ borderColor: theme.borderSoft }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p
                  className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1"
                  style={{ color: theme.accent }}
                >
                  EXPLORE MORE SCENTS
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold" style={{ color: theme.ink }}>
                  Browse by category or shift fragrance
                </h2>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0">
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
                  const active = browseCategory === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBrowseCategory(key)}
                      style={{
                        backgroundColor: active ? theme.btnBg : '#FFFFFF',
                        borderColor: active ? theme.btnBg : theme.border,
                        color: active ? '#FFFFFF' : theme.ink
                      }}
                      className="shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <HorizontalScrollRail
              ariaLabel="Browse fragrances"
              gapClass="gap-3.5 sm:gap-4"
              resetKey={browseCategory}
            >
              {browseProducts.map((item) => {
                const isCurrent = item.id === product.id;
                const itemTheme = resolveProductTheme(item);
                const minPrice = item.variants?.length
                  ? Math.min(...item.variants.map((v) => v.price))
                  : 0;
                return (
                  <Link
                    key={item.id}
                    to={`/product/${item.slug}`}
                    style={{
                      backgroundColor: isCurrent ? theme.btnBg : theme.cardBg,
                      borderColor: isCurrent ? theme.btnBg : theme.border,
                      color: isCurrent ? '#FFFFFF' : theme.ink
                    }}
                    className="shrink-0 snap-start w-[166px] sm:w-[205px] flex flex-col gap-2.5 p-3 rounded-2xl border transition-all hover:shadow-md"
                  >
                    <div
                      className="aspect-[4/4.2] w-full rounded-xl overflow-hidden"
                      style={{ backgroundColor: itemTheme.surfaceBg }}
                    >
                      <img
                        src={item.image_url}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1"
                        style={{
                          color: isCurrent ? theme.chipBg : itemTheme.accent
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: isCurrent ? theme.chipBg : itemTheme.accent
                          }}
                        />
                        {getCategoryLabel(item.category)}
                      </p>
                      <p className="text-sm font-bold truncate">{item.name}</p>
                      <p
                        className="text-xs font-semibold tabular-nums"
                        style={{ color: isCurrent ? 'rgba(255,255,255,0.82)' : theme.muted }}
                      >
                        From {formatINR(minPrice)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </HorizontalScrollRail>
          </div>
        </div>
      </section>

      {/* SECTION 6 (LAST): What Customers Say */}
      <section
        id="reviews"
        className="py-10 sm:py-14 border-t scroll-mt-24"
        style={{ borderColor: theme.borderSoft }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <p
                className="text-[11px] font-bold tracking-[0.24em] uppercase mb-1"
                style={{ color: theme.accent }}
              >
                REVIEWS
              </p>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: theme.ink }}
              >
                What customers say
              </h2>
            </div>

            <div className="flex items-center gap-5">
              {/* Rating Distribution Bars */}
              <div className="hidden sm:block w-36 space-y-1">
                {[5, 4, 3].map((stars, i) => {
                  const pct = exp.ratingBars?.[i] ?? 80;
                  return (
                    <div key={stars} className="flex items-center gap-2 text-[10px]">
                      <span className="font-bold w-5" style={{ color: theme.muted }}>
                        {stars}★
                      </span>
                      <div
                        className="flex-1 h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: theme.borderSoft }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: theme.accent }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-right">
                <div className="flex items-center gap-1.5 justify-end">
                  <span className="text-2xl font-extrabold" style={{ color: theme.ink }}>
                    {exp.rating}
                  </span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className="w-4 h-4"
                        style={{ fill: theme.accent, color: theme.accent }}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs" style={{ color: theme.muted }}>
                  Based on {exp.reviewCount} verified orders
                </p>
              </div>
            </div>
          </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 no-scrollbar md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0">
            {exp.reviews.map((rev, idx) => (
              <div
                key={idx}
                style={{ backgroundColor: theme.cardBg, borderColor: theme.border }}
                className={`${cardRadius} shrink-0 w-[84vw] sm:w-[320px] md:w-auto snap-start border p-6 flex flex-col justify-between gap-4 shadow-2xs`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-3.5 h-3.5"
                          style={{ fill: theme.accent, color: theme.accent }}
                        />
                      ))}
                    </div>
                    {rev.type === 'photo' && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: theme.chipBg,
                          color: theme.chipText
                        }}
                      >
                        Photo Review
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: theme.ink }}>
                    &ldquo;{rev.text}&rdquo;
                  </p>
                </div>

                <div
                  className="flex items-center justify-between gap-3 pt-3 border-t"
                  style={{ borderColor: theme.borderSoft }}
                >
                  <div>
                    <p className="text-xs font-bold" style={{ color: theme.ink }}>
                      {rev.author}
                    </p>
                    <p
                      className="text-[10.5px] font-semibold"
                      style={{ color: theme.positive }}
                    >
                      ✓ Verified Buyer
                    </p>
                  </div>
                  {rev.photo && (
                    <img
                      src={rev.photo}
                      alt=""
                      className="w-11 h-12 rounded-xl object-cover border"
                      style={{ borderColor: theme.border }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Continuous Instagram Reels & Collab Video Reviews */}
          <InstagramReelsStrip
            variant="reviews"
            productSlug={product.slug}
            theme={theme}
          />
        </div>
      </section>

      {/* Sticky Bottom Quick-Buy Bar when scrolled down */}
      {showStickyBar && activeVariant && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-2xl rounded-full border px-4 py-2.5 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 transition-all"
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.border
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={product.image_url}
              alt={product.name}
              className="w-9 h-10 rounded-full object-cover border shrink-0"
              style={{ borderColor: theme.border }}
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate" style={{ color: theme.ink }}>
                {product.name}{' '}
                <span className="font-medium" style={{ color: theme.muted }}>
                  · {activeVariant.label}
                </span>
              </p>
              <p className="text-xs font-bold tabular-nums" style={{ color: theme.accent }}>
                {formatINR(activeVariant.price * qty)}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={activeVariant.stock <= 0}
            onClick={() => addToCart(product, activeVariant, qty, true)}
            style={{ backgroundColor: theme.accent }}
            className="px-5 py-2.5 rounded-full text-white text-xs font-bold shrink-0 cursor-pointer hover:opacity-90"
          >
            {activeVariant.stock > 0 ? 'Add to Bag' : 'Out of Stock'}
          </button>
        </div>
      )}
    </div>
  );
}
