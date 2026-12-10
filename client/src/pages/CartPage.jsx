import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';

export function CartPage() {
  const { cart, cartSummary, settings, appliedPromo, updateCartQty, removeFromCart } = useStore();

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 min-h-[68vh]">
      <div className="mb-8">
        <p className="eyebrow mb-2">SHOPPING BAG</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
          Your bag
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-12 text-center">
          <ShoppingBag className="w-10 h-10 text-[#E8412C] mx-auto mb-3" />
          <h2 className="text-xl font-bold text-[#1E261B]">Your bag is currently empty</h2>
          <p className="text-sm text-[#53604E] mt-1.5 max-w-md mx-auto">
            Browse our collection of Eau de Parfum, pure roll-on Attar, Solid Perfume, and Car Fresheners.
          </p>
          <Link
            to="/#shop"
            className="mt-6 inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold hover:bg-[#E8412C] transition-colors"
          >
            Continue shopping
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Items List */}
          <div className="lg:col-span-8 space-y-4">
            {cart.map((item) => (
              <div
                key={item.key}
                className="flex flex-col sm:flex-row sm:items-center gap-4 p-5 rounded-3xl bg-white border border-[#E2E8DA] shadow-xs"
              >
                <img
                  src={item.image_url}
                  alt={item.name}
                  className="w-24 h-28 rounded-2xl object-cover bg-[#F7F5EF] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-bold text-[#1E261B]">{item.name}</h3>
                  <p className="text-xs font-semibold text-[#E8412C] mt-0.5">{item.variantLabel}</p>
                  {item.type === 'box' && item.boxItems && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.boxItems.map((bi, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] bg-[#F7F5EF] border border-[#D5DEC9] px-2.5 py-0.5 rounded-full text-[#53604E]"
                        >
                          {bi.name} ({bi.variantLabel})
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5">
                  <div className="inline-flex items-center border border-[#D5DEC9] rounded-full bg-[#F7F5EF]">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, -1)}
                      className="p-2 text-[#1E261B] hover:text-[#E8412C] cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-3 text-sm font-bold tabular-nums">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, 1)}
                      className="p-2 text-[#1E261B] hover:text-[#E8412C] cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-base font-extrabold text-[#1E261B] tabular-nums min-w-[80px] text-right">
                    {formatINR(item.price * item.qty)}
                  </p>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    className="p-2 text-[#53604E] hover:text-red-700 cursor-pointer"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary Box */}
          <div className="lg:col-span-4 rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#1E261B]">Order summary</h2>
            <div className="space-y-2.5 text-sm">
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
              <p className="text-xs text-[#53604E]">
                Free shipping above {formatINR(settings.free_shipping_threshold)}, otherwise {formatINR(settings.shipping_fee)}.
              </p>
              <div className="pt-3 border-t border-[#D5DEC9] flex justify-between text-lg font-extrabold text-[#1E261B]">
                <span>Total</span>
                <span className="tabular-nums">{formatINR(cartSummary.total)}</span>
              </div>
            </div>

            <Link
              to="/checkout"
              className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#E8412C] text-white text-sm font-bold hover:bg-[#C93320] transition-colors"
            >
              Proceed to checkout
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              to="/#shop"
              className="block text-center text-xs font-semibold text-[#53604E] hover:text-[#1E261B]"
            >
              ← Continue shopping
            </Link>

            <div className="pt-3 border-t border-[#D5DEC9] flex items-center gap-2 text-xs text-[#53604E]">
              <ShieldCheck className="w-4 h-4 text-[#E8412C] shrink-0" />
              Dispatched via {settings.courier_partner}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
