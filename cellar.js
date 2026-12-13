import * as T from 'three'

// The cellar uses a separate underground room. Local Y=0 is its walkable floor.
export function buildCellar(scene){
 const room=new T.Group();room.position.set(7,-8,0);scene.add(room)
 const steel=0x384247,iron=0x172125,wall=0x606665,rust=0x9b492b,ochre=0xe5a942,paint=0x256055
 const mats=new Map()
 function part(geo,c,x,y,z,group=room){
  if(!mats.has(c))mats.set(c,typeof c==='string'?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:c===wall?.95:.52,metalness:c===wall?0:.36}))
  const o=new T.Mesh(geo,mats.get(c));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;group.add(o);return o
 }
 const cube=new T.BoxGeometry()
 function box(c,x,y,z,w,h,d,parent){const o=part(cube,c,x,y,z,parent);o.scale.set(w,h,d);return o}
 function pipe(c,x,y,z,r,h,horizontal=false){
  const o=part(new T.CylinderGeometry(r,r,h,16),c,x,y,z)
  if(horizontal)o.rotation.z=Math.PI/2
  return o
 }
 function sign(str,x,y,z,w,h){
  const a=document.createElement('canvas');a.width=768;a.height=144
  const ctx=a.getContext('2d');ctx.fillStyle='#142126';ctx.fillRect(0,0,768,144);ctx.strokeStyle=ctx.fillStyle='#f5cd87';ctx.lineWidth=5;ctx.strokeRect(6,6,756,132)
  ctx.textAlign='center';ctx.font='bold 67px Arial';ctx.fillText(str,384,96,710)
  const tex=new T.CanvasTexture(a);tex.colorSpace=T.SRGBColorSpace
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));room.add(o);o.position.set(x,y,z);return o
 }
 box(steel,0,-.13,0,9,.25,8)
 box(iron,0,3.55,0,9,.15,8)
 for(let k of [-1,1]){
  box(wall,k*4.5,1.75,0,.18,3.5,8)
  box(wall,0,1.75,k*4,9,3.5,.2)
  box(paint,0,.46,k*3.89,9,.93,.04)
  box(paint,k*4.39,.46,0,.06,.93,8)
  for(let i=-3;i<=3;i+=2)box(steel,k*4.3,1.72,i,.2,3.5,.2)
 }
 for(let i=-4;i<=4;i++){
  box(iron,i,0,0,.018,.01,8)
  box(iron,0,0,i,9,.01,.018)
  pipe(i%2?rust:steel,i,2.91,-3.54,.18,.09,true)
 }
 for(let i=-3;i<=3;i+=2)box(steel,0,3.35,i,9,.25,.18)
 pipe(rust,0,2.91,-3.54,.135,9,true)
 for(let x of [-3.85,-.3,3.92]){
  pipe(rust,x,1.44,-3.54,.09,2.89)
  for(let y of [.48,2.38])pipe(steel,x,y,-3.54,.137,.13)
 }
 // Diesel set, vent slats, flywheel and fuel level
 box(iron,-2,.17,-2.9,3.1,.32,1.4)
 box(paint,-2,.94,-2.9,2.86,1.24,1.22)
 box(steel,-2,1.61,-2.9,3,.13,1.34)
 for(let j=0;j<11;j++)box(iron,-2.82,.52+j*.087,-2.272,.83,.045,.06)
 box(ochre,-1.79,1,-2.245,.84,.86,.12)
 const wheel=new T.Group();room.add(wheel);wheel.position.set(-1.79,1,-2.12)
 part(new T.TorusGeometry(.31,.065,8,32),iron,0,0,0,wheel)
 for(let j=0;j<3;j++)box(steel,0,0,0,.6,.054,.055,wheel).rotation.z=j*Math.PI/3
 box(iron,-.99,1,-2.26,.28,.93,.08)
 const gauge=box('#ffe08c',-.99,.6,-2.2,.135,.8,.045)
 sign('01    ДИЗЕЛЬ',-2,2.14,-3.29,2.38,.45)
 box(steel,2.1,1.56,-3.48,2.15,1.94,.66)
 box(iron,2.1,1.56,-3.125,1.92,1.71,.08)
 sign('02    ЩИТОК',2.1,2.2,-3.06,1.68,.32)
 const fuse=box(ochre,1.67,1.55,-3,.18,.65,.12)
 for(let y of [1.24,1.86])box(steel,1.67,y,-2.99,.32,.13,.19)
 const handle=box(rust,2.47,1.45,-2.93,.59,.17,.24)
 const red=box('#ff542e',2.09,.94,-3.015,1.35,.075,.06)
 const green=box('#7effb9',2.09,.94,-3.015,1.35,.075,.06)
 for(let x of [-.52,.52])pipe(ochre,x,1.73,3.57,.056,3.44)
 for(let j=0;j<10;j++)box(steel,0,.24+.34*j,3.58,1,.074,.12)
 sign('↑   ВЕСТИБЮЛЬ',0,2.4,3.4,2.5,.46).rotation.y=Math.PI
 const lights=[]
 for(let x of [-2,2]){
  box(iron,x,3.13,-1,1.59,.18,.4)
  box('#ffcb7c',x,3.02,-1,1.38,.08,.3)
  const l=new T.PointLight(0xffa256,9,7);l.position.set(x,2.81,-1);room.add(l);lights.push(l)
 }
 room.visible=false
 return {room,update(s,dt){
  room.visible=s.below
  if(!room.visible)return
  if(s.running)wheel.rotation.z+=dt*4
  const level=Math.min(1,s.tank/600)
  gauge.scale.y=.8*level;gauge.position.y=.6+level*.4
  fuse.visible=s.installed;red.visible=!s.power;green.visible=s.power
  handle.position.y=s.power?1.76:1.29
  for(const l of lights){l.color.set(s.power?0xffc98b:0xff7652);l.intensity=s.power?11:3}
 }}
}
