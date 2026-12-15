import { useState } from 'react';
import { X, MapPin, Navigation, MessageCircle, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatMoney } from '../utils/format';
import { buildGoogleMapsLink, getCurrentLivePosition, parseCoordinatesInput } from '../utils/location';
import { api } from '../services/api';

const CUSTOMER_STORAGE_KEY = 'rotihub_customer_profile';

function loadSavedCustomer() {
  try {
    const raw = localStorage.getItem(CUSTOMER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function CheckoutModal({ isOpen, onClose, cartItems, settings, onOrderCreated }) {
  const saved = loadSavedCustomer();
  const [customerName, setCustomerName] = useState(saved.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(saved.customerPhone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(saved.deliveryAddress || '');
  const [landmark, setLandmark] = useState(saved.landmark || '');
  const [notes, setNotes] = useState('');

  const [location, setLocation] = useState(
    saved.latitude && saved.longitude
      ? { latitude: saved.latitude, longitude: saved.longitude, accuracy: saved.locationAccuracy || null }
      : null
  );
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [manualCoords, setManualCoords] = useState('');
  const [showManualCoords, setShowManualCoords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  if (!isOpen) return null;

  const currency = settings?.currencySymbol || '₹';
  const subtotal = cartItems.reduce((sum, e) => sum + e.item.price * e.quantity, 0);
  const deliveryFee = Number(settings?.deliveryFee || 0);
  const total = subtotal + deliveryFee;

  async function handleCaptureLocation() {
    setLocationError('');
    setLocating(true);
    try {
      const coords = await getCurrentLivePosition();
      setLocation(coords);
      setShowManualCoords(false);
    } catch (err) {
      setLocationError(err.message);
    } finally {
      setLocating(false);
    }
  }

  function handleApplyManualCoords() {
    setLocationError('');
    const parsed = parseCoordinatesInput(manualCoords);
    if (!parsed) {
      setLocationError('Please enter valid coordinates like 19.3732, 84.5742');
      return;
    }
    setLocation(parsed);
    setShowManualCoords(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        landmark: landmark.trim(),
        latitude: location?.latitude ?? null,
        longitude: location?.longitude ?? null,
        locationAccuracy: location?.accuracy ?? null,
        notes: notes.trim(),
        items: cartItems.map(({ item, quantity }) => ({
          menuItemId: item.id,
          quantity,
        })),
      };

      const result = await api.submitOrder(payload);

      try {
        localStorage.setItem(
          CUSTOMER_STORAGE_KEY,
          JSON.stringify({
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            deliveryAddress: payload.deliveryAddress,
            landmark: payload.landmark,
            latitude: payload.latitude,
            longitude: payload.longitude,
            locationAccuracy: payload.locationAccuracy,
          })
        );
        localStorage.setItem('rotihub_last_order_code', result.order.orderCode);
      } catch {
        // Ignore storage errors
      }

      onOrderCreated(result);
    } catch (err) {
      setSubmitError(err.message || 'Could not place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  }

  const mapsLink = location ? buildGoogleMapsLink(location.latitude, location.longitude) : '';

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Delivery Details">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Delivery Address &amp; Live Location</h3>
            <small style={{ color: 'var(--text-muted)' }}>
              {cartItems.length} item(s) • Total {formatMoney(total, currency)} ({settings?.deliveryArea})
            </small>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close checkout">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid">
          {submitError && (
            <div className="alert alert-error">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{submitError}</span>
            </div>
          )}

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="cust-name">
                Your Name *
              </label>
              <input
                id="cust-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                className="form-input"
                placeholder="e.g., Rajesh Sahoo"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="cust-phone">
                Mobile / WhatsApp Number *
              </label>
              <input
                id="cust-phone"
                type="tel"
                required
                className="form-input"
                placeholder="10-digit mobile number"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="cust-address">
              Full Delivery Address *
            </label>
            <textarea
              id="cust-address"
              required
              minLength={5}
              maxLength={300}
              rows={2}
              className="form-textarea"
              placeholder="House No., Street / Sahi, Ward / Area..."
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
            />
          </div>

          <div className="form-row-2">
            <div>
              <label className="field-label" htmlFor="cust-landmark">
                Nearby Landmark
              </label>
              <input
                id="cust-landmark"
                type="text"
                maxLength={150}
                className="form-input"
                placeholder="Near Temple, Bus Stand, School..."
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="cust-notes">
                Cooking / Delivery Note (Optional)
              </label>
              <input
                id="cust-notes"
                type="text"
                maxLength={250}
                className="form-input"
                placeholder="Less spicy, call on arrival..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          {/* Live GPS Location Capture for Delivery Boy */}
          <div className={`location-box ${location ? 'locked' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {location ? (
                  <CheckCircle2 size={20} color="var(--whatsapp-green)" />
                ) : (
                  <MapPin size={20} color="var(--brand-maroon)" />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                    {location ? 'Live Delivery Pin Ready' : 'Share Live Location for Delivery Boy'}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {location
                      ? `GPS: ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}${
                          location.accuracy ? ` (±${Math.round(location.accuracy)}m)` : ''
                        }`
                      : 'Helps our delivery boy reach your doorstep faster with Google Maps.'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCaptureLocation}
                disabled={locating}
              >
                <Navigation size={14} />
                {locating ? 'Detecting GPS...' : location ? 'Refresh GPS' : 'Capture Live GPS'}
              </button>
            </div>

            {mapsLink && (
              <div style={{ marginTop: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.9rem', flexWrap: 'wrap' }}>
                <a
                  href={mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: 'var(--success-text)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    textDecoration: 'underline',
                  }}
                >
                  Verify Pin on Google Maps <ExternalLink size={13} />
                </a>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', textDecoration: 'underline' }}
                  onClick={() => setLocation(null)}
                >
                  Clear Pin
                </button>
              </div>
            )}

            {!location && (
              <div style={{ marginTop: '0.5rem' }}>
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, color: 'var(--brand-maroon)', fontSize: '0.8rem', fontWeight: 600, textDecoration: 'underline' }}
                  onClick={() => setShowManualCoords((prev) => !prev)}
                >
                  {showManualCoords ? 'Hide manual coordinate entry' : 'Or enter Google Maps coordinates manually'}
                </button>
              </div>
            )}

            {showManualCoords && (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Paste latitude, longitude (e.g., 19.3732, 84.5742)"
                  value={manualCoords}
                  onChange={(e) => setManualCoords(e.target.value)}
                />
                <button type="button" className="btn btn-outline btn-sm" onClick={handleApplyManualCoords}>
                  Apply
                </button>
              </div>
            )}

            {locationError && (
              <div style={{ marginTop: '0.6rem', color: 'var(--danger-text)', fontSize: '0.82rem', fontWeight: 600 }}>
                {locationError}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-whatsapp" style={{ width: '100%', padding: '0.8rem' }} disabled={submitting}>
            <MessageCircle size={18} />
            {submitting
              ? 'Saving Order & Preparing WhatsApp...'
              : `Confirm Order (${formatMoney(total, currency)}) & Send on WhatsApp`}
          </button>
        </form>
      </div>
    </div>
  );
}
