import React, { useMemo, useState } from 'react';
import { ArrowRight, ChevronUp, Gift, Plus, Search, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CATEGORY_LABELS, formatINR, getCategoryLabel } from '../utils/format';

const BOX_SIZES = [2, 3, 4, 5, 6];
const GIFT_STYLES = [
  'Classic Cream Linen Box',
  'Satin Ribbon Gift Wrap',
  'Minimalist Travel Box'
];

export function BoxBuilder() {
  const { products, settings, addBoxToCart, setIsCartOpen } = useStore();
  // Start collapsed (null) so the homepage stays minimal until a customer picks a 2..6 box size
  const [boxCount, setBoxCount] = useState(null);
  const [boxCategory, setBoxCategory] = useState('all');
  const [boxSearch, setBoxSearch] = useState('');
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [variantChoice, setVariantChoice] = useState({});
  const [giftWrap, setGiftWrap] = useState(GIFT_STYLES[0]);
  const [boxNote, setBoxNote] = useState('');

  const boxDiscounts = settings.box_discounts || {
    2: 10,
    3: 15,
    4: 20,
    5: 25,
    6: 30
  };
  const activeBoxCount = boxCount || 3;
  const activeDiscountPct = Math.max(0, Math.min(90, Number(boxDiscounts[activeBoxCount] ?? 15)));

  const handleBoxCountChange = (count) => {
    setBoxCount(count);
    setSelectedSlots((prev) => prev.slice(0, count));
  };

  const filteredProducts = useMemo(() => {
    let list = products;
    if (boxCategory !== 'all') {
      list = list.filter((p) => p.category === boxCategory);
    }
    if (boxSearch.trim()) {
      const q = boxSearch.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.short_notes.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, boxCategory, boxSearch]);

  const getChosenVariant = (product) => {
    const vars = product.variants || [];
    const chosenId = variantChoice[product.id];
    return vars.find((v) => v.id === chosenId) || vars[0];
  };

  const handlePickProduct = (product) => {
    if (!boxCount || selectedSlots.length >= boxCount) return;
    const variant = getChosenVariant(product);
    if (!variant) return;
    setSelectedSlots((prev) => [
      ...prev,
      {
        slotUid: `${product.id}_${variant.id}_${Date.now()}_${Math.random()}`,
        productId: product.id,
        variantId: variant.id,
        name: product.name,
        category: product.category,
        variantLabel: variant.label,
        individualPrice: variant.price,
        image_url: variant.image_url || product.image_url
      }
    ]);
  };

  const handleRemoveSlot = (slotUid) => {
    setSelectedSlots((prev) => prev.filter((s) => s.slotUid !== slotUid));
  };

  const individualTotal = selectedSlots.reduce((sum, s) => sum + s.individualPrice, 0);
  const savings = Math.round((individualTotal * activeDiscountPct) / 100);
  const currentBoxPrice = Math.max(0, individualTotal - savings);
  const remaining = activeBoxCount - selectedSlots.length;

  const handleAddBox = () => {
    if (!boxCount || selectedSlots.length !== boxCount) return;
    addBoxToCart(selectedSlots, {
      targetCount: boxCount,
      discountPct: activeDiscountPct,
      boxPrice: currentBoxPrice,
      giftWrap,
      boxNote
    });
    setSelectedSlots([]);
    setBoxNote('');
  };

  return (
    <section id="box" className="bg-[#9CAF88]/22 py-14 sm:py-18 border-y border-[#9CAF88]/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div>
            <p className="eyebrow mb-2">CUSTOMIZE YOUR COMBO · 2 TO 6 ITEMS</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
              Make your own box
            </h2>
            <p className="text-sm sm:text-base text-[#53604E] mt-2 max-w-2xl">
              {boxCount
                ? `Building your ${boxCount}-item combo (${activeDiscountPct}% OFF automatically applied on your total).`
                : 'Select a box size below to open the scent picker and unlock automatic combo savings.'}
            </p>
          </div>

          {boxCount !== null && (
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
              <div className="flex items-center gap-1.5 bg-white border border-[#D5DEC9] p-1.5 rounded-full overflow-x-auto no-scrollbar max-w-full">
                {BOX_SIZES.map((num) => {
                  const active = boxCount === num;
                  const pct = Number(boxDiscounts[num] ?? 15);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleBoxCountChange(num)}
                      className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#1E261B] text-white shadow-xs'
                          : 'text-[#53604E] hover:text-[#1E261B]'
                      }`}
                    >
                      Pack of {num} · {pct}% OFF
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setBoxCount(null)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full border border-[#D5DEC9] bg-white text-xs font-semibold text-[#53604E] hover:text-[#1E261B] cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                Collapse
              </button>
            </div>
          )}
        </div>

        {/* Minimal Attraction Banner + 2..6 Size Cards before clicking a tier */}
        {boxCount === null ? (
          <div className="rounded-3xl bg-white border border-[#D5DEC9] p-6 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#F7F5EF] border border-[#E2E8DA]">
                <img
                  src="/images/gallery-attar-box.jpg"
                  alt="Custom Gift Box Preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-8 space-y-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#E8412C]">
                  TAP ANY BOX SIZE TO PICK YOUR SCENTS
                </p>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#1E261B] mt-1">
                  Mix Perfumes, 6 ml Attar, Solid Balm &amp; Car Fresheners
                </h3>
                <p className="text-xs sm:text-sm text-[#53604E] mt-1">
                  Choose a Pack of 2 to 6 — products appear only after you select your pack.
                </p>
              </div>

              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible lg:pb-0">
                {BOX_SIZES.map((num) => {
                  const pct = Number(boxDiscounts[num] ?? 15);
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleBoxCountChange(num)}
                      className="shrink-0 w-[144px] sm:w-[164px] lg:w-auto snap-start group rounded-2xl border border-[#D5DEC9] bg-[#FCFBF7] hover:bg-[#1E261B] hover:border-[#1E261B] p-4 text-left transition-all cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <Gift className="w-4 h-4 text-[#536B43] group-hover:text-[#9CAF88]" />
                        <span className="px-2 py-0.5 rounded-full bg-[#E8412C] text-white text-[10px] font-extrabold">
                          {pct}% OFF
                        </span>
                      </div>
                      <div>
                        <p className="text-base font-extrabold text-[#1E261B] group-hover:text-white">
                          Pack of {num}
                        </p>
                        <p className="text-[11px] font-semibold text-[#53604E] group-hover:text-[#9CAF88] inline-flex items-center gap-1 mt-0.5">
                          Select pack <ArrowRight className="w-3 h-3" />
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Panel: Your Box Summary & Customization */}
          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#D5DEC9] p-6 shadow-xs lg:sticky lg:top-24 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#E8412C]" />
                <h3 className="text-base font-bold text-[#1E261B]">
                  Your box · {selectedSlots.length}/{boxCount}
                </h3>
              </div>
              {selectedSlots.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSlots([])}
                  className="text-xs font-semibold text-[#53604E] hover:text-[#1E261B] cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Dynamic Slots Grid (2 to 6) */}
            <div className={`grid gap-2.5 ${boxCount <= 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {Array.from({ length: boxCount }).map((_, idx) => {
                const slot = selectedSlots[idx];
                if (!slot) {
                  return (
                    <div
                      key={idx}
                      className="aspect-[3/3.6] rounded-2xl border border-dashed border-[#9CAF88] bg-[#F7F5EF]/60 flex items-center justify-center text-xs font-medium text-[#53604E] text-center p-2"
                    >
                      Pick item {idx + 1}
                    </div>
                  );
                }
                return (
                  <div
                    key={slot.slotUid}
                    className="relative aspect-[3/3.6] rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => handleRemoveSlot(slot.slotUid)}
                      className="absolute top-1.5 right-1.5 z-10 w-6 h-6 rounded-full bg-white/90 border border-[#D5DEC9] flex items-center justify-center text-[#1E261B] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                      aria-label={`Remove ${slot.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <img
                      src={slot.image_url}
                      alt={slot.name}
                      className="w-full h-2/3 object-cover"
                    />
                    <div className="p-2 flex-1 flex flex-col justify-center bg-white">
                      <p className="text-[11px] font-bold text-[#1E261B] truncate">{slot.name}</p>
                      <p className="text-[10px] text-[#E8412C] font-semibold">{slot.variantLabel}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Box Packaging & Gift Note Customization */}
            <div className="pt-3 border-t border-[#E2E8DA] space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#53604E] mb-1.5">
                  Box Packaging Style
                </label>
                <select
                  value={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-xs font-semibold text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                >
                  {GIFT_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#53604E] mb-1">
                  Personal Gift Note (optional)
                </label>
                <input
                  value={boxNote}
                  onChange={(e) => setBoxNote(e.target.value)}
                  placeholder="Write a message card for this box..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-xs text-[#1E261B] placeholder:text-[#53604E]/70 focus:outline-none focus:border-[#E8412C]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8DA] flex flex-wrap items-end justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-xs text-[#53604E]">
                  {boxCount}-item combo ({activeDiscountPct}% OFF on total)
                </p>
                <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-extrabold text-[#1E261B] tabular-nums">
                    {formatINR(currentBoxPrice)}
                  </span>
                  {individualTotal > currentBoxPrice && (
                    <span className="text-xs text-[#53604E] line-through tabular-nums">
                      {formatINR(individualTotal)}
                    </span>
                  )}
                  {savings > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#E8412C] bg-[#E7EDE0] px-2.5 py-0.5 rounded-full">
                      <Sparkles className="w-3 h-3" />
                      Save {formatINR(savings)} ({activeDiscountPct}%)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="mt-2 inline-block text-xs font-semibold text-[#E8412C] hover:underline cursor-pointer"
                >
                  View bag →
                </button>
              </div>

              <button
                type="button"
                disabled={remaining > 0}
                onClick={handleAddBox}
                className={`px-6 py-3 rounded-full text-sm font-bold transition-all shrink-0 ${
                  remaining === 0
                    ? 'bg-[#E8412C] text-white hover:bg-[#C93320] cursor-pointer shadow-sm'
                    : 'bg-[#9CAF88] text-white cursor-not-allowed'
                }`}
              >
                {remaining === 0 ? 'Add box to bag' : `Pick ${remaining} more`}
              </button>
            </div>
          </div>

          {/* Right Panel: Fixed/Sticky Category Bar + Independently Scrollable Products */}
          <div className="lg:col-span-7 rounded-3xl bg-white/75 border border-[#D5DEC9] overflow-hidden flex flex-col">
            {/* Fixed/Pinned Category Header (never scrolls away while browsing products) */}
            <div className="sticky top-0 z-20 bg-[#FCFBF7]/95 backdrop-blur-md border-b border-[#D5DEC9] p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0" role="tablist" aria-label="Box categories">
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBoxCategory(key)}
                      className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        boxCategory === key
                          ? 'bg-[#1E261B] text-white border-[#1E261B]'
                          : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#1E261B]/40'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-44 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#53604E] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={boxSearch}
                    onChange={(e) => setBoxSearch(e.target.value)}
                    placeholder="Filter scents..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-full border border-[#D5DEC9] bg-white text-xs text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                  />
                </div>
              </div>
            </div>

            {/* Horizontal swipe rail on mobile, scrollable grid on desktop */}
            <div className="p-4 lg:max-h-[500px] lg:overflow-y-auto">
              {filteredProducts.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#53604E]">
                  No scents match your filter.
                </div>
              ) : (
                <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-2 no-scrollbar lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3.5 lg:overflow-visible lg:pb-0">
                  {filteredProducts.map((product) => {
                    const chosen = getChosenVariant(product);
                    return (
                      <div
                        key={product.id}
                        className="shrink-0 w-[235px] sm:w-[250px] lg:w-auto snap-start rounded-2xl bg-white border border-[#E2E8DA] p-3.5 flex flex-col justify-between gap-3 hover:border-[#9CAF88] transition-colors shadow-2xs"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={chosen?.image_url || product.image_url}
                            alt={product.name}
                            className="w-14 h-16 rounded-xl object-cover bg-[#F7F5EF] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#E8412C]">
                              {getCategoryLabel(product.category)}
                            </p>
                            <h4 className="text-sm font-bold text-[#1E261B] truncate">
                              {product.name}
                            </h4>
                            <p className="text-xs text-[#53604E] tabular-nums">
                              Worth {formatINR(chosen?.price)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E9EEE3]">
                          <select
                            value={chosen?.id || ''}
                            onChange={(e) =>
                              setVariantChoice((prev) => ({
                                ...prev,
                                [product.id]: Number(e.target.value)
                              }))
                            }
                            aria-label={`Select size for ${product.name}`}
                            className="text-xs font-semibold bg-[#F7F5EF] border border-[#D5DEC9] rounded-full px-2.5 py-1 text-[#1E261B]"
                          >
                            {(product.variants || []).map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.label}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={selectedSlots.length >= boxCount}
                            onClick={() => handlePickProduct(product)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1E261B] text-white text-xs font-semibold hover:bg-[#E8412C] disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Pick
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
