import React, { useMemo, useState } from 'react';
import { Gift, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { formatINR } from '../../utils/format';

const EMPTY_PROMO = {
  code: '',
  kind: 'promo',
  discount_type: 'percent',
  discount_value: 10,
  min_order_amount: 1000,
  max_discount: '',
  usage_limit: '',
  description: '',
  expires_at: '',
  is_active: true
};

export function PromosTab({ promos, token, onRefresh, showToast }) {
  const [filterKind, setFilterKind] = useState('all');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (filterKind === 'all') return promos;
    return promos.filter((p) => p.kind === filterKind);
  }, [promos, filterKind]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editing.id);
      const url = isEdit ? `/api/admin/promos/${editing.id}` : '/api/admin/promos';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save code');
      showToast(isEdit ? 'Code updated' : 'Code created');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete code "${p.code}"?`)) return;
    const res = await fetch(`/api/admin/promos/${p.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast(`Deleted ${p.code}`);
      await onRefresh();
    }
  };

  const toggleActive = async (p) => {
    const res = await fetch(`/api/admin/promos/${p.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ is_active: !p.is_active })
    });
    if (res.ok) {
      showToast(`${p.code} ${p.is_active ? 'paused' : 'activated'}`);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: `All codes · ${promos.length}` },
            { key: 'promo', label: `Promo Codes · ${promos.filter((p) => p.kind === 'promo').length}` },
            { key: 'gift_card', label: `Gift Cards · ${promos.filter((p) => p.kind === 'gift_card').length}` }
          ].map((chip) => {
            const active = filterKind === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilterKind(chip.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1E261B] bg-[#1E261B] text-white'
                    : 'border-[#D5DEC9] bg-white text-[#1E261B] hover:border-[#E8412C]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setEditing({
                ...EMPTY_PROMO,
                kind: 'gift_card',
                discount_type: 'fixed',
                discount_value: 500,
                min_order_amount: 0,
                usage_limit: 1,
                description: 'Gift Card'
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-white hover:bg-[#E7EDE0] text-[#1E261B] text-xs font-semibold cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-[#E8412C]" />
            New gift card
          </button>
          <button
            type="button"
            onClick={() => setEditing({ ...EMPTY_PROMO })}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New promo code
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F5EF] border-b border-[#D5DEC9] text-xs font-bold text-[#53604E]">
                <th className="py-3.5 px-5">Code</th>
                <th className="py-3.5 px-3">Type</th>
                <th className="py-3.5 px-3">Discount</th>
                <th className="py-3.5 px-3">Min. Purchase</th>
                <th className="py-3.5 px-3">Usage</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-sm text-[#53604E]">
                    No promo codes or gift cards created yet.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F7F5EF]/55">
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-2.5">
                        {p.kind === 'gift_card' ? (
                          <Gift className="w-4 h-4 text-[#E8412C] shrink-0" />
                        ) : (
                          <Tag className="w-4 h-4 text-[#E8412C] shrink-0" />
                        )}
                        <div>
                          <p className="font-mono font-bold text-[#1E261B] text-sm">{p.code}</p>
                          {p.description && (
                            <p className="text-[11px] text-[#53604E]">{p.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-3 text-[#53604E]">
                      {p.kind === 'gift_card' ? 'Gift Card' : 'Promo Code'}
                    </td>
                    <td className="py-4 px-3 font-bold text-[#E8412C]">
                      {p.discount_type === 'percent'
                        ? `${p.discount_value}% OFF`
                        : `${formatINR(p.discount_value)} OFF`}
                      {p.max_discount ? (
                        <span className="block text-[10px] font-normal text-[#53604E]">
                          Max {formatINR(p.max_discount)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-4 px-3 text-[#1E261B] font-semibold tabular-nums">
                      {p.min_order_amount > 0 ? `${formatINR(p.min_order_amount)}+` : 'No minimum'}
                    </td>
                    <td className="py-4 px-3 text-[#53604E] tabular-nums">
                      {p.used_count} {p.usage_limit ? `/ ${p.usage_limit}` : 'used'}
                    </td>
                    <td className="py-4 px-3">
                      <button
                        type="button"
                        onClick={() => toggleActive(p)}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                          p.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-100 text-stone-600'
                        }`}
                      >
                        {p.is_active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing({ ...p })}
                          className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[#1E261B] hover:bg-[#1E261B] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Edit ${p.code}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="w-8 h-8 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Delete ${p.code}`}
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

      {/* Add / Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5DEC9]">
              <div>
                <h2 className="text-lg font-bold text-[#1E261B]">
                  {editing.id
                    ? `Edit ${editing.code}`
                    : editing.kind === 'gift_card'
                    ? 'New gift card'
                    : 'New promo code'}
                </h2>
                <p className="text-xs text-[#53604E] mt-0.5">
                  Example: 10% off on purchases of ₹1,000 or more.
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

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Code *
                  </label>
                  <input
                    required
                    value={editing.code}
                    onChange={(e) =>
                      setEditing({ ...editing, code: e.target.value.toUpperCase() })
                    }
                    placeholder="WELCOME10"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm font-mono uppercase text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Kind
                  </label>
                  <select
                    value={editing.kind}
                    onChange={(e) => setEditing({ ...editing, kind: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  >
                    <option value="promo">Promo Code</option>
                    <option value="gift_card">Gift Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Discount Type
                  </label>
                  <select
                    value={editing.discount_type}
                    onChange={(e) => setEditing({ ...editing, discount_type: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed">Flat Amount (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    {editing.discount_type === 'percent' ? 'Discount (%)' : 'Amount (₹)'} *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editing.discount_value}
                    onChange={(e) =>
                      setEditing({ ...editing, discount_value: Number(e.target.value) })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Min. Purchase Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.min_order_amount ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, min_order_amount: Number(e.target.value) })
                    }
                    placeholder="1000"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Usage Limit (empty = unlimited)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editing.usage_limit ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        usage_limit: e.target.value ? Number(e.target.value) : ''
                      })
                    }
                    placeholder="Unlimited"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Description
                  </label>
                  <input
                    value={editing.description || ''}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    placeholder="10% off on orders above ₹1,000"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#D5DEC9]">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.is_active)}
                    onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                    className="accent-[#E8412C] rounded"
                  />
                  Active
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-7 py-2.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
