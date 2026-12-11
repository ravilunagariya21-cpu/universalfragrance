import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  KeyRound,
  Lock,
  ShieldCheck,
  Tag,
  Truck,
  User
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/format';

function ensureRazorpayScript() {
  if (typeof window.Razorpay === 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src*="checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      let checks = 0;
      const poll = setInterval(() => {
        if (typeof window.Razorpay === 'function') {
          clearInterval(poll);
          resolve();
        } else if (checks++ > 40) {
          clearInterval(poll);
          reject(new Error('Razorpay Checkout script failed to load. Please check your internet connection.'));
        }
      }, 150);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (typeof window.Razorpay === 'function') resolve();
      else reject(new Error('Razorpay Checkout could not initialize.'));
    };
    script.onerror = () =>
      reject(new Error('Unable to load Razorpay Checkout. Check your network or ad-blocker.'));
    document.body.appendChild(script);
  });
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const {
    cart,
    cartSummary,
    settings,
    appliedPromo,
    applyPromoCode,
    removePromoCode,
    clearCart,
    refreshCatalog,
    customer,
    customerToken,
    setCustomerSession,
    showToast
  } = useStore();

  const [form, setForm] = useState({
    customer_name: customer?.name || '',
    email: customer?.email || '',
    phone: customer?.phone || '',
    address: customer?.address || '',
    city: customer?.city || '',
    state: customer?.state || '',
    pincode: customer?.pincode || '',
    notes: ''
  });
  const codEnabled = settings.cod_enabled !== false;
  const [paymentChoice, setPaymentChoice] = useState('RAZORPAY');

  useEffect(() => {
    if (!codEnabled && paymentChoice === 'COD') {
      setPaymentChoice('RAZORPAY');
    }
  }, [codEnabled, paymentChoice]);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [confirmedAccount, setConfirmedAccount] = useState(null);
  const [confirmedInvoice, setConfirmedInvoice] = useState(null);
  const [createAccount, setCreateAccount] = useState(false);
  const [accountPassword, setAccountPassword] = useState('');
  const [redirectSeconds, setRedirectSeconds] = useState(25);
  const [redirectPaused, setRedirectPaused] = useState(false);

  useEffect(() => {
    if (!confirmedOrder || redirectPaused) return undefined;
    setRedirectSeconds(25);
    const interval = setInterval(() => {
      setRedirectSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          navigate('/');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [confirmedOrder, redirectPaused, navigate]);

  useEffect(() => {
    if (customer) {
      setForm((prev) => ({
        ...prev,
        customer_name: customer.name || prev.customer_name || '',
        email: customer.email || prev.email || '',
        phone: customer.phone || prev.phone || '',
        address: customer.address || prev.address || '',
        city: customer.city || prev.city || '',
        state: customer.state || prev.state || '',
        pincode: customer.pincode || prev.pincode || ''
      }));
    }
  }, [customer]);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoError('');
    setApplyingPromo(true);
    try {
      await applyPromoCode(promoInput);
      setPromoInput('');
    } catch (err) {
      setPromoError(err.message);
    } finally {
      setApplyingPromo(false);
    }
  };

  const buildOrderItemsPayload = () =>
    cart.map((item) =>
      item.type === 'box'
        ? {
            type: 'box',
            qty: item.qty,
            giftWrap: item.giftWrap || '',
            boxNote: item.boxNote || '',
            boxItems: item.boxItems.map((bi) => ({ variantId: bi.variantId }))
          }
        : {
            type: 'single',
            variantId: item.variantId,
            qty: item.qty
          }
    );

  const finalizeOrder = async (paymentDetails) => {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        promo_code: appliedPromo?.code || '',
        items: buildOrderItemsPayload(),
        account_password: !customer && createAccount ? accountPassword : '',
        ...paymentDetails
      };
      const headers = { 'Content-Type': 'application/json' };
      if (customerToken) {
        headers.Authorization = `Bearer ${customerToken}`;
      }
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not place order.');

      setConfirmedOrder(data.order);
      setConfirmedAccount(data.account || null);
      setConfirmedInvoice(data.invoice || null);
      if (typeof window.fbq === 'function' && data.order?.total) {
        window.fbq('track', 'Purchase', {
          value: Number(data.order.total || 0),
          currency: 'INR'
        });
      }
      if (data.account?.token && data.account?.customer) {
        setCustomerSession(data.account.token, data.account.customer);
      }
      clearCart();
      refreshCatalog();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!customer && createAccount && accountPassword.trim().length < 4) {
      setError('Please choose a password of at least 4 characters to save your account.');
      return;
    }

    if (paymentChoice === 'COD') {
      if (!codEnabled) {
        setError('Cash on Delivery is currently disabled. Please pay online via Razorpay.');
        return;
      }
      await finalizeOrder({
        payment_method: 'COD',
        payment_id: '',
        gateway_order_id: ''
      });
      return;
    }

    // Live Online payment via Razorpay
    setSubmitting(true);
    try {
      const rzpRes = await fetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: buildOrderItemsPayload(),
          promo_code: appliedPromo?.code || ''
        })
      });
      const rzpData = await rzpRes.json();
      if (!rzpRes.ok) throw new Error(rzpData.error || 'Unable to start payment.');

      await ensureRazorpayScript();
      setSubmitting(false);
      const options = {
        key: rzpData.key_id,
        amount: rzpData.amount_paise,
        currency: rzpData.currency || 'INR',
        name: 'UNIVERSAL FRAGRANCE',
        description: 'Perfumes, Attar & Scent Studio',
        order_id: rzpData.razorpay_order_id,
        prefill: {
          name: form.customer_name,
          email: form.email,
          contact: form.phone
        },
        theme: {
          color: '#E8412C'
        },
        handler: async (response) => {
          await finalizeOrder({
            payment_method: 'Razorpay',
            payment_id: response.razorpay_payment_id,
            gateway_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature
          });
        },
        modal: {
          ondismiss: () => {
            setError('Payment window closed before completion.');
          }
        }
      };
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (resp) => {
        setError(resp?.error?.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      setSubmitting(false);
      setError(err.message);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-8 sm:p-10 text-center space-y-6 shadow-sm">
          <div className="w-20 h-20 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-600/25">
            <Check className="w-10 h-10 stroke-[2.8]" />
          </div>

          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold uppercase tracking-[0.18em]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Order Completed &amp; Confirmed
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1E261B]">
              Thank you, {confirmedOrder.customer_name}!
            </h1>
            <p className="text-sm text-[#53604E] max-w-md mx-auto">
              Your order{' '}
              <span className="font-bold text-[#1E261B]">#{confirmedOrder.order_number}</span> is
              complete{confirmedOrder.payment_status === 'paid' ? ' and payment has been verified.' : ' (Cash on Delivery recorded).'}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8DA] p-5 text-left space-y-2.5 max-w-md mx-auto text-sm">
            <div className="flex justify-between">
              <span className="text-[#53604E]">Order Number</span>
              <span className="font-bold font-mono text-[#1E261B]">
                #{confirmedOrder.order_number}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#53604E]">Delivering To</span>
              <span className="font-semibold text-[#1E261B] text-right">
                {confirmedOrder.city}, {confirmedOrder.state} - {confirmedOrder.pincode}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#53604E]">Payment</span>
              <span className="font-semibold text-[#1E261B]">
                {confirmedOrder.payment_method} ({confirmedOrder.payment_status})
              </span>
            </div>
            {confirmedOrder.payment_id && (
              <div className="flex justify-between gap-4">
                <span className="text-[#53604E] shrink-0">Payment / Txn ID</span>
                <span className="font-mono text-xs font-bold text-[#1E261B] truncate">
                  {confirmedOrder.payment_id}
                </span>
              </div>
            )}
            {confirmedOrder.upi_transaction_id && (
              <div className="flex justify-between gap-4">
                <span className="text-[#53604E] shrink-0">UPI Txn Ref</span>
                <span className="font-mono text-xs font-bold text-[#1E261B] truncate">
                  {confirmedOrder.upi_transaction_id}
                </span>
              </div>
            )}
            {(confirmedInvoice?.invoiceNumber || confirmedOrder.invoice_number) && (
              <div className="flex justify-between gap-4">
                <span className="text-[#53604E] shrink-0">GST Invoice</span>
                <span className="font-mono text-xs font-bold text-[#E8412C] truncate">
                  {confirmedInvoice?.invoiceNumber || confirmedOrder.invoice_number} (18% GST Incl.)
                </span>
              </div>
            )}
            {confirmedOrder.discount > 0 && (
              <div className="flex justify-between text-[#E8412C] font-semibold">
                <span>Discount ({confirmedOrder.promo_code})</span>
                <span className="tabular-nums">-{formatINR(confirmedOrder.discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-[#E2E8DA]">
              <span className="text-[#1E261B] font-bold">Total</span>
              <span className="font-extrabold text-[#E8412C] tabular-nums">
                {formatINR(confirmedOrder.total)}
              </span>
            </div>
          </div>

          {confirmedAccount?.is_new && confirmedAccount?.temp_password && (
            <div className="rounded-2xl bg-white border border-[#9CAF88] p-5 text-left max-w-md mx-auto space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E261B]">
                  <KeyRound className="w-3.5 h-3.5 text-[#E8412C]" />
                  Account Auto-Created (Optional Login)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRedirectPaused(true);
                    navigator.clipboard?.writeText(
                      `Username: ${confirmedAccount.username}\nPassword: ${confirmedAccount.temp_password}`
                    );
                    showToast('Login credentials copied');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F7F5EF] border border-[#D5DEC9] text-[11px] font-bold text-[#1E261B] cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <div className="rounded-xl bg-[#F7F5EF] px-3.5 py-2.5 text-xs space-y-1 font-mono text-[#1E261B]">
                <div>Username: <strong>{confirmedAccount.username}</strong></div>
                <div>Password: <strong>{confirmedAccount.temp_password}</strong></div>
              </div>
              <p className="text-[11px] text-[#53604E] leading-relaxed">
                You can browse &amp; order anytime without logging in, or sign in with these details to check past orders, download GST invoices, and change your password in My Account. We also include this on WhatsApp!
              </p>
            </div>
          )}

          {/* Clear Next-Step Instructions Box */}
          <div className="rounded-2xl bg-[#FCFBF7] border border-[#D5DEC9] p-5 text-left max-w-md mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#E8412C]">
              Important Order Information
            </p>
            <p className="text-sm font-medium text-[#1E261B] leading-relaxed">
              Your order is confirmed! Your <strong>Tracking ID</strong> and <strong>GST Tax Invoice link</strong> will be sent to your <strong>WhatsApp ({confirmedOrder.phone})</strong>.
            </p>
            {confirmedAccount?.customer_code && !confirmedAccount?.is_new && (
              <p className="text-xs font-semibold text-[#E8412C] pt-1">
                Saved under your account ({confirmedAccount.customer_code}).
              </p>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
            <Link
              to={`/invoice/${confirmedOrder.order_number}`}
              onClick={() => setRedirectPaused(true)}
              className="px-6 py-3 rounded-full bg-[#E8412C] text-white text-sm font-bold hover:bg-[#C93320] transition-colors inline-flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              View / Download GST Invoice
            </Link>
            <Link
              to="/"
              className="px-6 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold hover:bg-[#344030] transition-colors inline-flex items-center gap-2"
            >
              Continue Shopping
            </Link>
            <Link
              to={customer || confirmedAccount?.customer_code ? '/account' : '/login'}
              className="px-6 py-3 rounded-full border border-[#D5DEC9] text-[#1E261B] bg-white hover:border-[#E8412C] text-sm font-bold transition-colors inline-flex items-center gap-2"
            >
              <User className="w-4 h-4" />
              {customer || confirmedAccount?.customer_code ? 'View My Account' : 'Sign In'}
            </Link>
          </div>

          <p className="text-xs font-semibold text-[#53604E] tabular-nums">
            {redirectPaused ? (
              'Auto-redirect paused — take your time viewing your invoice or login details.'
            ) : (
              <>
                Automatically returning to home page in{' '}
                <span className="font-bold text-[#E8412C]">{redirectSeconds}s</span>…{' '}
                <button
                  type="button"
                  onClick={() => setRedirectPaused(true)}
                  className="underline text-[#1E261B] cursor-pointer ml-1"
                >
                  Stay on page
                </button>
              </>
            )}
          </p>
        </div>
      </main>
    );
  }

  if (cart.length === 0) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center min-h-[60vh]">
        <h1 className="text-2xl font-bold text-[#1E261B]">Your bag is empty</h1>
        <p className="text-sm text-[#53604E] mt-2">
          Add fragrances before proceeding to checkout.
        </p>
        <Link
          to="/#shop"
          className="mt-6 inline-block px-7 py-3 rounded-full bg-[#1E261B] text-white text-sm font-bold"
        >
          Shop all scents
        </Link>
      </main>
    );
  }

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]';

  const isLiveRazorpay = Boolean(settings.razorpay_live_ready);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="mb-8">
        <p className="eyebrow mb-2">SECURE CHECKOUT</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1E261B]">
          Delivery &amp; payment
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Delivery Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#1E261B]">Delivery details</h2>
              {customer ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D5DEC9] text-[11px] font-semibold text-[#E8412C]">
                  <User className="w-3 h-3" />
                  Signed in · {customer.customer_code}
                </span>
              ) : (
                <Link
                  to="/login?redirect=/checkout"
                  className="text-xs font-semibold text-[#E8412C] hover:underline"
                >
                  Returning buyer? Sign in to auto-fill →
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Full name *
                </label>
                <input
                  required
                  name="customer_name"
                  value={form.customer_name}
                  onChange={handleChange}
                  placeholder="e.g. Aarav Mehta"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">Email *</label>
                <input
                  required
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Phone (WhatsApp preferred) *
                </label>
                <input
                  required
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Address *
                </label>
                <input
                  required
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="House/Flat no., Building, Street, Landmark"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">City *</label>
                <input
                  required
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  placeholder="e.g. Ahmedabad"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">State *</label>
                <input
                  required
                  name="state"
                  value={form.state}
                  onChange={handleChange}
                  placeholder="e.g. Gujarat"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  PIN code *
                </label>
                <input
                  required
                  name="pincode"
                  value={form.pincode}
                  onChange={handleChange}
                  placeholder="6-digit PIN"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Order note (optional)
                </label>
                <input
                  name="notes"
                  value={form.notes}
                  onChange={handleChange}
                  placeholder="Gift note or delivery instructions"
                  className={inputClass}
                />
              </div>
            </div>

            {!customer && (
              <div className="pt-3 border-t border-[#D5DEC9] space-y-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#1E261B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createAccount}
                    onChange={(e) => setCreateAccount(e.target.checked)}
                    className="accent-[#E8412C] rounded"
                  />
                  Optional: set my own account password now (otherwise we auto-create one on order)
                </label>

                {createAccount && (
                  <div>
                    <label className="block text-xs font-semibold text-[#53604E] mb-1">
                      Create Account Password *
                    </label>
                    <input
                      required
                      type="password"
                      minLength={4}
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                      placeholder="Set a password (min 4 characters)"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="rounded-3xl bg-[#F7F5EF] border border-[#D5DEC9] p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#1E261B]">Payment method</h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8412C]">
                <Lock className="w-3.5 h-3.5" />
                Live Razorpay Secured
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => setPaymentChoice('RAZORPAY')}
                className={`flex items-start justify-between gap-4 p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  paymentChoice === 'RAZORPAY'
                    ? 'bg-white border-[#E8412C] ring-1 ring-[#E8412C]'
                    : 'bg-white/75 border-[#D5DEC9] hover:bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <CreditCard
                    className={`w-5 h-5 mt-0.5 ${
                      paymentChoice === 'RAZORPAY' ? 'text-[#E8412C]' : 'text-[#53604E]'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-bold text-[#1E261B]">
                      Pay Online via Razorpay (UPI · Cards · NetBanking · Wallets)
                    </p>
                    <p className="text-xs text-[#53604E] mt-0.5">
                      {isLiveRazorpay
                        ? 'Instant verified checkout with GPay, PhonePe, Paytm, Visa, Mastercard & RuPay.'
                        : 'Live Razorpay keys are awaiting setup in Admin Settings. You can still place COD orders if enabled.'}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E7EDE0] text-[#E8412C] text-[10px] font-bold shrink-0">
                  {isLiveRazorpay ? 'LIVE' : 'SETUP'}
                </span>
              </button>

              {codEnabled ? (
                <button
                  type="button"
                  onClick={() => setPaymentChoice('COD')}
                  className={`flex items-center justify-between gap-4 p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    paymentChoice === 'COD'
                      ? 'bg-white border-[#E8412C] ring-1 ring-[#E8412C]'
                      : 'bg-white/75 border-[#D5DEC9] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Banknote
                      className={`w-5 h-5 ${
                        paymentChoice === 'COD' ? 'text-[#E8412C]' : 'text-[#53604E]'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-bold text-[#1E261B]">Cash on Delivery (COD)</p>
                      <p className="text-xs text-[#53604E]">Pay in cash or UPI upon delivery</p>
                    </div>
                  </div>
                </button>
              ) : (
                <div className="px-4 py-2.5 rounded-xl bg-white/70 border border-[#D5DEC9] text-xs text-[#53604E]">
                  Cash on Delivery is currently turned off — online prepaid checkout only.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-[#D5DEC9] p-6 sm:p-8 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-[#1E261B]">Order summary</h2>

          <div className="divide-y divide-[#E9EEE3] max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.key} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-12 h-14 rounded-xl object-cover bg-[#F7F5EF] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1E261B] truncate">{item.name}</p>
                    <p className="text-xs text-[#53604E]">
                      {item.variantLabel} × {item.qty}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-bold text-[#1E261B] tabular-nums shrink-0">
                  {formatINR(item.price * item.qty)}
                </span>
              </div>
            ))}
          </div>

          {/* Promo Code / Gift Card */}
          <div className="pt-4 border-t border-[#D5DEC9] space-y-2">
            {appliedPromo ? (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#F7F5EF] border border-[#E8412C]/40 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#E8412C]">
                  <Tag className="w-3.5 h-3.5" />
                  {appliedPromo.code} applied (-{formatINR(cartSummary.discount)})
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
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Promo code or Gift card"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-xs text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                  />
                  <button
                    type="button"
                    disabled={applyingPromo || !promoInput.trim()}
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-xl bg-[#1E261B] text-white text-xs font-bold hover:bg-[#E8412C] disabled:opacity-40 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="text-[11px] font-medium text-red-700">{promoError}</p>}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#D5DEC9] space-y-2 text-sm">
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
            <div className="flex justify-between text-lg font-extrabold text-[#1E261B] pt-2 border-t border-[#D5DEC9]">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(cartSummary.total)}</span>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-full bg-[#E8412C] text-white text-sm font-bold hover:bg-[#C93320] disabled:opacity-50 transition-colors cursor-pointer shadow-sm flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            {submitting
              ? 'Processing...'
              : paymentChoice === 'COD'
              ? `Place COD Order · ${formatINR(cartSummary.total)}`
              : `Pay ${formatINR(cartSummary.total)} with Razorpay`}
          </button>
        </div>
      </form>
    </main>
  );
}
