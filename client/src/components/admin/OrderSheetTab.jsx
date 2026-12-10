import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Search } from 'lucide-react';
import { formatINR, getOrderStatusLabel } from '../../utils/format';

function csvEscape(val) {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function OrderSheetTab({ orders, showToast }) {
  const [statusGroup, setStatusGroup] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    let list = orders;
    if (statusGroup === 'in_transit') {
      list = list.filter((o) =>
        ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
      );
    } else if (statusGroup === 'completed') {
      list = list.filter((o) => o.order_status === 'delivered');
    } else if (statusGroup === 'transit_or_completed') {
      list = list.filter((o) =>
        ['shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(o.order_status)
      );
    } else if (statusGroup === 'pending') {
      list = list.filter((o) =>
        ['placed', 'confirmed', 'accepted', 'packed', 'on_hold'].includes(o.order_status)
      );
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (o) =>
          String(o.order_number || '').toLowerCase().includes(q) ||
          String(o.customer_name || '').toLowerCase().includes(q) ||
          String(o.phone || '').toLowerCase().includes(q) ||
          String(o.email || '').toLowerCase().includes(q) ||
          String(o.tracking_id || '').toLowerCase().includes(q) ||
          String(o.payment_id || '').toLowerCase().includes(q) ||
          String(o.gateway_order_id || '').toLowerCase().includes(q) ||
          String(o.city || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [orders, statusGroup, search]);

  const totalAmount = useMemo(
    () => filtered.reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [filtered]
  );

  const handleExportCsv = () => {
    if (!filtered.length) return;
    const headers = [
      'Order ID',
      'Date',
      'Customer Name',
      'Phone / WhatsApp',
      'Email',
      'Address',
      'City',
      'State',
      'PIN',
      'Items',
      'Total (INR)',
      'Payment Method',
      'Payment Status',
      'Payment / Transaction ID',
      'Razorpay Order ID',
      'Order Status',
      'Courier Partner',
      'Provided Tracking ID'
    ];

    const rows = filtered.map((o) => [
      o.order_number,
      new Date(o.created_at).toLocaleString('en-IN'),
      o.customer_name,
      o.phone,
      o.email || '',
      o.address,
      o.city,
      o.state,
      o.pincode,
      (o.items || []).map((i) => `${i.name} (${i.variantLabel}) x${i.qty}`).join(' | '),
      o.total,
      o.payment_method,
      o.payment_status,
      o.payment_id || '',
      o.gateway_order_id || '',
      getOrderStatusLabel(o.order_status),
      o.courier_name || '',
      o.tracking_id || ''
    ]);

    const csv = [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join(
      '\n'
    );
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `universal-fragrance-orders-${statusGroup}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} order${filtered.length === 1 ? '' : 's'} to CSV`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div>
          <p className="eyebrow mb-1 flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            MASTER ORDER &amp; DISPATCH SHEET
          </p>
          <h2 className="text-xl font-extrabold text-[#1E261B]">
            All Orders, Customer Contacts &amp; Provided Tracking IDs
          </h2>
          <p className="text-xs text-[#53604E] mt-0.5">
            Showing <strong>{filtered.length}</strong> order{filtered.length === 1 ? '' : 's'} · Total Value:{' '}
            <strong className="text-[#E8412C]">{formatINR(totalAmount)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#53604E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, ID..."
              className="pl-9 pr-4 py-2 rounded-full border border-[#D5DEC9] bg-[#F7F5EF] text-xs text-[#1E261B] placeholder:text-[#53604E] focus:outline-none focus:border-[#E8412C] w-60"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#E8412C] hover:bg-[#C93320] text-white text-xs font-bold disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel / CSV ({filtered.length})
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: `All Orders (${orders.length})` },
          {
            key: 'transit_or_completed',
            label: `In Transit + Completed (${
              orders.filter((o) =>
                ['shipped', 'in_transit', 'out_for_delivery', 'delivered'].includes(o.order_status)
              ).length
            })`
          },
          {
            key: 'in_transit',
            label: `In Transit (${
              orders.filter((o) =>
                ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
              ).length
            })`
          },
          {
            key: 'completed',
            label: `Completed / Delivered (${
              orders.filter((o) => o.order_status === 'delivered').length
            })`
          },
          {
            key: 'pending',
            label: `Preparing / Pending (${
              orders.filter((o) =>
                ['placed', 'confirmed', 'accepted', 'packed', 'on_hold'].includes(o.order_status)
              ).length
            })`
          }
        ].map((chip) => {
          const active = statusGroup === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setStatusGroup(chip.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1E261B] text-white border-[#1E261B]'
                  : 'bg-white text-[#1E261B] border-[#D5DEC9] hover:border-[#E8412C]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Spreadsheet-style Master Table */}
      <div className="rounded-3xl border border-[#D5DEC9] bg-white overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F7F5EF] border-b border-[#D5DEC9] text-[11px] font-bold uppercase tracking-wider text-[#53604E]">
                <th className="py-3.5 px-4 whitespace-nowrap">Order ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Customer Name</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Phone / WhatsApp</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Email Address</th>
                <th className="py-3.5 px-4 whitespace-nowrap">City &amp; PIN</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Items</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Amount</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Payment / Txn ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Courier &amp; Provided ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8DA]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center text-sm text-[#53604E]">
                    No matching orders found in this view.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-[#F7F5EF]/60 align-top">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#E8412C]">{o.order_number}</span>
                      <span className="block text-[10.5px] text-[#53604E] mt-0.5">
                        {new Date(o.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#1E261B] whitespace-nowrap">
                      {o.customer_name}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[#1E261B] whitespace-nowrap">
                      <a
                        href={`tel:${o.phone}`}
                        className="hover:text-[#E8412C] underline decoration-[#D5DEC9]"
                      >
                        {o.phone}
                      </a>
                    </td>
                    <td className="py-3.5 px-4 text-[#1E261B] whitespace-nowrap">
                      {o.email || <span className="text-[#53604E]">—</span>}
                    </td>
                    <td className="py-3.5 px-4 text-[#53604E] min-w-[160px]">
                      <span className="text-[#1E261B] font-medium">
                        {o.city}, {o.state}
                      </span>
                      <span className="block text-[11px]">
                        {o.address} · PIN {o.pincode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#1E261B] min-w-[180px]">
                      {(o.items || []).map((i, idx) => (
                        <div key={idx}>
                          {i.name} ({i.variantLabel}) ×{i.qty}
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-[#1E261B] tabular-nums">
                        {formatINR(o.total)}
                      </span>
                      <span className="block text-[10.5px] text-[#53604E]">
                        {o.payment_method} · {o.payment_status === 'paid' ? 'Prepaid' : 'Unpaid'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {o.payment_id ? (
                        <div>
                          <span className="font-mono font-bold text-[#1E261B] bg-[#F7F5EF] border border-[#D5DEC9] px-2 py-0.5 rounded-md inline-block">
                            {o.payment_id}
                          </span>
                          {o.gateway_order_id && (
                            <span className="block font-mono text-[10px] text-[#53604E] mt-0.5">
                              {o.gateway_order_id}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#53604E] italic">
                          {o.payment_method === 'COD' ? 'COD (Cash)' : '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          o.order_status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ['shipped', 'in_transit', 'out_for_delivery'].includes(o.order_status)
                            ? 'bg-amber-100 text-[#E8412C]'
                            : o.order_status === 'cancelled'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-[#F7F5EF] border border-[#D5DEC9] text-[#1E261B]'
                        }`}
                      >
                        {getOrderStatusLabel(o.order_status)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="text-[#53604E] block">
                        {o.courier_name || 'The Professional Couriers'}
                      </span>
                      {o.tracking_id ? (
                        <span className="font-mono font-bold text-[#1E261B] bg-[#F7F5EF] border border-[#D5DEC9] px-2 py-0.5 rounded-md inline-block mt-1">
                          {o.tracking_id}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#53604E] italic">Not assigned yet</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
