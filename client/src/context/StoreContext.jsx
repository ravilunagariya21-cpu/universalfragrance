import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';

const StoreContext = createContext(null);

const DEFAULT_SETTINGS = {
  box_price: 1999,
  box_size: 3,
  box_prices: { 2: 1399, 3: 1999, 4: 2599, 5: 3149, 6: 3699 },
  box_discounts: { 2: 10, 3: 15, 4: 20, 5: 25, 6: 30 },
  show_box_section: true,
  show_announcement_bar: true,
  announcement_text:
    '✨ Free Shipping above ₹1,999  •  🎁 Make Your Own 2–6 Scent Combo Box  •  🏷️ Use code WELCOME10 for 10% OFF on orders above ₹1,000  •  💧 Pure Attar in 6ml · 12ml · 15ml',
  free_shipping_threshold: 1999,
  shipping_fee: 79,
  whatsapp_number: '919429235407',
  whatsapp_display: '+91 94292 35407',
  store_url: 'http://localhost:3001',
  courier_partner: 'The Professional Couriers',
  courier_tracking_url: 'https://www.tpcglobe.com/',
  courier_partners_list: 'The Professional Couriers, Blue Dart, Delhivery, DTDC',
  contact_email: '',
  store_address: '',
  cod_enabled: true,
  store_tagline: 'Perfumes, attar, solid perfume and car fresheners — made to be remembered.'
};

export function StoreProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [banners, setBanners] = useState([]);
  const [reels, setReels] = useState([]);
  const [reelsMeta, setReelsMeta] = useState({
    instagram_live_connected: false,
    instagram_last_synced_at: ''
  });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [customerToken, setCustomerToken] = useState(() => {
    try {
      return localStorage.getItem('uf_customer_token_v1') || '';
    } catch {
      return '';
    }
  });
  const [customer, setCustomer] = useState(() => {
    try {
      const saved = localStorage.getItem('uf_customer_v1');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('uf_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem('uf_wishlist_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem('uf_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('uf_wishlist_v1', JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  const showToast = useCallback((message, subtext = '') => {
    const id = Date.now();
    setToast({ id, message, subtext });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const [prodRes, setRes, banRes, reelRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/settings'),
        fetch('/api/banners'),
        fetch('/api/reels')
      ]);
      if (prodRes.ok) {
        const data = await prodRes.json();
        setProducts(data.products || []);
      }
      if (setRes.ok) {
        const sData = await setRes.json();
        setSettings((prev) => ({ ...prev, ...sData }));
      }
      if (banRes.ok) {
        const bData = await banRes.json();
        setBanners(bData.banners || []);
      }
      if (reelRes.ok) {
        const rData = await reelRes.json();
        setReels(rData.reels || []);
        setReelsMeta({
          instagram_live_connected: Boolean(rData.instagram_live_connected),
          instagram_last_synced_at: rData.instagram_last_synced_at || ''
        });
      }
    } catch (err) {
      console.error('Failed to load catalog', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshLiveReels = useCallback(async () => {
    try {
      const res = await fetch('/api/reels');
      if (res.ok) {
        const rData = await res.json();
        setReels(rData.reels || []);
        setReelsMeta({
          instagram_live_connected: Boolean(rData.instagram_live_connected),
          instagram_last_synced_at: rData.instagram_last_synced_at || ''
        });
      }
    } catch {
      // ignore manual refresh error
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const pixelId = String(settings?.meta_pixel_id || '').trim();
    if (!pixelId || typeof window === 'undefined') return;
    if (window.location.pathname.startsWith('/admin')) return;
    if (window.fbq && window.__ufPixelLoaded === pixelId) return;

    if (!window.fbq) {
      const f = function (...args) {
        if (f.callMethod) f.callMethod(...args);
        else f.queue.push(args);
      };
      f.push = f;
      f.loaded = true;
      f.version = '2.0';
      f.queue = [];
      window.fbq = f;
      window._fbq = f;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    window.__ufPixelLoaded = pixelId;
    window.fbq('init', pixelId);
    window.fbq('track', 'PageView');
  }, [settings?.meta_pixel_id]);

  const setCustomerSession = useCallback((token, customerObj) => {
    setCustomerToken(token || '');
    setCustomer(customerObj || null);
    try {
      if (token && customerObj) {
        localStorage.setItem('uf_customer_token_v1', token);
        localStorage.setItem('uf_customer_v1', JSON.stringify(customerObj));
      } else {
        localStorage.removeItem('uf_customer_token_v1');
        localStorage.removeItem('uf_customer_v1');
      }
    } catch {
      // ignore
    }
  }, []);

  const logoutCustomer = useCallback(() => {
    setCustomerSession('', null);
    showToast('Signed out of your account');
  }, [setCustomerSession, showToast]);

  const refreshCustomer = useCallback(async () => {
    if (!customerToken) return null;
    try {
      const res = await fetch('/api/account/me', {
        headers: { Authorization: `Bearer ${customerToken}` }
      });
      if (res.status === 401) {
        setCustomerSession('', null);
        return null;
      }
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.customer);
        localStorage.setItem('uf_customer_v1', JSON.stringify(data.customer));
        return data;
      }
    } catch {
      // ignore network error
    }
    return null;
  }, [customerToken, setCustomerSession]);

  useEffect(() => {
    if (customerToken) {
      refreshCustomer();
    }
  }, [customerToken, refreshCustomer]);

  const addToCart = useCallback(
    (product, variant, qty = 1, openDrawer = false) => {
      if (!product || !variant) return;
      const key = `single_${variant.id}`;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], qty: next[idx].qty + qty };
          return next;
        }
        return [
          ...prev,
          {
            key,
            type: 'single',
            productId: product.id,
            variantId: variant.id,
            slug: product.slug,
            name: product.name,
            category: product.category,
            variantLabel: variant.label,
            price: variant.price,
            image_url: variant.image_url || product.image_url,
            qty
          }
        ];
      });
      showToast(`${product.name} (${variant.label}) added to your bag`);
      if (openDrawer) setIsCartOpen(true);
    },
    [showToast]
  );

  const addBoxToCart = useCallback(
    (boxItems, options = {}) => {
      const count = boxItems?.length || 0;
      if (count < 2 || count > 6) return;
      const boxDiscounts = settings.box_discounts || DEFAULT_SETTINGS.box_discounts;
      const discountPct = Number(options.discountPct ?? boxDiscounts[count] ?? 15);
      const itemsSum = boxItems.reduce((sum, b) => sum + (Number(b.individualPrice) || 0), 0);
      const discountAmount = Math.round((itemsSum * discountPct) / 100);
      const price = Math.max(0, options.boxPrice ?? itemsSum - discountAmount);
      const giftWrap = options.giftWrap || '';
      const boxNote = options.boxNote || '';
      const sig = boxItems.map((b) => b.variantId).sort().join('-');
      const key = `box_${count}_${sig}_${Date.now()}`;
      setCart((prev) => [
        ...prev,
        {
          key,
          type: 'box',
          name: `Make Your Own Box (${count} items) · ${boxItems.map((b) => b.name).join(' + ')}`,
          variantLabel: `${count} items · ${discountPct}% OFF${giftWrap ? ` · ${giftWrap}` : ''}`,
          giftWrap,
          boxNote,
          discountPct,
          itemsSum,
          price,
          image_url: boxItems[0]?.image_url || '/images/hero-box.jpg',
          boxItems,
          qty: 1
        }
      ]);
      showToast(
        `${count}-item Custom Box (${discountPct}% OFF) added`,
        `₹${Number(price).toLocaleString('en-IN')}`
      );
      setIsCartOpen(true);
    },
    [settings.box_discounts, showToast]
  );

  const updateCartQty = useCallback((key, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const removeFromCart = useCallback((key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedPromo(null);
  }, []);

  const toggleWishlist = useCallback(
    (product) => {
      setWishlist((prev) => {
        const exists = prev.includes(product.id);
        if (exists) {
          showToast(`Removed ${product.name} from saved scents`);
          return prev.filter((id) => id !== product.id);
        }
        showToast(`Saved ${product.name} to your wishlist`);
        return [...prev, product.id];
      });
    },
    [showToast]
  );

  const isWishlisted = useCallback((productId) => wishlist.includes(productId), [wishlist]);

  const toggleCompare = useCallback(
    (product) => {
      if (!product) return;
      setCompareIds((prev) => {
        if (prev.includes(product.id)) {
          return prev.filter((id) => id !== product.id);
        }
        if (prev.length >= 4) {
          showToast('Up to 4 scents can be compared at once');
          return prev;
        }
        showToast(`Added ${product.name} to Compare (${prev.length + 1})`);
        return [...prev, product.id];
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );

  // Re-evaluate applied promo whenever subtotal changes
  useEffect(() => {
    if (!appliedPromo || subtotal === 0) {
      if (subtotal === 0 && appliedPromo) setAppliedPromo(null);
      return;
    }
    let active = true;
    fetch('/api/promos/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: appliedPromo.code, subtotal })
    })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (res.ok) {
          setAppliedPromo({ ...data.promo, discount: data.discount });
        } else {
          setAppliedPromo(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const applyPromoCode = useCallback(
    async (code) => {
      const res = await fetch('/api/promos/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not apply code');
      }
      setAppliedPromo({ ...data.promo, discount: data.discount });
      showToast(`Code ${data.promo.code} applied`, `Saved ₹${data.discount.toLocaleString('en-IN')}`);
      return data;
    },
    [subtotal, showToast]
  );

  const removePromoCode = useCallback(() => {
    setAppliedPromo(null);
  }, []);

  const cartSummary = useMemo(() => {
    const count = cart.reduce((acc, item) => acc + item.qty, 0);
    const discount = appliedPromo?.discount || 0;
    const discountedSubtotal = Math.max(0, subtotal - discount);
    const shipping =
      subtotal === 0
        ? 0
        : discountedSubtotal >= settings.free_shipping_threshold
        ? 0
        : settings.shipping_fee;
    const total = discountedSubtotal + shipping;
    const freeShippingRemaining = Math.max(
      0,
      settings.free_shipping_threshold - discountedSubtotal
    );
    return { count, subtotal, discount, shipping, total, freeShippingRemaining };
  }, [cart, subtotal, appliedPromo, settings]);

  return (
    <StoreContext.Provider
      value={{
        products,
        banners,
        reels,
        reelsMeta,
        refreshLiveReels,
        settings,
        loading,
        refreshCatalog,
        cart,
        cartSummary,
        appliedPromo,
        applyPromoCode,
        removePromoCode,
        addToCart,
        addBoxToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        wishlist,
        toggleWishlist,
        isWishlisted,
        compareIds,
        toggleCompare,
        clearCompare,
        toast,
        showToast,
        customer,
        customerToken,
        setCustomerSession,
        logoutCustomer,
        refreshCustomer
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
