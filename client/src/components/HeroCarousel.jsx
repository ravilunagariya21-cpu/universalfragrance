import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const FALLBACK_SLIDES = [
  {
    id: 'perfume',
    eyebrow: 'THE PERFUME COLLECTION',
    title: 'Find the scent that feels like yours',
    subtitle: 'Long-lasting Eau de Parfum crafted in small batches with luminous florals, amber, and woods.',
    cta_text: 'Shop perfumes',
    cta_link: '/?type=perfume#shop',
    image_url: '/images/hero-perfume.jpg'
  }
];

export function HeroCarousel({ onSelectCategory }) {
  const { banners } = useStore();
  const navigate = useNavigate();
  const slides = banners.length > 0 ? banners : FALLBACK_SLIDES;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[index] || slides[0];

  const handleCta = () => {
    const link = current.cta_link || '/#shop';
    if (link.includes('type=')) {
      const match = link.match(/type=([a-z_]+)/i);
      if (match && onSelectCategory) {
        onSelectCategory(match[1]);
      }
      document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (link.includes('#box')) {
      document.getElementById('box')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (link.includes('#shop')) {
      document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigate(link);
  };

  return (
    <section className="relative w-full h-[430px] sm:h-[520px] lg:h-[580px] overflow-hidden bg-[#9CAF88]">
      {slides.map((slide, idx) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-all duration-1000 ease-in-out ${
            idx === index ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
          }`}
        >
          <img
            src={slide.image_url}
            alt={slide.title}
            loading={idx === 0 ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={idx === 0 ? 'high' : 'low'}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#9CAF88]/95 via-[#9CAF88]/85 sm:via-[#9CAF88]/62 to-transparent" />
        </div>
      ))}

      <div className="relative z-20 max-w-7xl mx-auto px-4 min-[380px]:px-6 sm:px-14 lg:px-20 h-full flex items-center">
        <div className="max-w-lg space-y-3.5 sm:space-y-4">
          {current.eyebrow && (
            <p className="inline-block px-3 sm:px-3.5 py-1 rounded-full bg-[#F7F5EF]/95 text-[#344030] text-[10px] sm:text-[10.5px] font-bold tracking-[0.2em] sm:tracking-[0.22em] uppercase shadow-2xs">
              {current.eyebrow}
            </p>
          )}
          <h1 className="text-[26px] min-[390px]:text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1E261B] leading-[1.08]">
            {current.title}
          </h1>
          {current.subtitle && (
            <p className="text-xs min-[390px]:text-sm sm:text-base text-[#1E261B]/85 font-medium leading-relaxed max-w-md">
              {current.subtitle}
            </p>
          )}
          <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3">
            {current.cta_text && (
              <button
                type="button"
                onClick={handleCta}
                className="px-7 py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-sm font-bold transition-colors cursor-pointer shadow-sm"
              >
                {current.cta_text}
              </button>
            )}
            <button
              type="button"
              onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}
              className="px-5 py-3 rounded-full border border-[#1E261B]/20 bg-[#F7F5EF]/95 text-sm font-semibold text-[#1E261B] hover:bg-white transition-colors cursor-pointer"
            >
              Browse all
            </button>
          </div>
        </div>
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 backdrop-blur-xs border border-[#D5DEC9] items-center justify-center text-[#1E261B] hover:bg-white shadow-sm transition-colors cursor-pointer"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/85 backdrop-blur-xs border border-[#D5DEC9] items-center justify-center text-[#1E261B] hover:bg-white shadow-sm transition-colors cursor-pointer"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === index ? 'w-7 bg-[#1E261B]' : 'w-2 bg-[#1E261B]/30 hover:bg-[#1E261B]/50'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
