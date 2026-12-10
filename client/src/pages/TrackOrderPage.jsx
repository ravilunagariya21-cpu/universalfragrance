import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, FileText, Package, Search, Truck, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getOrderStatusLabel, mapStatusToStepIndex, ORDER_STATUS_STEPS } from '../utils/format';

export function TrackOrderPage() {
  const { customer } = useStore();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('order') || searchParams.get('id') || '';
  const [query, setQuery] = useState(initialQuery);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const performLookup = async (q) => {
    const trimmed = String(q || '').trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setOrder(data.order);
    } catch (err) {
      setOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      performLookup(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    performLookup(query);
  };

  const currentStepIdx = order ? mapStatusToStepIndex(order.order_status) : -1;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 min-h-[68vh]">
      <div className="text-center max-w-xl mx-auto mb-10">
        <p className="eyebrow mb-2">PARCEL LOOKUP</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
          Track your order
        </h1>
        <p className="text-sm text-[#53604E] mt-2">
          Enter your Universal Fragrance order number (e.g.{' '}
          <button
            type="button"
            onClick={() => {
              setQuery('UF-104821');
              performLookup('UF-104821');
            }}
            className="font-bold text-[#E8412C] underline cursor-pointer"
          >
            UF-104821
          </button>
          ) or consignment tracking ID.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#53604E] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Order number (UF-XXXXXX) or Tracking ID"
              className="w-full pl-11 pr-4 py-3 rounded-full border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-7 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold hover:bg-[#E8412C] transition-colors cursor-pointer"
          >
            {loading ? 'Looking up...' : 'Track parcel'}
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 text-center text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {order && (
        <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#D5DEC9]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#E8412C]">
                Order {order.order_number}
              </p>
              <h2 className="text-xl font-extrabold text-[#1E261B] mt-0.5">
                {order.customer_name} · {order.city}, {order.state}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#D5DEC9] text-xs font-bold text-[#1E261B]">
                <Truck className="w-3.5 h-3.5 text-[#E8412C]" />
                {order.courier_name}
              </span>
              {order.tracking_id && (
                <span className="px-3.5 py-1.5 rounded-full bg-[#1E261B] text-white text-xs font-bold">
                  ID: {order.tracking_id}
                </span>
              )}
            </div>
          </div>

          {/* Status Timeline */}
          {order.order_status === 'cancelled' ? (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm font-semibold text-red-700">
              This order was cancelled. Please contact us on WhatsApp if you need assistance.
            </div>
          ) : order.order_status === 'on_hold' ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-800">
              Status: {getOrderStatusLabel(order.order_status)} — our studio team will message you on WhatsApp shortly.
            </div>
          ) : (
            <div className="space-y-4">
              {ORDER_STATUS_STEPS.map((step, idx) => {
                const completed = idx <= currentStepIdx;
                const isCurrent = idx === currentStepIdx;
                return (
                  <div key={step.key} className="flex items-start gap-4">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                        completed
                          ? 'bg-[#E8412C] border-[#E8412C] text-white'
                          : 'bg-white border-[#D5DEC9] text-[#53604E]'
                      }`}
                    >
                      {completed ? <Check className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                    </div>
                    <div className="pt-0.5">
                      <p
                        className={`text-sm font-bold ${
                          isCurrent ? 'text-[#E8412C]' : completed ? 'text-[#1E261B]' : 'text-[#53604E]'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="text-xs text-[#53604E]">{step.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Items */}
          <div className="pt-6 border-t border-[#D5DEC9] space-y-3">
            <h3 className="text-xs font-bold tracking-[0.18em] uppercase text-[#53604E]">
              Items in this parcel
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white border border-[#E2E8DA]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-11 h-12 rounded-xl object-cover bg-[#F7F5EF]"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E261B] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#53604E]">
                        {item.variantLabel} × {item.qty}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#1E261B] tabular-nums">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2 text-sm font-extrabold text-[#1E261B]">
              Total: {formatINR(order.total)}
            </div>
          </div>

          <div className="pt-4 border-t border-[#D5DEC9] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#53604E]">
              Need your commercial GST Tax Invoice or want to view all your past orders?
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/invoice/${order.order_number}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-xs font-bold text-white transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                View / Download GST Invoice
              </Link>
              <Link
                to={customer ? '/account' : `/login?redirect=${encodeURIComponent(`/track?order=${order.order_number}`)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#D5DEC9] hover:border-[#E8412C] text-xs font-bold text-[#E8412C] transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                {customer ? 'Open My Account & History' : 'Sign in with Customer ID'}
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
