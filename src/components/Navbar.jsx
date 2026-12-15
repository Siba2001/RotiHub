import { Link, useLocation } from 'react-router-dom';
import { Phone, ShoppingBag, ShieldCheck, Search } from 'lucide-react';
import { BrandEmblem } from './FoodIllustration';
import { formatMoney } from '../utils/format';

export function Navbar({ settings, cartCount, cartSubtotal, onOpenCart, onOpenTracker }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  const nameParts = (settings?.shopName || 'Roti Hub').split(' ');
  const firstWord = nameParts[0];
  const restWords = nameParts.slice(1).join(' ');

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link">
          <BrandEmblem size={44} />
          <div className="brand-title">
            <div className="brand-name">
              {firstWord} {restWords && <span>{restWords}</span>}
            </div>
            <div className="brand-sub">
              <span className={`status-dot ${settings?.isShopOpen ? 'open' : 'closed'}`} />{' '}
              {settings?.isShopOpen ? 'Open for Home Delivery' : 'Currently Closed'}
            </div>
          </div>
        </Link>

        <nav className="nav-actions" aria-label="Main navigation">
          {!isAdminRoute && onOpenTracker && (
            <button type="button" className="nav-pill" onClick={onOpenTracker}>
              <Search size={15} />
              Track Order
            </button>
          )}

          {settings?.displayPhone && (
            <a href={`tel:${settings.displayPhone}`} className="nav-pill">
              <Phone size={15} />
              {settings.displayPhone}
            </a>
          )}

          <Link to={isAdminRoute ? '/' : '/admin'} className="nav-pill">
            <ShieldCheck size={15} />
            {isAdminRoute ? 'Customer Menu' : 'Admin Panel'}
          </Link>

          {!isAdminRoute && (
            <button type="button" className="nav-pill nav-pill-gold" onClick={onOpenCart}>
              <ShoppingBag size={16} />
              <span>Cart ({cartCount})</span>
              {cartCount > 0 && <span>• {formatMoney(cartSubtotal, settings?.currencySymbol)}</span>}
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
