export function formatCents(cents: number, decimals = 0): string {
  const value = cents / 100
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/** Input sin símbolo ni decimales: 12.345.678 */
export function formatNumber(cents: number): string {
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.round(cents / 100))
}

export function parseMoneyToCents(text: string): number {
  const digits = text.replace(/[^\d]/g, '')
  if (!digits) return 0
  return Number(digits) * 100
}

export function centsToInput(cents: number): string {
  const value = Math.round(Math.abs(cents) / 100)
  return value ? formatNumber(value * 100) : ''
}

export function signedCents(cents: number): string {
  const abs = formatCents(Math.abs(cents))
  return `${cents < 0 ? '−' : '+'}${abs}`
}

export function compactCents(cents: number): string {
  const value = Math.abs(cents) / 100
  if (value >= 1_000_000) {
    return `$${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1).replace('.', ',')}M`
  }
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`
  return formatCents(cents)
}
