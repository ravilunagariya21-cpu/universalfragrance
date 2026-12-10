import React, { useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { formatINR } from '../../utils/format';

export function WhatsAppUpdateTab({ orders = [], settings, showToast }) {
  const [selectedOrderNumber, setSelectedOrderNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [consignmentNumber, setConsignmentNumber] = useState('');
  const [preview, setPreview] = useState('');

  const partner = settings.courier_partner || 'The Professional Couriers';
  const supportPhone = settings.whatsapp_display || '+91 94292 35407';
  const trackingSite = settings.courier_tracking_url || 'https://www.tpcglobe.com/';
  const baseUrl = (settings.store_url || window.location.origin).replace(/\/$/, '');

  const buildPreviewFromOrder = (ord, cnOverride = null) => {
    const name = (ord?.customer_name || customerName).trim() || 'there';
    const cn = (cnOverride !== null ? cnOverride : ord?.tracking_id || consignmentNumber).trim();
    const orderNum = ord?.order_number || selectedOrderNumber;
    const isNewAcc = Boolean(ord?.auto_created_account && ord?.customer_temp_password);
    const loginUser = ord?.email || ord?.phone || ord?.customer_code || '';

    const lines = [
      orderNum
        ? `Hi ${name}, your UNIVERSAL FRAGRANCE order *#${orderNum}* ${cn ? `has been dispatched via *${ord?.courier_name || partner}*` : 'update is ready'}.`
        : `Hi ${name}, your UNIVERSAL FRAGRANCE parcel has been dispatched via *${partner}*.`,
      '',
      cn ? `📦 *Consignment No (C/N):* ${cn}` : '',
      cn ? `🔗 *Track here:* ${ord?.tracking_url || trackingSite}` : '',
      orderNum ? `📄 *Order Status:* ${baseUrl}/track?id=${orderNum}` : '',
      orderNum ? `🧾 *Download GST Tax Invoice:* ${baseUrl}/invoice/${orderNum}` : '',
      ord?.upi_transaction_id ? `💳 *UPI Transaction ID:* ${ord.upi_transaction_id}` : '',
      ord?.total ? `💰 *Order Total:* ${formatINR(ord.total)} (${ord.payment_method || 'Online'})` : '',
      isNewAcc
        ? [
            '',
            '🔐 *Your New Website Account (Auto-Created):*',
            `• *Username:* ${loginUser}`,
            `• *Password:* ${ord.customer_temp_password}`,
            `• *Login here:* ${baseUrl}/login`,
            '_(Sign in anytime to view past orders, download your GST invoice, or change your password in My Account.)_'
          ].join('\n')
        : ord?.customer_code
        ? [
            '',
            `👤 *My Account & Invoices:* ${baseUrl}/login`,
            '_(Sign in anytime to download your invoice or view past orders.)_'
          ].join('\n')
        : '',
      '',
      `For any support, message us on WhatsApp at ${supportPhone}.`,
      'Thank you for shopping with UNIVERSAL FRAGRANCE.'
    ];

    return lines.filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
  };

  const handleSelectOrder = (orderNum) => {
    setSelectedOrderNumber(orderNum);
    if (!orderNum) return;
    const ord = orders.find((o) => o.order_number === orderNum);
    if (!ord) return;
    setCustomerName(ord.customer_name || '');
    setCustomerPhone(ord.phone || '');
    setConsignmentNumber(ord.tracking_id || '');
    setPreview(buildPreviewFromOrder(ord, ord.tracking_id || ''));
    showToast(`Loaded ${ord.order_number}`);
  };

  const handlePrepare = (e) => {
    e.preventDefault();
    const ord = selectedOrderNumber ? orders.find((o) => o.order_number === selectedOrderNumber) : null;
    setPreview(buildPreviewFromOrder(ord));
    showToast('WhatsApp message prepared');
  };

  const handleOpenWhatsApp = () => {
    if (!preview) return;
    const digits = customerPhone.replace(/\D/g, '');
    const waDigits = digits.length === 10 ? `91${digits}` : digits;
    window.open(
      `https://wa.me/${waDigits}?text=${encodeURIComponent(preview)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div className="max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* Left Card: Form */}
      <form
        onSubmit={handlePrepare}
        className="rounded-3xl border border-[#D5DEC9] bg-white p-6 space-y-4 shadow-2xs"
      >
        <div>
          <p className="eyebrow">01 / DISPATCH &amp; CREDENTIALS</p>
          <h2 className="text-xl font-bold text-[#1E261B] mt-1">Prepare WhatsApp update</h2>
          <p className="text-xs text-[#53604E] mt-1.5 leading-relaxed">
            Active partner: <strong className="text-[#1E261B]">{partner}</strong> · Support WhatsApp:{' '}
            <strong className="text-[#1E261B]">{supportPhone}</strong>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Quick Fill from Website Order (Optional)
          </label>
          <select
            value={selectedOrderNumber}
            onChange={(e) => handleSelectOrder(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
          >
            <option value="">-- Manual entry or pick an order --</option>
            {orders.slice(0, 40).map((o) => (
              <option key={o.id} value={o.order_number}>
                #{o.order_number} · {o.customer_name} · {formatINR(o.total)}
                {o.auto_created_account && o.customer_temp_password ? ' (New Account)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Customer name
          </label>
          <input
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Name for the note"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            Customer WhatsApp
          </label>
          <input
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="+91 98 7654 3210"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
            {partner} C/N {selectedOrderNumber ? '(Optional before dispatch)' : ''}
          </label>
          <input
            required={!selectedOrderNumber}
            value={consignmentNumber}
            onChange={(e) => setConsignmentNumber(e.target.value)}
            placeholder="Enter consignment number"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-[#F7F5EF] text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Prepare WhatsApp update
        </button>
      </form>

      {/* Right Card: Preview */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white p-6 flex flex-col justify-between shadow-2xs">
        <div>
          <h3 className="text-base font-bold text-[#1E261B] mb-3">Message preview</h3>
          {!preview ? (
            <div className="h-48 rounded-2xl border border-dashed border-[#9CAF88] bg-[#F7F5EF]/60 flex items-center justify-center text-sm text-[#53604E]">
              Fill in the form or pick an order to generate the message.
            </div>
          ) : (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#1E261B] bg-[#F7F5EF] border border-[#D5DEC9] rounded-2xl p-4">
              {preview}
            </pre>
          )}
        </div>

        {preview && (
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(preview);
                showToast('Copied to clipboard');
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:bg-[#E7EDE0] text-xs font-semibold text-[#1E261B] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy
            </button>
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-full bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Open WhatsApp
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
