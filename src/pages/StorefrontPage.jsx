import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bike,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { api } from '../services/api';
import { formatMoney } from '../utils/format';
import { Navbar } from '../components/Navbar';
import { BrandEmblem } from '../components/FoodIllustration';
import { WelcomeSplash } from '../components/WelcomeSplash';
import { MenuCard } from '../components/MenuCard';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import { OrderSuccessModal } from '../components/OrderSuccessModal';
import { OrderTrackerModal } from '../components/OrderTrackerModal';

const LAST_CART_KEY = 'rotihub_last_order_items';

export function StorefrontPage() {
  const [storefront, setStorefront] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [cart, setCart] = useState({}); // { [itemId]: quantity }

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [orderResult, setOrderResult] = useState(null);

  const loadStorefront = useCallback(async () => {
    try {
      const data = await api.getStorefront();
      setStorefront(data);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message || 'Unable to load menu right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
    const timer = setInterval(loadStorefront, 60000);
    return () => clearInterval(timer);
  }, [loadStorefront]);

  const settings = storefront?.settings || {};
  const menuItems = storefront?.menuItems || [];
  const categories = storefront?.categories || [];

  const cartEntries = useMemo(() => {
    const entries = [];
    for (const item of menuItems) {
      const qty = cart[item.id] || 0;
      if (qty > 0 && item.isAvailable) {
        entries.push({ item, quantity: qty });
      }
    }
    return entries;
  }, [cart, menuItems]);

  const cartCount = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartEntries]
  );

  const cartSubtotal = useMemo(
    () => cartEntries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0),
    [cartEntries]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory === "Today's Specials" && !item.isDailySpecial) return false;
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== "Today's Specials" &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, searchTerm]);

  function handleAdd(item) {
    setCart((prev) => {
      const current = prev[item.id] || 0;
      if (item.dailyStock !== null && current >= item.dailyStock) return prev;
      return { ...prev, [item.id]: current + 1 };
    });
  }

  function handleRemove(item) {
    setCart((prev) => {
      const current = prev[item.id] || 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      return { ...prev, [item.id]: current - 1 };
    });
  }

  function handleClearCart() {
    setCart({});
  }

  function handleRepeatLastOrder() {
    try {
      const raw = localStorage.getItem(LAST_CART_KEY);
      if (!raw) return;
      const savedMap = JSON.parse(raw);
      const nextCart = {};
      for (const item of menuItems) {
        const wanted = Number(savedMap[item.id] || 0);
        if (wanted > 0 && item.isAvailable) {
          nextCart[item.id] = item.dailyStock !== null ? Math.min(wanted, item.dailyStock) : wanted;
        }
      }
      if (Object.keys(nextCart).length > 0) {
        setCart(nextCart);
        setIsCartOpen(true);
      }
    } catch {
      // Ignore storage error
    }
  }

  const hasSavedLastOrder = useMemo(() => {
    try {
      return Boolean(localStorage.getItem(LAST_CART_KEY));
    } catch {
      return false;
    }
  }, [orderResult]);

  function handleOrderCreated(result) {
    try {
      const snapshot = {};
      for (const entry of cartEntries) {
        snapshot[entry.item.id] = entry.quantity;
      }
      localStorage.setItem(LAST_CART_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore
    }

    setCart({});
    setIsCheckoutOpen(false);
    setIsCartOpen(false);
    setOrderResult(result);
    loadStorefront();

    if (result?.whatsappUrl) {
      window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  }

  const currency = settings.currencySymbol || '₹';

  return (
    <div>
      <WelcomeSplash settings={settings} />
      <Navbar
        settings={settings}
        onOpenTracker={() => setIsTrackerOpen(true)}
      />

      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-badge">
              <Utensils size={14} />
              <span>{settings.tagline || 'Fresh Homemade Roti & Curry'}</span>
            </div>

            <h1 className="hero-title">
              Hot Tawa <span>Roti &amp; Curry</span> Delivered Home
            </h1>

            <p className="hero-subtitle">
              {settings.dailyNotice ||
                'Freshly made daily rotis, paratas, and homemade curries prepared for regular families and students.'}
            </p>

            <div className="hero-highlights">
              <div className="highlight-chip">
                <Bike size={16} color="#FFD43B" />
                <span>
                  <strong>{settings.freeDeliveryText || 'Free Delivery'}</strong> • {settings.deliveryArea}
                </span>
              </div>
              <div className="highlight-chip">
                <ShoppingBag size={16} color="#FFD43B" />
                <span>
                  Min. Order <strong>{formatMoney(settings.minOrderAmount ?? 100, currency)}</strong>
                </span>
              </div>
              {settings.openingHours && (
                <div className="highlight-chip">
                  <Clock size={16} color="#FFD43B" />
                  <span>{settings.openingHours}</span>
                </div>
              )}
            </div>

            <div className="hero-cta-row">
              <a href="#daily-menu" className="btn btn-gold">
                Browse Today&apos;s Menu
              </a>
              {hasSavedLastOrder && (
                <button type="button" className="btn btn-outline" onClick={handleRepeatLastOrder}>
                  <RefreshCw size={15} />
                  Repeat Daily Order
                </button>
              )}
              {settings.displayPhone && (
                <a href={`tel:${settings.displayPhone}`} className="btn btn-outline">
                  <Phone size={15} />
                  Call {settings.displayPhone}
                </a>
              )}
            </div>
          </div>

          <div className="hero-card">
            <div className="hero-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <BrandEmblem size={42} />
                <div>
                  <h2 style={{ fontSize: '1.25rem', color: 'var(--brand-maroon)' }}>Easy 3-Step Home Order</h2>
                  <small style={{ color: 'var(--text-muted)' }}>Fast WhatsApp Confirmation &amp; GPS Delivery</small>
                </div>
              </div>
              <MapPin size={22} color="var(--brand-maroon)" />
            </div>
            <ol className="hero-step-list">
              <li>
                <span className="step-num">1</span>
                <div>
                  <strong>Pick Today&apos;s Fresh Items</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    Choose hot Roti, Parata, Dalma, Tadka, Chana Masala, or Paneer.
                  </div>
                </div>
              </li>
              <li>
                <span className="step-num">2</span>
                <div>
                  <strong>Share Address &amp; Live GPS Location</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    One-tap GPS pin helps our delivery boy reach your doorstep accurately.
                  </div>
                </div>
              </li>
              <li>
                <span className="step-num">3</span>
                <div>
                  <strong>Confirm via WhatsApp</strong>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    Your chosen order &amp; live location open directly in WhatsApp for instant owner confirmation.
                  </div>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {!settings.isShopOpen && !loading && (
        <div className="notice-bar" style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)' }}>
          <div className="container">
            Kitchen is currently closed for new orders ({settings.openingHours}). You can still browse today&apos;s menu.
          </div>
        </div>
      )}

      {/* Daily Menu Section */}
      <main id="daily-menu" className="container menu-section">
        <div className="menu-toolbar">
          <div className="category-tabs" role="tablist" aria-label="Menu Categories">
            {['All', "Today's Specials", ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                className={`tab-btn ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat === "Today's Specials" && <Sparkles size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />}
                {cat}
              </button>
            ))}
          </div>

          <div className="search-filters">
            <div className="input-icon-wrap">
              <Search size={16} />
              <input
                type="search"
                className="form-input"
                placeholder="Search roti, dalma, paneer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search menu items"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="menu-grid" aria-busy="true" aria-label="Loading today's menu">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="menu-card skeleton-card">
                <div className="skeleton-media skeleton-shimmer" />
                <div className="menu-card-body">
                  <div className="skeleton-line skeleton-shimmer" style={{ width: '65%', height: '18px' }} />
                  <div className="skeleton-line skeleton-shimmer" style={{ width: '90%', height: '13px', marginTop: '8px' }} />
                  <div className="skeleton-line skeleton-shimmer" style={{ width: '45%', height: '30px', marginTop: '14px' }} />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="alert alert-error">
            <span>{loadError}</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="panel-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
            <p style={{ margin: 0, fontWeight: 600 }}>No menu items matched your filter.</p>
          </div>
        ) : (
          <div className="menu-grid">
            {filteredItems.map((item) => (
              <MenuCard
                key={item.id}
                item={item}
                quantity={cart[item.id] || 0}
                currencySymbol={currency}
                shopOpen={Boolean(settings.isShopOpen)}
                onAdd={handleAdd}
                onRemove={handleRemove}
              />
            ))}
          </div>
        )}
      </main>

      {/* Sticky Floating Cart Button (Bottom Right) */}
      <button
        type="button"
        className={`floating-cart-btn ${cartCount > 0 ? 'has-items' : ''}`}
        onClick={() => setIsCartOpen(true)}
        aria-label={`Open cart with ${cartCount} items`}
      >
        <span className="floating-cart-icon">
          <ShoppingCart size={20} />
          <span className="floating-cart-badge">{cartCount}</span>
        </span>
        <span className="floating-cart-text">
          <strong>{cartCount > 0 ? formatMoney(cartSubtotal, currency) : 'Cart'}</strong>
          {cartCount > 0 && (
            <small>
              {cartSubtotal < Number(settings.minOrderAmount || 0)
                ? `Min ${formatMoney(settings.minOrderAmount, currency)}`
                : 'Checkout →'}
            </small>
          )}
        </span>
      </button>

      <footer className="footer">
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <BrandEmblem size={32} />
            <span>
              <strong>{settings.shopName}</strong> • {settings.deliveryArea} ({settings.freeDeliveryText})
            </span>
          </div>
          <div>
            Home Delivery Helpline: <strong>{settings.displayPhone}</strong>
          </div>
        </div>
      </footer>

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cartItems={cartEntries}
        settings={settings}
        onAdd={handleAdd}
        onRemove={handleRemove}
        onClear={handleClearCart}
        onCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cartItems={cartEntries}
        settings={settings}
        onOrderCreated={handleOrderCreated}
      />

      <OrderSuccessModal
        orderResult={orderResult}
        settings={settings}
        onClose={() => setOrderResult(null)}
      />

      <OrderTrackerModal
        isOpen={isTrackerOpen}
        onClose={() => setIsTrackerOpen(false)}
        currencySymbol={currency}
      />
    </div>
  );
}
