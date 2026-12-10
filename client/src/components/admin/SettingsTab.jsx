import React, { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, Download, ExternalLink, ShieldCheck } from 'lucide-react';
import { generateBrandQrDataUrl } from '../../utils/shippingLabels';

export function SettingsTab({ settings, token, onRefresh, showToast }) {
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [testingRzp, setTestingRzp] = useState(false);
  const [rzpTestResult, setRzpTestResult] = useState(null);
  const [qrPreview, setQrPreview] = useState('');

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    let active = true;
    generateBrandQrDataUrl(form)
      .then((url) => {
        if (active) setQrPreview(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.store_url]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const boxDiscounts = form.box_discounts || {};
      const payload = {
        ...form,
        box_discount_2: boxDiscounts[2] ?? 10,
        box_discount_3: boxDiscounts[3] ?? 15,
        box_discount_4: boxDiscounts[4] ?? 20,
        box_discount_5: boxDiscounts[5] ?? 25,
        box_discount_6: boxDiscounts[6] ?? 30,
        show_box_section: form.show_box_section ? 'true' : 'false',
        show_announcement_bar: form.show_announcement_bar !== false ? 'true' : 'false',
        razorpay_demo_mode: 'false',
        cod_enabled: form.cod_enabled !== false ? 'true' : 'false'
      };
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Could not save settings');
      showToast('Store settings saved');
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTestRazorpayKeys = async () => {
    setTestingRzp(true);
    setRzpTestResult(null);
    try {
      const res = await fetch('/api/admin/razorpay/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          razorpay_key_id: form.razorpay_key_id || '',
          razorpay_key_secret: form.razorpay_key_secret || ''
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      setRzpTestResult({ ok: true, message: data.message });
      showToast(data.message);
    } catch (err) {
      setRzpTestResult({ ok: false, message: err.message });
      showToast(err.message);
    } finally {
      setTestingRzp(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] placeholder:text-[#53604E]/60 focus:outline-none focus:border-[#E8412C]';

  const boxDiscounts = form.box_discounts || { 2: 10, 3: 15, 4: 20, 5: 25, 6: 30 };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-3xl rounded-3xl border border-[#D5DEC9] bg-white p-6 sm:p-7 space-y-6 shadow-2xs"
    >
      {/* Cash on Delivery (COD) ON/OFF Control */}
      <div className="rounded-2xl border border-[#D5DEC9] bg-[#FCFBF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Banknote className="w-4 h-4 text-[#E8412C]" />
            <p className="eyebrow">Cash on Delivery (COD)</p>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                form.cod_enabled !== false
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {form.cod_enabled !== false ? 'COD ON' : 'COD OFF (Prepaid Only)'}
            </span>
          </div>
          <p className="text-[11px] text-[#53604E]">
            Turn Cash on Delivery ON or OFF on the checkout page anytime (remember to click Save settings below).
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[#D5DEC9] bg-white p-1 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setForm({ ...form, cod_enabled: true })}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              form.cod_enabled !== false
                ? 'bg-emerald-700 text-white'
                : 'text-[#53604E] hover:text-[#1E261B]'
            }`}
          >
            ON
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, cod_enabled: false })}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              form.cod_enabled === false
                ? 'bg-[#1E261B] text-white'
                : 'text-[#53604E] hover:text-[#1E261B]'
            }`}
          >
            OFF
          </button>
        </div>
      </div>

      {/* Live Razorpay Online Payments */}
      <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#E8412C]" />
              Live Razorpay Online Payments
            </p>
            <p className="text-[11px] text-[#53604E] mt-1">
              Enter your live Razorpay Key ID &amp; Key Secret, click Verify Razorpay Keys, and save settings.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${
              form.razorpay_live_ready
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {form.razorpay_live_ready ? 'Live Razorpay Active' : 'Live Keys Required'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Razorpay Key ID
            </label>
            <input
              value={form.razorpay_key_id || ''}
              onChange={(e) => setForm({ ...form, razorpay_key_id: e.target.value })}
              placeholder="rzp_live_xxxxxxxxxxxx"
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Razorpay Key Secret {form.razorpay_live_ready ? '(Saved)' : ''}
            </label>
            <input
              type="password"
              value={form.razorpay_key_secret || ''}
              onChange={(e) => setForm({ ...form, razorpay_key_secret: e.target.value })}
              placeholder={form.razorpay_live_ready ? '•••••••••••• (leave blank to keep)' : 'Enter Key Secret'}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={handleTestRazorpayKeys}
            disabled={testingRzp}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E8412C] bg-white hover:bg-[#E8412C] text-[#E8412C] hover:text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {testingRzp ? 'Verifying Keys...' : 'Verify Razorpay Keys'}
          </button>

          {rzpTestResult && (
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                rzpTestResult.ok ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {rzpTestResult.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
              {rzpTestResult.message}
            </span>
          )}
        </div>
      </div>

      {/* Top Scrolling Announcement Bar */}
      <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-3">
        <p className="eyebrow">Top Scrolling Advertisement Bar</p>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
          <input
            type="checkbox"
            checked={form.show_announcement_bar !== false}
            onChange={(e) => setForm({ ...form, show_announcement_bar: e.target.checked })}
            className="accent-[#E8412C] rounded"
          />
          Show scrolling announcement bar at the top of the website
        </label>
        <input
          value={form.announcement_text || ''}
          onChange={(e) => setForm({ ...form, announcement_text: e.target.value })}
          placeholder="✨ Free Shipping above ₹1,999 • Use WELCOME10 for 10% OFF..."
          className={inputClass}
        />
      </div>

      {/* Brand QR Code & Social Links */}
      <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Shipping Sticker QR, Social Links &amp; Thank You Note</p>
            <p className="text-[11px] text-[#53604E] mt-1">
              Scanning the QR on any A4 shipping sticker opens <code className="font-bold text-[#1E261B]">/connect</code> with your website, Instagram, Facebook &amp; extra links.
            </p>
          </div>
          {qrPreview && (
            <div className="flex items-center gap-3 shrink-0 bg-white border border-[#D5DEC9] rounded-2xl p-2.5">
              <img src={qrPreview} alt="Brand QR Code" className="w-16 h-16 rounded-lg bg-white p-1 border border-[#E2E8DA]" />
              <div className="flex flex-col gap-1.5">
                <a
                  href={qrPreview}
                  download="universal-fragrance-qr.png"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-[11px] font-semibold text-white"
                >
                  <Download className="w-3 h-3" />
                  QR PNG
                </a>
                <a
                  href="/connect"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-[11px] font-semibold text-[#1E261B] hover:bg-[#E7EDE0]"
                >
                  <ExternalLink className="w-3 h-3" />
                  /connect
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Instagram handle
            </label>
            <input
              value={form.instagram_handle || ''}
              onChange={(e) => setForm({ ...form, instagram_handle: e.target.value })}
              placeholder="@universalfragrance_"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Instagram link
            </label>
            <input
              value={form.instagram_url || ''}
              onChange={(e) => setForm({ ...form, instagram_url: e.target.value })}
              placeholder="https://www.instagram.com/universalfragrance_"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Facebook link
            </label>
            <input
              value={form.facebook_url || ''}
              onChange={(e) => setForm({ ...form, facebook_url: e.target.value })}
              placeholder="https://facebook.com/universalfragrance"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              YouTube link (optional)
            </label>
            <input
              value={form.youtube_url || ''}
              onChange={(e) => setForm({ ...form, youtube_url: e.target.value })}
              placeholder="https://youtube.com/@universalfragrance"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Extra link title (optional)
            </label>
            <input
              value={form.extra_link_label || ''}
              onChange={(e) => setForm({ ...form, extra_link_label: e.target.value })}
              placeholder="Shop Combo Box (2–6 Scents)"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#53604E] mb-1">
              Extra link URL (optional)
            </label>
            <input
              value={form.extra_link_url || ''}
              onChange={(e) => setForm({ ...form, extra_link_url: e.target.value })}
              placeholder="/#box or https://..."
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1">
            Shipping sticker Thank You note
          </label>
          <textarea
            rows={2}
            value={form.label_thank_you_note || ''}
            onChange={(e) => setForm({ ...form, label_thank_you_note: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
          Separate WhatsApp number (order &amp; tracking updates)
        </label>
        <input
          value={form.whatsapp_number || ''}
          onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
          placeholder="919876543210"
          className={`${inputClass} font-mono`}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Shipping fee (₹)
          </label>
          <input
            type="number"
            value={form.shipping_fee ?? 79}
            onChange={(e) => setForm({ ...form, shipping_fee: Number(e.target.value) })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Free shipping above (₹)
          </label>
          <input
            type="number"
            value={form.free_shipping_threshold ?? 1999}
            onChange={(e) =>
              setForm({ ...form, free_shipping_threshold: Number(e.target.value) })
            }
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
          Store URL (used in tracking &amp; QR links)
        </label>
        <input
          value={form.store_url || ''}
          onChange={(e) => setForm({ ...form, store_url: e.target.value })}
          className={inputClass}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Main delivery partner
          </label>
          <input
            value={form.courier_partner || ''}
            onChange={(e) => setForm({ ...form, courier_partner: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Partner tracking website
          </label>
          <input
            value={form.courier_tracking_url || ''}
            onChange={(e) => setForm({ ...form, courier_tracking_url: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
          All delivery partners (comma separated)
        </label>
        <textarea
          rows={2}
          value={form.courier_partners_list || ''}
          onChange={(e) => setForm({ ...form, courier_partners_list: e.target.value })}
          className={inputClass}
        />
      </div>

      {/* Nested Card: Make Your Own Box (2–6 Items Percentage Discounts) */}
      <div className="rounded-2xl border border-[#D5DEC9] bg-[#F7F5EF] p-4 space-y-4">
        <div>
          <p className="eyebrow">Make Your Own Box (2 to 6 Items Discount Tiers)</p>
          <p className="text-[11px] text-[#53604E] mt-1">
            Set percentage discounts applied automatically on the sum of whatever products the customer picks.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E261B] cursor-pointer">
          <input
            type="checkbox"
            checked={form.show_box_section !== false}
            onChange={(e) => setForm({ ...form, show_box_section: e.target.checked })}
            className="accent-[#E8412C] rounded"
          />
          Show &ldquo;Make Your Own Box&rdquo; on the home page
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {[2, 3, 4, 5, 6].map((cnt) => (
            <div key={cnt}>
              <label className="block text-[11px] font-semibold text-[#53604E] mb-1">
                {cnt} Items (% OFF)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={boxDiscounts[cnt] ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    box_discounts: { ...boxDiscounts, [cnt]: Number(e.target.value) }
                  })
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Contact email (footer &amp; sticker, optional)
          </label>
          <input
            value={form.contact_email || ''}
            onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
            placeholder="universalfagrance00@gmail.com"
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Store address (footer &amp; sticker, optional)
          </label>
          <input
            value={form.store_address || ''}
            onChange={(e) => setForm({ ...form, store_address: e.target.value })}
            placeholder="F-10, Capital Arcade..."
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Contact phone numbers (Contact Us)
          </label>
          <input
            value={form.contact_phones || ''}
            onChange={(e) => setForm({ ...form, contact_phones: e.target.value })}
            placeholder="+91 93165 38235 · +91 75750 25369..."
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Business hours (Contact Us)
          </label>
          <input
            value={form.business_hours || ''}
            onChange={(e) => setForm({ ...form, business_hours: e.target.value })}
            placeholder="Monday to Saturday | 10:00 AM - 7:00 PM"
            className={inputClass}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-7 py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-sm font-semibold transition-colors cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save settings'}
      </button>
    </form>
  );
}
