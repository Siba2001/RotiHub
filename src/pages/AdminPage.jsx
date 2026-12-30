import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  User,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import {
  buildCustomerWhatsAppLink,
  formatMoney,
  formatOrderStatus,
  getLocalDateKey,
  getTodayAndYesterdayKeys,
} from '../utils/format';
import { Navbar } from '../components/Navbar';
import { BrandEmblem } from '../components/FoodIllustration';
import { AdminOrderCard } from '../components/AdminOrderCard';

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

const ILLUSTRATION_OPTIONS = [
  { value: 'roti', label: 'Roti' },
  { value: 'parata', label: 'Parata' },
  { value: 'alu-parata', label: 'Alu Parata' },
  { value: 'dalma', label: 'Dalma' },
  { value: 'tadka', label: 'Tadka' },
  { value: 'chana-masala', label: 'Chana Masala' },
  { value: 'paneer', label: 'Paneer' },
  { value: 'combo', label: 'Meal Combo' },
];

const EMPTY_ITEM_FORM = {
  name: '',
  category: 'Curries',
  description: '',
  price: '',
  unit: 'bowl',
  illustrationKey: 'dalma',
  imageUrl: '',
  isAvailable: true,
  isDailySpecial: false,
  dailyStock: '',
};

export function AdminPage() {
  const [authState, setAuthState] = useState({
    loading: true,
    configured: true,
    authenticated: false,
    user: null,
  });
  const [publicSettings, setPublicSettings] = useState({ shopName: 'Roti Hub', isShopOpen: true, currencySymbol: '₹' });

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard tabs
  const [activeTab, setActiveTab] = useState('pending_orders');
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Orders state
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    todayOrders: 0,
    pendingOrders: 0,
    activeOrders: 0,
    todayRevenue: 0,
    todayDeliveries: 0,
    yesterdayDeliveries: 0,
    yesterdayDeliveredRevenue: 0,
  });
  const [orderSearch, setOrderSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('all');
  const [deliveryDateFilter, setDeliveryDateFilter] = useState('all');

  // Menu state
  const [menuItems, setMenuItems] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM_FORM);
  const [showItemForm, setShowItemForm] = useState(false);

  // Customers state
  const [customers, setCustomers] = useState([]);

  // Settings state
  const [settingsForm, setSettingsForm] = useState(null);

  const checkAuth = useCallback(async () => {
    try {
      const [auth, storefront] = await Promise.all([api.getAdminAuthStatus(), api.getStorefront()]);
      setPublicSettings(storefront.settings);
      setAuthState({ loading: false, ...auth });
    } catch {
      setAuthState({ loading: false, configured: false, authenticated: false, user: null });
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const loadOrders = useCallback(async () => {
    const data = await api.getAdminOrders({ status: 'all', search: orderSearch });
    setOrders(data.orders);
    setStats(data.stats);
  }, [orderSearch]);

  const loadAllAdminData = useCallback(async () => {
    try {
      const data = await api.getAdminDashboard({ status: 'all', search: orderSearch });
      setOrders(data.orders);
      setStats(data.stats);
      setMenuItems(data.menuItems);
      setCustomers(data.customers);
      setSettingsForm(data.settings);
      setPublicSettings(data.settings);
    } catch (err) {
      if (err.status === 401) {
        setAuthState((prev) => ({ ...prev, authenticated: false, user: null }));
      } else {
        setErrorMsg(err.message);
      }
    }
  }, [orderSearch]);

  useEffect(() => {
    if (!authState.authenticated) return;
    loadAllAdminData();
    const timer = setInterval(() => {
      loadOrders().catch(() => {});
    }, 20000);
    return () => clearInterval(timer);
  }, [authState.authenticated, loadAllAdminData, loadOrders]);

  function notifySuccess(msg) {
    setErrorMsg('');
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(''), 3500);
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const result = await api.loginAdmin({ username: username.trim(), password });
      setAuthState({ loading: false, configured: true, authenticated: true, user: result.user });
      setPassword('');
    } catch (err) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleConfirmLogout() {
    setLoggingOut(true);
    try {
      await api.logoutAdmin();
      setShowLogoutConfirm(false);
      setAuthState((prev) => ({ ...prev, loading: false, authenticated: false, user: null }));
    } catch (err) {
      setShowLogoutConfirm(false);
      setErrorMsg(err.message || 'Could not sign out.');
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleOrderStatusChange(orderId, status) {
    try {
      await api.updateOrderStatus(orderId, status);
      await loadOrders();
      notifySuccess(`Order #${orderId} updated to "${formatOrderStatus(status)}".`);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  function startAddNewItem() {
    setEditingId(null);
    setItemForm(EMPTY_ITEM_FORM);
    setShowItemForm(true);
  }

  function startEditItem(item) {
    setEditingId(item.id);
    setItemForm({
      name: item.name,
      category: item.category,
      description: item.description || '',
      price: String(item.price),
      unit: item.unit || 'plate',
      illustrationKey: item.illustrationKey || 'roti',
      imageUrl: item.imageUrl || '',
      isAvailable: item.isAvailable,
      isDailySpecial: item.isDailySpecial,
      dailyStock: item.dailyStock === null ? '' : String(item.dailyStock),
    });
    setShowItemForm(true);
  }

  async function handleSaveMenuItem(e) {
    e.preventDefault();
    setErrorMsg('');
    try {
      const payload = {
        name: itemForm.name.trim(),
        category: itemForm.category.trim(),
        description: itemForm.description.trim(),
        price: Number(itemForm.price),
        unit: itemForm.unit.trim() || 'plate',
        illustrationKey: itemForm.illustrationKey,
        imageUrl: itemForm.imageUrl.trim(),
        isAvailable: Boolean(itemForm.isAvailable),
        isDailySpecial: Boolean(itemForm.isDailySpecial),
        dailyStock: itemForm.dailyStock === '' ? null : Number.parseInt(itemForm.dailyStock, 10),
      };

      if (editingId) {
        await api.updateMenuItem(editingId, payload);
        notifySuccess(`Updated "${payload.name}".`);
      } else {
        await api.createMenuItem(payload);
        notifySuccess(`Added "${payload.name}" to today's menu.`);
      }
      setShowItemForm(false);
      setEditingId(null);
      const menuData = await api.getAdminMenu();
      setMenuItems(menuData.menuItems);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleToggleAvailability(item) {
    try {
      await api.updateMenuItem(item.id, { isAvailable: !item.isAvailable });
      const menuData = await api.getAdminMenu();
      setMenuItems(menuData.menuItems);
      notifySuccess(`"${item.name}" marked ${!item.isAvailable ? 'Available' : 'Unavailable'} for today.`);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleToggleSpecial(item) {
    try {
      await api.updateMenuItem(item.id, { isDailySpecial: !item.isDailySpecial });
      const menuData = await api.getAdminMenu();
      setMenuItems(menuData.menuItems);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleDeleteItem(item) {
    if (!window.confirm(`Delete "${item.name}" from the menu?`)) return;
    try {
      await api.deleteMenuItem(item.id);
      const menuData = await api.getAdminMenu();
      setMenuItems(menuData.menuItems);
      notifySuccess(`Removed "${item.name}".`);
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    setErrorMsg('');
    try {
      const updated = await api.updateSettings({
        ...settingsForm,
        minOrderAmount: Number(settingsForm.minOrderAmount),
        deliveryFee: Number(settingsForm.deliveryFee),
        isShopOpen: Boolean(settingsForm.isShopOpen),
      });
      setSettingsForm(updated.settings);
      setPublicSettings(updated.settings);
      notifySuccess('Shop settings saved and live on customer website.');
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleDownloadBackup() {
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rotihub-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notifySuccess('Turso database backup JSON downloaded.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not export backup.');
    }
  }

  const currency = settingsForm?.currencySymbol || publicSettings?.currencySymbol || '₹';

  // Separate order lists for Pending Orders vs Delivery sections
  const newPendingOrders = orders.filter((o) => o.status === 'pending');
  const preparingOrders = orders.filter((o) => o.status === 'confirmed' || o.status === 'preparing');
  const pendingSectionCount = newPendingOrders.length + preparingOrders.length;

  const { todayKey, yesterdayKey } = getTodayAndYesterdayKeys();

  function matchesDeliveryDate(order) {
    if (deliveryDateFilter === 'all') return true;
    const key = getLocalDateKey(order.updatedAt || order.createdAt);
    return deliveryDateFilter === 'today' ? key === todayKey : key === yesterdayKey;
  }

  const outForDeliveryOrders = orders.filter(
    (o) => o.status === 'out_for_delivery' && matchesDeliveryDate(o)
  );
  const completedDeliveryOrders = orders.filter(
    (o) => (o.status === 'delivered' || o.status === 'cancelled') && matchesDeliveryDate(o)
  );
  const deliverySectionCount = outForDeliveryOrders.length + completedDeliveryOrders.length;

  return (
    <div>
      <Navbar settings={publicSettings} />

      <main className="container admin-shell">
        {authState.loading ? (
          <div className="admin-auth-shell">
            <div className="panel-card admin-loading-card">
              <div className="admin-spinner" aria-hidden="true" />
              <span>Loading Admin Portal...</span>
            </div>
          </div>
        ) : !authState.authenticated ? (
          <div className="admin-auth-shell">
            <div className="admin-auth-card">
              {/* Brand Showcase Side */}
              <div className="admin-auth-brand">
                <div className="admin-auth-brand-top">
                  <div className="admin-auth-badge">
                    <ShieldCheck size={14} />
                    <span>Protected Owner Portal</span>
                  </div>

                  <div className="admin-auth-logo-row">
                    <BrandEmblem size={58} />
                    <div>
                      <h2>{publicSettings?.shopName || 'Roti Hub'}</h2>
                      <p>Kitchen &amp; Delivery Control</p>
                    </div>
                  </div>

                  <p className="admin-auth-lead">
                    Manage today&apos;s fresh roti &amp; curry orders, delivery routes, and daily
                    menu availability from one place.
                  </p>
                </div>

                <ul className="admin-auth-features">
                  <li>
                    <Clock size={16} />
                    <span>Confirm incoming customer orders in seconds</span>
                  </li>
                  <li>
                    <MapPin size={16} />
                    <span>Dispatch delivery boy with live Google Maps pins</span>
                  </li>
                  <li>
                    <UtensilsCrossed size={16} />
                    <span>Update daily roti, curry prices &amp; availability</span>
                  </li>
                </ul>
              </div>

              {/* Sign-In Form Side */}
              <div className="admin-auth-form-pane">
                <div className="admin-auth-form-head">
                  <h1>Welcome Back</h1>
                  <p>Sign in to manage daily menu items, orders &amp; deliveries.</p>
                </div>

                {!authState.configured && (
                  <div className="alert alert-warning" style={{ marginBottom: '1rem' }}>
                    <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      Admin sign-in is currently unavailable. Please contact the site administrator.
                    </span>
                  </div>
                )}

                {authError && (
                  <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
                    <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{authError}</span>
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="form-grid" style={{ marginTop: 0 }}>
                  <div>
                    <label className="field-label" htmlFor="admin-user">
                      Username
                    </label>
                    <div className="input-icon-wrap">
                      <User size={17} />
                      <input
                        id="admin-user"
                        type="text"
                        required
                        className="form-input"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Enter your username"
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="admin-pass">
                      Password
                    </label>
                    <div className="password-input-wrap input-icon-wrap">
                      <Lock size={17} />
                      <input
                        id="admin-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        className="form-input"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="password-toggle-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary admin-auth-submit"
                    disabled={authSubmitting}
                  >
                    <span>{authSubmitting ? 'Signing In...' : 'Sign In to Admin Panel'}</span>
                    <ArrowRight size={17} />
                  </button>
                </form>

                <div className="admin-auth-footer">
                  <Link to="/" className="admin-auth-back">
                    <ArrowLeft size={15} />
                    <span>Back to Customer Menu</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Admin Top Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1rem',
                marginBottom: '1.25rem',
              }}
            >
              <div>
                <h1 style={{ fontSize: '1.8rem', color: 'var(--brand-maroon)' }}>
                  {settingsForm?.shopName || 'Roti Hub'} Admin Panel
                </h1>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  Signed in as <strong>{authState.user?.username}</strong> • Manage daily menu, orders &amp; delivery
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={loadAllAdminData}>
                  <RefreshCw size={15} />
                  Refresh
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setShowLogoutConfirm(true)}>
                  <LogOut size={15} />
                  Sign Out
                </button>
              </div>
            </div>

            {bannerMsg && (
              <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
                <CheckCircle2 size={17} />
                <span>{bannerMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="alert alert-error" style={{ marginBottom: '1rem' }}>
                <AlertCircle size={17} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Stats */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Today&apos;s Orders</div>
                <div className="stat-value">{stats.todayOrders}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Pending Confirmation</div>
                <div className="stat-value">{stats.pendingOrders}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Active Deliveries</div>
                <div className="stat-value">{stats.activeOrders}</div>
              </div>
              <button
                type="button"
                className="stat-card"
                style={{ textAlign: 'left', cursor: 'pointer' }}
                onClick={() => {
                  setActiveTab('delivery');
                  setDeliveryFilter('delivered');
                  setDeliveryDateFilter('yesterday');
                }}
                title="View yesterday's delivered orders"
              >
                <div className="stat-label">Yesterday&apos;s Deliveries</div>
                <div className="stat-value">{stats.yesterdayDeliveries || 0}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Delivered: {formatMoney(stats.yesterdayDeliveredRevenue || 0, currency)} • View list →
                </div>
              </button>
              <div className="stat-card">
                <div className="stat-label">Today&apos;s Revenue</div>
                <div className="stat-value">{formatMoney(stats.todayRevenue, currency)}</div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="category-tabs" style={{ marginBottom: '1.25rem' }}>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'pending_orders' ? 'active' : ''}`}
                onClick={() => setActiveTab('pending_orders')}
              >
                <Clock size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Pending Orders ({pendingSectionCount})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'delivery' ? 'active' : ''}`}
                onClick={() => setActiveTab('delivery')}
              >
                <Bike size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Delivery ({deliverySectionCount})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'menu' ? 'active' : ''}`}
                onClick={() => setActiveTab('menu')}
              >
                <UtensilsCrossed size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Daily Menu Items ({menuItems.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'customers' ? 'active' : ''}`}
                onClick={() => setActiveTab('customers')}
              >
                <Users size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Daily Customers ({customers.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <SettingsIcon size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                Shop Settings &amp; Security
              </button>
            </div>

            {/* TAB 1A: PENDING ORDERS SECTION */}
            {activeTab === 'pending_orders' && (
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                <div className="panel-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <strong>Pending &amp; Kitchen Queue</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Confirm new WhatsApp orders, mark preparing, and dispatch to the Delivery section.
                    </div>
                  </div>
                  <input
                    type="search"
                    className="form-input"
                    style={{ maxWidth: '300px' }}
                    placeholder="Search Order ID, customer name or phone..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                  />
                </div>

                {/* Subsection: Awaiting Confirmation */}
                <section style={{ display: 'grid', gap: '0.85rem' }}>
                  <h2 style={{ fontSize: '1.15rem', color: 'var(--brand-maroon)' }}>
                    Awaiting Confirmation ({newPendingOrders.length})
                  </h2>
                  {newPendingOrders.length === 0 ? (
                    <div className="panel-card" style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                      No new orders awaiting confirmation right now.
                    </div>
                  ) : (
                    newPendingOrders.map((order) => (
                      <AdminOrderCard
                        key={order.id}
                        order={order}
                        currency={currency}
                        shopName={settingsForm?.shopName}
                        orderStatuses={ORDER_STATUSES}
                        onStatusChange={handleOrderStatusChange}
                      />
                    ))
                  )}
                </section>

                {/* Subsection: Confirmed & Preparing */}
                <section style={{ display: 'grid', gap: '0.85rem' }}>
                  <h2 style={{ fontSize: '1.15rem', color: 'var(--brand-maroon)' }}>
                    Confirmed &amp; Preparing in Kitchen ({preparingOrders.length})
                  </h2>
                  {preparingOrders.length === 0 ? (
                    <div className="panel-card" style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                      No orders currently being prepared.
                    </div>
                  ) : (
                    preparingOrders.map((order) => (
                      <AdminOrderCard
                        key={order.id}
                        order={order}
                        currency={currency}
                        shopName={settingsForm?.shopName}
                        orderStatuses={ORDER_STATUSES}
                        onStatusChange={handleOrderStatusChange}
                      />
                    ))
                  )}
                </section>
              </div>
            )}

            {/* TAB 1B: DELIVERY SECTION */}
            {activeTab === 'delivery' && (
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                <div className="panel-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
                    <select
                      className="form-select"
                      style={{ maxWidth: '220px' }}
                      value={deliveryFilter}
                      onChange={(e) => setDeliveryFilter(e.target.value)}
                      aria-label="Filter delivery orders"
                    >
                      <option value="all">All Delivery Orders</option>
                      <option value="out_for_delivery">Out for Delivery Only</option>
                      <option value="delivered">Delivered Only</option>
                      <option value="cancelled">Cancelled Only</option>
                    </select>
                    <select
                      className="form-select"
                      style={{ maxWidth: '180px' }}
                      value={deliveryDateFilter}
                      onChange={(e) => setDeliveryDateFilter(e.target.value)}
                      aria-label="Filter delivery orders by date"
                    >
                      <option value="all">All Dates</option>
                      <option value="today">Today</option>
                      <option value="yesterday">Yesterday</option>
                    </select>
                    <input
                      type="search"
                      className="form-input"
                      style={{ maxWidth: '300px' }}
                      placeholder="Search Order ID, customer name or phone..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                    />
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Tap <strong>Delivery Boy Map</strong> on any order to open the customer&apos;s live GPS location.
                  </div>
                </div>

                {(deliveryFilter === 'all' || deliveryFilter === 'out_for_delivery') && (
                  <section style={{ display: 'grid', gap: '0.85rem' }}>
                    <h2 style={{ fontSize: '1.15rem', color: 'var(--brand-maroon)' }}>
                      Out for Delivery — Active Dispatch ({outForDeliveryOrders.length})
                    </h2>
                    {outForDeliveryOrders.length === 0 ? (
                      <div className="panel-card" style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                        No orders are currently out for delivery.
                      </div>
                    ) : (
                      outForDeliveryOrders.map((order) => (
                        <AdminOrderCard
                          key={order.id}
                          order={order}
                          currency={currency}
                          shopName={settingsForm?.shopName}
                          orderStatuses={ORDER_STATUSES}
                          onStatusChange={handleOrderStatusChange}
                        />
                      ))
                    )}
                  </section>
                )}

                {deliveryFilter !== 'out_for_delivery' && (
                  <section style={{ display: 'grid', gap: '0.85rem' }}>
                    <h2 style={{ fontSize: '1.15rem', color: 'var(--text-secondary)' }}>
                      {deliveryFilter === 'delivered'
                        ? `Delivered Orders (${completedDeliveryOrders.filter((o) => o.status === 'delivered').length})`
                        : deliveryFilter === 'cancelled'
                        ? `Cancelled Orders (${completedDeliveryOrders.filter((o) => o.status === 'cancelled').length})`
                        : `Delivered & Completed History (${completedDeliveryOrders.length})`}
                    </h2>
                    {completedDeliveryOrders.filter((o) => deliveryFilter === 'all' || o.status === deliveryFilter).length === 0 ? (
                      <div className="panel-card" style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                        No completed delivery records found.
                      </div>
                    ) : (
                      completedDeliveryOrders
                        .filter((o) => deliveryFilter === 'all' || o.status === deliveryFilter)
                        .map((order) => (
                          <AdminOrderCard
                            key={order.id}
                            order={order}
                            currency={currency}
                            shopName={settingsForm?.shopName}
                            orderStatuses={ORDER_STATUSES}
                            onStatusChange={handleOrderStatusChange}
                          />
                        ))
                    )}
                  </section>
                )}
              </div>
            )}

            {/* TAB 2: DAILY MENU */}
            {activeTab === 'menu' && (
              <div style={{ display: 'grid', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                    Toggle items Available/Unavailable daily or update prices &amp; stock. Changes appear immediately for customers.
                  </p>
                  <button type="button" className="btn btn-primary" onClick={startAddNewItem}>
                    <Plus size={16} />
                    Add Daily Item
                  </button>
                </div>

                {showItemForm && (
                  <form onSubmit={handleSaveMenuItem} className="panel-card form-grid">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>{editingId ? 'Edit Menu Item' : 'Add New Daily Item'}</h3>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setShowItemForm(false)}>
                        Cancel
                      </button>
                    </div>
                    <div className="form-row-2">
                      <div>
                        <label className="field-label">Item Name *</label>
                        <input
                          type="text"
                          required
                          className="form-input"
                          value={itemForm.name}
                          onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                          placeholder="e.g., Methi Roti"
                        />
                      </div>
                      <div>
                        <label className="field-label">Category *</label>
                        <input
                          type="text"
                          required
                          className="form-input"
                          value={itemForm.category}
                          onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                          placeholder="Breads, Curries, Combos"
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div>
                        <label className="field-label">Price ({currency}) *</label>
                        <input
                          type="number"
                          required
                          min="1"
                          step="1"
                          className="form-input"
                          value={itemForm.price}
                          onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="field-label">Unit *</label>
                        <input
                          type="text"
                          required
                          className="form-input"
                          value={itemForm.unit}
                          onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                          placeholder="piece, bowl, plate, combo"
                        />
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div>
                        <label className="field-label">Illustration Style</label>
                        <select
                          className="form-select"
                          value={itemForm.illustrationKey}
                          onChange={(e) => setItemForm({ ...itemForm, illustrationKey: e.target.value })}
                        >
                          {ILLUSTRATION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="field-label">Daily Stock Limit (Leave blank for unlimited)</label>
                        <input
                          type="number"
                          min="0"
                          className="form-input"
                          value={itemForm.dailyStock}
                          onChange={(e) => setItemForm({ ...itemForm, dailyStock: e.target.value })}
                          placeholder="Unlimited"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label">Description</label>
                      <input
                        type="text"
                        className="form-input"
                        value={itemForm.description}
                        onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                        placeholder="Short homestyle description..."
                      />
                    </div>

                    <div>
                      <label className="field-label">Custom Image URL (Optional https:// URL)</label>
                      <input
                        type="url"
                        className="form-input"
                        value={itemForm.imageUrl}
                        onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={itemForm.isAvailable}
                          onChange={(e) => setItemForm({ ...itemForm, isAvailable: e.target.checked })}
                        />
                        Available Today
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                        <input
                          type="checkbox"
                          checked={itemForm.isDailySpecial}
                          onChange={(e) => setItemForm({ ...itemForm, isDailySpecial: e.target.checked })}
                        />
                        Highlight as Today&apos;s Special
                      </label>
                    </div>

                    <div>
                      <button type="submit" className="btn btn-primary">
                        <Save size={16} />
                        {editingId ? 'Save Changes' : 'Add Item to Menu'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="panel-card table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>Available Today</th>
                        <th>Special</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {menuItems.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{item.description}</div>
                          </td>
                          <td>{item.category}</td>
                          <td>
                            <strong>{formatMoney(item.price, currency)}</strong> / {item.unit}
                          </td>
                          <td>{item.dailyStock === null ? 'Unlimited' : item.dailyStock}</td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${item.isAvailable ? 'btn-whatsapp' : 'btn-outline'}`}
                              onClick={() => handleToggleAvailability(item)}
                            >
                              {item.isAvailable ? 'Available' : 'Off Today'}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${item.isDailySpecial ? 'btn-gold' : 'btn-outline'}`}
                              onClick={() => handleToggleSpecial(item)}
                            >
                              {item.isDailySpecial ? 'Special' : 'Normal'}
                            </button>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => startEditItem(item)}>
                                <Edit3 size={14} />
                              </button>
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteItem(item)}>
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: REGULAR CUSTOMERS */}
            {activeTab === 'customers' && (
              <div className="panel-card table-wrap">
                <h3 style={{ marginBottom: '0.85rem' }}>Daily &amp; Repeat Customers</h3>
                {customers.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>No customers recorded yet.</p>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Orders</th>
                        <th>Total Spent</th>
                        <th>Last Address</th>
                        <th>Quick Contact &amp; Map</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((cust) => (
                        <tr key={cust.phone}>
                          <td>
                            <strong>{cust.name}</strong>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{cust.phone}</div>
                          </td>
                          <td>
                            <strong>{cust.orderCount}</strong>
                          </td>
                          <td>{formatMoney(cust.totalSpent, currency)}</td>
                          <td>
                            <div>{cust.lastAddress}</div>
                            {cust.lastLandmark && (
                              <small style={{ color: 'var(--text-muted)' }}>Landmark: {cust.lastLandmark}</small>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <a href={`tel:${cust.phone}`} className="btn btn-outline btn-sm">
                                <Phone size={13} />
                              </a>
                              <a
                                href={buildCustomerWhatsAppLink(cust.phone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-whatsapp btn-sm"
                              >
                                <MessageCircle size={13} />
                              </a>
                              {cust.lastLocationUrl && (
                                <a
                                  href={cust.lastLocationUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-gold btn-sm"
                                >
                                  <MapPin size={13} />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* TAB 4: SHOP SETTINGS & SECURITY */}
            {activeTab === 'settings' && settingsForm && (
              <div style={{ display: 'grid', gap: '1.25rem' }}>
                <form onSubmit={handleSaveSettings} className="panel-card form-grid">
                  <h3>Storefront &amp; Delivery Settings (Dynamic — Not Hardcoded)</h3>
                  <div className="form-row-2">
                    <div>
                      <label className="field-label">Shop Name</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={settingsForm.shopName}
                        onChange={(e) => setSettingsForm({ ...settingsForm, shopName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label">Tagline</label>
                      <input
                        type="text"
                        className="form-input"
                        value={settingsForm.tagline}
                        onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div>
                      <label className="field-label">WhatsApp Order Number (with Country Code, e.g. 918328877683)</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={settingsForm.whatsappNumber}
                        onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label">Display Phone Number</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={settingsForm.displayPhone}
                        onChange={(e) => setSettingsForm({ ...settingsForm, displayPhone: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div>
                      <label className="field-label">Minimum Order Amount ({currency})</label>
                      <input
                        type="number"
                        min="0"
                        className="form-input"
                        value={settingsForm.minOrderAmount}
                        onChange={(e) => setSettingsForm({ ...settingsForm, minOrderAmount: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label">Delivery Fee ({currency})</label>
                      <input
                        type="number"
                        min="0"
                        className="form-input"
                        value={settingsForm.deliveryFee}
                        onChange={(e) => setSettingsForm({ ...settingsForm, deliveryFee: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div>
                      <label className="field-label">Delivery Area</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        value={settingsForm.deliveryArea}
                        onChange={(e) => setSettingsForm({ ...settingsForm, deliveryArea: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label">Delivery Promo Text</label>
                      <input
                        type="text"
                        className="form-input"
                        value={settingsForm.freeDeliveryText}
                        onChange={(e) => setSettingsForm({ ...settingsForm, freeDeliveryText: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="form-row-2">
                    <div>
                      <label className="field-label">Opening Hours</label>
                      <input
                        type="text"
                        className="form-input"
                        value={settingsForm.openingHours}
                        onChange={(e) => setSettingsForm({ ...settingsForm, openingHours: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="field-label">Currency Symbol</label>
                      <input
                        type="text"
                        maxLength={5}
                        className="form-input"
                        value={settingsForm.currencySymbol}
                        onChange={(e) => setSettingsForm({ ...settingsForm, currencySymbol: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label">Daily Kitchen Notice</label>
                    <input
                      type="text"
                      className="form-input"
                      value={settingsForm.dailyNotice}
                      onChange={(e) => setSettingsForm({ ...settingsForm, dailyNotice: e.target.value })}
                    />
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(settingsForm.isShopOpen)}
                      onChange={(e) => setSettingsForm({ ...settingsForm, isShopOpen: e.target.checked })}
                    />
                    Shop is Currently Open for Customer Orders
                  </label>

                  <div>
                    <button type="submit" className="btn btn-primary">
                      <Save size={16} />
                      Save Storefront Settings
                    </button>
                  </div>
                </form>

                <div className="panel-card form-grid">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <KeyRound size={20} color="var(--brand-maroon)" />
                    <h3>Store Data Backup</h3>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    Download a full JSON backup of your shop settings, daily menu items, and order
                    history anytime for your records.
                  </p>
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-outline" onClick={handleDownloadBackup}>
                      <Download size={15} />
                      Export JSON Backup
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {showLogoutConfirm && (
        <div
          className="modal-backdrop"
          onClick={() => !loggingOut && setShowLogoutConfirm(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Sign Out"
        >
          <div className="modal-card" style={{ width: 'min(420px, 100%)' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <LogOut size={20} color="var(--danger-text)" />
                <h3>Confirm Sign Out</h3>
              </div>
              <button
                type="button"
                className="icon-btn"
                disabled={loggingOut}
                onClick={() => setShowLogoutConfirm(false)}
                aria-label="Cancel sign out"
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: '1rem 0 1.25rem', color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Are you sure you want to sign out of the <strong>{settingsForm?.shopName || 'Roti Hub'}</strong> Admin Panel?
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={loggingOut}
                onClick={() => setShowLogoutConfirm(false)}
              >
                Stay Signed In
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={loggingOut}
                onClick={handleConfirmLogout}
              >
                <LogOut size={15} />
                {loggingOut ? 'Signing Out...' : 'Yes, Sign Out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
