import { World } from '../../src/three/world.ts'
import { gathered } from '../../src/three/folk.ts'
import { stocked } from '../../src/three/props.ts'
import { surfaced } from '../../src/three/surface.ts'
import * as A from '../../content/sites.ts'
import * as B from '../../content/fleet-sites.ts'
import { COURSES } from '../../content/drive.ts'
const q=new URLSearchParams(location.search);const W=1200,H=750

const all=([...COURSES.map(c=>c.site),...Object.values(A),...Object.values(B)] as any[]).flatMap(v=>{ if(typeof v==='function'){return []} return typeof v==='object'&&v?(Array.isArray(v)?v:v.kind?[v]:Object.values(v)):[]}).filter((s:any)=>s?.w&&s.obstacles)
await document.fonts.load('700 20px Barlow');await document.fonts.load('700 20px Goldman')
if(q.has('list')){for(const s of all)console.log(s.id,s.kind,s.robot??'')}
// id, x, y, heading, camera angle, distance, height, look height, extras
for(const t of (q.get('t')??'').split(';').filter(Boolean)){const [id,x,y,h,a,d,up,ly,z,sh]=t.split(',');const site=(id==='street'?B.streetBusy(3,5):id==='ward'?null:all.find((s:any)=>s.id===id)) as any;if(!site){console.log('none',id);continue}
const c=document.createElement('canvas');c.width=W;c.height=H;c.style.cssText=`width:${W}px;height:${H}px;display:block`;document.body.append(c)
const w=new World(c,site,(q.get('l')??'high') as any,{keep:true}) as any;w.ratio=+(q.get('r')??1);w.renderer.setPixelRatio(w.ratio);w.resize(W,H)
const p={...w.pose,x:+x,y:+y,h:+h,z:+(z||0),d:60};w.setPose(p);if(q.has('sun')||id.startsWith('rescue')){const S=w.scene;S.traverse((o:any)=>{if(o.isDirectionalLight)o.intensity=2.2});S.environmentIntensity=.35}
w.markers.forEach((m:any)=>m.mesh.visible=false);w.trail.visible=false;if(w.drop)w.drop.visible=false;w.fx.clear()
const px=w.px(+x),pz=w.pz(+y),r=(+a*Math.PI)/180
w.aim=()=>{w.lookTo.set(px+(+(sh||0)),+ly,pz);w.eyeTo.set(px+(+(sh||0))+Math.sin(r)*+d,+up,pz+Math.cos(r)*+d);w.scene.fog.near=14;w.scene.fog.far=34}
w.render(performance.now());// the picture a robot wears arrives a moment later
for(let ok=false;!ok;){await new Promise(r=>setTimeout(r,200));ok=surfaced()&&gathered()&&stocked();w.robot.root.traverse((o:any)=>{const u=o.material&&w.renderer.properties.get(o.material).uniforms;if(u?.got&&!u.got.value)ok=false})}
for(let i=0;i<4;i++){w.render(performance.now()+i*90)};w.eye.copy(w.eyeTo);w.look.copy(w.lookTo);w.render(performance.now()+4000);w.beam.visible=q.has('beam');w.paint();const ri=w.renderer.info;ri.autoReset=false;ri.reset();w.paint();console.log('cost',id,ri.render.calls,'draws',Math.round(ri.render.triangles/1000)+'k triangles',ri.memory.textures,'textures',ri.memory.geometries,'shapes')}
document.title='done'
