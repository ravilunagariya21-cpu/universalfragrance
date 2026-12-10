import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, RotateCw, Sparkles } from 'lucide-react';
import { getIngredientPhotoForNote } from '../utils/format';

export function RollingPhotoDeck({
  images = [],
  videoUrl = '',
  product = null,
  productName = '',
  theme = null,
  resetKey = ''
}) {
  const slides = useMemo(() => {
    const imgList = images.length > 0 ? images : ['/images/serein.jpg'];
    const items = imgList.map((src) => ({ type: 'image', src }));
    if (product && (product.top_notes || product.heart_notes || product.base_notes || product.short_notes)) {
      items.push({
        type: 'notes_card',
        product
      });
    }
    if (videoUrl && String(videoUrl).trim()) {
      items.push({
        type: 'video',
        src: String(videoUrl).trim(),
        poster: imgList[0]
      });
    }
    return items;
  }, [images, videoUrl, product]);

  const total = slides.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const stageRef = useRef(null);
  const wheelLockRef = useRef(0);
  const dragStartXRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const t = theme || {
    accent: '#E8412C',
    chipBg: '#E7EDE0',
    chipText: '#E8412C',
    cardBg: '#FCFBF7',
    border: '#D5DEC9',
    surfaceBg: '#F7F5EF',
    ring: '#9CAF88',
    ink: '#1E261B',
    muted: '#53604E',
    glow: 'rgba(138, 75, 28, 0.14)'
  };

  useEffect(() => {
    setActiveIndex(0);
  }, [productName, resetKey]);

  const goStep = (delta) => {
    if (total <= 1) return;
    setActiveIndex((prev) => (prev + delta + total) % total);
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el || total <= 1) return;
    const onWheel = (e) => {
      const dominant = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dominant) < 10) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelLockRef.current < 260) return;
      wheelLockRef.current = now;
      setActiveIndex((prev) => (prev + (dominant > 0 ? 1 : -1) + total) % total);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [total]);

  const handlePointerDown = (e) => {
    dragStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    if (Math.abs(dx) > 36) {
      goStep(dx < 0 ? 1 : -1);
    }
  };

  const getCircularOffset = (idx) => {
    let d = idx - activeIndex;
    const half = total / 2;
    if (d > half) d -= total;
    if (d < -half) d += total;
    return d;
  };

  const noteRows = useMemo(() => {
    if (!product) return [];
    const top = product.top_notes || product.short_notes || 'Citrus · Bergamot peel';
    const heart = product.heart_notes || product.short_notes || 'Floral botanicals';
    const base = product.base_notes || 'Warm sandalwood · skin musk';
    return [
      {
        tier: '01 · TOP NOTES',
        text: top,
        ...getIngredientPhotoForNote(top, 'top')
      },
      {
        tier: '02 · HEART / MID',
        text: heart,
        ...getIngredientPhotoForNote(heart, 'heart')
      },
      {
        tier: '03 · BASE NOTES',
        text: base,
        ...getIngredientPhotoForNote(base, 'base')
      }
    ];
  }, [product]);

  return (
    <div className="space-y-6 select-none">
      {/* 3D Rolling Stack Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative h-[360px] sm:h-[450px] flex items-center justify-center overflow-x-clip cursor-grab active:cursor-grabbing"
        style={{ perspective: '1200px' }}
        aria-label={`${productName} rolling gallery`}
      >
        <div
          className="absolute w-72 max-w-full sm:w-[420px] h-72 sm:h-[420px] rounded-full blur-3xl pointer-events-none transition-colors duration-500"
          style={{ backgroundColor: t.glow }}
        />
        <div
          className="absolute w-64 sm:w-88 h-64 sm:h-88 rounded-full border opacity-65 pointer-events-none transition-colors duration-500"
          style={{ borderColor: t.ring }}
        />
        <div
          className="absolute w-72 sm:w-[400px] h-72 sm:h-[400px] rounded-full border border-dashed opacity-45 pointer-events-none transition-colors duration-500"
          style={{ borderColor: t.ring }}
        />

        {/* Slide Counter */}
        <div
          className="absolute top-2 left-2 sm:left-6 z-40 px-3 py-1 rounded-full bg-white/90 backdrop-blur-xs border text-xs font-bold tabular-nums transition-colors duration-300 flex items-center gap-1.5"
          style={{ borderColor: t.border, color: t.ink }}
        >
          <span>
            {String(activeIndex + 1).padStart(2, '0')}{' '}
            <span className="font-medium" style={{ color: t.muted }}>
              / {String(total).padStart(2, '0')}
            </span>
          </span>
          {slides[activeIndex]?.type === 'notes_card' && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase text-white"
              style={{ backgroundColor: t.accent }}
            >
              Notes Map
            </span>
          )}
          {slides[activeIndex]?.type === 'video' && (
            <span
              className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase text-white"
              style={{ backgroundColor: t.accent }}
            >
              Video
            </span>
          )}
        </div>

        {/* Rolling Cards */}
        {slides.map((slide, idx) => {
          const d = getCircularOffset(idx);
          const absD = Math.abs(d);

          let translateX = 0;
          let translateY = 0;
          let scale = 1;
          let rotateY = 0;
          let rotateZ = 0;
          let opacity = 1;
          let zIndex = 40;

          if (d === 0) {
            translateX = 0;
            translateY = 0;
            scale = 1;
            rotateY = 0;
            rotateZ = 0;
            opacity = 1;
            zIndex = 40;
          } else if (absD === 1) {
            translateX = d > 0 ? (isMobileViewport ? 46 : 74) : isMobileViewport ? -46 : -74;
            translateY = isMobileViewport ? 8 : 10;
            scale = isMobileViewport ? 0.82 : 0.85;
            rotateY = d > 0 ? -18 : 18;
            rotateZ = d > 0 ? 4 : -4;
            opacity = 0.86;
            zIndex = 30;
          } else {
            translateX = d > 0 ? (isMobileViewport ? 72 : 118) : isMobileViewport ? -72 : -118;
            translateY = isMobileViewport ? 18 : 22;
            scale = isMobileViewport ? 0.68 : 0.72;
            rotateY = d > 0 ? -28 : 28;
            rotateZ = d > 0 ? 7 : -7;
            opacity = 0.48;
            zIndex = 20 - Math.round(absD);
          }

          return (
            <div
              key={`${slide.type}-${slide.src || 'notes'}-${idx}`}
              role={d !== 0 ? 'button' : undefined}
              tabIndex={d !== 0 ? 0 : undefined}
              onClick={() => {
                if (d !== 0) setActiveIndex(idx);
              }}
              onKeyDown={(e) => {
                if (d !== 0 && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setActiveIndex(idx);
                }
              }}
              aria-label={`View ${slide.type} ${idx + 1} of ${productName}`}
              style={{
                transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale}) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
                opacity,
                zIndex,
                backgroundColor: slide.type === 'notes_card' ? t.cardBg || '#FCFBF7' : t.surfaceBg,
                boxShadow:
                  d === 0
                    ? `0 24px 48px -14px ${t.glow}, 0 10px 25px -8px rgba(0,0,0,0.18)`
                    : '0 16px 32px -12px rgba(0,0,0,0.14)',
                borderColor: d === 0 ? '#FFFFFF' : 'rgba(255,255,255,0.75)',
                transition:
                  'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease, box-shadow 420ms ease'
              }}
              className={`absolute w-56 sm:w-72 aspect-[3/4] rounded-3xl overflow-hidden border-2 ${
                d === 0 ? '' : 'cursor-pointer hover:opacity-95'
              }`}
            >
              {slide.type === 'notes_card' ? (
                <div
                  className="w-full h-full p-4 flex flex-col justify-between text-left"
                  style={{
                    background: `linear-gradient(160deg, #FFFFFF 0%, ${t.surfaceBg} 100%)`
                  }}
                >
                  <div>
                    <p
                      className="text-[9px] font-extrabold uppercase tracking-[0.2em] flex items-center gap-1"
                      style={{ color: t.accent }}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      OLFACTIVE NOTES MAP
                    </p>
                    <p
                      className="text-sm font-extrabold truncate mt-0.5"
                      style={{ color: t.ink }}
                    >
                      {product?.name}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {noteRows.map((row) => (
                      <div
                        key={row.tier}
                        className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/90 border shadow-2xs"
                        style={{ borderColor: t.border }}
                      >
                        <img
                          src={row.photo}
                          alt={row.tag}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border"
                          style={{ borderColor: t.border }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[8.5px] font-extrabold uppercase tracking-wider"
                              style={{ color: t.accent }}
                            >
                              {row.tier}
                            </span>
                          </div>
                          <p
                            className="text-[10.5px] font-semibold leading-snug line-clamp-2"
                            style={{ color: t.ink }}
                          >
                            {row.text}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p
                    className="text-[9px] font-semibold text-center uppercase tracking-widest pt-1 border-t"
                    style={{ color: t.muted, borderColor: t.border }}
                  >
                    {product?.short_notes}
                  </p>
                </div>
              ) : slide.type === 'video' ? (
                <video
                  src={slide.src}
                  poster={slide.poster}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls={d === 0}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={slide.src}
                  alt={`${productName} photo ${idx + 1}`}
                  className="w-full h-full object-cover pointer-events-none"
                  draggable={false}
                />
              )}
            </div>
          );
        })}

        {/* Prev / Next Roll Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => goStep(-1)}
              style={{ borderColor: t.border, color: t.ink }}
              className="absolute left-0 sm:left-2 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/92 backdrop-blur-xs border flex items-center justify-center shadow-md hover:scale-105 transition-transform cursor-pointer"
              aria-label="Roll to previous media"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => goStep(1)}
              style={{ borderColor: t.border, color: t.ink }}
              className="absolute right-0 sm:right-2 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/92 backdrop-blur-xs border flex items-center justify-center shadow-md hover:scale-105 transition-transform cursor-pointer"
              aria-label="Roll to next media"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Hint + Thumbnail Strip */}
      {total > 1 && (
        <div className="space-y-3">
          <p
            className="text-center text-[11px] font-medium flex items-center justify-center gap-1.5"
            style={{ color: t.muted }}
          >
            <RotateCw className="w-3.5 h-3.5" style={{ color: t.accent }} />
            Scroll, drag, or click a thumbnail for photos, notes diagram{videoUrl ? ' & video' : ''}
          </p>

          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            {slides.map((slide, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`${slide.type}-${slide.src || 'notes'}-thumb-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Select ${slide.type} ${idx + 1}`}
                  style={{
                    borderColor: active ? t.accent : t.border,
                    boxShadow: active ? `0 0 0 2px ${t.glow}` : undefined
                  }}
                  className={`relative w-14 h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                    active ? 'scale-105' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {slide.type === 'notes_card' ? (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center p-1 text-center"
                      style={{ backgroundColor: t.surfaceBg, color: t.ink }}
                    >
                      <Sparkles className="w-4 h-4 mb-0.5" style={{ color: t.accent }} />
                      <span className="text-[8px] font-extrabold uppercase leading-tight">
                        Notes
                        <br />
                        Chart
                      </span>
                    </div>
                  ) : slide.type === 'video' ? (
                    <>
                      <img src={slide.poster} alt="" className="w-full h-full object-cover opacity-80" />
                      <span
                        className="absolute inset-0 bg-[#1E261B]/45 flex flex-col items-center justify-center text-white text-[8.5px] font-extrabold uppercase tracking-wider"
                      >
                        <Play className="w-4 h-4 fill-white mb-0.5" />
                        Video
                      </span>
                    </>
                  ) : (
                    <img src={slide.src} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
