// node scripts/pictures/crowd.cjs out.png (needs `vite --port 5199`), then save it as public/art/world/crowd.webp
const { chromium } = require('playwright'), fs = require('fs')
;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage()
  p.on('pageerror', (e) => console.log(e.message))
  await p.goto('http://localhost:5199/scripts/pictures/crowd.html'); await p.waitForFunction(() => document.title === 'done', null, { timeout: 60000 })
  fs.writeFileSync(process.argv[2], Buffer.from((await p.evaluate(() => document.querySelector('canvas').toDataURL())).split(',')[1], 'base64')); await b.close()
})()
