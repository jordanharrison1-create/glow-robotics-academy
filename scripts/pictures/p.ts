import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { makeRobot } from '../../src/three/robot.ts'
document.body.style.margin='0'
const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(600,600,false);r.toneMapping=T.NeutralToneMapping
const pm=new T.PMREMGenerator(r)
const V:Record<string,[number,number]>={hub:[3.7,.7],motors:[3.7,.5],wheels:[3.9,.35],caster:[3.9,.35],distance:[3.6,.3],colour:[3.6,-.35],bumper:[3.7,.3]}
for(const k of Object.keys(V)){const s=new T.Scene();s.environment=pm.fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.6
const l=new T.DirectionalLight('#fff6e6',2.6);l.position.set(-3,6,4);s.add(l);const m=makeRobot(false) as any;m.root.rotation.y=V[k][0];s.add(m.root);m.root['updateMatrix'+'World'](true)
const keep=new Set();m.parts[k].traverse((o:any)=>keep.add(o));const box=new T.Box3().setFromObject(m.parts[k])
m.root.traverse((o:any)=>{if(o.isMesh&&!keep.has(o))o.visible=o.material&&false; if(o.isSprite||o.isLight)o.visible=false})
const c=box.getCenter(new T.Vector3()),z=box.getSize(new T.Vector3()).length();const cam=new T.PerspectiveCamera(22,1,.01,20);const d=Math.max(z,.3)*.5/Math.tan(.192)*1.05;cam.position.set(0,c.y+d*V[k][1],c.z+d);cam.position.x=c.x;cam.lookAt(c);r.render(s,cam)
const i=document.createElement('canvas');i.id=k;i.width=i.height=600;i.getContext('2d')!.drawImage(r.domElement,0,0);document.body.append(i);console.log(k,z.toFixed(2))}
document.title='done'
