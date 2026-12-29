import { World } from '../../src/three/world.ts'
import * as A from '../../content/sites.ts'
import * as B from '../../content/fleet-sites.ts'

const q=new URLSearchParams(location.search);const [W,H]=[+(q.get('w')??640),+(q.get('h')??420)]

document.body.style.margin='0'
await document.fonts.load('700 20px Barlow');await document.fonts.load('700 20px Goldman')
for(const id of q.get('id')!.split(',')){const site=([...Object.values(A),...Object.values(B)] as any[]).flatMap(v=>typeof v==='object'&&v?(Array.isArray(v)?v:v.kind?[v]:Object.values(v)):[]).find((s:any)=>s?.kind===id||s?.id===id);if(!site){console.log('none',id);continue}
const c=document.createElement('canvas');c.width=W;c.height=H;c.style.cssText=`width:${W}px;height:${H}px`;document.body.append(c);const w=new World(c,site,(q.get('l')??'high') as any,{keep:true});w.mode=(q.get('m')??'site') as any;w.resize(W,H);for(let i=0;i<Math.max(1,+(q.get('n')??60));i++)w.render(performance.now()+i*50);console.log(id,site.id)}
document.title='done'
