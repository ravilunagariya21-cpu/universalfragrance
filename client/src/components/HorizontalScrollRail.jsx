import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function HorizontalScrollRail({
  children,
  ariaLabel = 'Scrollable products',
  gapClass = 'gap-3.5 sm:gap-5',
  arrowBgClass = 'bg-white/95 border-[#D5DEC9] text-[#1E261B] hover:border-[#E8412C] hover:text-[#E8412C]',
  hintColorClass = 'text-[#53604E]',
  resetKey = ''
}) {
  const trackRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 12);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
  };

  useEffect(() => {
    const el = trackRef.current;
    if (el) {
      el.scrollTo({ left: 0, behavior: 'auto' });
    }
    const t = setTimeout(updateScrollState, 60);
    return () => clearTimeout(t);
  }, [resetKey, children]);

  useEffect(() => {
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, []);

  const scrollByAmount = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <div className="relative group/rail">
      {/* Desktop Left Arrow */}
      {canPrev && (
        <button
          type="button"
          onClick={() => scrollByAmount(-1)}
          aria-label="Scroll left"
          className={`hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border shadow-md items-center justify-center transition-all cursor-pointer ${arrowBgClass}`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {/* Horizontal Scrollable Row */}
      <div
        ref={trackRef}
        onScroll={updateScrollState}
        role="region"
        aria-label={ariaLabel}
        className={`flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-2 ${gapClass}`}
      >
        {children}
      </div>

      {/* Desktop Right Arrow */}
      {canNext && (
        <button
          type="button"
          onClick={() => scrollByAmount(1)}
          aria-label="Scroll right"
          className={`hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full border shadow-md items-center justify-center transition-all cursor-pointer ${arrowBgClass}`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      {/* Mobile Swipe Hint */}
      {canNext && (
        <div className={`mt-1 flex items-center justify-end text-[11px] font-semibold md:hidden ${hintColorClass}`}>
          <span>Swipe left / right for more →</span>
        </div>
      )}
    </div>
  );
}
