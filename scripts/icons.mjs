import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const svg = (size, padding = 0) => {
  const inner = size - padding * 2
  const scale = inner / 64
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" gradientUnits="userSpaceOnUse" x1="14" y1="42" x2="50" y2="18">
      <stop offset="0" stop-color="#34d399" />
      <stop offset="1" stop-color="#22d3ee" />
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${size * 0.22}" fill="#070b12" />
  <g transform="translate(${padding} ${padding}) scale(${scale})">
    <path d="M14 42 L26 30 L34 36 L50 18" fill="none" stroke="url(#g)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="50" cy="18" r="3.5" fill="#34d399" />
    <path d="M14 50 H50" stroke="#ffffff" stroke-opacity="0.14" stroke-width="3" stroke-linecap="round" />
  </g>
</svg>`
}

await mkdir('public/icons', { recursive: true })
await sharp(Buffer.from(svg(192))).png().toFile('public/icons/icon-192.png')
await sharp(Buffer.from(svg(512))).png().toFile('public/icons/icon-512.png')
await sharp(Buffer.from(svg(512, 64))).png().toFile('public/icons/maskable-512.png')
await sharp(Buffer.from(svg(180))).png().toFile('public/apple-touch-icon.png')
console.log('icons generated')
