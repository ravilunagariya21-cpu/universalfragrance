import React, { useEffect, useRef, useState } from 'react';
import { formatIST, playErpBeep } from '../../../utils/erpHelpers';

export function ErpPackScanView({
  skus = [],
  token,
  packSession,
  setPackSession,
  packUndoStack,
  setPackUndoStack,
  externalScanRequest,
  onClearExternalScan,
  onCreateInvoiceFromSession,
  onRefresh,
  showToast
}) {
  const [channel, setChannel] = useState('Amazon');
  const [orderRef, setOrderRef] = useState('');
  const [qtyPerScan, setQtyPerScan] = useState(1);
  const [scanInput, setScanInput] = useState('');
  const [manualSku, setManualSku] = useState('');
  const [manualQty, setManualQty] = useState(1);
  const [lastBanner, setLastBanner] = useState(null);
  const [autoSaveText, setAutoSaveText] = useState('Supabase Live Sync');
  const [busy, setBusy] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState(
    'Click "Start Camera" on mobile or laptop to scan product QR codes or barcodes live.'
  );
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const gunInputRef = useRef(null);
  const lastCamCodeRef = useRef('');
  const lastCamTimeRef = useRef(0);

  const processScan = async (rawCode, overrideQty = null, explicitVariantId = null) => {
    const code = String(rawCode || '').trim();
    if (!code && !explicitVariantId) return;
    const qty =
      overrideQty !== null
        ? Math.max(1, parseInt(String(overrideQty), 10) || 1)
        : Math.max(1, parseInt(String(qtyPerScan || '1'), 10) || 1);

    // Find existing dispatch ID in current session for same variant/channel/ref
    const existingItem = packSession.find(
      (item) =>
        (explicitVariantId ? item.variantId === explicitVariantId : item.sku.toLowerCase() === code.toLowerCase() || item.barcode.toLowerCase() === code.toLowerCase()) &&
        item.channel === channel &&
        (item.ref || '') === orderRef.trim()
    );

    setBusy(true);
    try {
      const res = await fetch('/api/admin/erp/pack-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          code,
          variantId: explicitVariantId,
          qty,
          channel,
          orderRef: orderRef.trim(),
          existingDispatchId: existingItem?.dispatchId || null
        })
      });
      const data = await res.json();
      if (!res.ok) {
        playErpBeep(false);
        setLastBanner({ error: true, text: data.error || 'Scan failed' });
        return;
      }

      const skuItem = data.skuItem;
      const nowIso = new Date().toISOString();
      const dispatchId = data.dispatchId;

      setPackSession((prev) => {
        const hit = prev.find(
          (x) =>
            x.variantId === skuItem.variantId &&
            x.channel === channel &&
            (x.ref || '') === orderRef.trim()
        );
        if (hit) {
          const updated = {
            ...hit,
            qty: hit.qty + qty,
            scannedAt: nowIso,
            dispatchId
          };
          return [updated, ...prev.filter((x) => x !== hit)];
        }
        return [
          {
            dispatchId,
            scannedAt: nowIso,
            productId: skuItem.productId,
            variantId: skuItem.variantId,
            sku: skuItem.sku,
            barcode: skuItem.barcode,
            name: skuItem.name,
            size: skuItem.size,
            price: skuItem.price,
            qty,
            channel,
            ref: orderRef.trim()
          },
          ...prev
        ];
      });

      setPackUndoStack((prev) => [
        {
          dispatchId,
          variantId: skuItem.variantId,
          name: `${skuItem.name} (${skuItem.size})`,
          qty
        },
        ...prev
      ]);

      playErpBeep(true);
      setAutoSaveText(`Synced • ${formatIST(nowIso)}`);
      setLastBanner({
        error: false,
        text: `Packed & Deducted (-${qty}): ${skuItem.name} (${skuItem.size} · ${skuItem.sku}) → Remaining stock: ${data.newStock}`
      });
      await onRefresh();
    } catch (err) {
      playErpBeep(false);
      setLastBanner({ error: true, text: err.message || 'Network error during scan' });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (externalScanRequest?.code) {
      const code = externalScanRequest.code;
      onClearExternalScan();
      processScan(code);
    }
  }, [externalScanRequest]);

  useEffect(() => {
    setTimeout(() => gunInputRef.current?.focus(), 80);
    return () => stopCamera();
  }, []);

  const stopCamera = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('Camera API unavailable here. Use localhost or HTTPS.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        if ('BarcodeDetector' in window) {
          const detector = new window.BarcodeDetector({
            formats: ['qr_code', 'code_128', 'ean_13', 'ean_8', 'code_39', 'upc_a']
          });
          setCameraStatus('Camera active! Point at any QR code or Code-128 barcode.');
          timerRef.current = setInterval(async () => {
            if (!streamRef.current || !videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0) {
                const val = codes[0].rawValue;
                const now = Date.now();
                if (val && (val !== lastCamCodeRef.current || now - lastCamTimeRef.current > 1800)) {
                  lastCamCodeRef.current = val;
                  lastCamTimeRef.current = now;
                  processScan(val);
                }
              }
            } catch {
              // ignore detection frame glitch
            }
          }, 300);
        } else {
          setCameraStatus('Camera active, but browser lacks BarcodeDetector. Use Chrome/Android or USB gun.');
        }
      }, 60);
    } catch (err) {
      setCameraStatus(`Camera error: ${err.message}`);
    }
  };

  const handleUndoLast = async () => {
    const act = packUndoStack[0];
    if (!act || busy) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/erp/pack-undo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(act)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Undo failed');

      setPackUndoStack((prev) => prev.slice(1));
      setPackSession((prev) =>
        prev
          .map((item) =>
            item.dispatchId === act.dispatchId ? { ...item, qty: item.qty - act.qty } : item
          )
          .filter((item) => item.qty > 0)
      );
      setLastBanner({
        error: false,
        text: `Undone (+${act.qty}): ${act.name} → Remaining stock: ${data.newStock}`
      });
      showToast(`Restored +${act.qty} to ${act.name}`);
      await onRefresh();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const totalItems = packSession.reduce((s, x) => s + x.qty, 0);

  return (
    <div className="erp-view">
      <div className="erp-scanner-layout">
        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Pack Order &amp; Auto-Deduct Stock</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="erp-hint">{autoSaveText}</span>
              <span className="erp-badge erp-badge-success">Scanner Gun Ready</span>
            </div>
          </div>

          <div className="erp-form-row">
            <div className="erp-form-group">
              <label>Order Channel</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="Offline Store">Offline Store / Counter</option>
                <option value="Amazon">Amazon Marketplace</option>
                <option value="Flipkart">Flipkart</option>
                <option value="Meesho">Meesho</option>
                <option value="Myntra">Myntra</option>
                <option value="Website (Live)">Website (Live)</option>
                <option value="WhatsApp / Direct">WhatsApp / Direct</option>
              </select>
            </div>
            <div className="erp-form-group">
              <label>Order / AWB Ref (Optional)</label>
              <input
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="e.g. AMZ-408-9921"
              />
            </div>
            <div className="erp-form-group" style={{ maxWidth: 110 }}>
              <label>Qty / Scan</label>
              <input
                type="number"
                min="1"
                value={qtyPerScan}
                onChange={(e) => setQtyPerScan(e.target.value)}
              />
            </div>
          </div>

          <div className="erp-scan-gun-box">
            <label htmlFor="erpScannerGunInput">USB / Bluetooth Scanner Gun Input (Auto-focused)</label>
            <div className="erp-scan-input-wrap">
              <input
                id="erpScannerGunInput"
                ref={gunInputRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const v = scanInput.trim();
                    if (!v || busy) return;
                    setScanInput('');
                    processScan(v);
                  }
                }}
                placeholder="Scan barcode/QR or type SKU (e.g. UF-PER-SER-50) & press Enter..."
                autoComplete="off"
              />
              <button
                type="button"
                disabled={busy}
                className="erp-btn erp-btn-primary"
                onClick={() => {
                  const v = scanInput.trim();
                  if (!v) return;
                  setScanInput('');
                  processScan(v);
                  gunInputRef.current?.focus();
                }}
              >
                Deduct
              </button>
            </div>
            <p className="erp-hint">
              Tip: Scanner guns type the code and send Enter automatically. Deducts live Supabase stock!
            </p>
          </div>

          <div className="erp-manual-pack-box">
            <label>Manual Fragrance Add (If no barcode / damaged label)</label>
            <div className="erp-scan-input-wrap">
              <select value={manualSku} onChange={(e) => setManualSku(e.target.value)}>
                <option value="">-- Select fragrance SKU to pack --</option>
                {skus.map((p) => (
                  <option key={p.variantId} value={p.variantId}>
                    {p.name} ({p.size}) • {p.sku} [Stock: {p.stock}]
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                value={manualQty}
                onChange={(e) => setManualQty(e.target.value)}
                style={{ maxWidth: 78 }}
                title="Quantity"
              />
              <button
                type="button"
                disabled={busy}
                className="erp-btn erp-btn-secondary"
                onClick={() => {
                  if (!manualSku) {
                    showToast('Please select a fragrance first.');
                    return;
                  }
                  processScan('', manualQty, Number(manualSku));
                  setManualQty(1);
                }}
              >
                + Pack &amp; Deduct
              </button>
            </div>
          </div>

          <div className="erp-camera-box">
            <div className="erp-camera-header">
              <span>Mobile / Webcam QR &amp; Barcode Scanner</span>
              <div className="erp-btn-group">
                {!cameraActive ? (
                  <button type="button" className="erp-btn erp-btn-secondary erp-btn-sm" onClick={startCamera}>
                    Start Camera
                  </button>
                ) : (
                  <button type="button" className="erp-btn erp-btn-ghost erp-btn-sm" onClick={stopCamera}>
                    Stop Camera
                  </button>
                )}
              </div>
            </div>
            {cameraActive && (
              <div className="erp-camera-viewport">
                <video ref={videoRef} playsInline muted />
                <div className="erp-scan-reticle" />
              </div>
            )}
            <p className="erp-hint">{cameraStatus}</p>
          </div>

          {lastBanner && (
            <div className={`erp-last-scan-banner ${lastBanner.error ? 'error' : ''}`}>
              {lastBanner.text}
            </div>
          )}
        </div>

        <div className="erp-card">
          <div className="erp-card-header">
            <h3>Current Pack Session ({totalItems})</h3>
            <div className="erp-btn-group">
              <button
                type="button"
                className="erp-btn erp-btn-ghost erp-btn-sm"
                disabled={!packUndoStack.length || busy}
                onClick={handleUndoLast}
              >
                Undo Last
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-secondary erp-btn-sm"
                disabled={!packSession.length}
                onClick={() => onCreateInvoiceFromSession(packSession)}
              >
                Create Invoice
              </button>
              <button
                type="button"
                className="erp-btn erp-btn-ghost erp-btn-sm"
                onClick={() => {
                  setPackSession([]);
                  setLastBanner(null);
                }}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="erp-session-list">
            {packSession.length ? (
              packSession.map((item) => (
                <div key={`${item.dispatchId}-${item.variantId}`} className="erp-session-item">
                  <div>
                    <strong>
                      {item.name} ({item.size})
                    </strong>{' '}
                    <span className="erp-mono erp-hint">({item.sku})</span>
                    <div className="erp-hint">
                      {item.channel} {item.ref ? `• ${item.ref}` : ''} • {formatIST(item.scannedAt)}
                    </div>
                  </div>
                  <span className="erp-badge erp-badge-accent">-{item.qty}</span>
                </div>
              ))
            ) : (
              <div className="erp-empty-state">
                Scan a perfume barcode or QR code to start packing an order. Stock updates live in Supabase.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
