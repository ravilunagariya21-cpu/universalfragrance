import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';

const EMPTY_BANNER = {
  eyebrow: '',
  title: '',
  subtitle: '',
  cta_text: 'Shop now',
  cta_link: '/#shop',
  image_url: '/images/hero-perfume.jpg',
  is_active: true
};

export function BannersTab({ banners, token, onRefresh, showToast }) {
  const [editing, setEditing] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setEditing((prev) => ({ ...prev, image_url: data.image_url }));
      showToast('Banner photo uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editing.id);
      const url = isEdit ? `/api/admin/banners/${editing.id}` : '/api/admin/banners';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save banner');
      showToast(isEdit ? 'Banner updated' : 'Banner added');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (idx, dir) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);

    const res = await fetch('/api/admin/banners/reorder', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ ids: next.map((b) => b.id) })
    });
    if (res.ok) {
      showToast('Banner order updated');
      await onRefresh();
    }
  };

  const handleDelete = async (b) => {
    if (!window.confirm(`Delete banner "${b.title}"?`)) return;
    const res = await fetch(`/api/admin/banners/${b.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast('Banner deleted');
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[#53604E]">
          These slides rotate at the top of the home page, in this order.
        </p>
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_BANNER })}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New banner
        </button>
      </div>

      <div className="space-y-3">
        {banners.map((b, idx) => (
          <div
            key={b.id}
            className="rounded-3xl border border-[#D5DEC9] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs"
          >
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={b.image_url}
                alt={b.title}
                className="h-20 w-36 rounded-xl object-cover bg-[#F7F5EF] border border-[#D5DEC9] shrink-0"
              />
              <div className="min-w-0">
                {b.eyebrow && <p className="eyebrow">{b.eyebrow}</p>}
                <h3 className="text-base font-bold text-[#1E261B] truncate mt-0.5">{b.title}</h3>
                {b.cta_text && (
                  <p className="text-xs text-[#53604E] mt-0.5 truncate">
                    {b.cta_text} → {b.cta_link}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                  b.is_active
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-100 text-stone-600'
                }`}
              >
                {b.is_active ? 'Showing' : 'Hidden'}
              </span>

              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMove(idx, -1)}
                className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:bg-[#E7EDE0] text-[#1E261B] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                aria-label="Move up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={idx === banners.length - 1}
                onClick={() => handleMove(idx, 1)}
                className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:bg-[#E7EDE0] text-[#1E261B] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                aria-label="Move down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditing({ ...b })}
                className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[#1E261B] hover:bg-[#1E261B] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                aria-label={`Edit ${b.title}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(b)}
                className="w-8 h-8 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                aria-label={`Delete ${b.title}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit / New Banner Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5DEC9]">
              <div>
                <h2 className="text-lg font-bold text-[#1E261B]">
                  {editing.id ? 'Edit banner' : 'New banner'}
                </h2>
                <p className="text-xs text-[#53604E] mt-0.5">
                  Wide photos work best (about 1600 × 900).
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
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-3">
                <img
                  src={editing.image_url}
                  alt="Banner preview"
                  className="w-full h-36 rounded-xl object-cover bg-white border border-[#D5DEC9]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Change photo'}
                    <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <span className="text-[11px] text-[#53604E]">JPG, PNG or WEBP · up to 12 MB</span>
                </div>
                <input
                  value={editing.image_url}
                  onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                  placeholder="…or paste an image link"
                  className="w-full px-3 py-1.5 rounded-xl border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">
                  Small heading
                </label>
                <input
                  value={editing.eyebrow || ''}
                  onChange={(e) => setEditing({ ...editing, eyebrow: e.target.value })}
                  placeholder="New arrivals"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1">Main title</label>
                <input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="Find the scent that feels like yours"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Button text (empty = no button)
                  </label>
                  <input
                    value={editing.cta_text || ''}
                    onChange={(e) => setEditing({ ...editing, cta_text: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Button opens
                  </label>
                  <input
                    value={editing.cta_link || ''}
                    onChange={(e) => setEditing({ ...editing, cta_link: e.target.value })}
                    placeholder="/?type=attar#shop"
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
                  Show on the home page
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
