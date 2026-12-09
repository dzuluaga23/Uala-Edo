import { chromium } from 'playwright-core'
import fs from 'node:fs'

const executablePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const base = process.env.SHOT_BASE || 'http://localhost:4173/'
const out = 'shots'
fs.mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ executablePath, headless: true })
const errors = []

async function shot(name, width, height, after) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
  })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[${name}] ${msg.text()}`)
  })
  page.on('pageerror', (err) => errors.push(`[${name}] pageerror: ${err.message}`))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  if (after) await after(page)
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true })
  await context.close()
}

await shot('home', 390, 844)
await shot('movements', 390, 844, async (page) => {
  await page.getByRole('button', { name: 'Movimientos' }).last().click()
  await page.waitForTimeout(600)
})
await shot('settings', 390, 844, async (page) => {
  await page.getByRole('button', { name: 'Ajustes' }).last().click()
  await page.waitForTimeout(600)
})
await shot('desktop', 1280, 900)

await browser.close()
console.log(errors.length ? errors.join('\n') : 'sin errores de consola')
