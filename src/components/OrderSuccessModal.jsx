import { useEffect, useState } from 'react';
import { X, MessageCircle, Copy, Check, CheckCircle2, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { formatMoney, formatOrderStatus } from '../utils/format';

export function OrderSuccessModal({ orderResult, settings, onClose }) {
  const [copied, setCopied] = useState(false);
  const [liveStatus, setLiveStatus] = useState(orderResult?.order?.status || 'pending');

  const orderCode = orderResult?.order?.orderCode;

  useEffect(() => {
    if (!orderCode) return;
    setLiveStatus(orderResult.order.status);

    const timer = setInterval(async () => {
      try {
        const data = await api.getOrderStatus(orderCode);
        setLiveStatus(data.status);
      } catch {
        // Ignore transient polling failures
      }
    }, 15000);

    return () => clearInterval(timer);
  }, [orderCode, orderResult?.order?.status]);

  if (!orderResult) return null;

  const { order, whatsappUrl, whatsappText } = orderResult;
  const currency = settings?.currencySymbol || '₹';

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unsupported
    }
  }

  async function handleRefreshStatus() {
    try {
      const data = await api.getOrderStatus(order.orderCode);
      setLiveStatus(data.status);
    } catch {
      // ignore
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Order Confirmed">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <CheckCircle2 size={24} color="var(--whatsapp-green)" />
            <div>
              <h3>Order Saved! Send on WhatsApp</h3>
              <small style={{ color: 'var(--text-muted)' }}>
                Order ID: <strong>{order.orderCode}</strong> • Total: {formatMoney(order.totalAmount, currency)}
              </small>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}>
          <div
            style={{
              background: '#fff',
              border: '1px solid var(--border-warm)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.75rem 0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>Live Order Status</div>
              <span className={`status-pill status-${liveStatus}`} style={{ marginTop: 4 }}>
                {formatOrderStatus(liveStatus)}
              </span>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={handleRefreshStatus}>
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <span className="field-label" style={{ margin: 0 }}>
                WhatsApp Message Preview (Includes Selected Items &amp; Live Location)
              </span>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
            </div>
            <pre className="whatsapp-preview">{whatsappText}</pre>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-whatsapp"
            style={{ width: '100%', padding: '0.85rem', textAlign: 'center' }}
          >
            <MessageCircle size={19} />
            Open WhatsApp &amp; Send Order to {settings?.shopName}
          </a>

          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
            Once you send this message on WhatsApp, the owner will confirm your order and dispatch our delivery boy to your live location.
          </p>
        </div>
      </div>
    </div>
  );
}
