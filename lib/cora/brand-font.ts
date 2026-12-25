/** Tailwind classes for Cora wordmark typography (Atyp Display). */
export const CORA_BRAND_FONT_CLASS =
  process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_CC_SKIP_ATYP === "1"
    ? "font-sans font-light tracking-[-0.03em]"
    : "font-atyp-display font-light tracking-[-0.03em]"
