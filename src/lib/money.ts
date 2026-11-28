// P6: BRL, integer cents, shown as R$ (pt-BR format).
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** `R$ 250,00` (Intl uses a non-breaking space after R$). */
export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** `250`, `250,5`, `250,50`, `250.50` → cents. No thousand separators. Null if not an amount. */
export function parseReaisToCents(input: string): number | null {
  const s = input.trim();
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s.replace(",", ".")) * 100);
}
