import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import { formatINR, getOrderStatusLabel } from '../../utils/format';

const EMPTY_CUSTOMER = {
  name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  notes: '',
  password: '',
  is_active: true
};

export function CustomersTab({ customers, settings, token, onRefresh, showToast }) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const stats = useMemo(() => {
    const active = customers.filter((c) => c.is_active).length;
    const repeat = customers.filter((c) => (c.order_count || 0) > 1).length;
    const totalRevenue = customers.reduce((s, c) => s + (c.total_spent || 0), 0);
    return { total: customers.length, active, repeat, totalRevenue };
  }, [customers]);

  const filtered = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        (c.customer_code || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  const handleCopyCredentials = (c) => {
    const baseUrl = (settings?.store_url || window.location.origin).replace(/\/$/, '');
    const loginUrl = `${baseUrl}/login?id=${encodeURIComponent(c.customer_code)}&redirect=/account`;
    const msg = [
      `Hi ${c.name}, here is your UNIVERSAL FRAGRANCE Account & Order History login:`,
      `Customer ID: ${c.customer_code}`,
      c.email ? `Email: ${c.email}` : '',
      c.phone ? `Phone: ${c.phone}` : '',
      c.temp_password ? `Password: ${c.temp_password}` : 'Password: (set by you)',
      `Login link: ${loginUrl}`
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(msg);
    setCopiedId(c.id);
    showToast(`Copied login details for ${c.customer_code}`);
    setTimeout(() => setCopiedId((prev) => (prev === c.id ? null : prev)), 2000);
  };

  const handleResetPassword = async (c) => {
    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ generate_password: true })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to generate password');
      return;
    }
    showToast(
      `New password generated for ${c.customer_code}`,
      data.customer?.temp_password || ''
    );
    if (editing && editing.id === c.id) {
      setEditing((prev) => ({
        ...prev,
        temp_password: data.customer?.temp_password || ''
      }));
    }
    await onRefresh();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editing.id);
      const url = isEdit ? `/api/admin/customers/${editing.id}` : '/api/admin/customers';
      const payload = isEdit
        ? {
            name: editing.name,
            email: editing.email,
            phone: editing.phone,
            address: editing.address,
            city: editing.city,
            state: editing.state,
            pincode: editing.pincode,
            notes: editing.notes,
            is_active: Boolean(editing.is_active),
            new_password: newPasswordInput.trim() || undefined
          }
        : {
            ...editing,
            password: newPasswordInput.trim()
          };

      const res = await fetch(url, {
        method: isEdit ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save customer.');
      showToast(
        isEdit
          ? `Updated ${data.customer.customer_code}`
          : `Created ${data.customer.customer_code}`
      );
      setEditing(null);
      setNewPasswordInput('');
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    if (
      !window.confirm(
        `Remove customer login for "${c.name}" (${c.customer_code})? Existing order history stays intact.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast(`Removed account ${c.customer_code}`);
      await onRefresh();
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]';

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-[#D5DEC9] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#53604E] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#E8412C]" />
            Customer Accounts
          </p>
          <p className="text-2xl font-extrabold text-[#1E261B] mt-1 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D5DEC9] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#53604E] flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
            Active Logins
          </p>
          <p className="text-2xl font-extrabold text-[#1E261B] mt-1 tabular-nums">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D5DEC9] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#53604E] flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#E8412C]" />
            Repeat Buyers
          </p>
          <p className="text-2xl font-extrabold text-[#E8412C] mt-1 tabular-nums">
            {stats.repeat}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D5DEC9] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#53604E]">
            Account Order Value
          </p>
          <p className="text-2xl font-extrabold text-[#1E261B] mt-1 tabular-nums">
            {formatINR(stats.totalRevenue)}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#53604E] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Customer ID (UF-U1001), name, email, phone, or city…"
            className="w-full pl-10 pr-4 py-2 rounded-full border border-[#D5DEC9] bg-white text-xs text-[#1E261B] placeholder:text-[#53604E] focus:outline-none focus:border-[#E8412C]"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing({ ...EMPTY_CUSTOMER });
            setNewPasswordInput('');
          }}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New customer
        </button>
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F5EF] border-b border-[#D5DEC9] text-xs font-bold text-[#53604E]">
                <th className="py-3.5 pl-5 pr-3">Customer ID &amp; Name</th>
                <th className="py-3.5 px-3">Email &amp; Phone</th>
                <th className="py-3.5 px-3">Location</th>
                <th className="py-3.5 px-3">Orders &amp; Spent</th>
                <th className="py-3.5 px-3">Customer Password</th>
                <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-[#53604E]">
                    No customer accounts match your search.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F7F5EF]/55">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#E7EDE0] text-[#E8412C] text-[10.5px] font-extrabold font-mono">
                          {c.customer_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            c.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {c.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="font-bold text-[#1E261B] mt-1">{c.name}</p>
                    </td>

                    <td className="py-3.5 px-3 text-xs space-y-0.5">
                      <p className="font-semibold text-[#1E261B]">{c.phone || '—'}</p>
                      <p className="text-[#53604E]">{c.email || '—'}</p>
                    </td>

                    <td className="py-3.5 px-3 text-xs text-[#53604E]">
                      {c.city ? `${c.city}, ${c.state}` : '—'}
                      {c.pincode ? <p className="text-[11px] font-mono">{c.pincode}</p> : null}
                    </td>

                    <td className="py-3.5 px-3 text-xs">
                      <p className="font-bold text-[#1E261B] tabular-nums">
                        {c.order_count || 0} order{c.order_count === 1 ? '' : 's'} ·{' '}
                        {formatINR(c.total_spent || 0)}
                      </p>
                      {c.last_order_number && (
                        <p className="text-[11px] font-mono text-[#E8412C] mt-0.5">
                          Last: #{c.last_order_number}
                        </p>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.temp_password ? (
                          <span className="px-2.5 py-1 rounded-lg bg-[#F7F5EF] border border-[#D5DEC9] font-mono font-bold text-[#1E261B] text-[11px]">
                            {c.temp_password}
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-600 text-[11px] font-semibold">
                            Not Set
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleResetPassword(c)}
                          title="Generate new password"
                          className="p-1.5 rounded-lg border border-[#D5DEC9] bg-white hover:border-[#E8412C] text-[#E8412C] cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyCredentials(c)}
                          title="Copy customer login & link"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:border-[#E8412C] text-[11px] font-semibold text-[#1E261B] cursor-pointer"
                        >
                          {copiedId === c.id ? (
                            <Check className="w-3 h-3 text-emerald-700" />
                          ) : (
                            <Copy className="w-3 h-3 text-[#E8412C]" />
                          )}
                          Copy Login
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(JSON.parse(JSON.stringify(c)));
                            setNewPasswordInput('');
                          }}
                          className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[#1E261B] hover:bg-[#1E261B] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Edit ${c.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="w-8 h-8 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Delete ${c.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5DEC9]">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-[#1E261B]">
                    {editing.id ? 'Edit Customer Account' : 'Create Customer Account'}
                  </h2>
                  {editing.customer_code && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#E7EDE0] text-[#E8412C] text-[11px] font-extrabold font-mono">
                      {editing.customer_code}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#53604E] mt-0.5">
                  Updates here sync immediately with the customer&apos;s `/account` login and saved checkout details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-full text-[#53604E] hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">Email</label>
                  <input
                    type="email"
                    value={editing.email || ''}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">Phone</label>
                  <input
                    type="tel"
                    value={editing.phone || ''}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Delivery Address
                  </label>
                  <input
                    value={editing.address || ''}
                    onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">City</label>
                  <input
                    value={editing.city || ''}
                    onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">State</label>
                  <input
                    value={editing.state || ''}
                    onChange={(e) => setEditing({ ...editing, state: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">PIN Code</label>
                  <input
                    value={editing.pincode || ''}
                    onChange={(e) => setEditing({ ...editing, pincode: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Admin Notes
                  </label>
                  <input
                    value={editing.notes || ''}
                    onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                    placeholder="VIP buyer, preferred notes, etc."
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Credentials Control */}
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E261B] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#E8412C]" />
                    Password &amp; Access Control
                  </span>
                  {editing.id && (
                    <button
                      type="button"
                      onClick={() => handleResetPassword(editing)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D5DEC9] hover:border-[#E8412C] text-[11px] font-bold text-[#E8412C] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Auto-Generate Password
                    </button>
                  )}
                </div>

                {editing.temp_password && (
                  <p className="text-xs text-[#53604E]">
                    Current saved password:{' '}
                    <strong className="font-mono text-[#1E261B]">{editing.temp_password}</strong>
                  </p>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#53604E] mb-1">
                    {editing.id
                      ? 'Set New Password (leave blank to keep current password)'
                      : 'Password (leave blank to auto-generate readable password)'}
                  </label>
                  <input
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="e.g. UF-9876-VIP"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Order History inside modal */}
              {editing.id && Array.isArray(editing.orders) && editing.orders.length > 0 && (
                <div className="rounded-2xl border border-[#D5DEC9] bg-white p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#1E261B]">
                    Order History ({editing.orders.length})
                  </p>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {editing.orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F5EF] border border-[#E2E8DA] text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-[#1E261B]">
                            #{ord.order_number}
                          </span>{' '}
                          <span className="text-[#53604E]">
                            · {getOrderStatusLabel(ord.order_status)}
                          </span>
                          <p className="text-[11px] text-[#53604E] mt-0.5">
                            {(ord.items || [])
                              .map((it) => `${it.name} (${it.variantLabel}) × ${it.qty}`)
                              .join(', ')}
                          </p>
                        </div>
                        <span className="font-extrabold text-[#E8412C] tabular-nums">
                          {formatINR(ord.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[#D5DEC9]">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.is_active)}
                    onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                    className="accent-[#E8412C] rounded"
                  />
                  Account Active (customer can sign in)
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-7 py-2.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
