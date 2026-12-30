// After a preview build: turn each packed shape (.bin) into text (.json), which every visitor to the preview can load.
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
for (const dir of ['people', 'props']) {
  const at = new URL(`../dist-preview/art/world/${dir}/`, import.meta.url)
  for (const f of readdirSync(at)) {
    if (f.endsWith('.bin')) writeFileSync(new URL(f.replace(/bin$/, 'json'), at), JSON.stringify(readFileSync(new URL(f, at)).toString('base64')))
    if (/\.bin(\.br|\.gz)?$/.test(f)) rmSync(new URL(f, at))
  }
}
