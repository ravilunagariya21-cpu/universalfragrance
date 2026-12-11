import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CATEGORY_LABELS, formatINR } from '../utils/format';

const CATEGORY_ORDER = ['perfume', 'attar', 'solid_perfume', 'car_freshener'];

function CategoryRotatingCard({ categoryKey, cardIndex, items, onSelect }) {
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);

  // Build slides: if multiple products in category, rotate across products;
  // if single product (e.g., Solid Perfume), rotate across its gallery photos.
  const slides = useMemo(() => {
    if (!items.length) return [];
    if (items.length === 1) {
      const p = items[0];
      const photos = p.gallery?.length ? p.gallery : [p.image_url];
      const firstVar = p.variants?.[0];
      return photos.map((img, i) => ({
        uid: `${p.id}-gal-${i}`,
        image: img,
        title: p.name,
        subtitle: firstVar ? `${firstVar.label} · ${formatINR(firstVar.price)}` : p.short_notes
      }));
    }
    return items.map((p) => {
      const firstVar = p.variants?.[0];
      return {
        uid: `prod-${p.id}`,
        image: p.image_url,
        title: p.name,
        subtitle: firstVar ? `${firstVar.label} · ${formatINR(firstVar.price)}` : p.short_notes
      };
    });
  }, [items]);

  // Smooth staggered auto-rotation (pauses on hover so user can inspect/click comfortably)
  useEffect(() => {
    if (slides.length <= 1 || paused) return undefined;
    let intervalId;
    const startDelay = setTimeout(() => {
      intervalId = setInterval(() => {
        setTick((prev) => (prev + 1) % slides.length);
      }, 5200);
    }, cardIndex * 900);

    return () => {
      clearTimeout(startDelay);
      if (intervalId) clearInterval(intervalId);
    };
  }, [slides.length, paused, cardIndex]);

  const total = slides.length;
  const activeIdx = total ? tick % total : 0;
  const prevIdx = total > 1 ? (activeIdx - 1 + total) % total : activeIdx;
  const nextIdx = total > 1 ? (activeIdx + 1) % total : activeIdx;

  // Keep only [prev, active, next] mounted in stable UID keys for silky 1000ms CSS cross-fade & zero flicker
  const visibleSlides = useMemo(() => {
    if (total === 0) {
      return [
        {
          uid: `fallback-${categoryKey}`,
          image: '/images/serein.jpg',
          title: CATEGORY_LABELS[categoryKey],
          subtitle: '',
          idx: 0
        }
      ];
    }
    const indices = Array.from(new Set([prevIdx, activeIdx, nextIdx]));
    return indices.map((i) => ({ ...slides[i], idx: i }));
  }, [slides, total, prevIdx, activeIdx, nextIdx, categoryKey]);

  const current = slides[activeIdx] || {
    uid: `fallback-${categoryKey}`,
    image: '/images/serein.jpg',
    title: CATEGORY_LABELS[categoryKey],
    subtitle: ''
  };

  const minPrice = useMemo(() => {
    const prices = items.flatMap((p) => (p.variants || []).map((v) => v.price)).filter(Boolean);
    return prices.length ? Math.min(...prices) : null;
  }, [items]);

  return (
    <button
      type="button"
      onClick={() => onSelect(categoryKey)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="group text-left rounded-3xl bg-white border border-[#D5DEC9] overflow-hidden flex flex-col hover:border-[#9CAF88] hover:shadow-lg transition-all duration-300 cursor-pointer shrink-0 w-[68vw] min-[390px]:w-[62vw] sm:w-[255px] md:w-auto snap-start"
    >
      {/* Top: Category Name */}
      <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-[#E9EEE3] flex items-center justify-between gap-2 bg-[#E7EDE0]/55">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#1E261B] group-hover:text-[#E8412C] transition-colors">
            {CATEGORY_LABELS[categoryKey]}
          </h3>
          <p className="text-[11px] font-semibold text-[#536B43]">
            {items.length} {items.length === 1 ? 'scent' : 'scents'}
            {minPrice ? ` · From ${formatINR(minPrice)}` : ''}
          </p>
        </div>
        <span className="w-8 h-8 rounded-full bg-[#F7F5EF] border border-[#9CAF88]/50 flex items-center justify-center text-[#1E261B] group-hover:bg-[#E8412C] group-hover:text-white group-hover:border-[#E8412C] transition-colors shrink-0">
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Middle: True Cross-Fading Layered Photo Stage */}
      <div className="relative aspect-[4/4.3] w-full bg-[#F7F5EF] overflow-hidden">
        {visibleSlides.map((slide) => {
          const isActive = slide.idx === activeIdx;
          const isPrev = slide.idx === prevIdx && total > 1;
          return (
            <img
              key={slide.uid}
              src={slide.image}
              alt={`${CATEGORY_LABELS[categoryKey]} — ${slide.title}`}
              loading={isActive && cardIndex < 2 ? 'eager' : 'lazy'}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-1000 ease-in-out will-change-[opacity,transform] ${
                isActive
                  ? 'opacity-100 scale-100 group-hover:scale-[1.04] z-10'
                  : isPrev
                  ? 'opacity-0 scale-[1.03] z-[5] pointer-events-none'
                  : 'opacity-0 scale-100 z-0 pointer-events-none'
              }`}
            />
          );
        })}

        {total > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1E261B]/45 backdrop-blur-xs">
            {slides.slice(0, 6).map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-500 ease-out ${
                  activeIdx % Math.min(total, 6) === idx
                    ? 'w-4 bg-white'
                    : 'w-1.5 bg-white/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Bottom: Smoothly Revealing Product Title */}
      <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-white overflow-hidden">
        <div key={current.uid} className="min-w-0 animate-uf-title-reveal">
          <p className="text-sm font-bold text-[#1E261B] truncate group-hover:text-[#E8412C] transition-colors">
            {current.title}
          </p>
          {current.subtitle && (
            <p className="text-[11px] font-medium text-[#53604E] truncate mt-0.5">
              {current.subtitle}
            </p>
          )}
        </div>
        <span className="text-[11px] font-bold text-[#E8412C] shrink-0">View all</span>
      </div>
    </button>
  );
}

export function CategoryShowcaseGrid({ products, onSelectCategory }) {
  const byCategory = useMemo(() => {
    const grouped = {
      perfume: [],
      attar: [],
      solid_perfume: [],
      car_freshener: []
    };
    for (const p of products) {
      if (grouped[p.category]) {
        grouped[p.category].push(p);
      }
    }
    return grouped;
  }, [products]);

  return (
    <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 no-scrollbar md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 lg:gap-6 md:overflow-visible md:pb-0">
      {CATEGORY_ORDER.map((catKey, idx) => (
        <CategoryRotatingCard
          key={catKey}
          categoryKey={catKey}
          cardIndex={idx}
          items={byCategory[catKey] || []}
          onSelect={onSelectCategory}
        />
      ))}
    </div>
  );
}
