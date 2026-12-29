// The still pictures behind the opening robot. Run `npm run dev -- --port 5199`, then: node scripts/pictures/hero.cjs
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 900, height: 1200 } })
  await p.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0;background:none">' }))
  for (const k of ['line', 'real']) {
    await p.goto('http://localhost:5199/blank.html')
    await p.evaluate(async (k) => { const { Draft } = await import('/src/three/draft.ts'), c = document.createElement('canvas'); c.style.cssText = 'width:900px;height:1200px'; document.body.append(c); const d = new Draft(c, false); d.size(900, 1200); if (k === 'real') { d.finish(); d.built = 1; for (let i = 0; i < 4; i++) d.tick(0.001) } d.tick(0.001) }, k)
    await p.screenshot({ path: `/tmp/exo-${k}.png`, omitBackground: true })
    execFileSync('python3', ['-c', `from PIL import Image; Image.open('/tmp/exo-${k}.png').save('public/art/exo-${k}.webp', quality=${k === 'line' ? 60 : 80}, method=6)`])
  }
  await b.close()
})()
