import { chromium } from 'playwright-core'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.SMOKE_BASE || 'http://localhost:4173'
const OLD = process.env.CODE_OLD
const NEW = process.env.CODE_NEW

if (!OLD || !NEW) throw new Error('Faltan CODE_OLD y CODE_NEW')

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const options = {
  viewport: { width: 390, height: 844 },
  locale: 'es-CO',
  timezoneId: 'America/Bogota',
}

const text = (page) => page.locator('body').innerText()

// --- Dispositivo nuevo que entra con el código viejo ---
const ctxA = await browser.newContext(options)
const a = await ctxA.newPage()
await a.goto(BASE, { waitUntil: 'networkidle' })
await a.waitForTimeout(900)
await a.locator('input').first().fill(OLD)
await a.getByRole('button', { name: 'Entrar' }).click()
await a.waitForTimeout(2500)
if (!/saldo total/i.test(await text(a))) throw new Error('No entró con el código viejo')

await a.getByRole('button', { name: 'Ajustes' }).last().click()
await a.waitForTimeout(500)
await a.getByRole('button', { name: 'Cambiar', exact: true }).click()
await a.waitForTimeout(400)

const dialog = a.locator('[role="dialog"]')
await dialog.locator('input').nth(0).fill(OLD)
await dialog.locator('input').nth(1).fill(NEW)
await dialog.locator('input').nth(2).fill(NEW)
await dialog.getByRole('button', { name: 'Guardar código' }).click()
await a.waitForTimeout(2200)

if (!(await text(a)).includes('Código de acceso actualizado')) throw new Error('No confirmó el cambio')
console.log('OK  cambió el código')

await a.reload({ waitUntil: 'networkidle' })
await a.waitForTimeout(1800)
if (!/saldo total/i.test(await text(a))) throw new Error('Quedó afuera tras cambiar el código')
console.log('OK  este dispositivo sigue adentro con la clave nueva')

// --- Dispositivo nuevo ---
const ctxB = await browser.newContext(options)
const b = await ctxB.newPage()
await b.goto(BASE, { waitUntil: 'networkidle' })
await b.waitForTimeout(900)

await b.locator('input').first().fill(OLD)
await b.getByRole('button', { name: 'Entrar' }).click()
await b.waitForTimeout(1800)
if (!(await text(b)).includes('Código incorrecto')) {
  throw new Error('El código viejo todavía funciona')
}
console.log('OK  el código viejo ya no entra')

await b.locator('input').first().fill(NEW)
await b.getByRole('button', { name: 'Entrar' }).click()
await b.waitForTimeout(2500)
if (!/saldo total/i.test(await text(b))) throw new Error('El código nuevo no entró')
console.log('OK  el código nuevo entra')

await browser.close()
