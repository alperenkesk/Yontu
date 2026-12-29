import * as T from './three.js'
import {RoundedBoxGeometry} from './rounded.js'
import {layout} from './rooms.js'
const $=id=>document.getElementById(id), canvas=document.querySelector('canvas'),area=$('scene')
const gpu=canvas.getContext('webgl2',{alpha:true,antialias:true})||canvas.getContext('webgl',{alpha:true,antialias:true})
if(gpu)init()
else area.querySelector('#guide').textContent='Ofis görünümü için WebGL desteğini aç.'
function init(){
const renderer=new T.WebGLRenderer({canvas,context:gpu,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),cam=new T.OrthographicCamera(-10,10,10,-10,.1,140)
const lamps=[]
const sky=new T.HemisphereLight(0xfff8eb,0x98a6b6,1.95),sun=new T.DirectionalLight(0xffefd6,2.5)
scene.add(sky,sun)
sun.position.set(-12,23,10);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-26,right:26,top:25,bottom:-25,near:.1,far:75})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018
const colors=[0x99cf99,0xb39de3,0xe2a064,0x7daed2,0xe19298,0x6bbdb9,0xf1cf74,0xd0afa7]
const oak=0xc08d60,walnut=0x815438,black=0x263136,ivory=0xf5eee1,gold=0xc59956,green=0x27655a
let cards=[],root,actors=[],zones=[],plan,night=localStorage.getItem('yontu.night')==='true',moving=!matchMedia('(prefers-reduced-motion: reduce)').matches
let yaw=.24,pitch=.77,zoom=1,fx=0,fz=0,w=1,h=1,drag,time=0,dirty=true,last=0
const cache=new Map(),materials=new Map()
function group(p,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);p.add(g);return g
}
function mesh(p,x,y,z,g,col){
 if(!materials.has(col))materials.set(col,col.isMaterial?col:new T.MeshStandardMaterial({color:col,roughness:.74}))
 const m=new T.Mesh(g,materials.get(col));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
}
function box(p,x,y,z,a,b,d,col,r=0){
 const key=[a,b,d,r].join()
 if(!cache.has(key))cache.set(key,r?new RoundedBoxGeometry(a,b,d,2,r):new T.BoxGeometry(a,b,d))
 return mesh(p,x,y,z,cache.get(key),col)
}
function cyl(p,x,y,z,r,b,col){
 const key='c'+r+','+b
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(r,r,b,24))
 return mesh(p,x,y,z,cache.get(key),col)
}
const sphere=new T.SphereGeometry(1,14,10)
function oval(p,x,y,z,a,b,d,col){const m=mesh(p,x,y,z,sphere,col);m.scale.set(a,b,d);return m}
function texture(width,height,paint){
 const cv=document.createElement('canvas');cv.width=width;cv.height=height
 paint(cv.getContext('2d'),width,height)
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
const wood=new T.MeshStandardMaterial({map:texture(1024,512,(c,w,h)=>{
 c.fillStyle='#d7b28d';c.fillRect(0,0,w,h)
 for(let i=0;i<24;i++){
   c.fillStyle=['#be936e','#dcb893','#d1a980','#cba27c'][i%4];c.fillRect(0,i*22,w,21)
   for(let j=0;j<120;j++){c.fillStyle=j%2?'#ffffff17':'#67432412';c.fillRect(Math.random()*w,i*22+Math.random()*21,Math.random()*115,1)}
   c.fillStyle='#875e4059';c.fillRect(i*137%900,i*22,1,22)
 }
})})
const windowMat=new T.MeshBasicMaterial()
const skyline=[false,true].map(dark=>texture(960,360,(c,w,h)=>{
 const sky=c.createLinearGradient(0,0,0,h)
 sky.addColorStop(0,dark?'#142442':'#91c8e2');sky.addColorStop(1,dark?'#947e89':'#fff2d2')
 c.fillStyle=sky;c.fillRect(0,0,w,h)
 for(let layer=0;layer<2;layer++)for(let i=0;i<18;i++){
   const x=i*58,y=55+layer*96+Math.abs(Math.sin(i*8.25+layer))*144
   c.fillStyle=dark?['#39445e','#182940'][layer]:['#a1bcc8','#7694a4'][layer];c.fillRect(x,y,54,h-y)
   for(let k=y+8;k<h;k+=18)for(let j=6;j<48;j+=12)if(Math.random()>.45){c.fillStyle=dark?'#ffda91':'#d2e8ee';c.fillRect(x+j,k,6,10)}
 }
}))
const lit=new T.MeshBasicMaterial({color:0xffdf99}),glass=new T.MeshPhysicalMaterial({color:0xbce5ee,transparent:true,opacity:.15,depthWrite:false})
function tag(p,name,x,y,z){
 const map=texture(512,92,(c,w,h)=>{
  c.fillStyle='#223334';c.fillRect(0,0,w,h);c.fillStyle='#fff2d9';c.font='600 51px system-ui';c.textAlign='center';c.fillText(name,w/2,64,470)
 })
 const m=new T.Mesh(new T.PlaneGeometry(2.8,.5),new T.MeshBasicMaterial({map}))
 m.position.set(x,y,z);m.userData.tag=true;p.add(m);return m
}
function plant(p,x,z){
 cyl(p,x,.32,z,.33,.64,ivory);cyl(p,x,.65,z,.29,.04,walnut)
 for(let i=0;i<12;i++){
  const a=i*2.4,r=.18+i%3*.075
  const leaf=oval(p,x+Math.cos(a)*r,1.1+i%4*.13,z+Math.sin(a)*r,.135,.52,.085,[0x426940,0x689953,0x396850][i%3])
  leaf.rotation.set(Math.sin(a)*.65,a,-Math.cos(a)*.55)
 }
}
function chair(p,x,z,chief=false,rotation=0){
 const g=group(p,x,0,z);g.rotation.y=rotation
 const leather=chief?0x754532:0x34474b
 for(let i=0;i<5;i++){
  const arm=group(g);arm.rotation.y=i*1.257
  box(arm,0,.17,.25,.07,.08,.51,black)
  cyl(arm,0,.09,.46,.07,.14,black)
 }
 cyl(g,0,.37,0,.09,.48,chief?gold:black)
 box(g,0,.63,0,1.02,.23,.94,leather,.1)
 const back=group(g,0,.72,-.43);back.rotation.x=-.13
 box(back,0,.57,0,1.06,chief?1.64:1.19,.21,leather,.1)
 for(let j=0;j<(chief?5:4);j++)box(back,0,.16+j*.24,.11,.91,.222,.135,leather,.062)
 if(chief)box(back,0,1.41,.07,.94,.37,.3,leather,.13)
 for(const s of [-1,1]){
  box(g,s*.53,.81,0,.05,.37,.09,chief?gold:black)
  box(g,s*.53,1,.02,.12,.1,.59,leather,.048)
 }
}
function work(p,name,col){
 const boss=name===null
 box(p,0,.014,0,5.2,.028,4.23,boss?0x385252:0x899690,.01)
 for(const s of [-1,1])box(p,0,.031,1.96*s,4.9,.01,.026,0xe8cfab)
 chair(p,0,-1.23,boss)
 for(const s of [-1,1]){
  box(p,s*1.45,.54,-.08,boss?.74:.12,1.04,1.3,boss?walnut:black,.035)
  if(boss)for(let i=0;i<3;i++)box(p,s*1.45,.25+i*.3,.58,.32,.035,.045,gold)
 }
 box(p,0,1.12,-.08,3.88,.16,1.57,boss?walnut:oak,.05)
 box(p,0,1.213,0,2.3,.024,1.05,black,.01)
 box(p,0,1.26,.31,1.11,.06,.35,0x6e7d80,.025)
 for(let i=0;i<3;i++)box(p,0,1.296,.21+i*.09,1,.01,.025,ivory)
 box(p,0,1.46,-.35,.11,.46,.12,black)
 box(p,0,1.94,-.37,1.94,1.06,.105,black,.05)
 box(p,0,1.94,-.31,1.8,.92,.018,0x1d3446)
 for(let i=0;i<6;i++)box(p,-.38+i%3*.14,1.62+i*.12,-.29,.72+i%2*.26,.033,.01,i%3?col:ivory)
 cyl(p,1.41,1.38,.17,.15,.34,ivory);cyl(p,1.41,1.555,.17,.119,.01,walnut)
 cyl(p,-1.48,1.23,0,.22,.06,black);cyl(p,-1.48,1.67,0,.034,.88,gold)
 box(p,-1.27,2.09,0,.53,.08,.1,black);cyl(p,-1.04,2,0,.19,.17,lit)
 plant(p,2.26,-2.02)
 if(boss){
  box(p,0,1.39,.65,1.04,.38,.13,gold)
  box(p,0,1.39,.726,.94,.3,.028,black)
 }
}
function person(p,name,col){
 const body=group(p)
 box(body,0,.78,0,.74,.78,.59,col,.18)
 box(body,0,1.49,0,1.03,.83,.83,ivory,.22)
 box(body,0,1.48,.369,.87,.48,.16,black,.077)
 const hands=[]
 for(const s of [-1,1]){
  oval(body,s*.18,1.51,.454,.055,.09,.021,lit)
  hands.push(box(body,s*.44,.89,.13,.21,.52,.28,col,.09))
  box(body,s*.22,.235,.02,.28,.39,.46,black,.1)
 }
 cyl(body,0,1.98,0,.025,.22,black);oval(body,0,2.13,0,.1,.1,.1,col)
 const speech=tag(body,'•••',0,2.66,0)
 speech.scale.set(.54,1,1)
 return {body,hands,name,speech}
}
function build(names){
 if(root){
  root.traverse(m=>{if(m.userData.tag){m.geometry.dispose();m.material.map.dispose();m.material.dispose()}})
  scene.remove(root)
 }
 root=group(scene);actors=[];zones=[];plan=layout(names)
 lamps.length=0
 const {width:W,depth:D}=plan
 box(root,0,-.395,0,W+2.6,.72,D+.45,black,.21)
 box(root,0,-.14,0,W+2.48,.08,D+.27,gold)
 box(root,0,-.06,0,W+2.34,.12,D,wood)
 const front=D/2-3.5
 const sections=plan.rooms
 for(const {name,x,z,interior} of sections){
  const n=names.indexOf(name),col=colors[n]||gold
  const g=group(root,x,0,z)
  const label=name??'CEO'
  zones.push({x,z,label})
  if(interior){
   box(g,0,.52,-2.83,6.55,1.04,.24,walnut)
   box(g,0,1.08,-2.83,6.56,.08,.29,oak)
   box(g,0,1.61,-2.83,6.46,1,.06,glass)
   box(g,0,2.14,-2.83,6.52,.07,.1,black)
   tag(g,label,0,2.15,-2.68).rotation.x=-.54
   for(const side of [-1,1])plant(g,side*2.18,-2.18)
  }else{
  box(g,0,1.87,-2.93,6.57,3.74,.16,black)
  box(g,0,2,-2.83,6.29,2.92,.04,windowMat)
  for(let i=-2;i<=2;i++)box(g,i*1.03,2,-2.77,.048,2.98,.07,black)
  box(g,0,.45,-2.72,6.47,.9,.24,walnut)
  box(g,0,3.67,-2.72,6.55,.058,.14,lit)
  tag(g,label,0,3.19,-2.61)
  }
  for(const s of [-1,1]){
   box(g,s*3.24,.36,-.48,.1,.72,4.94,walnut)
   if(interior){
    box(g,s*3.24,1.24,-.48,.07,1.04,4.94,glass)
    box(g,s*3.24,1.79,-.48,.09,.07,4.94,oak)
   }else{
   box(g,s*3.24,1.98,-.51,.055,2.57,4.77,glass)
   box(g,s*3.24,3.29,-.5,.08,.08,4.89,black)
   for(let i=0;i<4;i++)box(g,s*3.24,1.72,-2.87+i*1.61,.069,3.23,.07,black)
   }
   box(g,s*2.09,.34,2.22,2.28,.68,.11,walnut)
   box(g,s*2.09,.7,2.22,2.28,.055,.14,oak)
  }
  work(g,name,col)
  const light=new T.PointLight(0xffc77d,night?8:.7,5,1.6)
  light.position.set(-1.06,2.06,.4);g.add(light);lamps.push(light)
  for(const side of interior?[]:[-1,1]){
   box(g,side*2.91,1.08,-1.28,.48,2.14,2.45,walnut)
   for(let j=0;j<4;j++)box(g,side*2.64,.36+j*.51,-1.28,.07,.035,2.26,oak)
   for(let j=0;j<8;j++)box(g,side*2.59,.59,-2.21+j*.15,.17,.36,.12,[ivory,green,gold,black][j%4])
  }
  if(name!==null){
   const agent=person(root,name,col)
   actors.push({...agent,x,z:z+1.51,walk:0})
  }
 }
 const half=W/2
 if(D>15){
  const aisle=sections[0].z+4.1
  box(root,0,.013,aisle,W+1,.025,1.55,0x385354)
  for(const side of [-1,1]){
   box(root,0,.031,aisle+side*.67,W+1,.012,.034,gold)
   if(sections.length%2){
    const x=side*(half-1.64),z=sections.at(-1).z
    box(root,x,.04,z,2.65,.08,5.15,0x476960,.04)
    for(const sign of [-1,1])plant(root,x,z+sign*1.92)
    box(root,x,.38,z,1.48,.74,2.42,walnut,.12)
    box(root,x,.84,z,1.52,.24,2.44,0xb57550,.1)
    box(root,x+side*.63,1.19,z,.27,.72,2.44,0xb57550,.1)
   }
   if(W<25)continue
   const nook=group(root,side*(half/2+.3),0,front)
   box(nook,0,.018,0,3.6,.036,5.75,0x637972,.015)
   for(const sign of [-1,1]){
    chair(nook,0,sign*1.49,false,sign>0?Math.PI:0)
    plant(nook,sign*1.25,sign*2.2)
   }
   cyl(nook,0,.48,0,.23,.96,black)
   cyl(nook,0,1,0,1,.12,oak)
   cyl(nook,0,1.17,0,.15,.22,ivory)
  }
 }
 const meet=group(root,0,0,front)
 zones.push({x:0,z:front,label:'Toplantı'})
 tag(meet,'TOPLANTI',0,.46,3.08)
 box(meet,0,.45,3,2.89,.89,.14,black,.05)
 box(meet,0,.018,0,10.5,.032,5.95,0x416364,.015)
 box(meet,0,1.07,0,7.95,.19,2.14,oak,.09)
 for(const s of [-1,1]){
  box(meet,s*2.85,.52,0,.42,1.03,1.41,black,.035)
  for(let i=0;i<4;i++){
   const x=(i-1.5)*1.93
   chair(meet,x,s*1.72,false,s>0?Math.PI:0)
   box(meet,x,1.18,s*.61,.86,.034,.5,black,.014)
   box(meet,x,1.2,s*.61,.79,.014,.43,0x7f9caf)
  }
 }
 for(let j=-1;j<=1;j++)oval(meet,j*.37,1.37,0,.23,.24,.22,0x7d9e61)
 for(const x of [-2.9,0,2.9]){
  const fill=new T.PointLight(0xffd099,night?8:.7,5,1.6)
  fill.position.set(x,3.41,front);root.add(fill);lamps.push(fill)
 }
 const lounge=group(root,-half+2.34,0,front)
 zones.push({x:lounge.position.x,z:front,label:'Arşiv'})
 tag(lounge,'ARŞİV',0,2.94,-2.12)
 box(lounge,0,.02,0,4.05,.04,5.75,0xb88d73)
 box(lounge,0,1.37,-2.41,3.86,2.74,.54,walnut)
 for(let j=0;j<3;j++){
  box(lounge,0,.17+j*.84,-2.19,3.88,.09,.48,oak)
  for(let i=0;i<15;i++){
   const height=.35+.29*Math.abs(Math.cos(i+j))
   box(lounge,-1.67+i*.235,.22+j*.84+height/2,-2.1,.18,height,.27,[green,ivory,gold,0x893c2e][(j+i)%4])
  }
 }
 box(lounge,0,.48,-.62,3.49,.74,1.46,green,.15)
 box(lounge,0,1.05,-1.17,3.49,1.11,.41,green,.15)
 for(let i=-1;i<=1;i++)box(lounge,i*1.03,.91,-.52,.99,.26,1.02,0x608579,.1)
 for(const s of [-1,1])box(lounge,s*1.61,.95,-.59,.32,.57,1.39,green,.14)
 cyl(lounge,0,.4,1.46,.32,.76,walnut);cyl(lounge,0,.83,1.46,1,.13,ivory)
 plant(lounge,-1.5,2)
 const lab=group(root,half-2.34,0,front)
 zones.push({x:lab.position.x,z:front,label:'Test odası'})
 zones.push({x:lab.position.x,z:front-2.25,label:'Görevler'})
 tag(lab,'GÖREVLER',0,3.46,-2.21)
 tag(lab,'TEST ODASI',0,.65,.823)
 box(lab,0,1.58,-2.32,3.97,3.16,.2,black)
 box(lab,0,1.94,-2.19,3.72,2.22,.05,ivory)
 cards=[]
 for(let i=0;i<4;i++){
  box(lab,-1.3+i*.87,2.9,-2.14,.73,.13,.03,colors[i])
  for(let j=0;j<3;j++)cards.push(box(lab,-1.3+i*.87,2.43-j*.57,-2.14,.63,.4,.03,colors[i]))
 }
 box(lab,0,.58,.22,3.64,1.16,1.16,walnut)
 box(lab,0,1.22,.22,3.86,.13,1.26,ivory,.055)
 for(const s of [-1,1]){
  cyl(lab,s*.91,.51,1.63,.09,1,black)
  cyl(lab,s*.91,.99,1.63,.44,.14,green)
  box(lab,s*.91,1.31,.29,.97,.06,.61,black)
  box(lab,s*.91,1.65,-.01,.97,.69,.054,0x425560)
 }
 plant(lab,1.55,2.31)
 $('camera').replaceChildren(new Option('Genel görünüm','0'),...zones.map((z,i)=>new Option(z.label,String(i+1))))
 $('floor').hidden=true
 $('guide').textContent=names.length+' ajan odası · Sürükle, yakınlaş veya çift tıkla'
 reset()
}
function theme(){
 for(const lamp of lamps)lamp.intensity=night?8:.7
 sky.intensity=night?1.12:1.92;sky.color.set(night?0x859ad9:0xfff6ee)
 sun.intensity=night?1.05:2.36;sun.color.set(night?0xffc380:0xfff1da)
 windowMat.map=skyline[Number(night)];windowMat.needsUpdate=true
 document.body.classList.toggle('night',night);area.classList.toggle('dark',night)
 $('night').textContent=night?'Gündüz':'Gece';dirty=true
}
function camera(){
 const unit=plan.depth>15?Math.min(w/(plan.width+5),Math.max(h*.55,h-204)/(plan.depth*.84+4))*zoom:Math.min(w/(plan.width+plan.depth*.24+3),h/(plan.depth*.8+8))*zoom
 const a=w/unit/2,b=h/unit/2
 Object.assign(cam,{left:-a,right:a,bottom:-b,top:b})
 cam.position.set(fx+50*Math.sin(yaw)*Math.cos(pitch),1+50*Math.sin(pitch),fz+50*Math.cos(yaw)*Math.cos(pitch))
 cam.lookAt(fx,1,fz);cam.updateProjectionMatrix();dirty=true
}
function reset(){$('roomAction').hidden=true;fx=fz=0;zoom=1;yaw=plan.depth>15?.08:.19;pitch=plan.depth>15?.93:.82;$('camera').selectedIndex=0;camera()}
function focus(i){
 if(!i)return reset()
 $('camera').selectedIndex=i
 const z=zones[i-1]
 const action=$('roomAction')
 const labels={'Arşiv':'Arşivi aç','Toplantı':'Ekibe yaz','Görevler':'Panoyu aç','Test odası':'Gönderimleri incele','CEO':'Ajanları yönet'}
 action.hidden=area.dataset.demo==="true"
 action.textContent=labels[z.label]||z.label+' ile konuş'
 action.onclick=()=>area.dispatchEvent(new CustomEvent('roomaction',{detail:z.label}))
 fx=z.x;fz=z.z;zoom=Math.max(1.45,plan.width/(z.label==='Toplantı'?13:z.label==='Görevler'?6:10));yaw=.1;pitch=z.label==='Görevler'?.35:.78;camera()
}
for(const btn of document.querySelectorAll('[data-room]'))btn.onclick=()=>focus(zones.findIndex(z=>z.label===btn.dataset.room)+1)
$('camera').onchange=()=>focus($('camera').selectedIndex)
$('mode').addEventListener('change',()=>{
 const n=zones.findIndex(z=>z.label===$('mode').value)
 $('camera').selectedIndex=n+1
 focus(n+1)
})
$('reset').onclick=reset
$('motion').onclick=()=>{moving=!moving;$('motion').textContent=moving?'Ⅱ':'▶';dirty=true}
$('night').onclick=()=>{night=!night;localStorage.setItem('yontu.night',String(night));theme()}
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.62,5);camera()}
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
canvas.onlostpointercapture=()=>drag=null
canvas.onpointermove=e=>{
 if(!drag)return
 yaw+=(e.clientX-drag[0])*.006;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.005,.3,1.51)
 drag=[e.clientX,e.clientY];camera()
}
canvas.ondblclick=e=>{
 const ray=new T.Raycaster(),pos=new T.Vector3()
 ray.setFromCamera({x:2*e.offsetX/w-1,y:1-2*e.offsetY/h},cam)
 ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-1),pos)
 const distances=zones.map(z=>Math.hypot(z.x-pos.x,z.z-pos.z))
 focus(distances.indexOf(Math.min(...distances))+1)
}
let previous=''
function roster(){
 const names=[...document.querySelectorAll('.roster button')].map(b=>b.textContent)
 if(previous!==JSON.stringify(names)){previous=JSON.stringify(names);build(names)}
}
new MutationObserver(roster).observe(document.querySelector('.roster'),{childList:true})
new MutationObserver(()=>{dirty=true}).observe(area,{attributes:true})
new ResizeObserver(()=>{
 w=canvas.clientWidth;h=canvas.clientHeight
 renderer.setSize(w,h,false);camera()
}).observe(canvas)
roster();theme()
function draw(now){
 requestAnimationFrame(draw)
 if(!dirty&&(!moving||!area.dataset.active||now-last<34))return
 const dt=Math.min(.06,(now-last)/1000);last=now;time+=dt;dirty=false
 const counts=JSON.parse(area.dataset.tasks||'[0,0,0,0]')
 cards.forEach((card,i)=>card.visible=i%3<counts[Math.floor(i/3)])
 const lineup=JSON.parse(area.dataset.lineup||'[]').filter((v,i,a)=>a.indexOf(v)===i)
 for(const a of actors){
  const i=lineup.indexOf(a.name),active=area.dataset.active===a.name
  const attention=area.dataset.speaker===a.name&&area.dataset.result
  a.speech.visible=active||!!attention
  a.speech.material.color.set(attention==='error'?0xff7867:0xffffff)
  a.speech.quaternion.copy(cam.quaternion)
  const join=!!area.dataset.active&&i>=0&&lineup.length>1
  const target=join?1:0
  a.walk= moving?T.MathUtils.clamp(a.walk+Math.sign(target-a.walk)*Math.min(Math.abs(target-a.walk),dt*.65),0,1):target
  if(a.walk!==target)dirty=true
  if(i>=0){a.destX=(i%4-1.5)*1.93;a.destZ=plan.depth/2-3.5+(i<4?-1.72:1.72)}
  const k=a.walk
  const middle=plan.depth/2-6.57
  const side=Math.sign(a.x||1)*(plan.width/2+.18)
  const route=[[a.x,a.z],[a.x,a.z+1.7]]
  if(a.z+1.7<middle-.5)route.push([side,a.z+1.7],[side,middle])
  if(i>=4)route.push([Math.sign(a.destX)*4.66,middle],[Math.sign(a.destX)*4.66,a.destZ+1])
  route.push([a.destX??a.x,i>=4?a.destZ+1:middle],[a.destX??a.x,a.destZ??a.z])
  const segment=Math.min(route.length-2,Math.floor(k*(route.length-1)))
  const position=route[segment].map((v,j)=>T.MathUtils.lerp(v,route[segment+1][j],k*(route.length-1)-segment))
  a.body.position.set(position[0],k*.43+(k>0&&k<1?Math.abs(Math.sin(time*12))*.15:0),position[1])
  a.body.rotation.y=i>=4?k*Math.PI:0
  a.speech.quaternion.premultiply(a.body.quaternion.clone().invert())
  a.hands.forEach((hand,j)=>hand.rotation.x=area.dataset.result==='question'&&area.dataset.speaker===a.name&&j?2.8:active?.8+.4*Math.sin(time*8+j):.1)
 }
 renderer.render(scene,cam)
}
requestAnimationFrame(draw)
}
