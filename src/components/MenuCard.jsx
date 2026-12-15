import { Plus, Minus, Sparkles } from 'lucide-react';
import { FoodIllustration } from './FoodIllustration';
import { formatMoney } from '../utils/format';

export function MenuCard({ item, quantity, currencySymbol, shopOpen, onAdd, onRemove }) {
  const soldOut = !item.isAvailable || (item.dailyStock !== null && item.dailyStock <= 0);
  const canIncrease = !soldOut && shopOpen && (item.dailyStock === null || quantity < item.dailyStock);

  return (
    <article className={`menu-card ${soldOut ? 'unavailable' : ''}`}>
      <div className="menu-card-media">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.name} loading="lazy" />
        ) : (
          <FoodIllustration illustrationKey={item.illustrationKey} />
        )}

        {item.isDailySpecial && (
          <span className="badge-special">
            <Sparkles size={12} />
            Today&apos;s Special
          </span>
        )}
        <span className="badge-category">{item.category}</span>

        {soldOut && <div className="badge-soldout">Unavailable Today</div>}
      </div>

      <div className="menu-card-body">
        <div className="menu-card-title-row">
          <h3 className="menu-card-title">{item.name}</h3>
          <div>
            <span className="menu-card-price">{formatMoney(item.price, currencySymbol)}</span>
            <span className="menu-card-unit"> / {item.unit}</span>
          </div>
        </div>

        <p className="menu-card-desc">{item.description || 'Prepared fresh today with homestyle spices.'}</p>

        <div className="menu-card-footer">
          <div>
            {item.dailyStock !== null && item.isAvailable && item.dailyStock > 0 && (
              <span className="stock-note">Only {item.dailyStock} left today</span>
            )}
          </div>

          {quantity > 0 ? (
            <div className="qty-stepper" aria-label={`${item.name} quantity`}>
              <button type="button" onClick={() => onRemove(item)} aria-label={`Decrease ${item.name}`}>
                <Minus size={14} />
              </button>
              <span>{quantity}</span>
              <button
                type="button"
                disabled={!canIncrease}
                onClick={() => onAdd(item)}
                aria-label={`Increase ${item.name}`}
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={soldOut || !shopOpen}
              onClick={() => onAdd(item)}
            >
              <Plus size={15} />
              {soldOut ? 'Sold Out' : 'Add'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
