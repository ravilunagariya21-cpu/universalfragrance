import React, { useMemo, useState } from 'react';
import { formatErpMoney } from '../../../utils/erpHelpers';

const CAT_LABELS = {
  perfume: 'Perfumes',
  attar: 'Attar',
  solid_perfume: 'Solid Perfume',
  car_freshener: 'Car Freshener'
};

export function ErpStocksView({
  skus = [],
  currency = '₹',
  initialLevelFilter = 'all',
  onOpenRestock,
  onOpenSkuEdit,
  onGoLabel,
  showToast
}) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState(initialLevelFilter);

  const summary = useMemo(() => {
    const totalUnits = skus.reduce((s, p) => s + Number(p.stock || 0), 0);
    const inStock = skus.filter((p) => p.stock > p.lowThreshold).length;
    const lowStock = skus.filter((p) => p.stock > 0 && p.stock <= p.lowThreshold).length;
    const outStock = skus.filter((p) => p.stock === 0).length;
    return { totalUnits, inStock, lowStock, outStock };
  }, [skus]);

  const categories = useMemo(
    () => [...new Set(skus.map((p) => p.category).filter(Boolean))],
    [skus]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skus.filter((p) => {
      if (q && !`${p.name} ${p.sku} ${p.barcode} ${p.size} ${p.category} ${p.notes}`.toLowerCase().includes(q)) {
        return false;
      }
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (levelFilter === 'out' && p.stock !== 0) return false;
      if (levelFilter === 'low' && !(p.stock > 0 && p.stock <= p.lowThreshold)) return false;
      if (levelFilter === 'in' && p.stock <= p.lowThreshold) return false;
      return true;
    });
  }, [skus, search, catFilter, levelFilter]);

  const exportCsv = () => {
    const headers = ['SKU', 'Barcode', 'Name', 'Category', 'Size', 'Cost', 'Price', 'Stock', 'LowThreshold', 'Batch', 'Notes'];
    const lines = [
      headers.join(','),
      ...skus.map((p) =>
        [p.sku, p.barcode, p.name, p.category, p.size, p.cost, p.price, p.stock, p.lowThreshold, p.batch, p.notes]
          .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'universal-fragrance-inventory.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Exported inventory CSV');
  };

  return (
    <div className="erp-view">
      <div className="erp-stock-summary-strip">
        <div className="erp-stock-stat-pill">
          <span>Total Remaining Units</span>
          <strong>{summary.totalUnits.toLocaleString('en-IN')}</strong>
        </div>
        <div className="erp-stock-stat-pill">
          <span>Healthy In-Stock SKUs</span>
          <strong style={{ color: 'var(--success)' }}>{summary.inStock}</strong>
        </div>
        <div className="erp-stock-stat-pill">
          <span>Low Stock SKUs</span>
          <strong style={{ color: 'var(--warning)' }}>{summary.lowStock}</strong>
        </div>
        <div className="erp-stock-stat-pill">
          <span>Out of Stock SKUs</span>
          <strong style={{ color: 'var(--danger)' }}>{summary.outStock}</strong>
        </div>
      </div>

      <div className="erp-toolbar erp-card">
        <div className="erp-toolbar-row">
          <input
            type="search"
            className="erp-input-grow"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search remaining stock by fragrance name, SKU, or barcode..."
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {CAT_LABELS[c] || c}
              </option>
            ))}
          </select>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="all">All Stock Levels</option>
            <option value="in">Healthy In-Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
          <button type="button" className="erp-btn erp-btn-secondary" onClick={exportCsv}>
            Export CSV
          </button>
        </div>
      </div>

      <div className="erp-product-box-grid">
        {filtered.length ? (
          filtered.map((p) => {
            const stockBadge =
              p.stock === 0 ? (
                <span className="erp-badge erp-badge-danger">Out (0)</span>
              ) : p.stock <= p.lowThreshold ? (
                <span className="erp-badge erp-badge-warning">Low ({p.stock})</span>
              ) : (
                <span className="erp-badge erp-badge-success">{p.stock} left</span>
              );

            return (
              <div key={p.variantId} className="erp-product-box">
                <div>
                  <div className="erp-product-box-top">
                    <span className="erp-mono erp-hint">
                      <strong>{p.sku}</strong> • {p.barcode}
                    </span>
                    {stockBadge}
                  </div>
                  <div className="erp-product-box-title" style={{ marginTop: 8 }}>
                    {p.name}
                  </div>
                  <div className="erp-hint" style={{ marginTop: 3 }}>
                    {p.notes || p.formatLabel || 'Universal Fragrance'} • Batch {p.batch || 'UF-26A'}
                  </div>
                  <div className="erp-product-box-meta" style={{ marginTop: 10 }}>
                    <span className="erp-badge erp-badge-accent">{CAT_LABELS[p.category] || p.category}</span>
                    <span className="erp-badge">{p.size}</span>
                    <span className="erp-badge">{formatErpMoney(p.price, currency)}</span>
                  </div>
                </div>
                <div className="erp-product-box-footer">
                  <button
                    type="button"
                    className="erp-btn erp-btn-ghost erp-btn-sm"
                    onClick={() => onOpenSkuEdit(p)}
                  >
                    Edit SKU
                  </button>
                  <div className="erp-btn-group">
                    <button
                      type="button"
                      className="erp-btn erp-btn-ghost erp-btn-sm"
                      onClick={() => onGoLabel(p.variantId)}
                    >
                      QR/Bar
                    </button>
                    <button
                      type="button"
                      className="erp-btn erp-btn-secondary erp-btn-sm"
                      onClick={() => onOpenRestock(p)}
                    >
                      ± Restock
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="erp-card erp-empty-state" style={{ gridColumn: '1 / -1' }}>
            No SKUs match your stock filters.
          </div>
        )}
      </div>
    </div>
  );
}
