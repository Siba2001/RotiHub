import { useState } from 'react';
import { X, Search, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime, formatMoney, formatOrderStatus } from '../utils/format';

export function OrderTrackerModal({ isOpen, onClose, currencySymbol }) {
  const savedLastCode = (() => {
    try {
      return localStorage.getItem('rotihub_last_order_code') || '';
    } catch {
      return '';
    }
  })();

  const [orderCode, setOrderCode] = useState(savedLastCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderInfo, setOrderInfo] = useState(null);

  if (!isOpen) return null;

  async function handleLookup(e) {
    e.preventDefault();
    setError('');
    setOrderInfo(null);
    const cleaned = orderCode.trim().toUpperCase();
    if (!cleaned) return;

    setLoading(true);
    try {
      const data = await api.getOrderStatus(cleaned);
      setOrderInfo(data);
    } catch (err) {
      setError(err.message || 'Order not found.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Track Order">
      <div className="modal-card" style={{ width: 'min(480px, 100%)' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Track Your Order</h3>
            <small style={{ color: 'var(--text-muted)' }}>Enter your Order ID (e.g., RH-20261215-ABCD)</small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleLookup} style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
          <input
            type="text"
            className="form-input"
            placeholder="RH-YYYYMMDD-XXXX"
            value={orderCode}
            onChange={(e) => setOrderCode(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={16} />
            {loading ? 'Checking...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="alert alert-error" style={{ marginTop: '0.9rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {orderInfo && (
          <div
            style={{
              marginTop: '1rem',
              background: '#fff',
              border: '1px solid var(--border-warm)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.95rem',
              display: 'grid',
              gap: '0.6rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{orderInfo.orderCode}</strong>
              <span className={`status-pill status-${orderInfo.status}`}>{formatOrderStatus(orderInfo.status)}</span>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Placed: {formatDateTime(orderInfo.createdAt)}
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.9rem' }}>
              {orderInfo.items.map((item, idx) => (
                <li key={idx}>
                  {item.itemName} × {item.quantity} ({formatMoney(item.lineTotal, currencySymbol)})
                </li>
              ))}
            </ul>
            <div style={{ borderTop: '1px dashed var(--border-strong)', paddingTop: '0.45rem', fontWeight: 800 }}>
              Total: {formatMoney(orderInfo.totalAmount, currencySymbol)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
