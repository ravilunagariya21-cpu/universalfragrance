import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageCircle,
  PauseCircle,
  Printer,
  Truck,
  X
} from 'lucide-react';
import { ALL_ORDER_STATUSES, formatINR, getOrderStatusLabel } from '../../utils/format';
import { LabelsPrintModal } from './LabelsPrintModal';

function buildWhatsAppMessage(order, settings, overrides = {}) {
  const courier = overrides.courier_name || order.courier_name || settings.courier_partner;
  const trackingId = overrides.tracking_id ?? order.tracking_id ?? '';
  const trackingUrl =
    overrides.tracking_url ||
    order.tracking_url ||
    settings.courier_tracking_url ||
    'https://www.tpcglobe.com/';
  const baseUrl = (settings.store_url || window.location.origin).replace(/\/$/, '');
  const itemLines = (order.items || [])
    .map((it) => `• ${it.name} (${it.variantLabel}) × ${it.qty}`)
    .join('\n');
  const paidTag = order.payment_status === 'paid' ? 'Paid' : 'Pending / COD';
  const showNewCredentials = Boolean(
    order.auto_created_account && order.customer_temp_password
  );
  const loginUsername = order.email || order.phone || order.customer_code || '';

  return [
    `Hi ${order.customer_name}, thank you for shopping with *UNIVERSAL FRAGRANCE*! Your order *#${order.order_number}* ${trackingId ? `has been dispatched via *${courier}*` : 'is confirmed'}.`,
    '',
    trackingId ? `📦 *Tracking ID:* ${trackingId}` : '',
    trackingId && trackingUrl ? `🔗 *Track your shipment:* ${trackingUrl}` : '',
    `📄 *Order status:* ${baseUrl}/track?id=${order.order_number}`,
    `🧾 *Download GST Tax Invoice:* ${baseUrl}/invoice/${order.order_number}`,
    order.upi_transaction_id ? `💳 *UPI Transaction ID:* ${order.upi_transaction_id}` : '',
    '',
    '*Your order:*',
    itemLines,
    `*Total:* ${formatINR(order.total)} (${order.payment_method || 'Online'} · ${paidTag})`,
    showNewCredentials
      ? [
          '',
          '🔐 *Your New Website Account (Auto-Created):*',
          `• *Username:* ${loginUsername}`,
          `• *Password:* ${order.customer_temp_password}`,
          `• *Login here:* ${baseUrl}/login`,
          '_(Optional: Login anytime to check order history, download your GST invoice, or change your password in My Account.)_'
        ].join('\n')
      : order.customer_code
      ? [
          '',
          `👤 *My Account & Invoices:* ${baseUrl}/login`,
          '_(Sign in anytime with your account to view past orders & download GST invoices.)_'
        ].join('\n')
      : '',
    '',
    `For help, message us at ${settings.whatsapp_display || '+91 94292 35407'}.`,
    'Thank you for choosing UNIVERSAL FRAGRANCE.'
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

function getStatusBadgeClass(status) {
  switch (status) {
    case 'delivered':
      return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
    case 'shipped':
    case 'out_for_delivery':
    case 'in_transit':
      return 'bg-[#E7EDE0] text-[#E8412C] border border-[#D5DEC9]';
    case 'accepted':
    case 'packed':
    case 'confirmed':
      return 'bg-sky-100 text-sky-800 border border-sky-200';
    case 'on_hold':
      return 'bg-amber-100 text-amber-800 border border-amber-200';
    case 'cancelled':
      return 'bg-red-100 text-red-700 border border-red-200';
    default:
      return 'bg-[#F7F5EF] text-[#1E261B] border border-[#D5DEC9]';
  }
}

export function OrdersTab({ orders, settings, token, onRefresh, showToast }) {
  const [stageFilter, setStageFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [labelPreviewOrders, setLabelPreviewOrders] = useState(null);

  const selectStage = (next) => {
    setStageFilter(next);
    setSelectedIds([]);
  };
  const [logisticsOrder, setLogisticsOrder] = useState(null);
  const [logisticsForm, setLogisticsForm] = useState({
    courier_name: '',
    tracking_id: '',
    tracking_url: ''
  });
  const [savingLogistics, setSavingLogistics] = useState(false);

  const partnerOptions = useMemo(() => {
    const raw =
      settings.courier_partners_list || settings.courier_partner || 'The Professional Couriers';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [settings]);

  const stageCounts = useMemo(() => {
    return {
      to_accept: orders.filter(
        (o) => o.order_status === 'placed' || o.order_status === 'confirmed'
      ).length,
      to_pack: orders.filter((o) => o.order_status === 'accepted').length,
      to_dispatch: orders.filter((o) => o.order_status === 'packed').length,
      in_transit: orders.filter((o) =>
        ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
      ).length,
      on_hold: orders.filter((o) => o.order_status === 'on_hold').length,
      completed: orders.filter((o) => o.order_status === 'delivered').length,
      awaiting_payment: orders.filter(
        (o) => o.payment_status !== 'paid' && o.order_status !== 'cancelled'
      ).length,
      cancelled: orders.filter((o) => o.order_status === 'cancelled').length
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    switch (stageFilter) {
      case 'to_accept':
        return orders.filter(
          (o) => o.order_status === 'placed' || o.order_status === 'confirmed'
        );
      case 'to_pack':
        return orders.filter((o) => o.order_status === 'accepted');
      case 'to_dispatch':
        return orders.filter((o) => o.order_status === 'packed');
      case 'in_transit':
        return orders.filter((o) =>
          ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
        );
      case 'on_hold':
        return orders.filter((o) => o.order_status === 'on_hold');
      case 'completed':
        return orders.filter((o) => o.order_status === 'delivered');
      case 'awaiting_payment':
        return orders.filter(
          (o) => o.payment_status !== 'paid' && o.order_status !== 'cancelled'
        );
      case 'cancelled':
        return orders.filter((o) => o.order_status === 'cancelled');
      default:
        return orders;
    }
  }, [orders, stageFilter]);

  const patchOrder = async (orderId, payload, msg = 'Order updated') => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      showToast(msg);
      const data = await res.json();
      await onRefresh();
      return data.order;
    }
    return null;
  };

  const openLogisticsModal = (order) => {
    setLogisticsOrder(order);
    setLogisticsForm({
      courier_name: order.courier_name || settings.courier_partner || 'The Professional Couriers',
      tracking_id: order.tracking_id || '',
      tracking_url: order.tracking_url || settings.courier_tracking_url || ''
    });
  };

  const handleSaveLogistics = async (e) => {
    e.preventDefault();
    if (!logisticsOrder) return;
    setSavingLogistics(true);
    const nextStatus =
      ['placed', 'confirmed', 'accepted', 'packed'].includes(logisticsOrder.order_status) &&
      logisticsForm.tracking_id.trim()
        ? 'shipped'
        : logisticsOrder.order_status;

    const updated = await patchOrder(
      logisticsOrder.id,
      {
        ...logisticsForm,
        order_status: nextStatus
      },
      'Tracking details saved'
    );
    if (updated) {
      setLogisticsOrder(updated);
    }
    setSavingLogistics(false);
  };

  const handlePrintLabels = (targetOrders) => {
    const list = targetOrders.length ? targetOrders : filteredOrders;
    if (!list.length) return;
    setLabelPreviewOrders(list);
  };

  const handleAfterLabelsPrinted = async (printedOrders) => {
    const toAcceptIds = (printedOrders || [])
      .filter((o) => o.order_status === 'placed' || o.order_status === 'confirmed')
      .map((o) => o.id);
    if (!toAcceptIds.length) return;
    const res = await fetch('/api/admin/orders/bulk-status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ ids: toAcceptIds, order_status: 'accepted' })
    });
    if (res.ok) {
      showToast(
        `${toAcceptIds.length} order${toAcceptIds.length === 1 ? '' : 's'} accepted & moved to To Pack`
      );
      setSelectedIds([]);
      await onRefresh();
    }
  };

  const toggleAll = () => {
    if (selectedIds.length === filteredOrders.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredOrders.map((o) => o.id));
    }
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkMove = async (targetStatus, msg) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch('/api/admin/orders/bulk-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ ids: selectedIds, order_status: targetStatus })
      });
      if (res.ok) {
        showToast(`${selectedIds.length} order${selectedIds.length === 1 ? '' : 's'} ${msg}`);
        setSelectedIds([]);
        await onRefresh();
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const stageBulkMeta = {
    to_accept: {
      targetStatus: 'accepted',
      buttonLabel: `Accept Selected (${selectedIds.length})`,
      toastMsg: 'accepted & moved to To Pack'
    },
    to_pack: {
      targetStatus: 'packed',
      buttonLabel: `Mark Packed → To Dispatch (${selectedIds.length})`,
      toastMsg: 'marked packed & moved to To Dispatch'
    },
    to_dispatch: {
      targetStatus: 'shipped',
      buttonLabel: `Dispatch → In Transit (${selectedIds.length})`,
      toastMsg: 'dispatched & moved to In Transit'
    },
    in_transit: {
      targetStatus: 'delivered',
      buttonLabel: `Mark Delivered (${selectedIds.length})`,
      toastMsg: 'marked delivered & moved to Completed'
    }
  }[stageFilter];

  const kpiCards = [
    { key: 'to_accept', label: 'To Accept', count: stageCounts.to_accept },
    { key: 'to_pack', label: 'To Pack', count: stageCounts.to_pack },
    { key: 'to_dispatch', label: 'To Dispatch', count: stageCounts.to_dispatch },
    { key: 'in_transit', label: 'In Transit', count: stageCounts.in_transit },
    { key: 'on_hold', label: 'Pending Service', count: stageCounts.on_hold },
    { key: 'completed', label: 'Completed Orders', count: stageCounts.completed }
  ];

  const renderQuickAction = (order) => {
    if (order.order_status === 'placed' || order.order_status === 'confirmed') {
      return (
        <button
          type="button"
          onClick={() => patchOrder(order.id, { order_status: 'accepted' }, 'Order accepted')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          Accept order
        </button>
      );
    }
    if (order.order_status === 'accepted') {
      return (
        <button
          type="button"
          onClick={() => patchOrder(order.id, { order_status: 'packed' }, 'Marked as packed')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          Mark packed
        </button>
      );
    }
    if (order.order_status === 'packed') {
      return (
        <button
          type="button"
          onClick={() => openLogisticsModal(order)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
        >
          <Truck className="w-3.5 h-3.5" />
          Dispatch
        </button>
      );
    }
    if (['shipped', 'in_transit', 'out_for_delivery'].includes(order.order_status)) {
      return (
        <button
          type="button"
          onClick={() => patchOrder(order.id, { order_status: 'delivered' }, 'Marked delivered')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-semibold cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          Mark delivered
        </button>
      );
    }
    return null;
  };

  return (
    <div className="space-y-5">
      {/* 6 Stage KPI Filter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((card) => {
          const active = stageFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => selectStage(active ? 'all' : card.key)}
              className={`rounded-2xl border p-4 text-left transition-all cursor-pointer shadow-2xs ${
                active
                  ? 'border-[#E8412C] bg-[#E7EDE0]/60 ring-1 ring-[#E8412C]'
                  : 'border-[#D5DEC9] bg-white hover:border-[#E8412C]/50'
              }`}
            >
              <p className="text-2xl font-extrabold text-[#1E261B] tabular-nums">{card.count}</p>
              <p className="text-xs font-semibold text-[#53604E] mt-1">{card.label}</p>
            </button>
          );
        })}
      </div>

      {/* Filter Chips & Bulk A4 Labels */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: `All orders · ${orders.length}` },
            { key: 'awaiting_payment', label: `Awaiting payment · ${stageCounts.awaiting_payment}` },
            { key: 'cancelled', label: `Cancelled · ${stageCounts.cancelled}` }
          ].map((chip) => {
            const active = stageFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => selectStage(chip.key)}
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
          {stageBulkMeta && filteredOrders.length > 0 && (
            <>
              <button
                type="button"
                onClick={toggleAll}
                className="px-3.5 py-2 rounded-full border border-[#D5DEC9] bg-white hover:bg-[#F7F5EF] text-xs font-semibold text-[#1E261B] cursor-pointer"
              >
                {selectedIds.length === filteredOrders.length
                  ? 'Clear selection'
                  : `Select all (${filteredOrders.length})`}
              </button>
              <button
                type="button"
                disabled={selectedIds.length === 0 || bulkBusy}
                onClick={() =>
                  handleBulkMove(stageBulkMeta.targetStatus, stageBulkMeta.toastMsg)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1E261B] hover:bg-[#E8412C] text-xs font-semibold text-white disabled:opacity-35 transition-colors cursor-pointer shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                {stageBulkMeta.buttonLabel}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={filteredOrders.length === 0}
            onClick={() =>
              handlePrintLabels(
                selectedIds.length > 0
                  ? orders.filter((o) => selectedIds.includes(o.id))
                  : filteredOrders
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E8412C] bg-[#E8412C] text-xs font-semibold text-white hover:bg-[#C93320] disabled:opacity-40 cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            {selectedIds.length > 0
              ? `Download A4 Labels (${selectedIds.length})`
              : `Download All A4 Labels (${filteredOrders.length})`}
          </button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F7F5EF] border-b border-[#D5DEC9] text-xs font-bold text-[#53604E]">
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={filteredOrders.length > 0 && selectedIds.length === filteredOrders.length}
                    onChange={toggleAll}
                    aria-label="Select all orders"
                    className="accent-[#E8412C] rounded cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4">Order</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Items</th>
                <th className="py-3.5 px-4">Total</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA] text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-sm text-[#53604E]">
                    No orders in this stage.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F5EF]/55 align-top">
                    <td className="py-4 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(order.id)}
                        onChange={() => toggleOne(order.id)}
                        aria-label={`Select ${order.order_number}`}
                        className="accent-[#E8412C] rounded cursor-pointer mt-1"
                      />
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      <p className="font-mono font-bold text-[#1E261B] text-sm">
                        {order.order_number}
                      </p>
                      <p className="text-[11px] text-[#53604E] mt-0.5">
                        {new Date(order.created_at).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        })}
                      </p>
                      <span
                        className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#F7F5EF] border border-[#D5DEC9] text-[#53604E]'
                        }`}
                      >
                        {order.payment_status === 'paid' ? 'Prepaid' : 'Unpaid / COD'}
                      </span>
                      {order.payment_id && (
                        <p className="font-mono text-[10px] text-[#53604E] mt-1">
                          {order.payment_id}
                        </p>
                      )}
                      {order.upi_transaction_id && (
                        <p className="font-mono text-[10px] text-[#1E261B] mt-0.5">
                          UPI: {order.upi_transaction_id}
                        </p>
                      )}
                      {order.invoice_number && (
                        <a
                          href={`/invoice/${order.order_number}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-1 font-mono text-[10px] font-bold text-[#E8412C] underline"
                        >
                          {order.invoice_number} ↗
                        </a>
                      )}
                    </td>

                    <td className="py-4 px-4 min-w-[160px]">
                      <p className="font-bold text-[#1E261B] text-sm">{order.customer_name}</p>
                      <p className="text-[11px] text-[#53604E] mt-0.5">
                        {order.city}, {order.state} {order.pincode}
                      </p>
                      <p className="text-[11px] text-[#1E261B] mt-0.5 font-mono">{order.phone}</p>
                      {order.email && (
                        <p className="text-[11px] text-[#53604E] mt-0.5">{order.email}</p>
                      )}
                      {order.auto_created_account && order.customer_temp_password && (
                        <p className="text-[10px] font-bold text-[#E8412C] mt-1">
                          New Account · Temp PW ready for WhatsApp
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-4 min-w-[180px] max-w-[260px] text-[#1E261B] leading-relaxed">
                      {(order.items || []).map((it, idx) => (
                        <div key={idx}>
                          {it.name} ({it.variantLabel}) ×{it.qty}
                        </div>
                      ))}
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap font-bold text-[#1E261B] text-sm tabular-nums">
                      {formatINR(order.total)}
                    </td>

                    <td className="py-4 px-4 min-w-[180px] space-y-2">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeClass(
                          order.order_status
                        )}`}
                      >
                        {getOrderStatusLabel(order.order_status)}
                      </span>
                      {order.tracking_id && (
                        <p className="text-[11px] text-[#53604E] truncate max-w-[210px]">
                          {order.courier_name} · <strong className="text-[#1E261B]">{order.tracking_id}</strong>
                        </p>
                      )}
                      <div>
                        <select
                          value={order.order_status}
                          onChange={(e) =>
                            patchOrder(order.id, { order_status: e.target.value }, 'Status updated')
                          }
                          aria-label={`Set status for ${order.order_number}`}
                          className="bg-[#F7F5EF] border border-[#D5DEC9] rounded-full px-3 py-1 text-[11px] font-semibold text-[#1E261B] focus:outline-none focus:border-[#E8412C] cursor-pointer"
                        >
                          {ALL_ORDER_STATUSES.map((s) => (
                            <option key={s.key} value={s.key}>
                              Set: {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-1.5">
                        {renderQuickAction(order)}
                        <button
                          type="button"
                          onClick={() => handlePrintLabels([order])}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] hover:bg-[#E7EDE0] text-[#1E261B] text-[11px] font-semibold cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          Label
                        </button>
                        <button
                          type="button"
                          onClick={() => openLogisticsModal(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8412C]/40 bg-[#F7F5EF] hover:bg-[#E7EDE0] text-[#E8412C] text-[11px] font-semibold cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          {order.tracking_id ? 'Tracking & WhatsApp' : 'Add tracking'}
                        </button>
                        {order.order_status !== 'delivered' && order.order_status !== 'on_hold' && (
                          <button
                            type="button"
                            onClick={() =>
                              patchOrder(order.id, { order_status: 'on_hold' }, 'Order placed on hold')
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-[#53604E] hover:text-[#1E261B] pt-0.5 cursor-pointer"
                          >
                            <PauseCircle className="w-3 h-3" />
                            Put on hold
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* A4 Cut-Ready Labels Modal */}
      {labelPreviewOrders && (
        <LabelsPrintModal
          orders={labelPreviewOrders}
          settings={settings}
          onClose={() => setLabelPreviewOrders(null)}
          onPrinted={handleAfterLabelsPrinted}
        />
      )}

      {/* Logistics & WhatsApp Modal */}
      {logisticsOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E261B]/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl border border-[#D5DEC9] bg-[#FCFBF7] p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#D5DEC9]">
              <div>
                <h2 className="text-lg font-bold text-[#1E261B]">
                  Logistics · {logisticsOrder.order_number}
                </h2>
                <p className="text-xs text-[#53604E] mt-0.5">
                  {logisticsOrder.customer_name} · {logisticsOrder.phone} ·{' '}
                  {(logisticsOrder.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')} ·{' '}
                  {formatINR(logisticsOrder.total)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogisticsOrder(null)}
                className="p-1.5 rounded-full text-[#53604E] hover:text-[#1E261B] hover:bg-[#D5DEC9]/40 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLogistics} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                    Logistics partner
                  </label>
                  <select
                    value={logisticsForm.courier_name}
                    onChange={(e) =>
                      setLogisticsForm({ ...logisticsForm, courier_name: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                  >
                    {partnerOptions.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                    Tracking ID (from your logistic partner)
                  </label>
                  <input
                    value={logisticsForm.tracking_id}
                    onChange={(e) =>
                      setLogisticsForm({ ...logisticsForm, tracking_id: e.target.value })
                    }
                    placeholder="Consignment number (C/N)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#53604E] mb-1.5">
                  Partner tracking URL (optional)
                </label>
                <input
                  value={logisticsForm.tracking_url}
                  onChange={(e) =>
                    setLogisticsForm({ ...logisticsForm, tracking_url: e.target.value })
                  }
                  placeholder="Defaults to the courier website for your main partner"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5DEC9] bg-white text-sm text-[#1E261B] focus:outline-none focus:border-[#E8412C]"
                />
              </div>

              <button
                type="submit"
                disabled={savingLogistics}
                className="w-full py-3 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {savingLogistics
                  ? 'Saving...'
                  : 'Save tracking & generate WhatsApp message'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#D5DEC9] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E8412C]">
                  <MessageCircle className="w-4 h-4" />
                  Ready-to-send WhatsApp message
                </span>
                {logisticsOrder.whatsapp_sent_at && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                    Sent {logisticsOrder.whatsapp_sent_at}
                  </span>
                )}
              </div>

              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#1E261B] bg-white border border-[#D5DEC9] rounded-2xl p-4">
                {buildWhatsAppMessage(logisticsOrder, settings, logisticsForm)}
              </pre>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      buildWhatsAppMessage(logisticsOrder, settings, logisticsForm)
                    );
                    showToast('WhatsApp message copied');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#D5DEC9] bg-white hover:bg-[#F7F5EF] text-xs font-semibold text-[#1E261B] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy message
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const msg = buildWhatsAppMessage(logisticsOrder, settings, logisticsForm);
                    const digits = String(logisticsOrder.phone || '').replace(/\D/g, '');
                    const phone = digits.length === 10 ? `91${digits}` : digits;
                    window.open(
                      `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,
                      '_blank',
                      'noopener,noreferrer'
                    );
                    const stamp = new Date().toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit'
                    });
                    const updated = await patchOrder(
                      logisticsOrder.id,
                      { whatsapp_sent_at: stamp },
                      'Marked WhatsApp update sent'
                    );
                    if (updated) setLogisticsOrder(updated);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Open WhatsApp &amp; mark sent
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
