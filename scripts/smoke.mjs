import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { pbkdf2Sync } from 'node:crypto'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.SMOKE_BASE || 'http://localhost:4173'
const CODE = process.env.SMOKE_CODE
const shots = 'shots'

if (!CODE) throw new Error('Falta SMOKE_CODE (código de acceso de la app)')

await mkdir(shots, { recursive: true })

const ACCESS_KEY = pbkdf2Sync(CODE.trim().toLowerCase(), 'uala.access.v1', 200_000, 32, 'sha256').toString(
  'base64',
)

const browser = await chromium.launch({ executablePath: CHROME, headless: true })

const makeContext = async (viewport = { width: 390, height: 844 }) => {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  })
  await context.addInitScript((key) => {
    localStorage.setItem('uala.access.v1', key)
  }, ACCESS_KEY)
  return context
}

const errors = []
const watch = (page) => {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
}

const step = async (name, fn) => {
  try {
    await fn()
    console.log(`OK  ${name}`)
  } catch (error) {
    console.log(`ERR ${name}: ${error.message}`)
    throw error
  }
}

// --- 1. El código de acceso realmente bloquea ---
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  })
  const page = await context.newPage()
  watch(page)

  await step('pide el código de acceso', async () => {
    await page.goto(BASE, { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    const text = await page.locator('body').innerText()
    if (!/ingresá tu código/i.test(text)) throw new Error('No pidió el código')
    await page.screenshot({ path: `${shots}/00-codigo.png`, fullPage: true })
  })

  await step('rechaza un código incorrecto', async () => {
    await page.locator('input').first().fill('codigo-equivocado')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.waitForTimeout(1200)
    if (!(await page.locator('body').innerText()).includes('Código incorrecto')) {
      throw new Error('No rechazó el código')
    }
  })

  await step('entra con el código correcto', async () => {
    await page.locator('input').first().fill(CODE)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await page.waitForTimeout(2500)
    const text = await page.locator('body').innerText()
    if (!/saldo total/i.test(text)) throw new Error('No entró')
    if (!text.includes('5.586.391')) throw new Error('No se ve el saldo esperado')
  })

  await context.close()
}

// --- 2. Uso normal (dispositivo ya autorizado) ---
const context = await makeContext()
const page = await context.newPage()
watch(page)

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
  if (!text.includes('Bonus con tarjeta')) throw new Error('No se ve el bonus')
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
  if (!(await bodyText()).includes('Prueba smoke')) throw new Error('No aparece el movimiento')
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
  if (!text.includes('Código de acceso')) throw new Error('No se ve la seguridad')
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
  if (!(await bodyText()).includes('5.586.391')) throw new Error('No cargó offline')
  await page.screenshot({ path: `${shots}/05-offline.png`, fullPage: true })
  await context.setOffline(false)
})

await step('desktop', async () => {
  const desktopContext = await makeContext({ width: 1280, height: 900 })
  const desktop = await desktopContext.newPage()
  watch(desktop)
  await desktop.goto(BASE, { waitUntil: 'networkidle' })
  await desktop.waitForTimeout(1200)
  await desktop.screenshot({ path: `${shots}/06-desktop.png`, fullPage: true })
  await desktopContext.close()
})

console.log('ERRORES:', errors.length ? errors : 'ninguno')
await browser.close()
