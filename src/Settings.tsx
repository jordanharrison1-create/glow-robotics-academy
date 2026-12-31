import { canSave, saveAll } from './api/offline.ts'
import { useState } from 'react'
import { family, student, teacher, useBackend } from './api/client.ts'
import { signOut } from './api/sync.ts'
import { setSettings, settings } from './store.ts'
import { Icon } from './ui/icons.tsx'
import { readPage } from './ui/read.ts'
import { CopyButton, Seg, Sheet, Switch } from './ui/ui.tsx'

export function Settings({ onClose }: { onClose: () => void }) {
  const s = settings.use((x) => x)
  const me = useBackend(student), t = useBackend(teacher), fam = useBackend(family)
  const saved = useBackend((b) => b.saved), [stuck, setStuck] = useState('')
  const leave = (everywhere = false) => void signOut('', everywhere).then(onClose, (e: Error) => setStuck(e.message))
  const read = () => {
    readPage()
    onClose()
  }
  const [kept, setKept] = useState<{ done: number; of: number; missed: number } | null>(null)
  return (
    <Sheet title="Settings" onClose={onClose}>
      {stuck && <p className="note warn" role="alert">{stuck}</p>}
      {me && <div className="card"><div className="row spread"><b>{me.user!.name}</b><span className="note">{me.class.name}. {saved ? 'Saved' : 'Saving'}</span></div><div className="row spread"><span>Comeback code <b className="mono">{me.comeback}</b></span><CopyButton text={me.comeback} /></div><small>Use this code to get your work on another device. Don't share it.</small>{me.family && <><div className="row spread"><span>Family code <b className="mono">{me.family}</b></span><CopyButton text={me.family} /></div><small>A parent or guardian can use this at Sign in. They see your progress, never your reflections or code.</small></>}<div className="row"><button className="btn sm" onClick={() => leave()}>Sign out</button><a className="btn sm ghost" href="/api/mine" download>Download all my work</a></div></div>}
      {t && <div className="card row spread"><span><b>{t.name}</b><small style={{ display: 'block' }}>{t.email}</small></span><span className="row"><button className="btn sm" onClick={() => leave()}>Sign out</button><button className="btn sm ghost" onClick={() => leave(true)}>Sign out on every device</button></span></div>}
      {fam && <div className="card row spread"><span><b>Parent or guardian</b><small style={{ display: 'block' }}>Signed in with a family code</small></span><button className="btn sm" onClick={() => leave()}>Sign out</button></div>}
      <div className="field">Colours<Seg label="Colours" value={s.theme === 'dark' ? 'dark' : 'light'} onChange={(theme) => setSettings({ theme })} options={[['light', 'Bright'], ['dark', 'Dark']]} /></div>
      <div className="field">Text size<Seg label="Text size" value={String(s.size)} onChange={(n) => setSettings({ size: +n })} options={[['100', 'Normal'], ['112', 'Large'], ['125', 'Larger']]} /></div>
      <div className="field">Letters<Seg label="Letters" value={s.font} onChange={(font) => setSettings({ font })} options={[['default', 'Standard'], ['lexend', 'Easier to read']]} /></div>
      <div className="field">Robot view<Seg label="Robot view" value={s.view} onChange={(view) => setSettings({ view })} options={[['3d', '3D'], ['2d', 'Flat map']]} /></div>
      <div className="field">3D detail<Seg label="3D detail" value={s.quality} onChange={(quality) => setSettings({ quality })} options={[['auto', 'Automatic'], ['high', 'High'], ['mid', 'Medium'], ['low', 'Low']]} /></div>
      <div>
        <Switch on={s.contrast} onChange={(contrast) => setSettings({ contrast })} label="High contrast" />
        <Switch on={!s.motion} onChange={(v) => setSettings({ motion: !v })} label="Less movement" line="Turns off camera moves and animations" />
        <Switch on={s.sound} onChange={(sound) => setSettings({ sound })} label="Sound" />
        <Switch on={s.relaxed} onChange={(relaxed) => setSettings({ relaxed })} label="Relaxed mode" line="No time limits in the boss mission" />
      </div>
      {canSave() && <div className="card row spread"><span><b>Work without Wi-Fi</b><small style={{ display: 'block' }}>{kept ? (kept.missed > 3 ? 'The connection dropped. Try again when it is back.' : kept.done >= kept.of ? 'Everything is on this device.' : `Saving, ${kept.done} of ${kept.of}`) : 'The next two lessons save themselves. This saves all of it, about 12 MB.'}</small></span>{(!kept || kept.missed > 3) && <button className="btn sm" onClick={() => { setKept({ done: 0, of: 1, missed: 0 }); saveAll((done, of, missed) => setKept({ done, of, missed })) }}>Save it all</button>}</div>}
      {'speechSynthesis' in window && <div className="row"><button className="btn" onClick={read}><Icon id="speaker" />Read this page aloud</button><button className="btn ghost" onClick={() => speechSynthesis.cancel()}>Stop reading</button></div>}
    </Sheet>
  )
}
