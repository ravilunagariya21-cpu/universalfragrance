import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  X
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  CATEGORY_LABELS,
  OCCASION_OPTIONS,
  formatINR,
  getCategoryLabel,
  getIngredientPhotoForNote,
  parseOccasions
} from '../utils/format';
import { getProductExperience } from '../utils/productExperience';
import { resolveProductTheme } from '../utils/productTheme';

function parseUnitRate(variant) {
  if (!variant?.label || !variant?.price) return '';
  const match = String(variant.label).match(/(\d+(?:\.\d+)?)\s*(ml|gm|g)/i);
  if (!match) return '';
  const qty = Number(match[1]);
  const unit = match[2].toLowerCase() === 'gm' ? 'g' : match[2].toLowerCase();
  if (!qty) return '';
  return `₹${Math.round(variant.price / qty).toLocaleString('en-IN')} / ${unit}`;
}

export function ComparePage() {
  const { products, loading, compareIds, addToCart } = useStore();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [occasionFilter, setOccasionFilter] = useState('all');
  const [quickSearch, setQuickSearch] = useState('');
  const [slots, setSlots] = useState([]);
  const [variantByProduct, setVariantByProduct] = useState({});
  const quickRailRef = useRef(null);

  // Seed default comparison slots on initial load
  useEffect(() => {
    if (!products.length || slots.length > 0) return;
    if (compareIds.length >= 2) {
      setSlots(compareIds.slice(0, 4));
      return;
    }
    if (compareIds.length === 1) {
      const first = compareIds[0];
      const complement = products.find((p) => p.id !== first)?.id;
      setSlots(complement ? [first, complement] : [first]);
      return;
    }
    setSlots(products.slice(0, 3).map((p) => p.id));
  }, [products, compareIds, slots.length]);

  const candidateProducts = useMemo(() => {
    let list = [...products];
    if (categoryFilter !== 'all') {
      list = list.filter((p) => p.category === categoryFilter);
    }
    if (occasionFilter !== 'all') {
      list = list.filter((p) =>
        parseOccasions(p.occasions).some(
          (o) => o.toLowerCase() === occasionFilter.toLowerCase()
        )
      );
    }
    if (quickSearch.trim()) {
      const q = quickSearch.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          String(p.short_notes || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, categoryFilter, occasionFilter, quickSearch]);

  const comparedProducts = useMemo(
    () =>
      slots
        .map((id) => products.find((p) => p.id === id))
        .filter(Boolean),
    [slots, products]
  );

  const getActiveVariant = (p) => {
    const vars = p.variants || [];
    const chosenId = variantByProduct[p.id];
    const defaultVar = vars.length > 1 && p.category === 'perfume' ? vars[1] : vars[0];
    return vars.find((v) => v.id === chosenId) || defaultVar;
  };

  const handleSwapSlot = (slotIdx, nextProductId) => {
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = Number(nextProductId);
      return next;
    });
  };

  const handleAddColumn = () => {
    if (slots.length >= 4) return;
    const candidate =
      candidateProducts.find((p) => !slots.includes(p.id)) ||
      products.find((p) => !slots.includes(p.id));
    if (candidate) {
      setSlots((prev) => [...prev, candidate.id]);
    }
  };

  const handleRemoveSlotIdx = (slotIdx) => {
    setSlots((prev) => (prev.length > 2 ? prev.filter((_, sIdx) => sIdx !== slotIdx) : prev));
  };

  const handleToggleCandidate = (productId) => {
    const existingIdx = slots.indexOf(productId);
    if (existingIdx !== -1) {
      if (slots.length > 2) {
        handleRemoveSlotIdx(existingIdx);
      }
      return;
    }
    if (slots.length < 4) {
      setSlots((prev) => [...prev, productId]);
    } else {
      setSlots((prev) => [...prev.slice(0, 3), productId]);
    }
  };

  const scrollQuickRail = (dir) => {
    const el = quickRailRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.72), behavior: 'smooth' });
  };

  const handleApplyMatchFilter = (nextCat, nextOcc) => {
    setCategoryFilter(nextCat);
    setOccasionFilter(nextOcc);
    const matching = products.filter((p) => {
      const catOk = nextCat === 'all' || p.category === nextCat;
      const occOk =
        nextOcc === 'all' ||
        parseOccasions(p.occasions).some((o) => o.toLowerCase() === nextOcc.toLowerCase());
      return catOk && occOk;
    });
    if (matching.length >= 2) {
      setSlots(matching.slice(0, 3).map((p) => p.id));
    }
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center bg-[#F7F5EF] text-[#53604E]">
        Loading fragrance comparison...
      </div>
    );
  }

  return (
    <main className="min-h-[75vh] bg-gradient-to-b from-white via-[#F7F5EF] to-[#F3E9DA] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Bar & Heading */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/#shop"
              className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] uppercase text-[#1E261B] hover:text-[#E8412C]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to collection
            </Link>
            <p className="eyebrow flex items-center gap-1.5 pt-2">
              <GitCompare className="w-3.5 h-3.5" />
              SIDE-BY-SIDE SCENT MATRIX
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
              Compare fragrances
            </h1>
            <p className="text-sm text-[#53604E] max-w-2xl">
              Compare any 2 to 4 scents by <strong>size &amp; price</strong>, <strong>top / heart / base notes</strong>, <strong>fragrance family</strong>, <strong>longevity</strong>, and <strong>ideal occasion</strong>.
            </p>
          </div>

          {slots.length < 4 && products.length > slots.length && (
            <button
              type="button"
              onClick={handleAddColumn}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-xs font-bold transition-colors cursor-pointer self-start md:self-auto"
            >
              <Plus className="w-4 h-4" />
              Add Fragrance Column ({slots.length}/4)
            </button>
          )}
        </div>

        {/* Compact Mobile-First Filter & 2-Row Horizontal Quick Add */}
        <div className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-4 sm:p-5 space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
            <span className="shrink-0 whitespace-nowrap text-[10.5px] font-bold uppercase tracking-wider text-[#53604E] mr-1">
              Type:
            </span>
            {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => handleApplyMatchFilter(k, occasionFilter)}
                className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  categoryFilter === k
                    ? 'bg-[#1E261B] text-white border-[#1E261B]'
                    : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
            <span className="shrink-0 whitespace-nowrap text-[10.5px] font-bold uppercase tracking-wider text-[#53604E] mr-1">
              Occasion:
            </span>
            {['all', ...OCCASION_OPTIONS].map((occ) => (
              <button
                key={occ}
                type="button"
                onClick={() => handleApplyMatchFilter(categoryFilter, occ)}
                className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                  occasionFilter === occ
                    ? 'bg-[#E8412C] text-white border-[#E8412C]'
                    : 'bg-white text-[#53604E] border-[#D5DEC9] hover:text-[#1E261B]'
                }`}
              >
                {occ === 'all' ? 'All Occasions' : occ}
              </button>
            ))}
          </div>

          {/* 2-Row Parallel Horizontal Scrollable Quick Add (handles 70+ fragrances cleanly) */}
          <div className="pt-2.5 border-t border-[#E2E8DA] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#E8412C]">
                  Quick Add ({candidateProducts.length})
                </span>
                <span className="text-[10px] text-[#53604E] hidden sm:inline">
                  • Scroll horizontally · Tap ✓ to remove
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <Search className="w-3 h-3 text-[#53604E] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={quickSearch}
                    onChange={(e) => setQuickSearch(e.target.value)}
                    placeholder="Find scent..."
                    className="w-32 sm:w-44 pl-7 pr-2.5 py-1 rounded-full border border-[#D5DEC9] bg-white text-[11px] text-[#1E261B] placeholder:text-[#53604E]/70 focus:outline-none focus:border-[#E8412C]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => scrollQuickRail(-1)}
                  aria-label="Scroll scents left"
                  className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#D5DEC9] bg-white text-[#1E261B] hover:border-[#E8412C] hover:text-[#E8412C] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollQuickRail(1)}
                  aria-label="Scroll scents right"
                  className="hidden sm:inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#D5DEC9] bg-white text-[#1E261B] hover:border-[#E8412C] hover:text-[#E8412C] cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {candidateProducts.length > 0 ? (
              <div
                ref={quickRailRef}
                className="grid grid-rows-2 grid-flow-col auto-cols-max gap-1.5 overflow-x-auto no-scrollbar pb-1"
              >
                {candidateProducts.map((cp) => {
                  const already = slots.includes(cp.id);
                  const canRemove = already && slots.length > 2;
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      disabled={already && !canRemove}
                      onClick={() => handleToggleCandidate(cp.id)}
                      title={
                        canRemove
                          ? `Remove ${cp.name} from compare`
                          : already
                          ? 'At least 2 scents required — add another first to swap'
                          : `Add ${cp.name}`
                      }
                      className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        already
                          ? canRemove
                            ? 'bg-[#E7EDE0] text-[#E8412C] border-[#E8412C]/60 hover:bg-[#E8412C] hover:text-white cursor-pointer'
                            : 'bg-[#E7EDE0] text-[#E8412C] border-[#E8412C]/40 cursor-default'
                          : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C] cursor-pointer'
                      }`}
                    >
                      {already ? (canRemove ? `✓ ${cp.name} ×` : `✓ ${cp.name}`) : `+ ${cp.name}`}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#53604E] py-1">No matching scents in this filter.</p>
            )}
          </div>

          {/* Active Compared Chips (1-tap remove/add bar) */}
          <div className="flex items-center gap-1.5 pt-2 border-t border-[#E2E8DA] overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
            <span className="shrink-0 whitespace-nowrap text-[10.5px] font-bold uppercase tracking-wider text-[#53604E] mr-1">
              Comparing ({comparedProducts.length}/4):
            </span>
            {comparedProducts.map((p, idx) => (
              <span
                key={`chip-${p.id}-${idx}`}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#1E261B] text-white text-[11px] font-semibold"
              >
                <span>{p.name}</span>
                {comparedProducts.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlotIdx(idx)}
                    aria-label={`Remove ${p.name}`}
                    className="w-4 h-4 rounded-full bg-white/15 hover:bg-[#E8412C] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Comparison Matrix */}
        <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-x-auto shadow-sm">
          <table className="w-full min-w-[660px] text-left border-collapse table-fixed">
            <thead>
              <tr className="border-b border-[#D5DEC9] bg-[#FCFBF7]">
                <th className="w-28 sm:w-44 p-3 sm:p-5 align-top text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.16em] text-[#E8412C]">
                  Comparison Criteria
                </th>
                {comparedProducts.map((p, idx) => {
                  const activeVar = getActiveVariant(p);
                  const pTheme = resolveProductTheme(p);
                  const img = activeVar?.image_url || p.image_url;
                  return (
                    <th key={`${p.id}-${idx}`} className="p-3 sm:p-5 align-top border-l border-[#E2E8DA]">
                      <div className="space-y-2.5 sm:space-y-3">
                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                          <select
                            value={p.id}
                            onChange={(e) => handleSwapSlot(idx, e.target.value)}
                            aria-label={`Select fragrance for column ${idx + 1}`}
                            className="min-w-0 flex-1 truncate px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#D5DEC9] bg-white text-[11px] sm:text-xs font-bold text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                          >
                            {products.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name} ({getCategoryLabel(opt.category)})
                              </option>
                            ))}
                          </select>
                          {comparedProducts.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSlotIdx(idx)}
                              className="shrink-0 p-1.5 rounded-full bg-red-50 text-[#E8412C] hover:bg-[#E8412C] hover:text-white cursor-pointer transition-colors"
                              aria-label={`Remove ${p.name}`}
                              title={`Remove ${p.name}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="relative">
                          {comparedProducts.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSlotIdx(idx)}
                              aria-label={`Remove ${p.name} column`}
                              className="absolute top-2 right-2 z-10 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white/95 text-[#E8412C] border border-[#E8412C]/35 shadow-xs text-[10px] font-bold hover:bg-[#E8412C] hover:text-white cursor-pointer transition-colors"
                            >
                              <X className="w-2.5 h-2.5" />
                              Remove
                            </button>
                          )}
                          <Link to={`/product/${p.slug}`} className="block group">
                            <div
                              className="relative aspect-[4/4.3] rounded-2xl overflow-hidden border"
                              style={{
                                backgroundColor: pTheme.surfaceBg,
                                borderColor: pTheme.border
                              }}
                            >
                              <img
                                src={img}
                                alt={p.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              {p.badge && (
                                <span
                                  style={{ backgroundColor: pTheme.accent }}
                                  className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold text-white"
                                >
                                  {p.badge}
                                </span>
                              )}
                            </div>
                            <h2 className="text-sm sm:text-lg font-extrabold text-[#1E261B] group-hover:text-[#E8412C] mt-2.5 sm:mt-3 truncate">
                              {p.name}
                            </h2>
                          </Link>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E2E8DA] text-sm">
              {/* Interactive Size & Price Row */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60 align-top">
                  Size &amp; Price
                </td>
                {comparedProducts.map((p, idx) => {
                  const vars = p.variants || [];
                  const activeVar = getActiveVariant(p);
                  return (
                    <td key={`${p.id}-size-${idx}`} className="p-5 border-l border-[#E2E8DA] align-top space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {vars.map((v) => {
                          const active = v.id === activeVar?.id;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() =>
                                setVariantByProduct((prev) => ({ ...prev, [p.id]: v.id }))
                              }
                              className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#1E261B] text-white border-[#1E261B]'
                                  : 'bg-[#F7F5EF] text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C]'
                              }`}
                            >
                              {v.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-extrabold text-[#1E261B] tabular-nums">
                          {formatINR(activeVar?.price)}
                        </span>
                        {activeVar?.compare_at_price && (
                          <span className="text-xs text-[#53604E] line-through tabular-nums">
                            {formatINR(activeVar.compare_at_price)}
                          </span>
                        )}
                      </div>
                      {parseUnitRate(activeVar) && (
                        <p className="text-xs font-semibold text-[#E8412C]">
                          {parseUnitRate(activeVar)}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>

              {/* Fragrance Type & Family */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Fragrance Family
                </td>
                {comparedProducts.map((p, idx) => (
                  <td key={`${p.id}-fam-${idx}`} className="p-5 border-l border-[#E2E8DA]">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#E8412C]">
                      {p.format_label || getCategoryLabel(p.category)}
                    </p>
                    <p className="text-sm font-bold text-[#1E261B] mt-0.5">{p.short_notes}</p>
                    {p.feeling && <p className="text-xs text-[#53604E] mt-0.5">{p.feeling}</p>}
                  </td>
                ))}
              </tr>

              {/* Occasions Row */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Best Occasions
                </td>
                {comparedProducts.map((p, idx) => {
                  const occs = parseOccasions(p.occasions);
                  const exp = getProductExperience(p);
                  const list = occs.length > 0 ? occs : exp?.occasions || ['Daily Wear'];
                  return (
                    <td key={`${p.id}-occ-${idx}`} className="p-5 border-l border-[#E2E8DA]">
                      <div className="flex flex-wrap gap-1.5">
                        {list.map((o) => (
                          <span
                            key={o}
                            className="px-2.5 py-1 rounded-full bg-[#F7F5EF] border border-[#D5DEC9] text-xs font-semibold text-[#1E261B]"
                          >
                            {o}
                          </span>
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Top Notes Row with Ingredient Photo */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Top Notes
                </td>
                {comparedProducts.map((p, idx) => {
                  const text = p.top_notes || p.short_notes;
                  const visual = getIngredientPhotoForNote(text, 'top');
                  return (
                    <td key={`${p.id}-top-${idx}`} className="p-5 border-l border-[#E2E8DA]">
                      <div className="flex items-center gap-3">
                        <img
                          src={visual.photo}
                          alt={visual.tag}
                          className="w-10 h-10 rounded-full object-cover border border-[#D5DEC9] shrink-0"
                        />
                        <p className="text-xs font-medium text-[#1E261B] leading-relaxed">
                          {text}
                        </p>
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Heart / Mid Notes Row */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Heart / Mid Notes
                </td>
                {comparedProducts.map((p, idx) => {
                  const text = p.heart_notes || p.description;
                  const visual = getIngredientPhotoForNote(text, 'heart');
                  return (
                    <td key={`${p.id}-heart-${idx}`} className="p-5 border-l border-[#E2E8DA]">
                      <div className="flex items-center gap-3">
                        <img
                          src={visual.photo}
                          alt={visual.tag}
                          className="w-10 h-10 rounded-full object-cover border border-[#D5DEC9] shrink-0"
                        />
                        <p className="text-xs font-medium text-[#1E261B] leading-relaxed">
                          {text}
                        </p>
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Base Notes Row */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Base Notes
                </td>
                {comparedProducts.map((p, idx) => {
                  const text = p.base_notes || 'Warm sandalwood · skin musk';
                  const visual = getIngredientPhotoForNote(text, 'base');
                  return (
                    <td key={`${p.id}-base-${idx}`} className="p-5 border-l border-[#E2E8DA]">
                      <div className="flex items-center gap-3">
                        <img
                          src={visual.photo}
                          alt={visual.tag}
                          className="w-10 h-10 rounded-full object-cover border border-[#D5DEC9] shrink-0"
                        />
                        <p className="text-xs font-medium text-[#1E261B] leading-relaxed">
                          {text}
                        </p>
                      </div>
                    </td>
                  );
                })}
              </tr>

              {/* Longevity & Intensity Row */}
              <tr>
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E] bg-[#F7F5EF]/60">
                  Intensity &amp; Longevity
                </td>
                {comparedProducts.map((p, idx) => {
                  const exp = getProductExperience(p);
                  return (
                    <td key={`${p.id}-perf-${idx}`} className="p-5 border-l border-[#E2E8DA] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#E8412C]">{exp?.intensityLabel}</span>
                        <span className="font-semibold text-[#1E261B]">
                          Up to {exp?.longevityHours} {exp?.longevityUnit || 'hrs'}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <div
                            key={s}
                            className={`h-1.5 rounded-full ${
                              s <= (exp?.intensityLevel || 3) ? 'bg-[#E8412C]' : 'bg-[#D5DEC9]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] text-[#53604E]">
                        Projection: {exp?.projectionLabel}
                      </p>
                    </td>
                  );
                })}
              </tr>

              {/* Actions Row */}
              <tr className="bg-[#F7F5EF]/40">
                <td className="p-5 font-bold text-xs uppercase tracking-wider text-[#53604E]">
                  Quick Action
                </td>
                {comparedProducts.map((p, idx) => {
                  const activeVar = getActiveVariant(p);
                  return (
                    <td key={`${p.id}-act-${idx}`} className="p-5 border-l border-[#E2E8DA] space-y-2">
                      <button
                        type="button"
                        disabled={!activeVar || activeVar.stock <= 0}
                        onClick={() => activeVar && addToCart(p, activeVar, 1, true)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Add {activeVar?.label} · {formatINR(activeVar?.price)}
                      </button>
                      <Link
                        to={`/product/${p.slug}`}
                        className="block w-full text-center py-2 rounded-full border border-[#D5DEC9] bg-white hover:border-[#E8412C] text-xs font-bold text-[#1E261B] transition-colors"
                      >
                        Open Fragrance Page →
                      </Link>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
