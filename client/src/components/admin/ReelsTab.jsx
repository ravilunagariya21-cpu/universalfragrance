import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Film,
  Instagram,
  Link2,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  Upload,
  Video,
  X
} from 'lucide-react';

const DEFAULT_IG_URL = 'https://www.instagram.com/universalfragrance_?knvt=aHNlb3lpdDExNnhk';

const EMPTY_REEL = {
  title: '',
  handle: '@universalfragrance_',
  caption: '',
  video_url: '',
  poster_url: '',
  instagram_url: DEFAULT_IG_URL,
  product_slug: '',
  is_active: true
};

export function ReelsTab({ reels, products, token, onRefresh, showToast }) {
  const [editing, setEditing] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(null);
  const [saving, setSaving] = useState(false);
  const [igConfig, setIgConfig] = useState({
    has_token: false,
    token_preview: '',
    instagram_handle: '@universalfragrance_',
    instagram_url: DEFAULT_IG_URL,
    instagram_auto_sync: true,
    instagram_last_synced_at: '',
    instagram_sync_error: ''
  });
  const [newTokenInput, setNewTokenInput] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [syncingLive, setSyncingLive] = useState(false);

  const loadIgConfig = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/instagram-config', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setIgConfig(data);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadIgConfig();
  }, [token]);

  const handleSaveIgConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/instagram-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          instagram_handle: igConfig.instagram_handle,
          instagram_url: igConfig.instagram_url,
          instagram_auto_sync: igConfig.instagram_auto_sync,
          instagram_access_token: newTokenInput.trim()
        })
      });
      if (!res.ok) throw new Error('Could not save Instagram settings');
      setNewTokenInput('');
      showToast('Instagram live handle & settings saved');
      await loadIgConfig();
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSyncLiveNow = async () => {
    setSyncingLive(true);
    try {
      if (newTokenInput.trim()) {
        await fetch('/api/admin/instagram-config', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            instagram_handle: igConfig.instagram_handle,
            instagram_url: igConfig.instagram_url,
            instagram_auto_sync: igConfig.instagram_auto_sync,
            instagram_access_token: newTokenInput.trim()
          })
        });
        setNewTokenInput('');
      }
      const res = await fetch('/api/admin/reels/sync-instagram', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed');
      showToast(`Synced ${data.synced_count} live reels from ${igConfig.instagram_handle}`);
      await loadIgConfig();
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSyncingLive(false);
    }
  };

  const handleUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingMedia(true);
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
      setEditing((prev) => ({ ...prev, [field]: data.image_url }));
      showToast(field === 'video_url' ? 'Reel video uploaded' : 'Cover poster uploaded');
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editing.id);
      const url = isEdit ? `/api/admin/reels/${editing.id}` : '/api/admin/reels';
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save reel');
      showToast(isEdit ? 'Reel updated' : 'Reel added');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (reel) => {
    if (!window.confirm(`Delete reel "${reel.title}"?`)) return;
    const res = await fetch(`/api/admin/reels/${reel.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showToast('Reel deleted');
      await onRefresh();
    }
  };

  const handleBulkUploadVideos = async (e) => {
    const files = Array.from(e.target.files || []).filter(
      (f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name)
    );
    e.target.value = '';
    if (files.length === 0) {
      showToast('Please select MP4, MOV, or WebM video files');
      return;
    }

    setBulkProgress({ done: 0, total: files.length });
    let uploadedCount = 0;

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const fd = new FormData();
        fd.append('image', file);
        const upRes = await fetch('/api/admin/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: fd
        });
        const upData = await upRes.json();
        if (!upRes.ok) {
          throw new Error(upData.error || `Failed to upload ${file.name}`);
        }

        const cleanTitle =
          file.name
            .replace(/\.[^/.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim() || `Studio Reel ${i + 1}`;

        const createRes = await fetch('/api/admin/reels', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            title: cleanTitle,
            handle: igConfig.instagram_handle || '@universalfragrance_',
            caption: '',
            video_url: upData.image_url,
            poster_url: '',
            instagram_url: igConfig.instagram_url || DEFAULT_IG_URL,
            product_slug: '',
            is_active: true
          })
        });
        if (!createRes.ok) {
          const errData = await createRes.json();
          throw new Error(errData.error || `Failed to save ${file.name}`);
        }
        uploadedCount += 1;
        setBulkProgress({ done: uploadedCount, total: files.length });
      }
      showToast(`Uploaded ${uploadedCount} real Reel video${uploadedCount > 1 ? 's' : ''} live!`);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBulkProgress(null);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E261B] flex items-center gap-2">
            <Instagram className="w-4 h-4 text-[#E8412C]" />
            Instagram Reels &amp; Creator Collaborations
          </h2>
          <p className="text-xs text-[#53604E] mt-0.5">
            Loops continuously on the Home Page marketing showcase and inside Product Reviews.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_REEL })}
          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Reel / Collab
        </button>
      </div>

      {/* Real-Time Instagram Handle & Live Graph API Sync */}
      <form
        onSubmit={handleSaveIgConfig}
        className="rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-extrabold text-[#1E261B] flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-[#E8412C]" />
                Real-Time Instagram Sync
              </p>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                  igConfig.has_token
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {igConfig.has_token ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" /> Live API Connected ({igConfig.token_preview})
                  </>
                ) : (
                  'Token needed for auto-fetch'
                )}
              </span>
            </div>
            <p className="text-xs text-[#53604E] mt-1">
              Connected brand handle:{' '}
              <a
                href={igConfig.instagram_url || DEFAULT_IG_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#E8412C] hover:underline inline-flex items-center gap-1"
              >
                {igConfig.instagram_handle}
                <ExternalLink className="w-3 h-3" />
              </a>
              {igConfig.instagram_last_synced_at
                ? ` · Last synced ${new Date(igConfig.instagram_last_synced_at).toLocaleString()}`
                : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncLiveNow}
            disabled={syncingLive}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-white text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingLive ? 'animate-spin' : ''}`} />
            {syncingLive ? 'Syncing Reels...' : 'Sync Live Reels Now'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#53604E] mb-1">
              Brand Instagram Handle
            </label>
            <input
              value={igConfig.instagram_handle || ''}
              onChange={(e) => setIgConfig({ ...igConfig, instagram_handle: e.target.value })}
              placeholder="@universalfragrance_"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#53604E] mb-1">
              Brand Instagram Profile URL
            </label>
            <input
              value={igConfig.instagram_url || ''}
              onChange={(e) => setIgConfig({ ...igConfig, instagram_url: e.target.value })}
              placeholder={DEFAULT_IG_URL}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#53604E] mb-1">
              Instagram Graph API Long-Lived Access Token (for automatic real-time Reel sync)
            </label>
            <input
              type="password"
              value={newTokenInput}
              onChange={(e) => setNewTokenInput(e.target.value)}
              placeholder={
                igConfig.has_token
                  ? `Saved (${igConfig.token_preview}) — paste new token to replace`
                  : 'Paste IGAA... / EAA... token from Meta Developers -> Instagram API'
              }
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(igConfig.instagram_auto_sync)}
                onChange={(e) => setIgConfig({ ...igConfig, instagram_auto_sync: e.target.checked })}
                className="accent-[#E8412C] rounded"
              />
              Auto-sync (5m)
            </label>
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 rounded-full border border-[#E8412C] text-[#E8412C] hover:bg-[#E8412C] hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {savingConfig ? 'Saving...' : 'Save Sync Config'}
            </button>
          </div>
        </div>

        {igConfig.instagram_sync_error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            Last sync note: {igConfig.instagram_sync_error}
          </p>
        )}

        <p className="text-[11px] text-[#53604E] leading-relaxed">
          Instagram blocks unauthenticated scraping on public URLs. Paste a{' '}
          <strong className="text-[#1E261B]">Meta / Instagram Graph API Access Token</strong> above
          to automatically stream every new Reel posted on{' '}
          <strong className="text-[#1E261B]">@universalfragrance_</strong> in real time — or bulk
          upload your downloaded MP4 Reels directly below.
        </p>
      </form>

      {/* Bulk Upload Downloaded Instagram MP4 Reels */}
      <div className="rounded-3xl border border-dashed border-[#E8412C]/45 bg-[#F7F5EF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-extrabold text-[#1E261B] flex items-center gap-2">
            <Video className="w-4 h-4 text-[#E8412C]" />
            Bulk Upload Real Instagram Reels (MP4 / MOV / WebM)
          </p>
          <p className="text-xs text-[#53604E] leading-relaxed">
            Apne `@universalfragrance_` ke sabhi real videos ek saath select karke upload karein (up to
            150 MB per video) — upload hote hi seedha Home Page aur Product pages par live play honge.
          </p>
        </div>

        <label className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold cursor-pointer shrink-0 transition-colors">
          <Upload className="w-4 h-4" />
          {bulkProgress
            ? `Uploading ${bulkProgress.done} / ${bulkProgress.total}...`
            : 'Upload Multiple MP4 Reels'}
          <input
            type="file"
            accept="video/*,.mp4,.mov,.webm,.m4v"
            multiple
            disabled={Boolean(bulkProgress)}
            onChange={handleBulkUploadVideos}
            className="hidden"
          />
        </label>
      </div>

      {reels.length === 0 ? (
        <div className="rounded-3xl border border-[#D5DEC9] bg-white p-10 text-center space-y-2">
          <p className="text-base font-bold text-[#1E261B]">No real reels added yet</p>
          <p className="text-xs text-[#53604E] max-w-md mx-auto leading-relaxed">
            Sabhi dummy AI reels hata di gayi hain. Upar{' '}
            <strong className="text-[#1E261B]">Upload Multiple MP4 Reels</strong> button se apni real
            videos select karein ya Meta Instagram Access Token save karein.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {reels.map((r) => (
          <div
            key={r.id}
            className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs flex flex-col justify-between"
          >
            <div className="relative h-56 bg-[#1E261B]">
              {r.video_url ? (
                <video
                  src={r.video_url}
                  poster={r.poster_url || undefined}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={r.poster_url || '/images/serein.jpg'}
                  alt={r.title}
                  className="w-full h-full object-cover"
                />
              )}
              <span
                className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  r.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'
                }`}
              >
                {r.is_active ? 'Live Loop' : 'Hidden'}
              </span>
              {r.video_url && (
                <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold inline-flex items-center gap-1">
                  <Video className="w-3 h-3" /> MP4 Video
                </span>
              )}
            </div>

            <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-bold text-[#E8412C]">{r.handle}</p>
                <p className="text-sm font-bold text-[#1E261B] mt-0.5">{r.title}</p>
                {r.caption && (
                  <p className="text-xs text-[#53604E] mt-1 line-clamp-2">{r.caption}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#E2E8DA]">
                <span className="text-[11px] text-[#53604E] font-medium">
                  {r.product_slug ? `Tagged: ${r.product_slug}` : 'Brand highlight'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...r })}
                    className="w-8 h-8 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[#1E261B] hover:bg-[#1E261B] hover:text-white inline-flex items-center justify-center cursor-pointer"
                    aria-label={`Edit ${r.title}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    className="w-8 h-8 rounded-full border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white inline-flex items-center justify-center cursor-pointer"
                    aria-label={`Delete ${r.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Add / Edit Reel Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D5DEC9]">
              <div>
                <h3 className="text-lg font-bold text-[#1E261B] flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#E8412C]" />
                  {editing.id ? 'Edit Reel / Collab' : 'New Instagram Reel'}
                </h3>
                <p className="text-xs text-[#53604E]">
                  Upload an MP4/WebM reel clip and cover image, and tag a product.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-full text-[#53604E] hover:text-[#1E261B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Reel Title *
                  </label>
                  <input
                    required
                    value={editing.title}
                    onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                    placeholder="e.g. Morning Rose Unboxing"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Creator / Instagram Handle
                  </label>
                  <input
                    value={editing.handle || ''}
                    onChange={(e) => setEditing({ ...editing, handle: e.target.value })}
                    placeholder="@universalfragrance_"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Tagged Product (optional)
                  </label>
                  <select
                    value={editing.product_slug || ''}
                    onChange={(e) => setEditing({ ...editing, product_slug: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">None (general brand reel)</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#53604E] mb-1">
                    Short Caption
                  </label>
                  <textarea
                    rows={2}
                    value={editing.caption || ''}
                    onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Direct Instagram Reel URL Embed */}
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-3.5 space-y-1.5">
                <label className="text-xs font-bold text-[#1E261B] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#E8412C]" />
                  Instagram Reel / Post URL (optional — plays in embed modal)
                </label>
                <input
                  value={editing.instagram_url || ''}
                  onChange={(e) => setEditing({ ...editing, instagram_url: e.target.value })}
                  placeholder="https://www.instagram.com/reel/..."
                  className={inputClass}
                />
              </div>

              {/* Video Upload / URL */}
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E261B]">
                    Reel Video (MP4 / WebM)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8412C] text-white text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3 h-3" />
                    {uploadingMedia ? 'Uploading...' : 'Upload MP4'}
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleUpload('video_url', e)}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  value={editing.video_url || ''}
                  onChange={(e) => setEditing({ ...editing, video_url: e.target.value })}
                  placeholder="/uploads/... or direct MP4 video link"
                  className={inputClass}
                />
              </div>

              {/* Cover Poster Upload / URL */}
              <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E261B]">
                    Poster / Thumbnail Image (optional for MP4 videos)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#D5DEC9] text-[#1E261B] text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3 h-3 text-[#E8412C]" />
                    Upload Poster
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUpload('poster_url', e)}
                      className="hidden"
                    />
                  </label>
                </div>
                <input
                  value={editing.poster_url || ''}
                  onChange={(e) => setEditing({ ...editing, poster_url: e.target.value })}
                  placeholder="Optional custom cover image URL (leave blank to use video frame)"
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#D5DEC9]">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.is_active)}
                    onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })}
                    className="accent-[#E8412C] rounded"
                  />
                  Show on website
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Reel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
