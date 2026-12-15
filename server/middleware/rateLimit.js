import rateLimit from 'express-rate-limit';

export function createRateLimiters(isTest = false) {
  const noop = (_req, _res, next) => next();
  if (isTest) {
    return { authLimiter: noop, orderLimiter: noop };
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again in 15 minutes.' },
  });

  const orderLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many orders submitted from this device. Please wait a few minutes.' },
  });

  return { authLimiter, orderLimiter };
}
