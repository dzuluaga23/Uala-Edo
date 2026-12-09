export type ISODate = string

export type MovementKind = 'in' | 'out' | 'card'

export interface Settings {
  baseRateEA: number
  bonusRateEA: number
  cardGoalCents: number
  dayBasis: number
  cardSpendSeed: { month: string; cents: number } | null
  locale: string
  currency: string
}

export interface Account {
  id: string
  name: string
  position: number
  openingDate: ISODate
  openingCents: number
  archived: boolean
  rev: number
}

export interface Movement {
  id: string
  accountId: string
  date: ISODate
  kind: MovementKind
  amountCents: number
  note?: string | null
  deleted: boolean
  createdAt: string
  rev: number
}

export interface DayPoint {
  date: ISODate
  month: string
  interest: number
  income: number
  expense: number
  card: number
  balance: number
}

export interface MonthSummary {
  month: string
  label: string
  days: DayPoint[]
  avgBalance: number
  closing: number
  interestBase: number
  interestBonus: number
  interest: number
  projectedInterest: number
  income: number
  expense: number
  cardSpend: number
  qualified: boolean
  remaining: number
  progress: number
  complete: boolean
}

export interface AccountView {
  account: Account
  balance: number
  todayInterest: number
  monthInterest: number
}

export interface AppView {
  days: DayPoint[]
  months: MonthSummary[]
  totalBalance: number
  todayInterest: number
  monthInterest: number
  monthInterestBase: number
  monthBonus: number
  monthProjected: number
  monthIncome: number
  monthExpense: number
  monthCardSpend: number
  cardQualified: boolean
  cardRemaining: number
  cardProgress: number
  accounts: AccountView[]
  currentMonth: MonthSummary | null
}

export interface Snapshot {
  settings: Settings
  accounts: Account[]
  movements: Movement[]
  lastRev: number
  savedAt: string
}
