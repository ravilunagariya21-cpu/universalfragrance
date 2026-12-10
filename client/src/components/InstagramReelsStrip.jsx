import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Film, Instagram, Play, Radio, RefreshCw, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const DEFAULT_IG_URL = 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk';

function getInstagramEmbedUrl(rawUrl) {
  if (!rawUrl) return '';
  const match = String(rawUrl).match(/instagram\.com\/(?:[^/]+\/)?(reel|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) return '';
  const type = match[1].toLowerCase() === 'p' ? 'p' : 'reel';
  return `https://www.instagram.com/${type}/${match[2]}/embed/`;
}

export function InstagramReelsStrip({
  variant = 'home',
  productSlug = '',
  theme = null
}) {
  const { reels, reelsMeta, refreshLiveReels, settings } = useStore();
  const [activeReel, setActiveReel] = useState(null);
  const [syncingNow, setSyncingNow] = useState(false);

  const hasReels = Array.isArray(reels) && reels.length > 0;
  if (!hasReels && variant !== 'home') return null;

  // Put reels tagged for the current product first when rendered inside reviews
  const ordered = productSlug
    ? [
        ...reels.filter((r) => r.product_slug === productSlug),
        ...reels.filter((r) => r.product_slug !== productSlug)
      ]
    : reels;

  // Use continuous infinite marquee when 4+ reels exist; otherwise display clean centered row
  const useMarquee = ordered.length >= 4;
  const trackItems = useMarquee ? [...ordered, ...ordered] : ordered;

  const t = theme || {
    accent: '#E8412C',
    chipBg: '#E7EDE0',
    chipText: '#536B43',
    border: '#D5DEC9',
    cardBg: '#FCFBF7',
    surfaceBg: '#F7F5EF',
    ink: '#1E261B',
    muted: '#53604E'
  };

  const instaUrl = settings.instagram_url || DEFAULT_IG_URL;
  const instaHandle = settings.instagram_handle || '@universalfragrance_';

  const handleManualRefresh = async () => {
    setSyncingNow(true);
    await refreshLiveReels();
    setTimeout(() => setSyncingNow(false), 500);
  };

  return (
    <div
      className={
        variant === 'home'
          ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F7F5EF] to-[#FFFFFF] py-14 sm:py-18 border-b border-[#E2E8DA] overflow-hidden'
          : 'pt-6 overflow-hidden'
      }
    >
      <div className={variant === 'home' ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-7' : 'mb-5'}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <p
                className="text-[11px] font-bold tracking-[0.24em] uppercase flex items-center gap-1.5"
                style={{ color: t.accent }}
              >
                <Instagram className="w-3.5 h-3.5" />
                {variant === 'home' ? 'SEEN ON INSTAGRAM · REELS & COLLABS' : 'CREATOR REELS IN MOTION'}
              </p>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                <Radio className="w-2.5 h-2.5 animate-pulse" />
                {reelsMeta?.instagram_live_connected
                  ? `LIVE API · ${instaHandle}`
                  : `REAL-TIME · ${instaHandle}`}
              </span>
            </div>
            <h3
              className={
                variant === 'home'
                  ? 'text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E261B]'
                  : 'text-lg sm:text-xl font-extrabold tracking-tight'
              }
              style={{ color: t.ink }}
            >
              {variant === 'home'
                ? 'Live unboxing & scent reels from our community'
                : 'Watch creator collaborations & real unboxing loops'}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleManualRefresh}
              title="Refresh live reels feed"
              style={{
                backgroundColor: variant === 'home' ? '#F7F5EF' : t.cardBg,
                borderColor: variant === 'home' ? '#D5DEC9' : t.border,
                color: variant === 'home' ? '#1E261B' : t.ink
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold hover:opacity-85 transition-opacity cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
              Sync Feed
            </button>

            <a
              href={instaUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                backgroundColor: variant === 'home' ? '#1E261B' : t.cardBg,
                borderColor: variant === 'home' ? '#1E261B' : t.border,
                color: variant === 'home' ? '#FFFFFF' : t.ink
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold hover:opacity-90 transition-opacity"
            >
              <Instagram className="w-3.5 h-3.5" />
              Follow {instaHandle}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Continuous Looping Horizontal Reels Track or Empty Real Studio Callout */}
      {!hasReels ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            style={{ borderColor: t.border, backgroundColor: t.cardBg }}
            className="rounded-3xl border p-8 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs"
          >
            <div className="flex items-start gap-4 max-w-xl">
              <div className="w-12 h-12 rounded-2xl bg-[#1E261B] text-white flex items-center justify-center shrink-0">
                <Instagram className="w-6 h-6 text-[#E7EDE0]" />
              </div>
              <div className="space-y-1">
                <p className="text-base sm:text-lg font-extrabold text-[#1E261B]">
                  Watch real studio reels on {instaHandle}
                </p>
                <p className="text-xs sm:text-sm text-[#53604E] leading-relaxed">
                  Explore behind-the-scenes perfume blending, unboxing clips, and customer scent
                  stories live on our official Instagram page — real reels appear here automatically
                  once synced or uploaded.
                </p>
              </div>
            </div>

            <a
              href={instaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold transition-colors shrink-0"
            >
              <Instagram className="w-4 h-4" />
              Watch Reels on {instaHandle}
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </div>
      ) : (
        <div className="relative w-full overflow-hidden">
          <div className={useMarquee ? 'animate-uf-reels gap-4 px-4' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap justify-center gap-5'}>
            {trackItems.map((reel, idx) => (
              <div
                key={`${reel.id}-${idx}`}
                role="button"
                tabIndex={0}
                onClick={() => setActiveReel(reel)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveReel(reel);
                  }
                }}
                style={{ borderColor: t.border }}
                className="relative w-52 sm:w-56 aspect-[9/14] rounded-3xl overflow-hidden border bg-[#1E261B] shadow-md shrink-0 group cursor-pointer"
              >
                {reel.video_url ? (
                  <video
                    src={`${reel.video_url}#t=0.1`}
                    poster={reel.poster_url || undefined}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={reel.poster_url || '/images/serein.jpg'}
                    alt={reel.title}
                    className="w-full h-full object-cover animate-uf-kenburns"
                  />
                )}

                {/* Subtle top/bottom gradient overlays */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/80" />

                {/* Top Handle & Reel Badge */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-xs text-[10px] font-bold text-white truncate">
                    <Film className="w-3 h-3 text-[#E7EDE0] shrink-0" />
                    {reel.handle}
                  </span>
                  <span className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0">
                    <Play className="w-3 h-3 fill-white" />
                  </span>
                </div>

                {/* Bottom Caption & Tagged Product CTA */}
                <div className="absolute bottom-3 left-3 right-3 space-y-2">
                  <p className="text-xs font-extrabold text-white leading-snug line-clamp-2">
                    {reel.title}
                  </p>
                  {reel.caption && (
                    <p className="text-[10.5px] text-white/80 line-clamp-2 leading-snug">
                      {reel.caption}
                    </p>
                  )}
                  {reel.product_slug && (
                    <Link
                      to={`/product/${reel.product_slug}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/95 hover:bg-[#E7EDE0] text-[#1E261B] text-[10px] font-extrabold transition-colors"
                    >
                      Shop scent
                      <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Reel Player Modal */}
      {activeReel && (
        <div
          onClick={() => setActiveReel(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/75 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#D5DEC9] bg-[#F7F5EF]">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#E8412C] truncate">
                  {activeReel.handle || instaHandle}
                </p>
                <p className="text-sm font-extrabold text-[#1E261B] truncate">{activeReel.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveReel(null)}
                aria-label="Close reel preview"
                className="p-1.5 rounded-full text-[#53604E] hover:text-[#1E261B] hover:bg-[#E2E8DA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#1E261B]">
              {activeReel.video_url ? (
                <video
                  src={activeReel.video_url}
                  poster={activeReel.poster_url || undefined}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full max-h-[60vh] object-contain mx-auto"
                />
              ) : getInstagramEmbedUrl(activeReel.instagram_url) ? (
                <iframe
                  title={activeReel.title}
                  src={getInstagramEmbedUrl(activeReel.instagram_url)}
                  className="w-full h-[460px] border-0 bg-white"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="relative h-80">
                  <img
                    src={activeReel.poster_url || '/images/serein.jpg'}
                    alt={activeReel.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20 flex items-end p-5">
                    <a
                      href={activeReel.instagram_url || instaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-[#1E261B] text-xs font-extrabold hover:bg-[#E7EDE0] transition-colors"
                    >
                      <Instagram className="w-4 h-4 text-[#E8412C]" />
                      Watch on Instagram ({instaHandle})
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 space-y-3">
              {activeReel.caption && (
                <p className="text-xs text-[#53604E] leading-relaxed">{activeReel.caption}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={activeReel.instagram_url || instaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:border-[#E8412C] text-xs font-bold text-[#1E261B]"
                >
                  <Instagram className="w-3.5 h-3.5 text-[#E8412C]" />
                  View on {instaHandle}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                {activeReel.product_slug && (
                  <Link
                    to={`/product/${activeReel.product_slug}`}
                    onClick={() => setActiveReel(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold"
                  >
                    Shop scent
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
