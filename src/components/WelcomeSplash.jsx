import { useEffect, useState } from 'react';
import { Bike, ShoppingBag, Sparkles, X } from 'lucide-react';
import { BrandEmblem } from './FoodIllustration';
import { formatMoney } from '../utils/format';

const WELCOME_SESSION_KEY = 'rotihub_welcome_seen';

export function WelcomeSplash({ settings }) {
  const [visible, setVisible] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
          return false;
        }
        return !sessionStorage.getItem(WELCOME_SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    return true;
  });
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!visible) return undefined;
    try {
      sessionStorage.setItem(WELCOME_SESSION_KEY, '1');
    } catch {
      // Ignore
    }
    return undefined;
  }, [visible]);

  function handleClose() {
    setClosing(true);
    setTimeout(() => setVisible(false), 260);
  }

  if (!visible) return null;

  const shopName = settings?.shopName || 'Roti Hub';
  const nameParts = shopName.split(' ');
  const firstWord = nameParts[0];
  const restWords = nameParts.slice(1).join(' ');
  const currency = settings?.currencySymbol || '₹';

  return (
    <div
      className={`welcome-backdrop ${closing ? 'closing' : ''}`}
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${shopName}`}
    >
      <div
        className={`welcome-modal ${closing ? 'closing' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="welcome-close-btn"
          onClick={handleClose}
          aria-label="Close welcome popup"
          title="Close"
        >
          <X size={20} />
        </button>

        <div className="welcome-emblem-wrap">
          <div className="welcome-steam" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <BrandEmblem size={88} />
        </div>

        <div className="welcome-kicker">
          <Sparkles size={14} />
          <span>Freshly Made Daily</span>
        </div>

        <h2 className="welcome-title">
          Welcome to <span>{firstWord}</span>{' '}
          {restWords && <span className="welcome-gold">{restWords}</span>}
        </h2>

        <p className="welcome-tagline">
          {settings?.dailyNotice ||
            'Hot homemade Roti, Parata & authentic Curries delivered fresh to your doorstep.'}
        </p>

        <div className="welcome-chips">
          <span className="welcome-chip">
            <Bike size={14} />
            {settings?.freeDeliveryText || 'Free Delivery'} • {settings?.deliveryArea || 'Within Digapahandi'}
          </span>
          <span className="welcome-chip">
            <ShoppingBag size={14} />
            Min. Order {formatMoney(settings?.minOrderAmount ?? 100, currency)}
          </span>
        </div>

        <div className="welcome-actions">
          <button type="button" className="btn btn-gold" onClick={handleClose}>
            Order Now
          </button>
          <button type="button" className="btn welcome-btn-close" onClick={handleClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

