import { X, Plus, Minus, Trash2, ArrowRight, AlertCircle } from 'lucide-react';
import { formatMoney } from '../utils/format';

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  settings,
  onAdd,
  onRemove,
  onClear,
  onCheckout,
}) {
  if (!isOpen) return null;

  const currency = settings?.currencySymbol || '₹';
  const minOrder = Number(settings?.minOrderAmount || 0);
  const deliveryFee = Number(settings?.deliveryFee || 0);

  const subtotal = cartItems.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);
  const total = subtotal + (cartItems.length > 0 ? deliveryFee : 0);
  const remainingForMin = Math.max(0, minOrder - subtotal);
  const canProceed = cartItems.length > 0 && remainingForMin === 0 && settings?.isShopOpen;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Your Order Cart">
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <h3>Your Daily Order</h3>
            <small style={{ color: 'var(--text-muted)' }}>
              {settings?.deliveryArea} • {settings?.freeDeliveryText}
            </small>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {cartItems.length > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onClear} title="Clear cart">
                <Trash2 size={14} />
              </button>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close cart">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          {cartItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <p style={{ fontSize: '1.05rem', fontWeight: 600 }}>Your food basket is empty.</p>
              <p style={{ fontSize: '0.88rem' }}>Add fresh hot Roti, Parata, or homemade Curry from today&apos;s menu.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {cartItems.map(({ item, quantity }) => (
                <div
                  key={item.id}
                  style={{
                    background: '#fff',
                    border: '1px solid var(--border-warm)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.75rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{item.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {formatMoney(item.price, currency)} / {item.unit}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div className="qty-stepper">
                      <button type="button" onClick={() => onRemove(item)} aria-label={`Decrease ${item.name}`}>
                        <Minus size={13} />
                      </button>
                      <span>{quantity}</span>
                      <button
                        type="button"
                        disabled={item.dailyStock !== null && quantity >= item.dailyStock}
                        onClick={() => onAdd(item)}
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <div style={{ minWidth: '58px', textAlign: 'right', fontWeight: 700 }}>
                      {formatMoney(item.price * quantity, currency)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="drawer-footer">
          {cartItems.length > 0 && remainingForMin > 0 && (
            <div className="alert alert-warning" style={{ marginBottom: '0.85rem' }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Add <strong>{formatMoney(remainingForMin, currency)}</strong> more to meet minimum order (
                {formatMoney(minOrder, currency)}).
              </span>
            </div>
          )}

          {!settings?.isShopOpen && (
            <div className="alert alert-error" style={{ marginBottom: '0.85rem' }}>
              <AlertCircle size={17} />
              <span>Shop is currently closed for orders.</span>
            </div>
          )}

          <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.92rem', marginBottom: '0.9rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Subtotal</span>
              <span>{formatMoney(subtotal, currency)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success-text)' }}>
              <span>Home Delivery ({settings?.deliveryArea})</span>
              <strong>{deliveryFee === 0 ? 'FREE' : formatMoney(deliveryFee, currency)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '1.1rem',
                fontWeight: 800,
                borderTop: '1px dashed var(--border-strong)',
                paddingTop: '0.45rem',
                marginTop: '0.2rem',
              }}
            >
              <span>Total Payable</span>
              <span style={{ color: 'var(--brand-maroon)' }}>{formatMoney(total, currency)}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-whatsapp"
            style={{ width: '100%' }}
            disabled={!canProceed}
            onClick={onCheckout}
          >
            Enter Address &amp; Live Location
            <ArrowRight size={17} />
          </button>
        </div>
      </aside>
    </div>
  );
}
