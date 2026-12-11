import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LogOut } from 'lucide-react';
import '../styles/erp.css';
import { BrandLogo } from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';
import { OrdersTab } from '../components/admin/OrdersTab';
import { OrderSheetTab } from '../components/admin/OrderSheetTab';
import { CustomersTab } from '../components/admin/CustomersTab';
import { WhatsAppUpdateTab } from '../components/admin/WhatsAppUpdateTab';
import { ProductsTab } from '../components/admin/ProductsTab';
import { BannersTab } from '../components/admin/BannersTab';
import { ReelsTab } from '../components/admin/ReelsTab';
import { PromosTab } from '../components/admin/PromosTab';
import { ErpDashboardView } from '../components/admin/erp/ErpDashboardView';
import { ErpStocksView } from '../components/admin/erp/ErpStocksView';
import { ErpPackScanView } from '../components/admin/erp/ErpPackScanView';
import { ErpInvoicesView } from '../components/admin/erp/ErpInvoicesView';
import { ErpAnalyticsView } from '../components/admin/erp/ErpAnalyticsView';
import { ErpMetaAdsView } from '../components/admin/erp/ErpMetaAdsView';
import { ErpLabelsView } from '../components/admin/erp/ErpLabelsView';
import { ErpLogsView } from '../components/admin/erp/ErpLogsView';
import { ErpTeamAuditView } from '../components/admin/erp/ErpTeamAuditView';
import { ErpBackupSettingsView } from '../components/admin/erp/ErpBackupSettingsView';
import {
  ErpPrintArea,
  ErpRestockModal,
  ErpSkuEditModal
} from '../components/admin/erp/ErpModals';

const VIEW_META = {
  dashboard: ['Dashboard', 'Website & marketplace inventory overview, alerts & sales pulse'],
  stocks: ['Remaining Stocks', 'Live Supabase SKU stock levels, low-stock alerts & quick restock'],
  scanner: ['Pack & Scan', 'Scan QR or Barcode with camera or scanner gun to auto-deduct stock'],
  invoices: ['Invoice Generator', 'Create website, offline & marketplace GST invoices with live sync'],
  sales: ['Sales Analytics', 'Website + Amazon/Flipkart/Meesho/Offline revenue & top fragrances'],
  meta_ads: ['Meta Ads Marketing', 'Live Facebook & Instagram ad spend, today spend, views, clicks & ROAS'],
  labels: ['QR & Barcode Labels', 'Generate & print scannable Code-128 & QR product labels'],
  logs: ['Stock Ledger', 'Complete Supabase audit trail of packs, website orders, sales & restocks'],
  orders: ['Website Orders & Logistics', 'Track live store orders, courier AWB & bulk dispatch status'],
  sheet: ['Order Sheet', 'Printable dispatch packing sheet for website orders'],
  customers: ['Customers', 'Customer accounts, login credentials & order history'],
  whatsapp: ['WhatsApp Update', 'One-click WhatsApp dispatch & status messages'],
  catalog: ['Website Catalog (Edit)', 'Edit storefront fragrances, photos, notes, 3D colors & variants'],
  banners: ['Home Banners', 'Edit rotating homepage hero banners'],
  reels: ['Reels & Collabs', 'Manage Instagram reels & video showcase'],
  promos: ['Promo & Gift Cards', 'Manage store discount codes and gift vouchers'],
  team_audit: ['Admin IDs & Audit Log', 'Create staff Admin IDs and track who updated stock, orders & invoices'],
  settings: ['Settings & Backup', 'Business GST profile, Razorpay, COD toggle & Supabase JSON backup']
};

const ERP_NAV_ITEMS = [
  { id: 'dashboard', icon: '◈', label: 'Dashboard' },
  { id: 'stocks', icon: '◫', label: 'Remaining Stocks', showBadge: true },
  { id: 'scanner', icon: '⌖', label: 'Pack & Scan', pill: 'Live' },
  { id: 'invoices', icon: '▤', label: 'Invoices' },
  { id: 'sales', icon: '◔', label: 'Sales Analytics' },
  { id: 'meta_ads', icon: '◎', label: 'Meta Ads' },
  { id: 'labels', icon: '▦', label: 'QR & Barcodes' },
  { id: 'logs', icon: '☰', label: 'Stock Ledger' }
];

const WEBSITE_NAV_ITEMS = [
  { id: 'orders', icon: '✦', label: 'Website Orders' },
  { id: 'sheet', icon: '☷', label: 'Order Sheet' },
  { id: 'customers', icon: '☺', label: 'Customers' },
  { id: 'whatsapp', icon: '✉', label: 'WhatsApp Update' },
  { id: 'catalog', icon: '❖', label: 'Fragrances (Catalog)' },
  { id: 'banners', icon: '▣', label: 'Home Banners' },
  { id: 'reels', icon: '▶', label: 'Reels & Collabs' },
  { id: 'promos', icon: '★', label: 'Promo & Gift Cards' },
  { id: 'team_audit', icon: '⚿', label: 'Admin IDs & Audit' },
  { id: 'settings', icon: '⚙', label: 'Settings & Backup' }
];

export function AdminPage() {
  const { refreshCatalog, showToast, settings: globalSettings } = useStore();
  const [token, setToken] = useState(() => sessionStorage.getItem('uf_admin_token') || '');
  const [adminIdInput, setAdminIdInput] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [currentAdmin, setCurrentAdmin] = useState(() => {
    try {
      const saved = sessionStorage.getItem('uf_admin_actor');
      return saved ? JSON.parse(saved) : { adminCode: 'OWNER', adminName: 'Store Owner', adminRole: 'owner' };
    } catch {
      return { adminCode: 'OWNER', adminName: 'Store Owner', adminRole: 'owner' };
    }
  });
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastLiveSyncAt, setLastLiveSyncAt] = useState(null);
  const syncInFlightRef = useRef(false);
  const prevOrderCountRef = useRef(null);

  const [erpTheme, setErpTheme] = useState(
    () => localStorage.getItem('uf_erp_theme') || 'sage-light'
  );
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalScanText, setGlobalScanText] = useState('');
  const [externalScanReq, setExternalScanReq] = useState(null);
  const [stockLevelPreset, setStockLevelPreset] = useState('all');

  // Legacy Website Admin State
  const [adminProducts, setAdminProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [banners, setBanners] = useState([]);
  const [reels, setReels] = useState([]);
  const [promos, setPromos] = useState([]);

  // ERP State (live from Supabase Postgres)
  const [skus, setSkus] = useState([]);
  const [erpInvoices, setErpInvoices] = useState([]);
  const [stockLogs, setStockLogs] = useState([]);
  const [websiteOrdersErp, setWebsiteOrdersErp] = useState([]);
  const [erpSettings, setErpSettings] = useState({
    bizName: 'Universal Fragrance',
    bizAddress: '',
    bizState: '',
    bizPhone: '',
    bizTaxId: '',
    currency: '₹',
    defaultTax: 18,
    nextInvoiceSeq: 1001
  });
  const [metaAdsConfig, setMetaAdsConfig] = useState({});
  const [metaAdsData, setMetaAdsData] = useState(null);
  const [metaPreset, setMetaPreset] = useState('last_7d');
  const [metaLoading, setMetaLoading] = useState(false);
  const [adminUsers, setAdminUsers] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Shared interactive state across ERP tabs
  const [packSession, setPackSession] = useState([]);
  const [packUndoStack, setPackUndoStack] = useState([]);
  const [draftInvoiceSeed, setDraftInvoiceSeed] = useState(null);
  const [selectedLabelIds, setSelectedLabelIds] = useState(() => new Set());
  const [restockTarget, setRestockTarget] = useState(null);
  const [skuEditTarget, setSkuEditTarget] = useState(null);
  const [printJob, setPrintJob] = useState(null);

  const changeTheme = (next) => {
    setErpTheme(next);
    localStorage.setItem('uf_erp_theme', next);
  };

  const loadMetaAds = useCallback(
    async (preset = 'last_7d', opts = {}) => {
      if (!token) return;
      if (!opts.silent) setMetaLoading(true);
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [cfgRes, insRes] = await Promise.all([
          fetch('/api/admin/meta-ads/config', { headers }),
          fetch(`/api/admin/meta-ads/insights?preset=${encodeURIComponent(preset)}`, { headers })
        ]);
        if (cfgRes.ok) setMetaAdsConfig(await cfgRes.json());
        if (insRes.ok) setMetaAdsData(await insRes.json());
      } catch (err) {
        console.error('Meta Ads load error', err);
      } finally {
        if (!opts.silent) setMetaLoading(false);
      }
    },
    [token]
  );

  const loadAdminData = useCallback(
    async ({ silent = false } = {}) => {
      if (!token || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [prodRes, ordRes, custRes, banRes, reelRes, promoRes, erpRes, usersRes] =
          await Promise.all([
            fetch('/api/admin/products', { headers }),
            fetch('/api/admin/orders', { headers }),
            fetch('/api/admin/customers', { headers }),
            fetch('/api/admin/banners', { headers }),
            fetch('/api/admin/reels', { headers }),
            fetch('/api/admin/promos', { headers }),
            fetch('/api/admin/erp/overview', { headers }),
            fetch('/api/admin/users', { headers })
          ]);

        if (prodRes.status === 401 || ordRes.status === 401 || erpRes.status === 401) {
          sessionStorage.removeItem('uf_admin_token');
          sessionStorage.removeItem('uf_admin_actor');
          setToken('');
          return;
        }

        const [pData, oData, cData, bData, rData, prData, erpData, uData] = await Promise.all([
          prodRes.json(),
          ordRes.json(),
          custRes.json(),
          banRes.json(),
          reelRes.json(),
          promoRes.json(),
          erpRes.json(),
          usersRes.ok ? usersRes.json() : Promise.resolve({})
        ]);

        const nextOrders = oData.orders || [];
        if (
          silent &&
          prevOrderCountRef.current !== null &&
          nextOrders.length > prevOrderCountRef.current
        ) {
          showToast(`New website order received! (${nextOrders[0]?.order_number || 'Updated live'})`);
        }
        prevOrderCountRef.current = nextOrders.length;

        setAdminProducts(pData.products || []);
        setOrders(nextOrders);
        setCustomers(cData.customers || []);
        setBanners(bData.banners || []);
        setReels(rData.reels || []);
        setPromos(prData.promos || []);

        setSkus(erpData.skus || []);
        setErpInvoices(erpData.invoices || []);
        setStockLogs(erpData.logs || []);
        setWebsiteOrdersErp(erpData.websiteOrders || []);
        if (erpData.erpSettings) setErpSettings(erpData.erpSettings);
        if (Array.isArray(uData.users)) setAdminUsers(uData.users);
        if (Array.isArray(uData.auditLogs)) setAuditLogs(uData.auditLogs);
        if (uData.currentAdmin) {
          setCurrentAdmin(uData.currentAdmin);
          sessionStorage.setItem('uf_admin_actor', JSON.stringify(uData.currentAdmin));
        }

        await loadMetaAds(metaPreset, { silent });
        setLastLiveSyncAt(new Date());
      } catch (err) {
        console.error('Admin/ERP load error', err);
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [token, metaPreset, loadMetaAds, showToast]
  );

  useEffect(() => {
    loadAdminData({ silent: false });
  }, [loadAdminData]);

  // 5-second automatic silent live refresh across Dashboard, Orders, Stock, Invoices & Meta Ads
  useEffect(() => {
    if (!token || !autoRefresh) return undefined;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      loadAdminData({ silent: true });
    }, 5000);
    return () => clearInterval(timer);
  }, [token, autoRefresh, loadAdminData]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadAdminData(), refreshCatalog()]);
  }, [loadAdminData, refreshCatalog]);

  const handleNavigate = (viewId, opts = {}) => {
    if (opts.level) setStockLevelPreset(opts.level);
    else if (viewId === 'stocks') setStockLevelPreset('all');
    setActiveView(viewId);
    setSidebarOpen(false);
  };

  const handleCreateInvoiceFromSession = (sessionItems) => {
    if (!sessionItems.length) return;
    const grouped = {};
    sessionItems.forEach((s) => {
      if (!grouped[s.variantId]) {
        grouped[s.variantId] = {
          productId: s.productId,
          variantId: s.variantId,
          sku: s.sku,
          name: `${s.name} (${s.size})`,
          qty: 0,
          price: Number(s.price || 0)
        };
      }
      grouped[s.variantId].qty += s.qty;
    });
    setDraftInvoiceSeed({
      channel: sessionItems[0].channel || 'Offline Store',
      orderRef: sessionItems[0].ref || '',
      items: Object.values(grouped),
      deductStock: false,
      linkedDispatchIds: sessionItems.map((s) => s.dispatchId).filter(Boolean)
    });
    setActiveView('invoices');
    showToast('Loaded packed items into Invoice (stock already deducted).');
  };

  const triggerPrintInvoice = (invoice) => {
    setPrintJob({ type: 'invoice', invoice });
    setTimeout(() => window.print(), 80);
  };

  const triggerPrintLabels = (items, mode) => {
    setPrintJob({ type: 'labels', items, mode });
    setTimeout(() => window.print(), 80);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: adminIdInput.trim(),
          pin: password
        })
      });
      const text = await res.text();
      let data = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        throw new Error('Admin API unavailable. Please check Supabase Edge Function.');
      }
      if (!res.ok) {
        setAuthError(data.error || 'Incorrect Admin ID or password.');
        return;
      }
      sessionStorage.setItem('uf_admin_token', data.token);
      if (data.admin) {
        sessionStorage.setItem('uf_admin_actor', JSON.stringify(data.admin));
        setCurrentAdmin(data.admin);
      }
      setToken(data.token);
      setPassword('');
    } catch (err) {
      setAuthError(err.message || 'Unable to reach admin server.');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('uf_admin_token');
    sessionStorage.removeItem('uf_admin_actor');
    prevOrderCountRef.current = null;
    setToken('');
  };

  if (!token) {
    return (
      <div className="erp-scope" data-erp-theme={erpTheme}>
        <main className="erp-page-bg flex items-center justify-center px-4 py-12" style={{ overflowY: 'auto' }}>
          <div className="erp-card" style={{ width: '100%', maxWidth: 420, padding: 30 }}>
            <div className="mb-5">
              <BrandLogo />
            </div>
            <p className="erp-hint" style={{ fontSize: 13 }}>
              Universal Fragrance ERP &amp; Store Admin — enter your Staff Admin ID (or leave blank for Owner) &amp; PIN.
            </p>

            <form onSubmit={handleLogin} className="mt-6 erp-view" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="erp-form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="admin-id-input">Admin ID (Optional for Owner)</label>
                <input
                  id="admin-id-input"
                  type="text"
                  value={adminIdInput}
                  onChange={(e) => setAdminIdInput(e.target.value.toUpperCase())}
                  placeholder="OWNER or Staff ID (e.g. RAVI)"
                  autoComplete="username"
                />
              </div>

              <div className="erp-form-group" style={{ marginBottom: 0 }}>
                <label htmlFor="admin-password">Admin Password / PIN</label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>

              {authError && (
                <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--danger)' }}>{authError}</p>
              )}

              <button type="submit" className="erp-btn erp-btn-primary" style={{ width: '100%', padding: '11px 16px' }}>
                Enter Unified ERP Command Center
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const [title, subtitle] = VIEW_META[activeView] || ['Universal Fragrance ERP', ''];
  const currency = erpSettings.currency || '₹';

  return (
    <div className="erp-scope" data-erp-theme={erpTheme}>
      <div className="erp-page-bg erp-no-print">
        <div className="erp-shell">
          {sidebarOpen && (
            <div
              className="erp-sidebar-backdrop"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
          )}
          {/* Sidebar */}
          <aside className={`erp-sidebar ${sidebarOpen ? 'open' : ''}`}>
            <div className="erp-brand">
              <div className="erp-brand-mark">UF</div>
              <div>
                <span className="erp-brand-name">Universal</span>
                <span className="erp-brand-sub">Fragrance ERP</span>
              </div>
              <button
                type="button"
                className="erp-icon-btn erp-mobile-close"
                style={{ marginLeft: 'auto', background: 'rgba(255,255,255,0.16)', color: '#fff' }}
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
              >
                ✕
              </button>
            </div>

            <nav className="erp-nav-list">
              <div className="erp-nav-section-label">Stock &amp; Marketplaces</div>
              {ERP_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`erp-nav-item ${activeView === item.id ? 'active' : ''}`}
                  onClick={() => handleNavigate(item.id)}
                >
                  <span className="erp-nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.showBadge && <span className="erp-nav-badge">{skus.length}</span>}
                  {item.pill && <span className="erp-nav-pill">{item.pill}</span>}
                </button>
              ))}

              <div className="erp-nav-section-label">Website Storefront</div>
              {WEBSITE_NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`erp-nav-item ${activeView === item.id ? 'active' : ''}`}
                  onClick={() => handleNavigate(item.id)}
                >
                  <span className="erp-nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.id === 'orders' && <span className="erp-nav-badge">{orders.length}</span>}
                  {item.id === 'customers' && <span className="erp-nav-badge">{customers.length}</span>}
                </button>
              ))}
            </nav>

            <div className="erp-sidebar-footer">
              <div
                className="erp-palette-mini"
                style={{ justifyContent: 'space-between', marginBottom: 6 }}
                title={`Signed in as ${currentAdmin.adminName} (${currentAdmin.adminRole})`}
              >
                <span style={{ fontWeight: 700 }}>ID: {currentAdmin.adminCode}</span>
                <span style={{ opacity: 0.85, textTransform: 'uppercase', fontSize: 9.5 }}>
                  {currentAdmin.adminRole}
                </span>
              </div>
              <div className="erp-palette-mini" title="Active Color Chart: Sage #9CAF88 · Off-White #F7F5EF · Tomato Red #E8412C">
                <span className="erp-palette-dot" style={{ background: '#9CAF88' }} />
                <span className="erp-palette-dot" style={{ background: '#F7F5EF' }} />
                <span className="erp-palette-dot" style={{ background: '#E8412C' }} />
                <span style={{ marginLeft: 4, opacity: 0.92 }}>Sage · Off-White · Red</span>
              </div>
              <div className="erp-theme-picker-label">Appearance</div>
              <div className="erp-theme-pills">
                <button
                  type="button"
                  className={`erp-theme-pill ${erpTheme === 'sage-light' ? 'active' : ''}`}
                  onClick={() => changeTheme('sage-light')}
                >
                  <span
                    className="erp-swatch"
                    style={{ background: 'linear-gradient(135deg,#F7F5EF 0%,#9CAF88 60%,#E8412C 100%)' }}
                  />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  className={`erp-theme-pill ${erpTheme === 'sage-dark' ? 'active' : ''}`}
                  onClick={() => changeTheme('sage-dark')}
                >
                  <span
                    className="erp-swatch"
                    style={{ background: 'linear-gradient(135deg,#141B13 0%,#2B3828 60%,#E8412C 100%)' }}
                  />
                  <span>Dark</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Workspace */}
          <div className="erp-main-wrap">
            <header className="erp-topbar">
              <div className="erp-topbar-left">
                <button
                  type="button"
                  className="erp-icon-btn erp-mobile-menu-btn"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open menu"
                >
                  ☰
                </button>
                <div>
                  <h1 className="erp-page-title">{title}</h1>
                  <p className="erp-page-subtitle">{subtitle}</p>
                </div>
              </div>

              <div className="erp-topbar-actions">
                <button
                  type="button"
                  className={`erp-live-pill ${autoRefresh ? '' : 'paused'}`}
                  onClick={() => setAutoRefresh((v) => !v)}
                  title={
                    lastLiveSyncAt
                      ? `Last live sync: ${lastLiveSyncAt.toLocaleTimeString('en-IN')} — click to ${autoRefresh ? 'pause' : 'resume'}`
                      : 'Click to toggle 5-second auto-refresh'
                  }
                >
                  <span className="erp-live-dot" />
                  <span>{autoRefresh ? 'Live 5s' : 'Paused'}</span>
                </button>
                <div className="erp-quick-scan-bar">
                  <span className="erp-scan-dot" />
                  <input
                    type="text"
                    value={globalScanText}
                    onChange={(e) => setGlobalScanText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = globalScanText.trim();
                        if (!val) return;
                        setGlobalScanText('');
                        setActiveView('scanner');
                        setExternalScanReq({ code: val, ts: Date.now() });
                      }
                    }}
                    placeholder="Quick scan barcode / SKU + Enter..."
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  className="erp-btn erp-btn-secondary"
                  onClick={() => handleNavigate('invoices')}
                >
                  + New Invoice
                </button>
                <button
                  type="button"
                  className="erp-btn erp-btn-primary"
                  onClick={() => handleNavigate('catalog')}
                >
                  + Add Perfume
                </button>
                <Link to="/" className="erp-btn erp-btn-secondary" title="View Live Storefront">
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Store</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="erp-btn erp-btn-secondary"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              </div>
            </header>

            <main className="erp-content-area">
              {activeView === 'dashboard' && (
                <ErpDashboardView
                  skus={skus}
                  invoices={erpInvoices}
                  websiteOrders={websiteOrdersErp}
                  metaAdsData={metaAdsData}
                  currency={currency}
                  onNavigate={handleNavigate}
                  onOpenRestock={(sku) => setRestockTarget(sku)}
                />
              )}

              {activeView === 'stocks' && (
                <ErpStocksView
                  key={stockLevelPreset}
                  skus={skus}
                  currency={currency}
                  initialLevelFilter={stockLevelPreset}
                  onOpenRestock={(sku) => setRestockTarget(sku)}
                  onOpenSkuEdit={(sku) => setSkuEditTarget(sku)}
                  onGoLabel={(variantId) => {
                    setSelectedLabelIds((prev) => new Set([...prev, variantId]));
                    handleNavigate('labels');
                  }}
                  showToast={showToast}
                />
              )}

              {activeView === 'scanner' && (
                <ErpPackScanView
                  skus={skus}
                  token={token}
                  packSession={packSession}
                  setPackSession={setPackSession}
                  packUndoStack={packUndoStack}
                  setPackUndoStack={setPackUndoStack}
                  externalScanRequest={externalScanReq}
                  onClearExternalScan={() => setExternalScanReq(null)}
                  onCreateInvoiceFromSession={handleCreateInvoiceFromSession}
                  onRefresh={handleRefreshAll}
                  showToast={showToast}
                />
              )}

              {activeView === 'invoices' && (
                <ErpInvoicesView
                  skus={skus}
                  invoices={erpInvoices}
                  websiteOrders={websiteOrdersErp}
                  erpSettings={erpSettings}
                  token={token}
                  draftSeed={draftInvoiceSeed}
                  onClearDraftSeed={() => setDraftInvoiceSeed(null)}
                  onPrintInvoice={triggerPrintInvoice}
                  onRefresh={handleRefreshAll}
                  showToast={showToast}
                />
              )}

              {activeView === 'sales' && (
                <ErpAnalyticsView
                  invoices={erpInvoices}
                  websiteOrders={websiteOrdersErp}
                  currency={currency}
                />
              )}

              {activeView === 'meta_ads' && (
                <ErpMetaAdsView
                  metaConfig={metaAdsConfig}
                  metaData={metaAdsData}
                  metaPreset={metaPreset}
                  metaLoading={metaLoading}
                  autoRefreshEnabled={autoRefresh}
                  websiteOrders={websiteOrdersErp}
                  currency={currency}
                  token={token}
                  onSelectPreset={(nextPreset) => {
                    setMetaPreset(nextPreset);
                    loadMetaAds(nextPreset);
                  }}
                  onRefreshMeta={loadMetaAds}
                  showToast={showToast}
                />
              )}

              {activeView === 'team_audit' && (
                <ErpTeamAuditView
                  adminUsers={adminUsers}
                  auditLogs={auditLogs}
                  currentAdmin={currentAdmin}
                  token={token}
                  onRefresh={handleRefreshAll}
                  showToast={showToast}
                />
              )}

              {activeView === 'labels' && (
                <ErpLabelsView
                  skus={skus}
                  currency={currency}
                  selectedIds={selectedLabelIds}
                  setSelectedIds={setSelectedLabelIds}
                  onPrintLabels={triggerPrintLabels}
                  showToast={showToast}
                />
              )}

              {activeView === 'logs' && <ErpLogsView logs={stockLogs} />}

              {activeView === 'settings' && (
                <ErpBackupSettingsView
                  erpSettings={erpSettings}
                  skus={skus}
                  invoices={erpInvoices}
                  logs={stockLogs}
                  globalSettings={globalSettings}
                  erpTheme={erpTheme}
                  onChangeTheme={changeTheme}
                  token={token}
                  onRefresh={handleRefreshAll}
                  showToast={showToast}
                />
              )}

              {/* Legacy Website Storefront Admin Tabs inside clean container */}
              {activeView === 'orders' && (
                <div className="erp-legacy-card">
                  <OrdersTab
                    orders={orders}
                    settings={globalSettings}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}

              {activeView === 'sheet' && (
                <div className="erp-legacy-card">
                  <OrderSheetTab orders={orders} showToast={showToast} />
                </div>
              )}

              {activeView === 'customers' && (
                <div className="erp-legacy-card">
                  <CustomersTab
                    customers={customers}
                    settings={globalSettings}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}

              {activeView === 'whatsapp' && (
                <div className="erp-legacy-card">
                  <WhatsAppUpdateTab orders={orders} settings={globalSettings} showToast={showToast} />
                </div>
              )}

              {activeView === 'catalog' && (
                <div className="erp-legacy-card">
                  <ProductsTab
                    products={adminProducts}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}

              {activeView === 'banners' && (
                <div className="erp-legacy-card">
                  <BannersTab
                    banners={banners}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}

              {activeView === 'reels' && (
                <div className="erp-legacy-card">
                  <ReelsTab
                    reels={reels}
                    products={adminProducts}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}

              {activeView === 'promos' && (
                <div className="erp-legacy-card">
                  <PromosTab
                    promos={promos}
                    token={token}
                    onRefresh={handleRefreshAll}
                    showToast={showToast}
                  />
                </div>
              )}
            </main>
          </div>
        </div>
      </div>

      <ErpRestockModal
        skuItem={restockTarget}
        token={token}
        onClose={() => setRestockTarget(null)}
        onSaved={handleRefreshAll}
        showToast={showToast}
      />

      <ErpSkuEditModal
        skuItem={skuEditTarget}
        token={token}
        onClose={() => setSkuEditTarget(null)}
        onSaved={handleRefreshAll}
        showToast={showToast}
      />

      <ErpPrintArea printJob={printJob} erpSettings={erpSettings} />
    </div>
  );
}
