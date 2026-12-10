import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';

export function CartDrawer() {
  const {
    cart,
    cartSummary,
    settings,
    appliedPromo,
    applyPromoCode,
    removePromoCode,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart
  } = useStore();

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [applying, setApplying] = useState(false);

  if (!isCartOpen) return null;

  const discountedSubtotal = Math.max(0, cartSummary.subtotal - (cartSummary.discount || 0));
  const progressPct = Math.min(
    100,
    Math.round((discountedSubtotal / settings.free_shipping_threshold) * 100)
  );

  const handleApplyPromo = async (e) => {
    e.preventDefault();
    setPromoError('');
    setApplying(true);
    try {
      await applyPromoCode(promoInput);
      setPromoInput('');
    } catch (err) {
      setPromoError(err.message);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1E261B]/45 backdrop-blur-xs transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />
      <aside
        className="relative z-10 w-full max-w-md bg-[#FCFBF7] h-full shadow-2xl flex flex-col border-l border-[#D5DEC9]"
        aria-label="Shopping bag"
      >
        <div className="px-6 py-5 border-b border-[#D5DEC9] flex items-center justify-between bg-[#F7F5EF]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#E8412C]" />
            <h2 className="text-lg font-bold tracking-tight text-[#1E261B]">
              Your Bag ({cartSummary.count})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="p-2 rounded-full hover:bg-[#D5DEC9]/50 text-[#53604E] hover:text-[#1E261B] transition-colors cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-3 bg-[#FBF6EE] border-b border-[#D5DEC9]/70">
          {cartSummary.subtotal === 0 ? (
            <p className="text-xs text-[#53604E]">
              Complimentary shipping on orders above {formatINR(settings.free_shipping_threshold)}.
            </p>
          ) : cartSummary.freeShippingRemaining > 0 ? (
            <p className="text-xs text-[#1E261B]">
              Add <span className="font-bold text-[#E8412C]">{formatINR(cartSummary.freeShippingRemaining)}</span> more for free shipping
            </p>
          ) : (
            <p className="text-xs font-semibold text-[#E8412C] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              You unlocked complimentary shipping!
            </p>
          )}
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#D5DEC9] overflow-hidden">
            <div
              className="h-full bg-[#E8412C] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-full bg-[#F7F5EF] border border-[#D5DEC9] flex items-center justify-center mb-4">
                <ShoppingBag className="w-6 h-6 text-[#E8412C]" />
              </div>
              <p className="text-base font-semibold text-[#1E261B]">Your bag is empty</p>
              <p className="text-sm text-[#53604E] mt-1 max-w-xs">
                Explore our signature perfumes, pure attar oils, solid balms, or build your own 2–6 scent box.
              </p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="mt-6 px-6 py-2.5 rounded-full bg-[#1E261B] text-white text-sm font-semibold hover:bg-[#E8412C] transition-colors cursor-pointer"
              >
                Explore scents
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.key}
                className="flex gap-3.5 p-3.5 rounded-2xl bg-white border border-[#E2E8DA] shadow-xs"
              >
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-16 h-20 object-cover rounded-xl bg-[#F7F5EF] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1E261B] leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.key)}
                      className="text-[#53604E] hover:text-red-700 p-1 -mr-1 cursor-pointer"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#53604E] mt-0.5">{item.variantLabel}</p>
                  {item.boxNote && (
                    <p className="text-[11px] italic text-[#E8412C] mt-0.5">Note: {item.boxNote}</p>
                  )}
                  {item.type === 'box' && item.boxItems && (
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#53604E]">
                      {item.boxItems.map((bi, idx) => (
                        <li key={idx}>
                          • {bi.name} ({bi.variantLabel})
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D5DEC9] rounded-full bg-[#F7F5EF]">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, -1)}
                        className="p-1.5 text-[#1E261B] hover:text-[#E8412C] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-bold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.key, 1)}
                        className="p-1.5 text-[#1E261B] hover:text-[#E8412C] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-[#1E261B] tabular-nums">
                      {formatINR(item.price * item.qty)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#D5DEC9] bg-[#F7F5EF] space-y-4">
            {/* Promo / Gift Card Box */}
            {appliedPromo ? (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-white border border-[#E8412C]/40 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#E8412C]">
                  <Tag className="w-3.5 h-3.5" />
                  {appliedPromo.code} (-{formatINR(cartSummary.discount)})
                </span>
                <button
                  type="button"
                  onClick={removePromoCode}
                  className="text-[#53604E] hover:text-red-700 font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyPromo} className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code or Gift card (e.g. WELCOME10)"
                    className="flex-1 px-3 py-2 rounded-xl border border-[#D5DEC9] bg-white text-xs text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                  />
                  <button
                    type="submit"
                    disabled={applying || !promoInput.trim()}
                    className="px-4 py-2 rounded-xl bg-[#1E261B] text-white text-xs font-bold hover:bg-[#E8412C] disabled:opacity-40 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="text-[11px] text-red-700 font-medium">{promoError}</p>}
              </form>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#53604E]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#1E261B] tabular-nums">
                  {formatINR(cartSummary.subtotal)}
                </span>
              </div>
              {cartSummary.discount > 0 && (
                <div className="flex justify-between text-[#E8412C] font-semibold">
                  <span>Discount ({appliedPromo?.code})</span>
                  <span className="tabular-nums">-{formatINR(cartSummary.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#53604E]">
                <span>Shipping</span>
                <span className="font-semibold text-[#1E261B] tabular-nums">
                  {cartSummary.shipping === 0 ? 'Free' : formatINR(cartSummary.shipping)}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#1E261B] pt-2 border-t border-[#D5DEC9]">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(cartSummary.total)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/cart"
                onClick={() => setIsCartOpen(false)}
                className="py-3 px-4 rounded-full border border-[#1E261B] text-center text-sm font-semibold text-[#1E261B] hover:bg-[#1E261B]/5 transition-colors"
              >
                View Bag
              </Link>
              <Link
                to="/checkout"
                onClick={() => setIsCartOpen(false)}
                className="py-3 px-4 rounded-full bg-[#E8412C] text-center text-sm font-semibold text-white hover:bg-[#C93320] transition-colors"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
