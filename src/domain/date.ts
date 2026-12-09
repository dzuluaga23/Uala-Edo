import type { ISODate } from './types'

const pad = (value: number) => String(value).padStart(2, '0')

export function toISO(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function todayISO(): ISODate {
  return toISO(new Date())
}

export function parseISO(iso: ISODate): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, (month ?? 1) - 1, day ?? 1, 12, 0, 0, 0)
}

export function addDays(iso: ISODate, amount: number): ISODate {
  const date = parseISO(iso)
  date.setDate(date.getDate() + amount)
  return toISO(date)
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = []
  if (from > to) return out
  let current = from
  while (current <= to) {
    out.push(current)
    current = addDays(current, 1)
  }
  return out
}

export function monthOf(iso: ISODate): string {
  return iso.slice(0, 7)
}

export function monthStart(month: string): ISODate {
  return `${month}-01`
}

export function monthEnd(month: string): ISODate {
  const [year, m] = month.split('-').map(Number)
  return toISO(new Date(year, m, 0))
}

export function daysInMonth(month: string): number {
  const [year, m] = month.split('-').map(Number)
  return new Date(year, m, 0).getDate()
}

export function addMonths(month: string, amount: number): string {
  const [year, m] = month.split('-').map(Number)
  const date = new Date(year, m - 1 + amount, 1)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

export function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number)
  const text = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(
    new Date(year, m - 1, 1),
  )
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function shortMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number)
  const name = new Intl.DateTimeFormat('es-CO', { month: 'short' })
    .format(new Date(year, m - 1, 1))
    .replace('.', '')
  return name.charAt(0).toUpperCase() + name.slice(1)
}

export function dayLabel(iso: ISODate): string {
  const today = todayISO()
  if (iso === today) return 'Hoy'
  if (iso === addDays(today, -1)) return 'Ayer'
  const date = parseISO(iso)
  const formatted = new Intl.DateTimeFormat('es-CO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(date)
    .replace(/\./g, '')
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}

export function longDate(iso: ISODate): string {
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseISO(iso))
}

export function shortDate(iso: ISODate): string {
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' })
    .format(parseISO(iso))
    .replace('.', '')
}

export function relativeTime(iso: string): string {
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  if (diff < 60_000) return 'hace un momento'
  if (diff < 3_600_000) return `hace ${Math.floor(diff / 60_000)} min`
  if (diff < 86_400_000) return `hace ${Math.floor(diff / 3_600_000)} h`
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' }).format(date)
}
