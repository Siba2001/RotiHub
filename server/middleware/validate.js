import { z } from 'zod';

export function cleanString(val) {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

const safeHttpUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Image URL must start with http:// or https://' }
  );

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your name').max(80),
  customerPhone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-()]/g, ''))
    .refine((v) => /^\+?\d{10,15}$/.test(v), {
      message: 'Please enter a valid 10-digit mobile number',
    }),
  deliveryAddress: z.string().trim().min(5, 'Please enter your delivery address').max(300),
  landmark: z.string().trim().max(150).optional().default(''),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationAccuracy: z.number().min(0).max(100000).nullable().optional(),
  notes: z.string().trim().max(250).optional().default(''),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, 'Please add at least one item to your order')
    .max(30),
});

export const menuItemCreateSchema = z.object({
  name: z.string().trim().min(2, 'Item name is required').max(80),
  category: z.string().trim().min(2, 'Category is required').max(40),
  description: z.string().trim().max(240).optional().default(''),
  price: z.number().min(1, 'Price must be at least 1').max(10000),
  unit: z.string().trim().min(1).max(25).optional().default('plate'),
  illustrationKey: z.string().trim().max(40).optional().default('roti'),
  imageUrl: safeHttpUrl.optional().default(''),
  isAvailable: z.boolean().optional().default(true),
  isDailySpecial: z.boolean().optional().default(false),
  dailyStock: z.number().int().min(0).max(1000).nullable().optional().default(null),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export const menuItemUpdateSchema = menuItemCreateSchema.partial();

export const orderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'cancelled']),
});

export const settingsUpdateSchema = z.object({
  shopName: z.string().trim().min(2).max(80).optional(),
  tagline: z.string().trim().max(140).optional(),
  whatsappNumber: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length >= 10 && v.length <= 15, {
      message: 'WhatsApp number must have 10 to 15 digits including country code',
    })
    .optional(),
  displayPhone: z.string().trim().min(6).max(20).optional(),
  currencySymbol: z.string().trim().min(1).max(5).optional(),
  minOrderAmount: z.number().min(0).max(10000).optional(),
  deliveryFee: z.number().min(0).max(1000).optional(),
  deliveryArea: z.string().trim().min(2).max(120).optional(),
  freeDeliveryText: z.string().trim().max(60).optional(),
  openingHours: z.string().trim().max(100).optional(),
  dailyNotice: z.string().trim().max(240).optional(),
  isShopOpen: z.boolean().optional(),
});

export const adminCredentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(40)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, dots, underscores, or hyphens'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

export function parseBody(schema, req, res) {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    res.status(400).json({
      error: firstIssue?.message || 'Invalid request input.',
      details: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return null;
  }
  return result.data;
}
