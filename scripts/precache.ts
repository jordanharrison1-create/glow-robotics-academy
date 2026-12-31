// After the build: lists every file for offline use, and makes small .br copies for slow school Wi-Fi.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const files: string[] = []
const walk = (dir: string) => readdirSync(dir).forEach((f) => { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (!p.endsWith('.br')) files.push(p) })
walk('dist')
const LATIN = /-(cyrillic|greek|vietnamese)(-ext)?-/
const keep = files.filter((f) => !f.endsWith('sw.js') && !f.endsWith('.mp4') && !f.endsWith('.html') && !LATIN.test(f) && !f.includes('lexend-latin-ext') && !f.endsWith('share.jpg')).map((f) => f.slice(4).replaceAll('\\', '/'))
const print = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 8)
// Code, main fonts and icons at once. Pictures, printed pages and spare fonts later.
const isCore = (f: string) => /\.(js|css|webmanifest|png)$/.test(f) || /(goldman|barlow|jetbrains-mono)-latin-[^e]/.test(f)
// People and furniture are saved the first time a place shows them. Until then that place has its drawn stand-ins.
const core = keep.filter(isCore), rest = keep.filter((f) => !isCore(f) && !/^\/art\/world\/(people|props)\//.test(f))
const version = createHash('sha256').update(files.map((f) => f + createHash('sha256').update(readFileSync(f)).digest('hex')).join()).digest('hex').slice(0, 10)
const sw = readFileSync('dist/sw.js', 'utf8').replace("'dev'", `'${version}'`).replace('CORE = {}', `CORE = ${JSON.stringify(Object.fromEntries([['/', print('dist/index.html')], ...core.map((f) => [f, print(`dist${f}`)])]))}`).replace('REST = {}', `REST = ${JSON.stringify(Object.fromEntries(rest.map((f) => [f, print(`dist${f}`)])))}`)
writeFileSync('dist/sw.js', sw)
for (const f of files) if (/\.(js|css|html|webmanifest|svg|bin)$/.test(f)) { const b = readFileSync(f); writeFileSync(`${f}.br`, brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } })) }

// iPads that stop at iPadOS 15 cannot read these, and would show no robot at all.
for (const f of files) if (/\.js$/.test(f)) {
  const bad = /\bstatic\s*\{|\(\?<[=!]|\.(?:findLast|toSorted|toReversed|toSpliced)\(|Object\.groupBy|\.roundRect\(/.exec(readFileSync(f, 'utf8'))
  if (bad) { console.error(`${f} uses "${bad[0]}", which iPadOS 15 cannot run.`); process.exit(1) }
}

// The first page must stay small. This stops the build if it grows past the limit in the brief.
const html = readFileSync('dist/index.html', 'utf8')
const first = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1])
const size = first.reduce((n, f) => n + statSync(`dist${f}.br`).size, 0)
const weigh = (l: string[]) => (l.reduce((n, f) => n + statSync(existsSync(`dist${f}.br`) ? `dist${f}.br` : `dist${f}`).size, 0) / 1048576).toFixed(1)
console.log(`First page: ${Math.round(size / 1024)} KB of code. Offline copy: ${weigh(core)} MB at once, ${weigh(rest)} MB later. Version ${version}.`)
if (size > 300 * 1024) { console.error('The first page is over 300 KB. Load something later.'); process.exit(1) }
