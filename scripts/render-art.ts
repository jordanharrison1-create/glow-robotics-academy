// Renders the mission pictures from the real 3D scenes, so the art always matches the product and
// there are no stock photos to license. Needs a dev server: npx vite --port 5199, then npm run art.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { ART } from './art-shots.ts'

const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ?? '/opt/node-tools/')('playwright')
const only = process.argv.slice(2)
mkdirSync('public/art', { recursive: true })
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
page.on('pageerror', (e: Error) => console.error(e.message))
await page.goto('http://localhost:5199/scripts/art.html')
await page.waitForFunction('window.ready', null, { timeout: 60_000 })
for (const [name, shot] of Object.entries(ART)) {
  if (only.length && !only.includes(name)) continue
  const r = await page.evaluate((o: unknown) => (window as unknown as { shot: (o: unknown) => Promise<{ url: string; calls: number; tris: number }> }).shot(o), { w: 960, h: 640, q: 0.8, ...shot })
  const file = Buffer.from(r.url.split(',')[1], 'base64')
  writeFileSync(`public/art/${name}.webp`, file)
  console.log(name, `${Math.round(file.length / 1024)} KB`)
}
await browser.close()
