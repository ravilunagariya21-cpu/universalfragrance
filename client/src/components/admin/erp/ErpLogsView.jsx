import React, { useMemo, useState } from 'react';
import { formatIST } from '../../../utils/erpHelpers';

export function ErpLogsView({ logs = [] }) {
  const [filter, setFilter] = useState('all');

  const rows = useMemo(
    () => logs.filter((l) => filter === 'all' || l.movement_type === filter),
    [logs, filter]
  );

  return (
    <div className="erp-view">
      <div className="erp-card">
        <div className="erp-card-header">
          <h3>Stock Movement Ledger (Supabase Live Audit)</h3>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            style={{ maxWidth: 220 }}
          >
            <option value="all">All Movements</option>
            <option value="WEBSITE_ORDER">Website Order</option>
            <option value="PACK_SCAN">Pack &amp; Scan</option>
            <option value="INVOICE_SALE">Invoice Sale</option>
            <option value="RESTOCK">Restock / Purchase</option>
            <option value="ADJUSTMENT">Manual Adjustment</option>
          </select>
        </div>

        <div className="erp-table-responsive">
          <table className="erp-data-table">
            <thead>
              <tr>
                <th>Time (IST)</th>
                <th>Type</th>
                <th>Fragrance (SKU)</th>
                <th>Change</th>
                <th>New Stock</th>
                <th>Channel / Note</th>
                <th>Updated By</th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((l) => (
                  <tr key={l.id}>
                    <td className="erp-hint">{formatIST(l.created_at)}</td>
                    <td>
                      <span className="erp-badge erp-badge-accent">{l.movement_type}</span>
                    </td>
                    <td>
                      <strong>{l.name}</strong>{' '}
                      {l.size_label ? <span className="erp-hint">({l.size_label})</span> : null}{' '}
                      <span className="erp-mono erp-hint">[{l.sku}]</span>
                    </td>
                    <td>
                      <span
                        className={`erp-badge ${
                          l.delta < 0 ? 'erp-badge-warning' : 'erp-badge-success'
                        }`}
                      >
                        {l.delta > 0 ? `+${l.delta}` : l.delta}
                      </span>
                    </td>
                    <td>
                      <strong>{l.new_stock}</strong>
                    </td>
                    <td>{l.note || l.channel}</td>
                    <td>
                      {l.admin_code ? (
                        <span className="erp-badge erp-badge-accent" title={l.admin_name || l.admin_code}>
                          {l.admin_code}
                        </span>
                      ) : (
                        <span className="erp-hint">System</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7}>
                    <div className="erp-empty-state">
                      No stock movements recorded yet. Pack &amp; Scan, Restock, Invoices, or Website Orders will appear here automatically.
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
