import React, { useMemo, useState } from 'react';
import { ImagePlus, Palette, Pencil, Plus, Search, Trash2, Upload, Video, Wand2, X } from 'lucide-react';
import {
  BADGE_PRESETS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  OCCASION_OPTIONS,
  formatINR,
  getCategoryLabel,
  parseOccasions
} from '../../utils/format';
import {
  PRODUCT_THEME_OPTIONS,
  extractDominantThemeHex,
  resolveProductTheme
} from '../../utils/productTheme';

const EMPTY_PRODUCT = {
  name: '',
  category: 'attar',
  short_notes: '',
  description: '',
  top_notes: '',
  heart_notes: '',
  base_notes: '',
  feeling: '',
  format_label: 'Pure Attar Oil',
  badge: '',
  occasions: 'Daily Wear',
  image_url: '',
  gallery: [],
  video_url: '',
  theme_preset: 'auto',
  theme_color: '',
  featured: true,
  is_active: true,
  variants: [
    { label: '6 ml', price: 499, compare_at_price: '', stock: 50, sku: '', image_url: '' },
    { label: '12 ml', price: 899, compare_at_price: '', stock: 40, sku: '', image_url: '' },
    { label: '15 ml', price: 1149, compare_at_price: '', stock: 30, sku: '', image_url: '' }
  ]
};

const VARIANT_PRESETS = {
  perfume: [
    { label: '15 ml', price: 990, compare_at_price: '', stock: 40, sku: '', image_url: '' },
    { label: '50 ml', price: 2490, compare_at_price: '', stock: 30, sku: '', image_url: '' },
    { label: '100 ml', price: 3890, compare_at_price: '', stock: 20, sku: '', image_url: '' }
  ],
  attar: [
    { label: '6 ml', price: 499, compare_at_price: '', stock: 60, sku: '', image_url: '' },
    { label: '12 ml', price: 899, compare_at_price: '', stock: 45, sku: '', image_url: '' },
    { label: '15 ml', price: 1149, compare_at_price: '', stock: 30, sku: '', image_url: '' }
  ],
  solid_perfume: [
    { label: '12 gm', price: 799, compare_at_price: '', stock: 50, sku: '', image_url: '' }
  ],
  car_freshener: [
    { label: '8 ml', price: 449, compare_at_price: '', stock: 65, sku: '', image_url: '' },
    { label: '10 ml', price: 549, compare_at_price: '', stock: 50, sku: '', image_url: '' }
  ]
};

export function ProductsTab({ products, token, onRefresh, showToast }) {
  const [catFilter, setCatFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractingColor, setExtractingColor] = useState(false);

  const handleProductVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video upload failed');
      setEditing((prev) => ({ ...prev, video_url: data.image_url }));
      showToast('Product video uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleVariantPhotoUpload = async (idx, e) => {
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
      if (!res.ok) throw new Error(data.error || 'Variant photo upload failed');
      setEditing((prev) => {
        const next = [...prev.variants];
        next[idx] = { ...next[idx], image_url: data.image_url };
        return { ...prev, variants: next };
      });
      showToast(`Photo set for ${editing.variants[idx]?.label || 'size'}`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleExtractThemeFromCover = async () => {
    if (!editing) return;
    const cover = editing.image_url || editing.gallery?.[0];
    if (!cover) {
      showToast('Upload or link a cover photo first');
      return;
    }
    setExtractingColor(true);
    try {
      const res = await extractDominantThemeHex(cover);
      if (res?.hex) {
        setEditing((prev) => ({
          ...prev,
          theme_preset: 'auto',
          theme_color: res.hex
        }));
        showToast(`Matched sticker/bottle color ${res.hex}`);
      } else {
        showToast('Could not detect vibrant color — choose a preset below');
      }
    } finally {
      setExtractingColor(false);
    }
  };

  const counts = useMemo(() => {
    const c = { all: products.length, perfume: 0, attar: 0, solid_perfume: 0, car_freshener: 0 };
    for (const p of products) {
      if (c[p.category] !== undefined) c[p.category] += 1;
    }
    return c;
  }, [products]);

  const filtered = useMemo(() => {
    let list = products;
    if (catFilter !== 'all') list = list.filter((p) => p.category === catFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.short_notes.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, catFilter, search]);

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !editing) return;
    setUploading(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('image', file);
        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed');
        uploadedUrls.push(data.image_url);
      }
      setEditing((prev) => {
        const current = Array.isArray(prev.gallery)
          ? prev.gallery
          : prev.image_url
          ? [prev.image_url]
          : [];
        const nextGallery = [...current, ...uploadedUrls].slice(0, 6);
        return {
          ...prev,
          gallery: nextGallery,
          image_url: nextGallery[0] || ''
        };
      });
      showToast(`${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''} uploaded`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddGalleryUrl = () => {
    const url = galleryUrlInput.trim();
    if (!url || !editing) return;
    setEditing((prev) => {
      const current = Array.isArray(prev.gallery)
        ? prev.gallery
        : prev.image_url
        ? [prev.image_url]
        : [];
      const nextGallery = current.includes(url) ? current : [...current, url].slice(0, 6);
      return {
        ...prev,
        gallery: nextGallery,
        image_url: nextGallery[0] || ''
      };
    });
    setGalleryUrlInput('');
  };

  const handleRemoveGalleryPhoto = (idx) => {
    setEditing((prev) => {
      const current = Array.isArray(prev.gallery)
        ? prev.gallery
        : prev.image_url
        ? [prev.image_url]
        : [];
      const nextGallery = current.filter((_, i) => i !== idx);
      return {
        ...prev,
        gallery: nextGallery,
        image_url: nextGallery[0] || ''
      };
    });
  };

  const handleSetMainPhoto = (idx) => {
    setEditing((prev) => {
      const current = Array.isArray(prev.gallery)
        ? [...prev.gallery]
        : prev.image_url
        ? [prev.image_url]
        : [];
      if (idx < 0 || idx >= current.length) return prev;
      const [chosen] = current.splice(idx, 1);
      const nextGallery = [chosen, ...current];
      return {
        ...prev,
        gallery: nextGallery,
        image_url: chosen
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editing.id);
      const url = isEdit ? `/api/admin/products/${editing.id}` : '/api/admin/products';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save');
      showToast(isEdit ? 'Product updated' : 'Product created');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast(`Deleted ${p.name}`);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const active = catFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCatFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1E261B] bg-[#1E261B] text-white'
                    : 'border-[#D5DEC9] bg-white text-[#1E261B] hover:border-[#E8412C]'
                }`}
              >
                {label} · {counts[key] ?? 0}
              </button>
            );
          })}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#53604E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name…"
              className="pl-9 pr-4 py-1.5 rounded-full border border-[#D5DEC9] bg-white text-xs text-[#1E261B] placeholder:text-[#53604E] focus:outline-none focus:border-[#E8412C]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing(JSON.parse(JSON.stringify(EMPTY_PRODUCT)))}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold transition-colors cursor-pointer self-start lg:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          New product
        </button>
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F5EF] border-b border-[#D5DEC9] text-xs font-bold text-[#53604E]">
                <th className="py-3.5 pl-5 pr-3">Product</th>
                <th className="py-3.5 px-3">Type</th>
                <th className="py-3.5 px-3">Price &amp; Sizes</th>
                <th className="py-3.5 px-3">Stock</th>
                <th className="py-3.5 px-3">Visibility</th>
                <th className="py-3.5 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA] text-sm">
              {filtered.map((p) => {
                const vars = p.variants || [];
                const totalStock = vars.reduce((s, v) => s + (v.stock || 0), 0);
                const firstVar = vars[0];
                const resolvedTheme = resolveProductTheme(p);
                return (
                  <tr key={p.id} className="hover:bg-[#F7F5EF]/55">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image_url || '/images/serein.jpg'}
                          alt={p.name}
                          className="w-11 h-12 rounded-xl object-cover bg-[#F7F5EF] border border-[#D5DEC9] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/10"
                              style={{ backgroundColor: resolvedTheme.accent }}
                              title={`Page Theme: ${resolvedTheme.name}`}
                            />
                            <p className="font-bold text-[#1E261B]">{p.name}</p>
                          </div>
                          <p className="text-xs text-[#53604E] truncate max-w-[180px]">
                            {p.short_notes}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#53604E] whitespace-nowrap">
                      {getCategoryLabel(p.category)}
                    </td>
                    <td className="py-3.5 px-3 text-xs min-w-[170px]">
                      <p className="font-semibold text-[#1E261B] tabular-nums whitespace-nowrap">
                        {formatINR(firstVar?.price)}{' '}
                        <span className="text-[#53604E] font-normal">/ {firstVar?.label}</span>
                      </p>
                      {vars.length > 1 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {vars.map((v) => (
                            <span
                              key={v.id}
                              className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#F7F5EF] border border-[#D5DEC9] text-[#E8412C] font-semibold whitespace-nowrap"
                            >
                              {v.label} · {formatINR(v.price)}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-[#1E261B] font-semibold tabular-nums">
                      {totalStock}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            p.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {p.is_active ? 'Active' : 'Hidden'}
                        </span>
                        {p.badge && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E7EDE0] text-[#E8412C]">
                            {p.badge}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(JSON.parse(JSON.stringify(p)))}
                          className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[#1E261B] hover:bg-[#1E261B] hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="w-8 h-8 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-3xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5DEC9]">
              <div>
                <h2 className="text-lg font-bold text-[#1E261B]">
                  {editing.id ? 'Edit product' : 'New product'}
                </h2>
                <p className="text-xs text-[#53604E] mt-0.5">
                  Shown in the store&apos;s scent picker as soon as it&apos;s active.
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
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">Name</label>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Product type
                  </label>
                  <select
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Scent family (short line)
                  </label>
                  <input
                    required
                    value={editing.short_notes}
                    onChange={(e) => setEditing({ ...editing, short_notes: e.target.value })}
                    placeholder="Rose · sheer musk"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">Format</label>
                  <input
                    value={editing.format_label || ''}
                    onChange={(e) => setEditing({ ...editing, format_label: e.target.value })}
                    placeholder="Eau de Parfum / Pure Attar Oil"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Short description
                  </label>
                  <textarea
                    rows={2}
                    value={editing.description}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Top notes
                  </label>
                  <input
                    value={editing.top_notes || ''}
                    onChange={(e) => setEditing({ ...editing, top_notes: e.target.value })}
                    placeholder="Rose water · pink pepper"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Heart / Mid notes
                  </label>
                  <input
                    value={editing.heart_notes || ''}
                    onChange={(e) => setEditing({ ...editing, heart_notes: e.target.value })}
                    placeholder="Damask rose · peony · white tea"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Base notes
                  </label>
                  <input
                    value={editing.base_notes || ''}
                    onChange={(e) => setEditing({ ...editing, base_notes: e.target.value })}
                    placeholder="White musk · sandalwood"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">Feeling</label>
                  <input
                    value={editing.feeling || ''}
                    onChange={(e) => setEditing({ ...editing, feeling: e.target.value })}
                    placeholder="Soft, luminous, close"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Badge (New Arrival, Bestseller, etc.)
                  </label>
                  <input
                    value={editing.badge || ''}
                    onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                    placeholder="New Arrival, Bestseller"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B]"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {BADGE_PRESETS.map((b) => {
                      const active = (editing.badge || '') === b;
                      return (
                        <button
                          key={b || 'none'}
                          type="button"
                          onClick={() => setEditing({ ...editing, badge: b })}
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#1E261B] text-white border-[#1E261B]'
                              : 'bg-white text-[#53604E] border-[#D5DEC9] hover:border-[#E8412C]'
                          }`}
                        >
                          {b || 'No badge'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Occasions multi-select chips */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                    Wear Occasions (Wedding, Office Wear, Daily Wear, etc.)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {OCCASION_OPTIONS.map((occ) => {
                      const current = parseOccasions(editing.occasions);
                      const active = current.includes(occ);
                      return (
                        <button
                          key={occ}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? current.filter((x) => x !== occ)
                              : [...current, occ];
                            setEditing({ ...editing, occasions: next.join(', ') });
                          }}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#E8412C] text-white border-[#E8412C]'
                              : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C]'
                          }`}
                        >
                          {occ}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Product Gallery Photos (up to 5-6 photos for Rolling Deck) */}
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1E261B]">
                      Product Photos ({(editing.gallery?.length || (editing.image_url ? 1 : 0))}/5)
                    </p>
                    <p className="text-[11px] text-[#53604E]">
                      Add 4–5 photos to power the 3D rolling gallery on the product page.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? 'Uploading...' : 'Upload photos'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {(editing.gallery?.length > 0 || editing.image_url) && (
                  <div className="flex flex-wrap gap-2.5">
                    {(editing.gallery?.length ? editing.gallery : [editing.image_url]).map(
                      (imgUrl, idx) => (
                        <div
                          key={`${imgUrl}-${idx}`}
                          className={`relative w-20 h-24 rounded-xl overflow-hidden border bg-white ${
                            idx === 0 ? 'border-[#E8412C] ring-1 ring-[#E8412C]' : 'border-[#D5DEC9]'
                          }`}
                        >
                          <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => handleRemoveGalleryPhoto(idx)}
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#1E261B]/80 text-white flex items-center justify-center hover:bg-red-700 cursor-pointer"
                            aria-label="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          {idx === 0 ? (
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#E8412C] text-[9px] font-bold text-white">
                              Cover
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetMainPhoto(idx)}
                              className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#1E261B]/80 text-[9px] font-semibold text-white hover:bg-[#E8412C] cursor-pointer"
                            >
                              Make cover
                            </button>
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    value={galleryUrlInput}
                    onChange={(e) => setGalleryUrlInput(e.target.value)}
                    placeholder="…or paste an image link to add"
                    className="flex-1 px-3 py-1.5 rounded-xl border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                  />
                  <button
                    type="button"
                    onClick={handleAddGalleryUrl}
                    disabled={!galleryUrlInput.trim()}
                    className="px-4 py-1.5 rounded-xl border border-[#D5DEC9] bg-white text-xs font-semibold text-[#1E261B] hover:bg-[#E7EDE0] disabled:opacity-40 cursor-pointer"
                  >
                    + Add link
                  </button>
                </div>

                {/* Product Video Option alongside photos */}
                <div className="pt-3 border-t border-[#D5DEC9] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#1E261B] flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-[#E8412C]" />
                        Product Video (plays inside the 3D gallery)
                      </p>
                      <p className="text-[11px] text-[#53604E]">
                        Optional: upload a generated MP4/WebM product video or paste its link alongside your 5–6 photos.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#D5DEC9] hover:border-[#E8412C] text-[#1E261B] text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-[#E8412C]" />
                      {uploadingVideo ? 'Uploading video...' : 'Upload video'}
                      <input
                        type="file"
                        accept="video/*"
                        onChange={handleProductVideoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      value={editing.video_url || ''}
                      onChange={(e) => setEditing({ ...editing, video_url: e.target.value })}
                      placeholder="…or paste product video URL (.mp4 / /uploads/...)"
                      className="flex-1 px-3 py-1.5 rounded-xl border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                    />
                    {editing.video_url && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, video_url: '' })}
                        className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {editing.video_url && (
                    <video
                      src={editing.video_url}
                      controls
                      muted
                      className="w-40 h-28 rounded-xl object-cover border border-[#D5DEC9] bg-black"
                    />
                  )}
                </div>
              </div>

              {/* Adaptive Product Page Theme & Sticker Color Matcher */}
              {(() => {
                const previewTheme = resolveProductTheme(editing);
                return (
                  <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#1E261B] flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-[#E8412C]" />
                          Product Page Color Theme
                        </p>
                        <p className="text-[11px] text-[#53604E]">
                          Automatically adapts inner product page background, accents &amp; buttons to match this bottle&apos;s sticker.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleExtractThemeFromCover}
                        disabled={extractingColor}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#D5DEC9] hover:border-[#E8412C] text-[#1E261B] text-xs font-semibold cursor-pointer"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-[#E8412C]" />
                        {extractingColor ? 'Sampling photo…' : 'Match from Cover Photo'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {PRODUCT_THEME_OPTIONS.map((opt) => {
                        const selected = (editing.theme_preset || 'auto') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setEditing((prev) => ({
                                ...prev,
                                theme_preset: opt.value,
                                theme_color: opt.value === 'auto' ? prev.theme_color : ''
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#1E261B] text-white border-[#1E261B]'
                                : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C]'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                              style={{ backgroundColor: opt.swatch }}
                            />
                            {opt.label.split(' (')[0]}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2.5">
                        <label className="text-[11px] font-semibold text-[#53604E]">
                          Custom Sticker Color:
                        </label>
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(editing.theme_color || '')
                              ? editing.theme_color
                              : previewTheme.accent.startsWith('#')
                              ? previewTheme.accent
                              : '#E8412C'
                          }
                          onChange={(e) =>
                            setEditing((prev) => ({
                              ...prev,
                              theme_preset: 'auto',
                              theme_color: e.target.value.toUpperCase()
                            }))
                          }
                          className="w-8 h-7 rounded cursor-pointer border border-[#D5DEC9] bg-white p-0.5"
                        />
                        {editing.theme_color && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditing((prev) => ({
                                ...prev,
                                theme_color: '',
                                theme_preset: 'auto'
                              }))
                            }
                            className="text-[11px] font-semibold text-[#E8412C] underline cursor-pointer"
                          >
                            Reset to Auto
                          </button>
                        )}
                      </div>

                      {/* Mini Live Theme Preview Bar */}
                      <div
                        className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-semibold"
                        style={{
                          background: `linear-gradient(90deg, ${previewTheme.bgMid}, ${previewTheme.bgBottom})`,
                          borderColor: previewTheme.border,
                          color: previewTheme.ink
                        }}
                      >
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                          style={{
                            backgroundColor: previewTheme.chipBg,
                            color: previewTheme.chipText
                          }}
                        >
                          {previewTheme.name}
                        </span>
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: previewTheme.accent }}
                        >
                          Buy CTA
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Multi-size variants */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E261B]">
                    Sizes, Price (₹) &amp; Stock
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          variants: JSON.parse(
                            JSON.stringify(VARIANT_PRESETS[editing.category] || VARIANT_PRESETS.attar)
                          )
                        })
                      }
                      className="text-[11px] px-3 py-1 rounded-full bg-[#E7EDE0] text-[#E8412C] font-semibold cursor-pointer"
                    >
                      Apply {getCategoryLabel(editing.category)} Sizes
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          variants: [
                            ...(editing.variants || []),
                            { label: '', price: 999, compare_at_price: '', stock: 25, sku: '', image_url: '' }
                          ]
                        })
                      }
                      className="text-[11px] px-3 py-1 rounded-full border border-[#D5DEC9] bg-white text-[#1E261B] hover:border-[#E8412C] cursor-pointer"
                    >
                      + Add size
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(editing.variants || []).map((v, idx) => (
                    <div
                      key={idx}
                      className="bg-[#F7F5EF] p-3 rounded-2xl border border-[#D5DEC9] space-y-2"
                    >
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <input
                          required
                          placeholder="Size (6 ml)"
                          value={v.label}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                        />
                        <input
                          required
                          type="number"
                          placeholder="Price ₹"
                          value={v.price}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], price: Number(e.target.value) };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                        />
                        <input
                          type="number"
                          placeholder="MRP ₹"
                          value={v.compare_at_price || ''}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = {
                              ...next[idx],
                              compare_at_price: e.target.value ? Number(e.target.value) : null
                            };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-2 px-2.5 py-1.5 rounded-lg border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                        />
                        <input
                          required
                          type="number"
                          placeholder="Stock"
                          value={v.stock}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], stock: Number(e.target.value) };
                            setEditing({ ...editing, variants: next });
                          }}
                          className="col-span-3 px-2.5 py-1.5 rounded-lg border border-[#D5DEC9] bg-white text-xs text-[#1E261B]"
                        />
                        <button
                          type="button"
                          disabled={editing.variants.length <= 1}
                          onClick={() =>
                            setEditing({
                              ...editing,
                              variants: editing.variants.filter((_, i) => i !== idx)
                            })
                          }
                          className="col-span-1 text-[#53604E] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 mx-auto" />
                        </button>
                      </div>

                      {/* Variant-specific photo bar (e.g. 6 ml vs 15 ml bottle photo) */}
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[#E2E8DA]">
                        {v.image_url && (
                          <img
                            src={v.image_url}
                            alt={v.label}
                            className="w-8 h-9 rounded-lg object-cover border border-[#D5DEC9] bg-white shrink-0"
                          />
                        )}
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#D5DEC9] hover:border-[#E8412C] text-[11px] font-semibold text-[#1E261B] cursor-pointer shrink-0">
                          <ImagePlus className="w-3 h-3 text-[#E8412C]" />
                          {v.image_url ? 'Change photo' : `Photo for ${v.label || 'size'}`}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleVariantPhotoUpload(idx, e)}
                            className="hidden"
                          />
                        </label>
                        <input
                          value={v.image_url || ''}
                          onChange={(e) => {
                            const next = [...editing.variants];
                            next[idx] = { ...next[idx], image_url: e.target.value };
                            setEditing({ ...editing, variants: next });
                          }}
                          placeholder="Optional size photo link (/images/... or URL)"
                          className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-[#D5DEC9] bg-white text-[11px] text-[#1E261B]"
                        />
                        {v.image_url && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...editing.variants];
                              next[idx] = { ...next[idx], image_url: '' };
                              setEditing({ ...editing, variants: next });
                            }}
                            className="text-[11px] text-[#53604E] hover:text-red-600 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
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
                  Active (visible in store)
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
