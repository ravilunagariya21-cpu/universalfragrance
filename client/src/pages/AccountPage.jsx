import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  FileText,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Truck,
  User
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getOrderStatusLabel } from '../utils/format';

function statusBadgeStyle(status) {
  switch (status) {
    case 'delivered':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'shipped':
    case 'in_transit':
    case 'out_for_delivery':
      return 'bg-[#E7EDE0] text-[#E8412C] border-[#D5DEC9]';
    case 'accepted':
    case 'packed':
    case 'confirmed':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'cancelled':
      return 'bg-red-100 text-red-700 border-red-200';
    default:
      return 'bg-[#F7F5EF] text-[#1E261B] border-[#D5DEC9]';
  }
}

export function AccountPage() {
  const {
    customer,
    customerToken,
    products,
    addToCart,
    setIsCartOpen,
    setCustomerSession,
    logoutCustomer,
    showToast
  } = useStore();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loadingAccount, setLoadingAccount] = useState(true);
  const [activeTab, setActiveTab] = useState('orders');
  const [savingProfile, setSavingProfile] = useState(false);

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    pincode: ''
  });

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [pwSaving, setPwSaving] = useState(false);

  const loadAccount = useCallback(async () => {
    if (!customerToken) {
      navigate('/login?redirect=/account', { replace: true });
      return;
    }
    setLoadingAccount(true);
    try {
      const res = await fetch('/api/account/me', {
        headers: { Authorization: `Bearer ${customerToken}` }
      });
      if (res.status === 401) {
        logoutCustomer();
        navigate('/login?redirect=/account', { replace: true });
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setCustomerSession(customerToken, data.customer);
        setOrders(data.orders || []);
        setProfileForm({
          name: data.customer.name || '',
          email: data.customer.email || '',
          phone: data.customer.phone || '',
          address: data.customer.address || '',
          city: data.customer.city || '',
          state: data.customer.state || '',
          pincode: data.customer.pincode || ''
        });
      }
    } finally {
      setLoadingAccount(false);
    }
  }, [customerToken, logoutCustomer, navigate, setCustomerSession]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const stats = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => !['delivered', 'cancelled'].includes(o.order_status)
    ).length;
    const totalSpent = orders
      .filter((o) => o.order_status !== 'cancelled')
      .reduce((s, o) => s + (Number(o.total) || 0), 0);
    return {
      totalOrders: orders.length,
      activeOrders,
      totalSpent
    };
  }, [orders]);

  const latestOrder = orders[0] || null;

  const handleReorder = (order) => {
    if (!order?.items?.length) return;
    let added = 0;
    for (const item of order.items) {
      if (item.type === 'single') {
        const prod = products.find(
          (p) => p.id === item.productId || p.name === item.name || p.slug === item.slug
        );
        const variant =
          prod?.variants?.find((v) => v.id === item.variantId || v.label === item.variantLabel) ||
          prod?.variants?.[0];
        if (prod && variant) {
          addToCart(prod, variant, item.qty || 1, false);
          added += 1;
        }
      }
    }
    if (added > 0) {
      showToast(`Added ${added} item${added > 1 ? 's' : ''} from #${order.order_number} to your bag`);
      setIsCartOpen(true);
    } else {
      navigate('/#shop');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/account/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`
        },
        body: JSON.stringify(profileForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile.');
      setCustomerSession(customerToken, data.customer);
      showToast('Profile & delivery address updated');
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.confirm_password) {
      showToast('New passwords do not match');
      return;
    }
    setPwSaving(true);
    try {
      const res = await fetch('/api/account/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`
        },
        body: JSON.stringify({
          current_password: pwForm.current_password,
          new_password: pwForm.new_password
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change password.');
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      showToast('Password updated successfully');
    } catch (err) {
      showToast(err.message);
    } finally {
      setPwSaving(false);
    }
  };

  if (!customerToken) return null;

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]';

  return (
    <main className="min-h-[75vh] bg-gradient-to-b from-white via-[#F7F5EF] to-[#F3E9DA] py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Account Hero Header */}
        <div className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#E7EDE0] text-[#E8412C] text-[11px] font-extrabold font-mono">
                  ID: {customer?.customer_code || 'Member'}
                </span>
                <span className="text-xs font-semibold text-[#53604E]">
                  {customer?.email || customer?.phone}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E261B]">
                Welcome back, {customer?.name || 'Guest'}
              </h1>
              <p className="text-sm text-[#53604E]">
                Your saved phone &amp; delivery address auto-fill at checkout, plus all past orders stay in one place.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="px-4 py-2.5 rounded-2xl bg-[#F7F5EF] border border-[#D5DEC9] text-center min-w-[92px]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#53604E]">Orders</p>
                <p className="text-xl font-extrabold text-[#1E261B] tabular-nums">{stats.totalOrders}</p>
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-[#F7F5EF] border border-[#D5DEC9] text-center min-w-[92px]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#53604E]">Active</p>
                <p className="text-xl font-extrabold text-[#E8412C] tabular-nums">{stats.activeOrders}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  logoutCustomer();
                  navigate('/');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#D5DEC9] bg-white text-xs font-bold text-[#1E261B] hover:border-[#E8412C] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </div>

          {/* Saved Profile Summary Strip (Phone + Address) */}
          <div className="pt-4 border-t border-[#E2E8DA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[#344030]">
              <span>
                <strong className="text-[#1E261B]">Phone:</strong> {customer?.phone || 'Not added'}
              </span>
              <span>
                <strong className="text-[#1E261B]">Saved Address:</strong>{' '}
                {customer?.address
                  ? `${customer.address}, ${customer.city}, ${customer.state} ${customer.pincode}`
                  : 'Incomplete — add anytime or auto-saves on first order'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`text-xs font-bold self-start sm:self-auto cursor-pointer ${
                customer?.address
                  ? 'text-[#E8412C] hover:underline'
                  : 'px-3.5 py-1.5 rounded-full bg-[#E8412C] text-white hover:bg-[#C93320]'
              }`}
            >
              {customer?.address ? 'Edit Saved Profile ✓' : 'Complete Address Profile →'}
            </button>
          </div>
        </div>

        {/* Last Order Highlight Card */}
        {latestOrder && (
          <div className="rounded-3xl bg-[#1E261B] text-white p-6 sm:p-7 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#E8412C] text-[10.5px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  Your Latest Order
                </span>
                <span className="font-mono text-xs font-bold text-[#E7EDE0]">
                  #{latestOrder.order_number}
                </span>
                <span className="text-xs text-[#9CAF88]">
                  · {getOrderStatusLabel(latestOrder.order_status)}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold">
                {(latestOrder.items || []).map((it) => `${it.name} (${it.variantLabel})`).join(', ')}
              </h2>
              <p className="text-xs text-[#9CAF88]">
                Total {formatINR(latestOrder.total)} · {latestOrder.payment_method} ({latestOrder.payment_status})
                {latestOrder.tracking_id ? ` · Tracking ID: ${latestOrder.tracking_id}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleReorder(latestOrder)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reorder Last Scents
              </button>
              <Link
                to={`/invoice/${latestOrder.order_number}`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#9CAF88] text-[#1E261B] hover:bg-[#B2C2A1] text-xs font-bold transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                GST Invoice
              </Link>
              <Link
                to={`/track?order=${latestOrder.order_number}`}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-[#1E261B] hover:bg-[#E7EDE0] text-xs font-bold transition-colors"
              >
                <Truck className="w-3.5 h-3.5" />
                Track Live
              </Link>
            </div>
          </div>
        )}

        {/* Navigation Pills */}
        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-white border border-[#D5DEC9] p-1.5">
          {[
            { id: 'orders', label: `Order History (${orders.length})`, icon: Package },
            { id: 'profile', label: 'Saved Address & Details', icon: MapPin },
            { id: 'security', label: 'Password', icon: KeyRound }
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#1E261B] text-white'
                    : 'text-[#53604E] hover:text-[#1E261B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Full Order History */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {loadingAccount ? (
              <div className="rounded-3xl bg-white border border-[#D5DEC9] p-10 text-center text-sm text-[#53604E]">
                Loading your order history...
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#D5DEC9] p-10 text-center space-y-4">
                <ShoppingBag className="w-8 h-8 text-[#E8412C] mx-auto" />
                <p className="text-base font-bold text-[#1E261B]">No orders yet</p>
                <p className="text-sm text-[#53604E]">
                  Explore our perfumes, pure attars, or build your custom 2–6 scent box.
                </p>
                <Link
                  to="/#shop"
                  className="inline-block px-6 py-2.5 rounded-full bg-[#1E261B] text-white text-xs font-bold"
                >
                  Shop Collection
                </Link>
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-6 space-y-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8DA]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-[#1E261B]">
                          #{ord.order_number}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadgeStyle(
                            ord.order_status
                          )}`}
                        >
                          {getOrderStatusLabel(ord.order_status)}
                        </span>
                      </div>
                      <p className="text-xs text-[#53604E] mt-1">
                        Placed on {new Date(ord.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}{' '}
                        · Delivering to {ord.city}, {ord.state}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleReorder(ord)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#D5DEC9] bg-white hover:border-[#E8412C] text-xs font-bold text-[#1E261B] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-[#E8412C]" />
                        Reorder
                      </button>
                      <Link
                        to={`/invoice/${ord.order_number}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#D5DEC9] bg-[#E7EDE0] hover:border-[#1E261B] text-xs font-bold text-[#1E261B] transition-colors"
                      >
                        <FileText className="w-3 h-3 text-[#E8412C]" />
                        {ord.invoice_number ? `Invoice ${ord.invoice_number}` : 'Tax Invoice'}
                      </Link>
                      <Link
                        to={`/track?order=${ord.order_number}`}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-xs font-bold transition-colors"
                      >
                        <Truck className="w-3 h-3" />
                        Track Order
                      </Link>
                    </div>
                  </div>

                  {/* Items */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(ord.items || []).map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-[#E2E8DA]"
                      >
                        <img
                          src={item.image_url || '/images/serein.jpg'}
                          alt={item.name}
                          className="w-11 h-12 rounded-xl object-cover bg-[#F7F5EF] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#1E261B] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#53604E]">
                            {item.variantLabel} × {item.qty}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#1E261B] tabular-nums">
                          {formatINR(item.price * item.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Payment & Tracking Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#53604E]">
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        Payment: <strong className="text-[#1E261B]">{ord.payment_method}</strong> ({ord.payment_status})
                      </span>
                      {ord.payment_id && (
                        <span className="font-mono text-[11px]">
                          Txn: <strong className="text-[#1E261B]">{ord.payment_id}</strong>
                        </span>
                      )}
                      {ord.upi_transaction_id && (
                        <span className="font-mono text-[11px]">
                          UPI Ref: <strong className="text-[#1E261B]">{ord.upi_transaction_id}</strong>
                        </span>
                      )}
                      {ord.tracking_id && (
                        <span>
                          AWB / Tracking:{' '}
                          <strong className="font-mono text-[#E8412C]">{ord.tracking_id}</strong>
                          {ord.tracking_url && (
                            <a
                              href={ord.tracking_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 ml-1.5 text-[#E8412C] underline"
                            >
                              Courier Link <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-extrabold text-[#1E261B] tabular-nums">
                      Total: {formatINR(ord.total)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 2: Saved Address & Contact Info (Synced with Admin) */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-6 sm:p-8 max-w-2xl space-y-5"
          >
            <div>
              <h2 className="text-lg font-bold text-[#1E261B] flex items-center gap-2">
                <User className="w-4 h-4 text-[#E8412C]" />
                Saved Delivery &amp; Contact Information
              </h2>
              <p className="text-xs text-[#53604E] mt-1">
                Changes saved here automatically auto-fill your next checkout and sync with our store studio.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#53604E] mb-1">Full Name</label>
                <input
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Street Address
                </label>
                <input
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">City</label>
                <input
                  value={profileForm.city}
                  onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">State</label>
                <input
                  value={profileForm.state}
                  onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">PIN Code</label>
                <input
                  value={profileForm.pincode}
                  onChange={(e) => setProfileForm({ ...profileForm, pincode: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {savingProfile ? 'Saving...' : 'Save profile details'}
            </button>
          </form>
        )}

        {/* Tab 3: Change Password */}
        {activeTab === 'security' && (
          <form
            onSubmit={handleChangePassword}
            className="rounded-3xl bg-[#FCFBF7] border border-[#D5DEC9] p-6 sm:p-8 max-w-md space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-[#1E261B]">Change Password</h2>
              <p className="text-xs text-[#53604E] mt-1">
                Replace your auto-generated password with a personal password.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53604E] mb-1">
                Current Password
              </label>
              <input
                required
                type="password"
                value={pwForm.current_password}
                onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53604E] mb-1">
                New Password
              </label>
              <input
                required
                type="password"
                minLength={4}
                value={pwForm.new_password}
                onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#53604E] mb-1">
                Confirm New Password
              </label>
              <input
                required
                type="password"
                minLength={4}
                value={pwForm.confirm_password}
                onChange={(e) => setPwForm({ ...pwForm, confirm_password: e.target.value })}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-6 py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold cursor-pointer"
            >
              {pwSaving ? 'Updating...' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
