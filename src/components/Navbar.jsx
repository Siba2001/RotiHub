import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Search, ShieldCheck, X } from 'lucide-react';
import { BrandEmblem } from './FoodIllustration';

export function Navbar({ settings, onOpenTracker }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const nameParts = (settings?.shopName || 'Roti Hub').split(' ');
  const firstWord = nameParts[0];
  const restWords = nameParts.slice(1).join(' ');

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link" onClick={() => setMobileMenuOpen(false)}>
          <BrandEmblem size={40} />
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

        {/* Desktop & Tablet inline actions */}
        <nav className="nav-actions nav-desktop" aria-label="Main navigation">
          {!isAdminRoute && onOpenTracker && (
            <button type="button" className="nav-pill" onClick={onOpenTracker}>
              <Search size={15} />
              Track Order
            </button>
          )}

          <Link to={isAdminRoute ? '/' : '/admin'} className="nav-pill">
            <ShieldCheck size={15} />
            {isAdminRoute ? 'Customer Menu' : 'Admin Panel'}
          </Link>
        </nav>

        {/* Mobile compact bar: Hamburger Menu */}
        <div className="nav-mobile-controls">
          <button
            type="button"
            className="nav-pill nav-menu-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile collapsible menu drawer */}
      {mobileMenuOpen && (
        <nav className="mobile-nav-drawer" aria-label="Mobile navigation">
          <div className="container mobile-nav-list">
            {!isAdminRoute && onOpenTracker && (
              <button
                type="button"
                className="mobile-nav-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenTracker();
                }}
              >
                <Search size={16} />
                <span>Track Your Order</span>
              </button>
            )}

            <Link
              to={isAdminRoute ? '/' : '/admin'}
              className="mobile-nav-item"
              onClick={() => setMobileMenuOpen(false)}
            >
              <ShieldCheck size={16} />
              <span>{isAdminRoute ? 'Back to Customer Menu' : 'Admin Panel'}</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
