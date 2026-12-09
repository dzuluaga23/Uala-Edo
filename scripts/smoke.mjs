import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.SMOKE_BASE || 'http://localhost:4173'
const shots = 'shots'

await mkdir(shots, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'es-CO',
  timezoneId: 'America/Bogota',
})
const page = await context.newPage()
const errors = []
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`)
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

const step = async (name, fn) => {
  try {
    await fn()
    console.log(`OK  ${name}`)
  } catch (error) {
    console.log(`ERR ${name}: ${error.message}`)
    await page.screenshot({ path: `${shots}/error.png`, fullPage: true })
    throw error
  }
}

const bodyText = () => page.locator('body').innerText()
const balance = async () => {
  const text = await page.locator('p.num').first().innerText()
  return Number(text.replace(/[^\d]/g, ''))
}

await step('carga inicial', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const text = await bodyText()
  if (!/saldo total/i.test(text)) throw new Error('No se ve el resumen')
  if (!text.includes('5.586.391')) throw new Error('No se ve el saldo esperado')
  if (!text.includes('En línea')) throw new Error('No está sincronizando')
  await page.screenshot({ path: `${shots}/01-inicio.png`, fullPage: true })
})

const before = await balance()

await step('registrar ingreso', async () => {
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForTimeout(350)
  const dialog = page.locator('[role="dialog"]')
  await dialog.locator('input[inputmode="numeric"]').first().fill('123456')
  await dialog.locator('input[placeholder*="sueldo"]').fill('Prueba smoke')
  await page.screenshot({ path: `${shots}/02-nuevo.png` })
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await page.waitForTimeout(1600)
  const after = await balance()
  if (after - before < 123_400) throw new Error(`El saldo no subió (${before} → ${after})`)
})

await step('ver en movimientos', async () => {
  await page.getByRole('button', { name: 'Movimientos' }).last().click()
  await page.waitForTimeout(600)
  const text = await bodyText()
  if (!text.includes('Prueba smoke')) throw new Error('No aparece el movimiento')
  await page.screenshot({ path: `${shots}/03-movimientos.png`, fullPage: true })
})

await step('editar movimiento', async () => {
  await page.getByText('Prueba smoke').last().click()
  await page.waitForTimeout(400)
  const dialog = page.locator('[role="dialog"]')
  await dialog.locator('input[placeholder*="sueldo"]').fill('Prueba editada')
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await page.waitForTimeout(1200)
  if (!(await bodyText()).includes('Prueba editada')) throw new Error('No se editó')
})

await step('eliminar movimiento', async () => {
  await page.getByText('Prueba editada').last().click()
  await page.waitForTimeout(400)
  const dialog = page.locator('[role="dialog"]')
  await dialog.getByRole('button', { name: 'Eliminar' }).click()
  await dialog.getByRole('button', { name: '¿Eliminar?' }).click()
  await page.waitForTimeout(1500)
  if ((await bodyText()).includes('Prueba editada')) throw new Error('No se eliminó')
})

await step('vuelve al saldo original', async () => {
  await page.getByRole('button', { name: 'Inicio' }).last().click()
  await page.waitForTimeout(1200)
  const after = await balance()
  if (Math.abs(after - before) > 5) throw new Error(`Saldo distinto: ${before} → ${after}`)
})

await step('ajustes', async () => {
  await page.getByRole('button', { name: 'Ajustes' }).last().click()
  await page.waitForTimeout(500)
  const text = await bodyText()
  if (!text.includes('Tasas y meta')) throw new Error('No se ven los ajustes')
  await page.screenshot({ path: `${shots}/04-ajustes.png`, fullPage: true })
})

await step('persistencia al recargar', async () => {
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(1400)
  if (!(await bodyText()).includes('5.586.391')) throw new Error('No persistió el saldo')
})

await step('funciona sin internet', async () => {
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(2500)
  const text = await bodyText()
  if (!text.includes('5.586.391')) throw new Error('No cargó offline')
  await page.screenshot({ path: `${shots}/05-offline.png`, fullPage: true })
  await context.setOffline(false)
})

await step('desktop', async () => {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await desktop.goto(BASE, { waitUntil: 'networkidle' })
  await desktop.waitForTimeout(1200)
  await desktop.screenshot({ path: `${shots}/06-desktop.png`, fullPage: true })
  await desktop.close()
})

console.log('ERRORES:', errors.length ? errors : 'ninguno')
await browser.close()
