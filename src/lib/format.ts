export function formatCurrency(amount: number): string {
  const rounded = Math.round(amount)
  const abs = Math.abs(rounded)
  const formatted = abs.toLocaleString('en-US')
  return rounded < 0 ? `(${formatted})` : formatted
}
