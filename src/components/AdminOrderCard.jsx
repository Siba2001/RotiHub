import { ExternalLink, MapPin, MessageCircle, Phone, Truck, Check, Clock } from 'lucide-react';
import {
  buildCustomerWhatsAppLink,
  formatDateTime,
  formatMoney,
  formatOrderStatus,
} from '../utils/format';

export function AdminOrderCard({
  order,
  currency,
  shopName,
  orderStatuses,
  onStatusChange,
}) {
  return (
    <article className="order-card">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderBottom: '1px dashed var(--border-warm)',
          paddingBottom: '0.65rem',
        }}
      >
        <div>
          <strong style={{ fontSize: '1.05rem', color: 'var(--brand-maroon)' }}>
            {order.orderCode}
          </strong>{' '}
          <span className={`status-pill status-${order.status}`}>
            {formatOrderStatus(order.status)}
          </span>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 2 }}>
            {formatDateTime(order.createdAt)}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1.15rem' }}>
            {formatMoney(order.totalAmount, currency)}
          </strong>
          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={order.status}
            onChange={(e) => onStatusChange(order.id, e.target.value)}
            aria-label={`Update status for ${order.orderCode}`}
          >
            {orderStatuses.map((st) => (
              <option key={st} value={st}>
                {formatOrderStatus(st)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-row-2">
        <div>
          <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>Ordered Items</div>
          <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.9rem' }}>
            {order.items.map((item) => (
              <li key={item.id}>
                <strong>{item.itemName}</strong> × {item.quantity} —{' '}
                {formatMoney(item.lineTotal, currency)}
              </li>
            ))}
          </ul>
          {order.notes && (
            <div style={{ marginTop: '0.45rem', fontSize: '0.84rem', color: 'var(--warning-text)' }}>
              Note: {order.notes}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gap: '0.35rem', fontSize: '0.9rem' }}>
          <div>
            <strong>{order.customerName}</strong> • {order.customerPhone}
          </div>
          <div>{order.deliveryAddress}</div>
          {order.landmark && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              Landmark: {order.landmark}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
            {order.status === 'pending' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onStatusChange(order.id, 'confirmed')}
              >
                <Check size={14} />
                Confirm Order
              </button>
            )}
            {order.status === 'confirmed' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onStatusChange(order.id, 'preparing')}
              >
                <Clock size={14} />
                Mark Preparing
              </button>
            )}
            {(order.status === 'confirmed' || order.status === 'preparing') && (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => onStatusChange(order.id, 'out_for_delivery')}
              >
                <Truck size={14} />
                Send for Delivery
              </button>
            )}
            {order.status === 'out_for_delivery' && (
              <button
                type="button"
                className="btn btn-whatsapp btn-sm"
                onClick={() => onStatusChange(order.id, 'delivered')}
              >
                <Check size={14} />
                Mark Delivered
              </button>
            )}

            <a href={`tel:${order.customerPhone}`} className="btn btn-outline btn-sm">
              <Phone size={14} />
              Call Customer
            </a>
            <a
              href={buildCustomerWhatsAppLink(
                order.customerPhone,
                `Hello ${order.customerName}, your ${shopName || 'Roti Hub'} order ${order.orderCode} (${formatMoney(
                  order.totalAmount,
                  currency
                )}) is ${formatOrderStatus(order.status)}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp btn-sm"
            >
              <MessageCircle size={14} />
              WhatsApp Client
            </a>
            {order.liveLocationUrl ? (
              <a
                href={order.liveLocationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-gold btn-sm"
              >
                <MapPin size={14} />
                Delivery Boy Map <ExternalLink size={12} />
              </a>
            ) : (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', alignSelf: 'center' }}>
                No GPS pin shared
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
