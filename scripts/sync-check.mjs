import { chromium } from 'playwright-core'
import { pbkdf2Sync } from 'node:crypto'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.SMOKE_BASE || 'http://localhost:4173'
const CODE = process.env.SMOKE_CODE

if (!CODE) throw new Error('Falta SMOKE_CODE (código de acceso de la app)')

const ACCESS_KEY = pbkdf2Sync(CODE.trim().toLowerCase(), 'uala.access.v1', 200_000, 32, 'sha256').toString(
  'base64',
)

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const makeContext = async (viewport) => {
  const context = await browser.newContext({ viewport, locale: 'es-CO', timezoneId: 'America/Bogota' })
  await context.addInitScript((key) => {
    localStorage.setItem('uala.access.v1', key)
  }, ACCESS_KEY)
  return context
}

const a = await makeContext({ width: 390, height: 844 })
const b = await makeContext({ width: 1280, height: 900 })
const phone = await a.newPage()
const desktop = await b.newPage()

const text = (page) => page.locator('body').innerText()
const waitFor = async (page, needle, present, limit = 25_000) => {
  const start = Date.now()
  while (Date.now() - start < limit) {
    const body = await text(page)
    if (body.includes(needle) === present) return Math.round((Date.now() - start) / 100) / 10
    await page.waitForTimeout(500)
  }
  throw new Error(`${needle} no ${present ? 'apareció' : 'desapareció'} en ${limit / 1000}s`)
}

console.log('abriendo ambos dispositivos…')
await Promise.all([
  phone.goto(BASE, { waitUntil: 'networkidle' }),
  desktop.goto(BASE, { waitUntil: 'networkidle' }),
])
await Promise.all([phone.waitForTimeout(1500), desktop.waitForTimeout(1500)])

console.log('celular: creando ingreso de $54.321')
await phone.getByRole('button', { name: 'Ingresar' }).click()
await phone.waitForTimeout(350)
const dialog = phone.locator('[role="dialog"]')
await dialog.locator('input[inputmode="numeric"]').first().fill('54321')
await dialog.locator('input[placeholder*="sueldo"]').fill('Sync test')
await dialog.getByRole('button', { name: 'Guardar' }).click()

console.log(`compu: aparece en ${await waitFor(desktop, 'Sync test', true)} s`)

await desktop.getByText('Sync test').last().click()
await desktop.waitForTimeout(400)
const dialogB = desktop.locator('[role="dialog"]')
await dialogB.getByRole('button', { name: 'Eliminar' }).click()
await dialogB.getByRole('button', { name: '¿Eliminar?' }).click()

console.log(`celular: desaparece en ${await waitFor(phone, 'Sync test', false)} s`)

await browser.close()
