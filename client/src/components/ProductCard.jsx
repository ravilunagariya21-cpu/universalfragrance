import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, GitCompare, Heart, Plus, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getCategoryLabel, parseOccasions } from '../utils/format';

export function ProductCard({ product }) {
  const {
    addToCart,
    toggleWishlist,
    isWishlisted,
    compareIds,
    toggleCompare
  } = useStore();
  const variants = product.variants || [];
  const defaultIdx = variants.length > 1 && product.category === 'perfume' ? 1 : 0;
  const [selectedIdx, setSelectedIdx] = useState(defaultIdx);

  const activeVariant = variants[selectedIdx] || variants[0];
  const wishlisted = isWishlisted(product.id);
  const inCompare = compareIds.includes(product.id);
  const occasionList = parseOccasions(product.occasions).slice(0, 2);
  const isNewArrival = String(product.badge || '').toLowerCase().includes('new');

  return (
    <article className="group rounded-3xl bg-white border border-[#E2E8DA] overflow-hidden flex flex-col hover:border-[#9CAF88] hover:shadow-md transition-all duration-300">
      {/* Image area */}
      <div className="relative aspect-[4/4.3] bg-[#F7F5EF] overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
            loading="lazy"
          />
        </Link>

        {product.badge && (
          <span
            className={`absolute top-3.5 left-3.5 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide shadow-xs ${
              isNewArrival
                ? 'bg-[#E8412C] text-white'
                : 'bg-[#1E261B] text-[#F7F5EF]'
            }`}
          >
            {isNewArrival && <Sparkles className="w-3 h-3 text-white" />}
            {product.badge}
          </span>
        )}

        <div className="absolute top-3.5 right-3.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-xs border transition-colors cursor-pointer ${
              wishlisted
                ? 'bg-[#1E261B] border-[#1E261B] text-white'
                : 'bg-white/85 border-[#D5DEC9] text-[#1E261B] hover:bg-white'
            }`}
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          >
            <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product)}
            className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-xs border transition-colors cursor-pointer ${
              inCompare
                ? 'bg-[#E8412C] border-[#E8412C] text-white'
                : 'bg-white/85 border-[#D5DEC9] text-[#1E261B] hover:bg-white'
            }`}
            title={inCompare ? 'Added to Compare' : 'Compare fragrance'}
            aria-label={`Compare ${product.name}`}
          >
            {inCompare ? <Check className="w-4 h-4" /> : <GitCompare className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 sm:p-5 flex-1 flex flex-col justify-between gap-3 sm:gap-4">
        <div>
          <p className="text-[10px] sm:text-[10.5px] font-bold tracking-[0.16em] sm:tracking-[0.18em] uppercase text-[#536B43] truncate">
            {getCategoryLabel(product.category)} · {activeVariant?.label}
          </p>
          <Link to={`/product/${product.slug}`} className="block mt-1">
            <h3 className="text-base sm:text-lg font-bold text-[#1E261B] group-hover:text-[#E8412C] transition-colors leading-snug">
              {product.name}
            </h3>
          </Link>
          <p className="text-xs text-[#53604E] mt-1 line-clamp-1">{product.short_notes}</p>
          {occasionList.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {occasionList.map((occ) => (
                <span
                  key={occ}
                  className="px-2 py-0.5 rounded-full bg-[#F7F5EF] border border-[#D5DEC9]/80 text-[10px] font-semibold text-[#53604E]"
                >
                  {occ}
                </span>
              ))}
            </div>
          )}

          {/* Multi-size variant selector pills */}
          {variants.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    idx === selectedIdx
                      ? 'bg-[#1E261B] text-white border-[#1E261B]'
                      : 'bg-[#F7F5EF] text-[#53604E] border-[#D5DEC9] hover:border-[#1E261B]/40 hover:text-[#1E261B]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[#E9EEE3] flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex flex-wrap items-baseline gap-1.5 min-w-0">
            <span className="text-sm sm:text-base font-extrabold text-[#1E261B] tabular-nums">
              {formatINR(activeVariant?.price)}
            </span>
            {activeVariant?.compare_at_price && (
              <span className="text-[11px] sm:text-xs text-[#53604E] line-through tabular-nums">
                {formatINR(activeVariant.compare_at_price)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!activeVariant || activeVariant.stock <= 0}
            onClick={() => addToCart(product, activeVariant, 1)}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-1.5 rounded-full border border-[#1E261B]/25 bg-white text-[11px] sm:text-xs font-bold text-[#1E261B] hover:bg-[#E8412C] hover:text-white hover:border-[#E8412C] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            {activeVariant?.stock > 0 ? 'Add' : 'Out'}
          </button>
        </div>
      </div>
    </article>
  );
}
