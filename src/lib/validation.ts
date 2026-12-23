import { z } from "zod";

/** Max length for free-text fields that store notes / messages. */
export const LIMITS = {
  fullName: 80,
  loginName: 40,
  companyName: 120,
  address: 300,
  passwordMin: 6,
  passwordMax: 128,
  categoryName: 80,
  categoryDescription: 300,
  productName: 120,
  productSku: 60,
  productDescription: 2000,
  note: 500,
  orderNotes: 500,
  stockMessage: 500,
  paymentNote: 500,
  priceValueMax: 1_000_000,
  quantityMax: 1_000_000,
  /** National mobile digits (India). */
  phoneDigits: 10,
} as const;

export function firstZodError(
  error: z.ZodError,
  fallback = "Invalid input."
): string {
  return error.issues[0]?.message || fallback;
}

export function parseOrError<T>(
  schema: z.ZodType<T>,
  data: unknown
): { ok: true; data: T } | { ok: false; error: string } {
  const result = schema.safeParse(data);
  if (!result.success) {
    return { ok: false, error: firstZodError(result.error) };
  }
  return { ok: true, data: result.data };
}

/** Digits only from a phone-ish string. */
export function phoneDigitsOnly(raw: string): string {
  return raw.replace(/\D/g, "");
}

/**
 * Normalize Indian mobile numbers.
 * Accepts 10-digit mobiles (6–9…), optional 0 / 91 / +91 prefix.
 * Returns E.164-ish `+91XXXXXXXXXX` or null when empty.
 */
export function normalizeIndianPhone(
  raw: string | null | undefined
):
  | { ok: true; value: string | null }
  | { ok: false; error: string } {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return { ok: true, value: null };

  let digits = phoneDigitsOnly(trimmed);

  if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (digits.length !== LIMITS.phoneDigits) {
    return {
      ok: false,
      error: `Phone must be exactly ${LIMITS.phoneDigits} digits (optionally with +91).`,
    };
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return {
      ok: false,
      error: "Enter a valid Indian mobile number starting with 6–9.",
    };
  }

  return { ok: true, value: `+91${digits}` };
}

/** Client-side: keep typing to a sensible phone shape (+ / digits / spaces). */
export function sanitizePhoneInput(raw: string): string {
  const cleaned = raw.replace(/[^\d+\s()-]/g, "");
  const digits = phoneDigitsOnly(cleaned);
  // Cap national digits at 10 (+ optional country code 91 / leading 0)
  let capped = digits;
  if (capped.startsWith("91") && capped.length > 12) {
    capped = capped.slice(0, 12);
  } else if (capped.startsWith("0") && capped.length > 11) {
    capped = capped.slice(0, 11);
  } else if (
    !capped.startsWith("91") &&
    !capped.startsWith("0") &&
    capped.length > LIMITS.phoneDigits
  ) {
    capped = capped.slice(0, LIMITS.phoneDigits);
  } else if (capped.length > 12) {
    capped = capped.slice(0, 12);
  }

  if (cleaned.trim().startsWith("+")) {
    return `+${capped}`;
  }
  return capped;
}

const requiredTrimmed = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`);

const optionalTrimmed = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((v) => (v ? v : null));

export const fullNameSchema = requiredTrimmed("Full name", LIMITS.fullName)
  .refine((v) => v.length >= 2, {
    message: "Full name must be at least 2 characters.",
  })
  .refine((v) => /[A-Za-z]/.test(v), {
    message: "Full name must include letters — numbers alone are not allowed.",
  })
  .refine((v) => !/^[\d\s.+_-]+$/.test(v), {
    message: "Full name cannot be only numbers or symbols.",
  })
  .refine((v) => /^[A-Za-z][A-Za-z0-9 .'-]*$/.test(v), {
    message:
      "Enter a valid name (start with a letter; spaces, hyphens, apostrophes OK).",
  });

export const loginNameSchema = z
  .string()
  .trim()
  .min(1, "Login name is required.")
  .max(LIMITS.loginName, `Login name must be at most ${LIMITS.loginName} characters.`)
  .regex(
    /^[a-zA-Z0-9._-]+$/,
    "Login name may only use letters, numbers, dots, hyphens, and underscores."
  );

export const passwordSchema = z
  .string()
  .min(
    LIMITS.passwordMin,
    `Password must be at least ${LIMITS.passwordMin} characters.`
  )
  .max(
    LIMITS.passwordMax,
    `Password must be at most ${LIMITS.passwordMax} characters.`
  );

export const companyNameSchema = optionalTrimmed(
  "Company name",
  LIMITS.companyName
);
export const addressSchema = optionalTrimmed("Address", LIMITS.address);

export const optionalPhoneSchema = z
  .string()
  .trim()
  .transform((v) => v || "")
  .superRefine((val, ctx) => {
    const result = normalizeIndianPhone(val);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
    }
  })
  .transform((val) => {
    const result = normalizeIndianPhone(val);
    return result.ok ? result.value : null;
  });

export const positiveIntSchema = (
  label: string,
  max = LIMITS.quantityMax
) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .positive(`${label} must be greater than zero.`)
    .max(max, `${label} is too large.`);

export const nonNegIntSchema = (label: string, max = LIMITS.quantityMax) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .nonnegative(`${label} cannot be negative.`)
    .max(max, `${label} is too large.`);

export const moneySchema = (label: string, opts?: { min?: number }) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .finite(`${label} must be a valid amount.`)
    .min(opts?.min ?? 0, `${label} cannot be negative.`)
    .max(LIMITS.priceValueMax, `${label} is too large.`);

export const optionalNoteSchema = (max = LIMITS.note) =>
  optionalTrimmed("Note", max);

export const createDistributorSchema = z.object({
  full_name: fullNameSchema,
  login_name: loginNameSchema,
  phone: optionalPhoneSchema,
  company_name: companyNameSchema,
  address: addressSchema,
  password: passwordSchema,
  head_id: z
    .string()
    .trim()
    .transform((v) => v || null),
});

export const updateDistributorSchema = z.object({
  id: z.string().trim().min(1, "Dealer id is required."),
  full_name: fullNameSchema,
  phone: optionalPhoneSchema,
  company_name: companyNameSchema,
  address: addressSchema,
});

export const upsertCategorySchema = z.object({
  id: z.string().trim().optional(),
  name: requiredTrimmed("Category name", LIMITS.categoryName),
  description: optionalTrimmed(
    "Description",
    LIMITS.categoryDescription
  ),
});

export const upsertProductSchema = z.object({
  id: z.string().trim().optional(),
  name: requiredTrimmed("Name", LIMITS.productName),
  sku: requiredTrimmed("SKU", LIMITS.productSku).regex(
    /^[A-Za-z0-9._/-]+$/,
    "SKU may only use letters, numbers, and . _ / -"
  ),
  description: optionalTrimmed("Description", LIMITS.productDescription),
  category_id: z
    .string()
    .trim()
    .transform((v) => v || null),
  price: moneySchema("Price"),
  stock_qty: nonNegIntSchema("Stock quantity"),
  low_stock_threshold: nonNegIntSchema("Low stock threshold"),
  existing_image_path: z
    .string()
    .trim()
    .transform((v) => v || null),
});

export const restockSchema = z.object({
  product_id: z.string().trim().min(1, "Product is required."),
  quantity: positiveIntSchema("Quantity"),
  note: optionalNoteSchema(),
});

export const stockRequestSchema = z.object({
  product_id: z.string().trim().min(1, "Product is required."),
  requested_qty: positiveIntSchema("Requested quantity"),
  message: optionalTrimmed("Message", LIMITS.stockMessage),
});

export const confirmPaymentSchema = z.object({
  order_id: z.string().trim().min(1, "Order is required."),
  amount: moneySchema("Amount", { min: 0.01 }),
  note: optionalTrimmed("Note", LIMITS.paymentNote),
});

export const placeOrderItemSchema = z.object({
  product_id: z.string().trim().min(1),
  quantity: positiveIntSchema("Quantity"),
});

export const placeOrderSchema = z.object({
  items: z
    .array(placeOrderItemSchema)
    .min(1, "Cart is empty.")
    .max(200, "Too many line items."),
  notes: optionalTrimmed("Order notes", LIMITS.orderNotes),
});

export const signInSchema = z.object({
  login_name: z
    .string()
    .trim()
    .min(1, "Login name is required.")
    .max(LIMITS.loginName, "Login name is too long."),
  password: z
    .string()
    .min(1, "Password is required.")
    .max(LIMITS.passwordMax, "Password is too long."),
});

export const priceChangeSchema = z
  .object({
    change_type: z.enum(["set", "percent", "amount"], {
      error: "Choose how to change the price.",
    }),
    frequency: z.enum(["weekly", "monthly", "adhoc"]).default("adhoc"),
    value: z.coerce
      .number({ error: "Enter a valid price adjustment value." })
      .finite("Enter a valid price adjustment value.")
      .max(LIMITS.priceValueMax, "Value is too large.")
      .min(-LIMITS.priceValueMax, "Value is too large."),
    note: optionalNoteSchema(),
    scope: z.enum(["all", "category", "product"]).default("all"),
    product_id: z.string().trim().optional(),
    category_id: z.string().trim().optional(),
    notify_dealers: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.change_type === "set" && data.value < 0) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "New price cannot be negative.",
      });
    }
    if (data.change_type === "percent" && data.value === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Percent change cannot be zero.",
      });
    }
    if (data.change_type === "amount" && data.value === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "Amount change cannot be zero.",
      });
    }
    if (data.scope === "product" && !data.product_id) {
      ctx.addIssue({
        code: "custom",
        path: ["product_id"],
        message: "Select a product.",
      });
    }
    if (data.scope === "category" && !data.category_id) {
      ctx.addIssue({
        code: "custom",
        path: ["category_id"],
        message: "Select a category.",
      });
    }
  });
