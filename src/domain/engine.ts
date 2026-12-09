import { daysInMonth, eachDay, monthEnd, monthLabel, monthOf, todayISO } from './date'
import type {
  Account,
  AccountView,
  AppView,
  DayPoint,
  ISODate,
  MonthSummary,
  Movement,
  Settings,
} from './types'

export const DEFAULT_SETTINGS: Settings = {
  baseRateEA: 5,
  bonusRateEA: 5.5,
  cardGoalCents: 40_000_000,
  dayBasis: 365,
  cardSpendSeed: null,
  locale: 'es-CO',
  currency: 'COP',
}

const growth = (rate: number, days: number, basis: number) =>
  Math.pow(1 + rate / 100, days / basis) - 1

const average = (values: number[]) =>
  values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0

function emptyView(): AppView {
  return {
    days: [],
    months: [],
    totalBalance: 0,
    todayInterest: 0,
    monthInterest: 0,
    monthInterestBase: 0,
    monthBonus: 0,
    monthProjected: 0,
    monthIncome: 0,
    monthExpense: 0,
    monthCardSpend: 0,
    cardQualified: false,
    cardRemaining: 0,
    cardProgress: 0,
    accounts: [],
    currentMonth: null,
  }
}

export function runEngine(
  accounts: Account[],
  movements: Movement[],
  settings: Settings,
  to: ISODate = todayISO(),
): AppView {
  const active = accounts
    .filter((account) => !account.archived)
    .sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))

  if (!active.length) return emptyView()

  const start = active.reduce(
    (min, account) => (account.openingDate < min ? account.openingDate : min),
    active[0].openingDate,
  )
  if (start > to) return emptyView()

  const live = movements.filter((movement) => !movement.deleted)
  const byAccountDay = new Map<string, Movement[]>()
  for (const movement of live) {
    const key = `${movement.accountId}|${movement.date}`
    const list = byAccountDay.get(key) ?? []
    list.push(movement)
    byAccountDay.set(key, list)
  }

  const balances = new Map<string, number>(active.map((account) => [account.id, 0]))
  const pendingInterest = new Map<string, number>(active.map((account) => [account.id, 0]))
  const dailyRate = growth(settings.baseRateEA, 1, settings.dayBasis)

  const days: DayPoint[] = []
  const perAccountInterest = new Map<string, number>()

  for (const date of eachDay(start, to)) {
    let interest = 0
    let income = 0
    let expense = 0
    let card = 0
    let closing = 0

    for (const account of active) {
      if (date < account.openingDate) continue

      let balance = balances.get(account.id) ?? 0
      if (date === account.openingDate) balance = account.openingCents

      const list = byAccountDay.get(`${account.id}|${date}`) ?? []
      let net = 0
      for (const movement of list) {
        if (movement.kind === 'in') {
          net += movement.amountCents
          income += movement.amountCents
        } else {
          net -= movement.amountCents
          expense += movement.amountCents
          if (movement.kind === 'card') card += movement.amountCents
        }
      }
      balance += net
      balance += pendingInterest.get(account.id) ?? 0

      const gained = balance * dailyRate
      pendingInterest.set(account.id, gained)
      interest += gained
      perAccountInterest.set(account.id, (perAccountInterest.get(account.id) ?? 0) + gained)

      balances.set(account.id, balance)
      closing += balance
    }

    days.push({ date, month: monthOf(date), interest, income, expense, card, balance: closing })
  }

  const monthKeys = [...new Set(days.map((day) => day.month))]
  const months: MonthSummary[] = monthKeys.map((month) => {
    const monthDays = days.filter((day) => day.month === month)
    const elapsed = monthDays.length
    const full = daysInMonth(month)
    const avg = average(monthDays.map((day) => day.balance))
    const base = monthDays.reduce((total, day) => total + day.interest, 0)
    const seed =
      settings.cardSpendSeed && settings.cardSpendSeed.month === month ? settings.cardSpendSeed.cents : 0
    let cardSpend = monthDays.reduce((total, day) => total + day.card, 0) + seed
    cardSpend = Math.round(cardSpend)
    const goal = Math.max(1, settings.cardGoalCents)
    const qualified = cardSpend >= goal
    const bonus = qualified ? avg * (growth(settings.bonusRateEA, elapsed, settings.dayBasis) - growth(settings.baseRateEA, elapsed, settings.dayBasis)) : 0
    const projected = avg * (growth(settings.bonusRateEA, full, settings.dayBasis) - growth(settings.baseRateEA, full, settings.dayBasis))
    const end = monthEnd(month)

    return {
      month,
      label: monthLabel(month),
      days: monthDays,
      avgBalance: avg,
      closing: monthDays[monthDays.length - 1]?.balance ?? 0,
      interestBase: base,
      interestBonus: bonus,
      interest: base + bonus,
      projectedInterest: base + projected,
      income: monthDays.reduce((total, day) => total + day.income, 0),
      expense: monthDays.reduce((total, day) => total + day.expense, 0) + seed,
      cardSpend,
      qualified,
      remaining: Math.max(0, goal - cardSpend),
      progress: Math.min(1, cardSpend / goal),
      complete: (monthDays[monthDays.length - 1]?.date ?? '') >= end,
    }
  })

  const last = days[days.length - 1]
  const currentMonthKey = monthOf(to)
  const currentMonth = months.find((month) => month.month === currentMonthKey) ?? null

  const accountViews: AccountView[] = active.map((account) => ({
    account,
    balance: balances.get(account.id) ?? 0,
    todayInterest: perAccountInterest.get(account.id) ?? 0,
    monthInterest: 0,
  }))

  const view: AppView = {
    days,
    months,
    totalBalance: last?.balance ?? 0,
    todayInterest: last?.interest ?? 0,
    monthInterest: currentMonth ? currentMonth.interest : 0,
    monthInterestBase: currentMonth ? currentMonth.interestBase : 0,
    monthBonus: currentMonth ? currentMonth.interestBonus : 0,
    monthProjected: currentMonth ? currentMonth.projectedInterest : 0,
    monthIncome: currentMonth ? currentMonth.income : 0,
    monthExpense: currentMonth ? currentMonth.expense : 0,
    monthCardSpend: currentMonth ? currentMonth.cardSpend : 0,
    cardQualified: currentMonth ? currentMonth.qualified : false,
    cardRemaining: currentMonth ? currentMonth.remaining : settings.cardGoalCents,
    cardProgress: currentMonth ? currentMonth.progress : 0,
    accounts: accountViews,
    currentMonth,
  }

  return view
}

export function monthOfMovement(movement: Movement): string {
  return monthOf(movement.date)
}
