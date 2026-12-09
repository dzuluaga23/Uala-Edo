import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, runEngine } from './engine'
import { formatCents, parseMoneyToCents } from './money'
import type { Account, Movement, Settings } from './types'

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 'acc',
  name: 'Mi dinero',
  position: 0,
  openingDate: '2026-01-01',
  openingCents: 100_000_000,
  archived: false,
  rev: 1,
  ...overrides,
})

const movement = (overrides: Partial<Movement> = {}): Movement => ({
  id: crypto.randomUUID(),
  accountId: 'acc',
  date: '2026-01-05',
  kind: 'in',
  amountCents: 10_000_000,
  note: null,
  deleted: false,
  createdAt: '2026-01-05T12:00:00.000Z',
  rev: 1,
  ...overrides,
})

const settings = (overrides: Partial<Settings> = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  ...overrides,
})

describe('dinero', () => {
  it('formatea y parsea pesos colombianos', () => {
    expect(formatCents(558_639_129)).toContain('5.586.391')
    expect(parseMoneyToCents('$ 5.586.391')).toBe(558_639_100)
    expect(parseMoneyToCents('')).toBe(0)
  })
})

describe('motor de intereses', () => {
  it('sin movimientos capitaliza el interés diario', () => {
    const view = runEngine([account()], [], settings(), '2026-01-02')
    expect(view.days).toHaveLength(2)

    const daily = Math.pow(1.05, 1 / 365) - 1
    expect(view.days[0].interest).toBeCloseTo(100_000_000 * daily, 4)
    expect(view.days[1].interest).toBeCloseTo(100_000_000 * (1 + daily) * daily, 4)
    // El interés del día se acredita al saldo al día siguiente.
    expect(view.totalBalance).toBeCloseTo(100_000_000 * (1 + daily), 4)
  })

  it('un ingreso sube el saldo y el interés del día siguiente', () => {
    const base = runEngine([account()], [], settings(), '2026-01-06')
    const withIncome = runEngine([account()], [movement()], settings(), '2026-01-06')

    expect(withIncome.totalBalance - base.totalBalance).toBeGreaterThan(10_000_000)
    expect(withIncome.days[5].interest).toBeGreaterThan(base.days[5].interest)
  })

  it('un retiro baja el saldo', () => {
    const view = runEngine(
      [account()],
      [movement({ kind: 'out', amountCents: 20_000_000, date: '2026-01-03' })],
      settings(),
      '2026-01-03',
    )
    expect(view.totalBalance).toBeGreaterThan(80_000_000)
    expect(view.totalBalance).toBeLessThan(80_100_000)
    expect(view.months[0].expense).toBe(20_000_000)
  })

  it('el gasto con tarjeta no califica sin llegar a la meta', () => {
    const view = runEngine(
      [account()],
      [movement({ kind: 'card', amountCents: 20_000_000, date: '2026-01-10' })],
      settings({ cardGoalCents: 40_000_000 }),
      '2026-01-10',
    )
    expect(view.months[0].cardSpend).toBe(20_000_000)
    expect(view.months[0].qualified).toBe(false)
    expect(view.months[0].interestBonus).toBe(0)
    expect(view.cardRemaining).toBe(20_000_000)
    expect(view.cardProgress).toBeCloseTo(0.5, 2)
  })

  it('el bonus se activa al llegar a la meta', () => {
    const view = runEngine(
      [account()],
      [movement({ kind: 'card', amountCents: 40_000_000, date: '2026-01-10' })],
      settings({ cardGoalCents: 40_000_000 }),
      '2026-01-10',
    )
    expect(view.months[0].qualified).toBe(true)
    expect(view.months[0].interestBonus).toBeGreaterThan(0)
    expect(view.monthInterest).toBeGreaterThan(view.monthInterestBase)
  })

  it('suma el gasto inicial ya realizado este mes', () => {
    const view = runEngine(
      [account()],
      [],
      settings({
        cardGoalCents: 40_000_000,
        cardSpendSeed: { month: '2026-01', cents: 18_765_200 },
      }),
      '2026-01-10',
    )
    expect(view.months[0].cardSpend).toBe(18_765_200)
    expect(view.months[0].qualified).toBe(false)
  })

  it('el seed solo aplica al mes indicado', () => {
    const view = runEngine(
      [account()],
      [],
      settings({ cardSpendSeed: { month: '2026-02', cents: 18_765_200 } }),
      '2026-01-10',
    )
    expect(view.months[0].cardSpend).toBe(0)
  })

  it('ignora cuentas archivadas y suma las activas', () => {
    const second = account({
      id: 'acc2',
      name: 'Madrina',
      position: 1,
      openingCents: 50_000_000,
    })
    const view = runEngine([account(), second, account({ id: 'old', archived: true })], [], settings(), '2026-01-01')
    expect(view.accounts).toHaveLength(2)
    expect(view.totalBalance).toBe(150_000_000)
  })

  it('ignora movimientos eliminados', () => {
    const view = runEngine(
      [account()],
      [movement({ deleted: true })],
      settings(),
      '2026-01-06',
    )
    expect(view.months[0].income).toBe(0)
    expect(view.totalBalance).toBeLessThan(101_000_000)
  })
})
