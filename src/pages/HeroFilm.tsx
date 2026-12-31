import { useEffect, useRef, useState } from 'react'
import { settings } from '../store.ts'
import { asset, cx } from '../ui/ui.tsx'
import { NOTES } from './hero-notes.ts'

// The top of the front page: a drawing that is built into a robot, then stays alive. Two films made by Jordan,
// one for the build and one that loops. The films hold no words. Every label here is drawn on top, timed to the film.

const W = 1080, H = 1440
/** Where each part is in the film: middle, then half its width and height. Left and right are as you look at it. */
const SPOT: Record<string, [x: number, y: number, w: number, h: number]> = {
  head: [540, 180, 70, 96], neck: [540, 300, 78, 26], chest: [540, 415, 118, 96], power: [540, 548, 72, 54], core: [540, 640, 62, 74],
  shoulderL: [318, 330, 86, 118], shoulderR: [762, 330, 86, 118], upperL: [318, 468, 54, 40], upperR: [762, 468, 54, 40], elbowL: [311, 524, 46, 40], elbowR: [768, 524, 46, 40],
  forearmL: [268, 618, 66, 90], forearmR: [812, 618, 66, 90], handL: [272, 768, 54, 76], handR: [810, 768, 54, 76], hipL: [398, 612, 48, 48], hipR: [682, 612, 48, 48],
  thighL: [402, 770, 84, 120], thighR: [680, 770, 84, 120], kneeL: [414, 966, 66, 62], kneeR: [666, 966, 66, 62], shinL: [378, 1110, 66, 100], shinR: [702, 1110, 66, 100],
  ankleL: [352, 1262, 48, 44], ankleR: [728, 1262, 48, 44], footL: [326, 1350, 80, 50], footR: [752, 1350, 80, 50],
}
/** Labels in the first film. The robot turns all the way round, so each one follows its part: seconds, then where the
 * part is then. `fit` marks a part that lands, and counts on the bar; the rest name what comes into view. */
type Track = [at: number, x: number, y: number][]
const CUES: { id: string; fit?: true; at: Track }[] = [
  { id: 'shoulderR', at: [[0.9, 738, 322], [1.4, 700, 330], [1.8, 645, 330], [2.2, 564, 330], [2.4, 530, 335]] },
  { id: 'kneeR', at: [[2.42, 505, 946], [2.6, 480, 946], [3, 437, 950], [3.4, 385, 950], [3.7, 380, 950]] },
  { id: 'forearmL', at: [[3.3, 342, 615], [3.8, 324, 615], [4.2, 340, 615], [4.6, 372, 600]] },
  { id: 'handR', at: [[3.75, 830, 780], [4.2, 846, 780], [4.6, 840, 786], [4.9, 805, 786]] },
  { id: 'footR', fit: true, at: [[5.25, 640, 1390], [5.5, 635, 1395], [5.9, 515, 1400], [6.3, 425, 1385], [6.5, 415, 1385]] },
  { id: 'thighR', fit: true, at: [[5.4, 555, 830], [5.6, 545, 830], [5.9, 500, 835], [6.3, 455, 810], [6.7, 440, 800]] },
  { id: 'pack', fit: true, at: [[5.52, 378, 335], [5.7, 375, 335], [5.9, 375, 335], [6.1, 354, 345], [6.5, 330, 350]] },
  { id: 'kneeR', fit: true, at: [[6.3, 615, 975], [6.7, 668, 975], [7.1, 690, 968], [7.7, 666, 966]] },
  { id: 'shoulderL', fit: true, at: [[6.9, 318, 312], [7.1, 316, 318], [7.5, 310, 330], [8.2, 318, 330]] },
  { id: 'chest', fit: true, at: [[7.2, 578, 378], [7.5, 560, 395], [8, 542, 412], [8.5, 540, 415]] },
  { id: 'forearmR', fit: true, at: [[7.8, 812, 612], [9.1, 812, 618]] },
  { id: 'elbowL', fit: true, at: [[8.05, 311, 520], [9.3, 311, 524]] },
  { id: 'head', fit: true, at: [[8.72, 540, 182], [9.4, 540, 180]] },
]
const FITS = CUES.filter((c) => c.fit).length
/** How far round it has turned, in degrees, for the readout. */
const ROUND: [at: number, deg: number][] = [[0.1, 0], [1, 25], [2.15, 90], [3.85, 180], [5.4, 270], [7.7, 360]]
const mix = (k: number[][], t: number) => { const n = k.findIndex((q) => q[0] > t); if (n < 1) return k[n ? k.length - 1 : 0].slice(1); const a = k[n - 1], b = k[n], u = (t - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, i) => v + (b[i + 1] - v) * u) }
const PARTS = ['head', 'kneeR', 'shoulderL', 'handR', 'footL', 'chest', 'forearmL', 'thighR', 'shoulderR', 'ankleL', 'elbowR', 'power', 'kneeL', 'upperR', 'handL', 'shinR', 'hipL', 'footR', 'upperL', 'forearmR', 'thighL', 'shinL', 'elbowL', 'ankleR']
const LIT = 9.1, HOLD = 3.4, LOOPS = 3
type Stage = 'drawing' | 'building' | 'live' | 'erasing'
const SAY: Record<Stage, string> = { drawing: 'Working drawing', building: 'Turning and fitting', live: 'Online', erasing: 'Back to the drawing' }
const bare = (id: string) => id.replace(/[LR]$/, '')
type Slot = { side: -1 | 1; el: HTMLElement; line: SVGPolylineElement; dot: SVGGElement; id: string; until: number; from: number; track?: Track; top: number; edge: number; far: number }

export function HeroFilm({ onFail }: { onFail: () => void }) {
  const motion = settings.use((s) => s.motion), box = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage>('drawing'), [live, setLive] = useState(false)
  const saver = !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData, on = motion && !saver
  useEffect(() => {
    if (!on) return
    const el = box.current!, svg = el.querySelector<SVGSVGElement>('.hr-lines')!, tag = el.querySelector<HTMLElement>('.hr-part')!, bar = el.querySelector<HTMLElement>('.hr-bar')!
    // Android's in-app browser fills a video with a grey play symbol until its first frame has been drawn. So the drawing
    // is a picture that lies over both films, and it lifts only when a film is seen to be moving.
    const reel = el.querySelector<HTMLElement>('.hf-reel')!, [loop, build] = [...reel.querySelectorAll('video')], paper = reel.querySelector('img')!
    const wmark = svg.querySelector<SVGGElement>('.hr-wide')!, hmark = svg.querySelector<SVGGElement>('.hr-tall')!
    let dead = false, raf = 0, last = 0, clock = 0, since = 0, next = 0.35, order = 0, landed = 0, cue = 0, turns = 0, seen = true, now: Stage = 'drawing', ready = false, can = false, asked = false
    const slots: Slot[] = [...el.querySelectorAll<HTMLElement>('.hr-note')].map((n, i) => ({ side: n.classList.contains('r') ? 1 : -1, el: n, line: svg.querySelectorAll('polyline')[i], dot: svg.querySelectorAll<SVGGElement>('.hf-mark')[i], id: '', until: 0, from: 0, top: 0, edge: 0, far: 0 }))
    const go = (s: Stage) => { now = s; since = 0; setStage(s); el.dataset.at = s }
    // The film's place in the box, worked out again whenever the box changes size
    let k = 1, ox = 0, oy = 0, bw = 0, bh = 0
    const size = () => {
      bw = el.clientWidth; bh = el.clientHeight
      k = Math.min(bw / W, (bh - 26) / H); ox = (bw - W * k) / 2; oy = (bh - 26 - H * k) / 2
      reel.style.cssText = `left:${ox}px;top:${oy}px;width:${W * k}px;height:${H * k}px`
      const x = (n: number) => ox + n * k, y = (n: number) => oy + n * k, l = x(232), r = x(848), t = y(92), f = y(1396), top = Math.max(16, y(62)), left = Math.max(12, x(150))
      wmark.innerHTML = `<path d="M${l} ${top - 7}V${top + 16}M${r} ${top - 7}V${top + 16}M${l} ${top}H${r}M${l + 7} ${top - 3}L${l} ${top}l7 3M${r - 7} ${top - 3}L${r} ${top}l-7 3"/><text x="${(l + r) / 2}" y="${top + 4}">1,040 mm</text>`
      hmark.innerHTML = `<path d="M${left - 7} ${t}h26M${left - 7} ${f}h26M${left} ${t}V${f}M${left - 3} ${t + 7}l3-7 3 7M${left - 3} ${f - 7}l3 7 3-7"/><text transform="translate(${left + 4} ${(t + f) / 2}) rotate(-90)">2,380 mm</text>`
    }
    const hide = (s: Slot) => { s.id = ''; for (const x of [s.el, s.line, s.dot]) x.classList.remove('on') }
    /** The frame, its dot and its line, over the part wherever it is now */
    const place = (s: Slot) => {
      const [, , pw, ph] = SPOT[s.id] ?? SPOT.power, [px, py] = s.track ? mix(s.track, build.currentTime) : SPOT[s.id]
      const x = ox + px * k, y = oy + py * k, w = pw * k, h = ph * k, c = Math.min(9, w * 0.5, h * 0.5)
      s.line.setAttribute('points', `${x},${y} ${s.edge - s.side * Math.min(20, Math.abs(x - s.edge) * 0.3)},${s.top} ${s.far},${s.top}`)
      s.dot.setAttribute('transform', `translate(${x} ${y})`)
      s.dot.querySelector('path')!.setAttribute('d', `M${-w} ${-h + c}V${-h}H${-w + c}M${w - c} ${-h}H${w}V${-h + c}M${w} ${h - c}V${h}H${w - c}M${-w + c} ${h}H${-w}V${h - c}`)
    }
    const show = (s: Slot, id: string, secs: number, track?: Track) => {
      const [name, line] = NOTES[bare(id)]
      s.id = id; s.track = track; s.from = clock; s.until = clock + secs
      s.el.children[0].textContent = name; s.el.children[1].textContent = line
      s.top = s.el.offsetTop + 17
      const a = s.el.offsetLeft, b = a + s.el.offsetWidth
      s.edge = s.side < 0 ? b : a; s.far = s.side < 0 ? a : b
      place(s)
      for (const q of [s.el, s.line, s.dot]) { q.classList.remove('on'); void q.getBoundingClientRect(); q.classList.add('on') }
    }
    /** The free label nearest to a part, on its own side. A part in the middle can use either side. */
    const seat = (id: string, push: boolean, at?: Track) => {
      const [px, py] = at ? mix(at, build.currentTime) : SPOT[id], y = oy + py * k, side = Math.abs(px - 540) < 20 ? 0 : Math.sign(px - 540)
      const c = slots.filter((s) => s.el.offsetParent && (!side || s.side === side) && (push || !s.id)).map((s) => ({ s, gap: Math.abs(y - s.el.offsetTop - 17) + (s.id ? 60 + Math.max(0, s.until - clock) * 30 : 0) })).sort((a, b) => a.gap - b.gap)[0]
      return c && (push || c.gap < bh * 0.34) ? c.s : null
    }
    const label = (id: string, secs: number, push = false, at?: Track) => {
      for (const s of slots) if (s.id && bare(s.id) === bare(id)) { if (!push) return false; hide(s) }
      const s = seat(id, push, at)
      if (s) show(s, id, secs, at)
      return !!s
    }
    const labels = () => {
      for (const s of slots) if (s.id && (clock > s.until || (now === 'erasing' && clock > s.from + 0.3))) hide(s)
      const early = now === 'drawing' || (now === 'building' && build.currentTime < 0.15)
      if ((!early && now !== 'live') || clock < next) return
      const most = early ? (bw < 560 ? 4 : 6) : bw < 560 ? 2 : 4
      if (slots.filter((s) => s.id).length >= most) return
      for (let i = 0; i < PARTS.length; i++) if (label(PARTS[(order + i) % PARTS.length], early ? 1.5 + Math.random() * 0.7 : 2.3 + Math.random())) { order += i + 1; next = clock + (early ? 0.34 : 1.1); break }
    }
    const play = (v: HTMLVideoElement) => v.play().catch((e: Error) => { if (!dead && e.name === 'NotAllowedError') { asked = true; el.classList.add('hf-stop') } })
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.1, (t - last) / 1000)
      last = t
      if (!ready || asked) return
      clock += dt; since += dt
      if (now === 'drawing' && since > HOLD && can) { landed = cue = 0; go('building'); void play(build) }
      if (now === 'building') {
        const at = build.currentTime
        if (at > 0.08 && !build.paused) reel.classList.add('runs')
        // The labels of the flat drawing go as it starts to turn: they can't follow it
        if (at > 0.45) for (const s of slots) if (s.id && !s.track) hide(s)
        while (cue < CUES.length && at >= CUES[cue].at[0][0]) {
          const c = CUES[cue++]
          label(c.id, c.at[c.at.length - 1][0] - c.at[0][0], true, c.at)
          if (c.fit) bar.style.setProperty('--k', String(++landed / FITS))
        }
        tag.textContent = landed ? `${String(landed).padStart(2, '0')}/${FITS}` : `${String(Math.round(mix(ROUND, at)[0] / 5) * 5).padStart(3, '0')}\u00b0`
        el.style.setProperty('--built', Math.min(1, Math.max(0, (at - 5.1) / 3.2)).toFixed(3))
        if (at > LIT) { tag.textContent = ''; next = clock + 1.4; turns = 0; go('live') }
      }
      if (now === 'erasing') el.style.setProperty('--built', Math.max(0, 1 - since / 1.1).toFixed(3))
      if (now === 'live' && build.ended && loop.currentTime > 0.08) reel.classList.add('done')
      if (now === 'erasing' && since > 1.15) { reel.classList.remove('wipe', 'done'); build.currentTime = 0; el.style.setProperty('--built', '0'); next = clock + 0.2; go('drawing') }
      labels()
      for (const s of slots) if (s.id && s.track) place(s)
    }
    const wake = () => {
      if (seen && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); if (ready && !asked && now !== 'drawing' && now !== 'erasing') void play(build.ended ? loop : build) }
      else if ((!seen || document.hidden) && raf) { cancelAnimationFrame(raf); raf = 0; build.pause(); loop.pause() }
    }
    const ended = () => { loop.currentTime = 0; void play(loop) }
    const turned = () => {
      if (++turns < LOOPS) { void play(loop); return }
      // Wipe back to the drawing and build it again
      reel.classList.remove('runs'); reel.classList.add('wipe'); bar.style.setProperty('--k', '0'); go('erasing')
    }
    const start = () => { if (dead || ready) return; ready = true; setLive(true); size(); go('drawing') }
    void paper.decode().catch(() => null).then(() => setTimeout(start, 1500))
    const loaded = () => { can = true }
    const bad = () => { if (!dead && !can) onFail() }
    build.addEventListener('canplaythrough', loaded, { once: true }); build.addEventListener('ended', ended); loop.addEventListener('ended', turned); build.addEventListener('error', bad)
    // The sharp copy only where the screen can show it
    size()
    const big = W * k * Math.min(3, devicePixelRatio) > 760 && settings.get().quality !== 'low' ? '' : '-s'
    // Let the words arrive first
    const wait = setTimeout(() => { build.src = asset(`film/build${big}.mp4`); loop.src = asset(`film/alive${big}.mp4`); build.load(); loop.load() }, 250), late = setTimeout(() => { if (!can && build.readyState < 2 && build.networkState === 3) bad() }, 9000)
    // iPhones may not load a film until it is asked to play
    const nudge = setTimeout(() => { if (!dead && !can) void build.play().then(() => { if (dead || can) return; build.pause(); build.currentTime = 0; can = true }, (e: Error) => { if (!dead && !can && e.name === 'NotAllowedError') { can = true; asked = true; el.classList.add('hf-stop') } }) }, 3500)
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() })
    io.observe(el)
    const ro = new ResizeObserver(() => { slots.forEach(hide); size() })
    ro.observe(el)
    const tap = (e: MouseEvent) => {
      if (asked) { asked = false; el.classList.remove('hf-stop'); if (now === 'building') void play(build); else if (now === 'live') void play(loop); return }
      if (!ready || now === 'erasing') return
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left - ox) / k, y = (e.clientY - r.top - oy) / k
      const hit = Object.entries(SPOT).map(([id, [a, b, w, h]]) => ({ id, d: Math.max(Math.abs(x - a) / (w + 14), Math.abs(y - b) / (h + 14)) })).filter((q) => q.d < 1 && NOTES[bare(q.id)]).sort((a, b) => a.d - b.d)[0]
      if (hit && now !== 'building') label(hit.id, 3.4, true)
    }
    el.addEventListener('click', tap); document.addEventListener('visibilitychange', wake)
    // To look at one moment: open the site with ?hr
    if (location.search.includes('hr')) (window as unknown as { hf: unknown }).hf = { build, loop, stage: () => now }
    return () => {
      dead = true; clearTimeout(wait); clearTimeout(late); clearTimeout(nudge); cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); el.removeEventListener('click', tap); document.removeEventListener('visibilitychange', wake)
      build.removeEventListener('ended', ended); loop.removeEventListener('ended', turned); build.removeEventListener('error', bad); build.removeEventListener('canplaythrough', loaded)
      for (const v of [build, loop]) { v.pause(); v.removeAttribute('src'); v.load() }
      el.style.removeProperty('--built'); setLive(false)
    }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cx('hr hf', live && 'live', !on && 'still')} ref={box}>
      <div className="hr-pic"><img src={asset('film/drawing.webp')} width={W} height={H} alt="A working drawing of the X-01 factory robot, which is built into the finished machine one part at a time" fetchPriority="high" />{!on && <img className="hr-real" src={asset('film/robot.webp')} width={W} height={H} alt="" />}</div>
      <div className="hf-reel" aria-hidden="true">{on && <><video muted playsInline preload="none" tabIndex={-1} poster={asset('film/robot.webp')} /><video muted playsInline preload="none" tabIndex={-1} poster={asset('film/drawing.webp')} /><img src={asset('film/drawing.webp')} alt="" /></>}<i className="hf-wipe" /></div>
      <svg className="hr-lines" aria-hidden="true"><g className="hr-tall" /><g className="hr-wide" />{[0, 1, 2, 3, 4, 5].map((i) => <polyline key={i} pathLength={1} />)}{[0, 1, 2, 3, 4, 5].map((i) => <g key={i} className="hf-mark"><path /><circle className="hf-ping" r={4} /><circle r={3.6} /></g>)}</svg>
      {['l s1', 'r s1', 'l s2', 'r s2', 'l s3', 'r s3'].map((c) => <p key={c} className={`hr-note ${c}`} aria-hidden="true"><b /><span /></p>)}
      <p className="hr-say mono" aria-hidden="true"><b>X-01</b><span>{SAY[stage]}</span><i className="hr-part" /><i className="hr-bar" /></p>
    </div>
  )
}
