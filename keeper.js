import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import R from '@dimforge/rapier3d-compat'
import asset from './tower.glb'
const V=T.Vector3,{sin,cos,PI,hypot}=Math
const clamp=T.MathUtils.clamp
const rooms=['Вестибюль','Мастерская','Каюта смотрителя','Радиорубка','Фонарь']
const logs=['Я запер дверь. К утру засов был снаружи.','У линзы есть запасной пульт на первом этаже.','За стеной кто-то ходит по лестнице в обратную сторону.','Не отвечай на вызов со своей частоты.']
const rise=3.55
export async function createKeeper(scene,cam,player,cue,tell,reserve,drawerOpened){
 const [model]=await Promise.all([new GLTFLoader().parseAsync(asset.buffer,''),R.init()])
 const root=model.scene
 root.position.set(7,2,0);scene.add(root)
 const world=new R.World({x:0,y:-9.81,z:0})
 const objects=[],goods=[],levers=[],drawers=[],lights=[]
 const ray=new T.Raycaster();ray.far=2.55
 let floor=0,stair=null,grab=null,target=null,door,spin=false
 const radius=()=>hypot(player.x-7,player.z)
 const inside=()=>radius()<3.75
 const panel=()=>inside()&&(floor===0&&player.z< -1.2||floor===4)
 const makeCollider=(x,y,z,w,h,d,a=0,body=null)=>{
  const desc=R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y,z).setRotation({x:0,y:sin(a/2),z:0,w:cos(a/2)})
  return world.createCollider(desc,body||undefined)
 }
 const mats=new Set()
 root.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  const mat=o.material
  if(mats.has(mat))return
  mats.add(mat)
  if(['Light','Lens'].includes(mat.name))return
  // World-space grain also covers imported parts with no UV map.
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 surface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surface=position;')
   s.fragmentShader='varying vec3 surface;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 q=surface*vec3(29.,62.,31.);
   float grain=fract(sin(dot(floor(q*3.),vec3(12.98,78.23,32.71)))*42758.55);
   float vein=sin(q.y+q.z*.75+sin(q.x*.25+q.y*.13+q.z*.07)*2.+grain*1.4);
   diffuseColor.rgb*=.81+.22*grain+${['Oak','Pine','Teak'].includes(mat.name)?'.14':'.026'}*vein;
   `)
  }
  mat.customProgramCacheKey=()=>mat.name
 })
 function mount(name,type,index){
  const node=root.getObjectByName(name)
  const obj={node,type,index,value:0}
  objects.push(obj)
  if(type==='door'||type==='drawer'){
   obj.body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased())
   if(type==='door')makeCollider(.74,1.24,0,1.48,2.48,.14,0,obj.body)
   else makeCollider(0,0,-.3,1,.32,.67,0,obj.body)
  }
  return obj
 }
 door=mount('Door','door',0)
 const valve=mount('Valve','valve',1)
 let pumped=false,mouseX=0,mouseY=0
 makeCollider(7,1.83,0,29,.34,29)
 for(let i=0;i<5;i++){
  const y=2+rise*i
  if(i)makeCollider(7,y-.09,0,7.6,.18,7.6)
  for(let j=0;j<48;j++){
   if(!i&&Math.min(j,48-j)<2)continue
   const a=j*PI/24
   makeCollider(7+3.83*sin(a),y+1.76,3.83*cos(a),.55,3.53,.22,a)
  }
  world.createCollider(R.ColliderDesc.cylinder(1.72,1.46).setTranslation(7,y+1.72,0))
  if(i===4)break
  makeCollider(7,y+.53,-3.05,2.62,1.07,.92)
  makeCollider(4,y+.55,0,1,1.1,2.46)
  drawers.push(mount('Drawer'+i,'drawer',i));levers.push(mount('Lever'+i,'lever',i))
  const node=new T.Group();scene.add(node)
  const wood=new T.MeshStandardMaterial({color:0xa66639}),band=new T.MeshStandardMaterial({color:0x354247,metalness:.5})
  function piece(x,y,z,w,h,d,mat){
   const part=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
   part.position.set(x,y,z);part.castShadow=part.receiveShadow=true;node.add(part)
  }
  piece(0,0,0,.487,.48,.48,wood)
  for(let k of [-1,1]){
   piece(.16*k,0,0,.052,.51,.51,band)
   piece(0,.16*k,0,.49,.04,.49,band)
  }
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setAngularDamping(2))
  makeCollider(0,0,0,.51,.51,.51,0,body)
  const g={type:'box',node,body,index:i,start:new V(9.22,y+.27,1.23)}
  goods.push(g);objects.push(g)
 }
 for(let k of [-1,1]){
  const l=new T.PointLight(0xffac5e,9,6,1.7)
  scene.add(l);lights.push(l)
 }
 const entry=new T.PointLight(0xffaa54,7,4.8)
 entry.position.set(7,4.79,4.45);scene.add(entry)
 const lens=new T.PointLight(0xffbc64,18,6)
 const glass=new T.Box3()
 root.updateMatrixWorld(true)
 root.getObjectByName('Gallery').traverse(o=>{
  if(o.isMesh&&o.material.name==='Lens')glass.expandByObject(o)
 })
 glass.getCenter(lens.position);scene.add(lens)
 function set(o,v){
  o.value=clamp(v,0,1)
  if(o.type==='door'){
   if(o.value>0){
    const a=o.value*1.55
    for(const g of goods){
     const {x,y,z}=g.node.position
     const u=x-6.256,f=clamp(u*cos(a)-(z-3.92)*sin(a),0,1.49)
     if(y>2&&y<4.6&&hypot(u-f*cos(a),z-3.92+f*sin(a))<.32){
      o.value=o.node.rotation.y/1.55;tell('Дверь подпёрта ящиком');return
     }
    }
   }
   o.node.rotation.y=o.value*1.55
  }
  if(o.type==='valve'){
   o.node.rotation.z=-o.value*PI*2
   if(o.value===1&&!pumped){pumped=true;reserve();cue(75,1.4,.2,.4)}
  }
  if(o.type==='lever')o.node.rotation.z=(o.value-.5)*1.6
  if(o.type==='drawer'){
   o.node.position.z=-2.66+o.value*.65
   if(o.value>.72)drawerOpened(o.index)
  }
  if(o.body){
   o.body.setTranslation(o.node.getWorldPosition(new V()),true)
   o.body.setRotation(o.node.quaternion,true)
  }
 }
 function release(){
  if(grab){
   if(grab.type==='lever')set(grab,Math.round(grab.value))
   if(grab.type==='drawer'&&grab.value>.72)tell(logs[grab.index])
   if(grab.type==='box')grab.body.setGravityScale(1,true)
  }
  grab=null;spin=false
 }
 function reset(){
  release();floor=0;stair=target=null
  set(door,0);set(valve,0);pumped=false
  for(const o of [...drawers,...levers])set(o,0)
  for(const g of goods){
   g.node.position.copy(g.start);g.body.setTranslation(g.start,true)
   g.body.setLinvel(new V(),true);g.body.setAngvel(new V(),true)
   g.body.setRotation(new T.Quaternion(),true)
  }
 }
 function find(){
  if(stair||radius()>6.8)return null
  cam.updateMatrixWorld();ray.setFromCamera({x:0,y:0},cam)
  let closest=ray.far,result=null
  for(const o of objects){
   if(o.index!==floor&&o.type!=='box')continue
   o.node.updateWorldMatrix(true,true)
   const hit=ray.intersectObject(o.node,true)[0]
   if(hit&&hit.distance<closest){closest=hit.distance;result=o}
  }
  if(result&&result!==door){
   root.updateMatrixWorld()
   const obstacle=ray.intersectObject(root.getObjectByName(['Entry','Workshop','Cabin','Radio','Gallery'][floor]),true)[0]
   if(obstacle&&obstacle.distance+.025<closest)return null
  }
  return result
 }
 function begin(){
  target=find()
  if(!target)return
  grab=target;mouseX=0;mouseY=-40;cue(119,.31,.09,0)
  if(grab.type==='box')grab.body.setGravityScale(0,true)
 }
 function drag(dx,dy){
  if(stair)return true
  if(!grab)return false
  if(grab.type==='valve'){
   let old=Math.atan2(mouseY,mouseX)
   mouseX+=dx;mouseY+=dy
   const delta=Math.atan2(mouseY,mouseX)-old
   set(grab,grab.value+Math.atan2(sin(delta),cos(delta))/(PI*2))
   return true
  }
  if(grab.type==='box'){
   if(!spin)return false
   const q=new T.Quaternion().setFromEuler(new T.Euler(dy*.012,dx*.012,0))
   grab.body.setRotation(q.multiply(grab.node.quaternion),true)
   grab.body.setAngvel(new V(),true)
  }else{
   const delta=grab.type==='door'?(Math.abs(dx)>Math.abs(dy)?dx:-dy):dy
   set(grab,grab.value+delta*.009)
  }
  return true
 }
 function use(){
  if(stair||grab)return true
  const o=find()
  if(o&&o.type!=='box'){
   set(o,o.type==='valve'?o.value+.25:o.value>.5?0:1);cue(120,.33,.1,0)
   if(o.type==='drawer'&&o.value)tell(logs[floor])
   return true
  }
  return false
 }
 function allowed(x,z){
  const u=x-7,d=hypot(u,z)
  if(d>4.46)return true
  if(d<1.68)return false
  for(const g of goods){
   const pos=g.node.position
   if(g!==grab&&Math.abs(player.y-pos.y)<1.77&&hypot(x-pos.x,z-pos.z)<.45&&hypot(x-pos.x,z-pos.z)<hypot(player.x-pos.x,player.z-pos.z))return false
  }
  if(d>3.42&&(floor||z<0||Math.abs(u)>.52))return false
  if(floor===0){
   const a=door.value*1.55
   const f=clamp((u+.744)*cos(a)-(z-3.92)*sin(a),0,1.49)
   if(hypot(u+.744-f*cos(a),z-3.92+f*sin(a))<.265)return false
  }
  if(floor<4){
   if(u< -2.28&&Math.abs(z)<1.43)return false
   if(Math.abs(u)<1.48&&z< -2.32)return false
   if(Math.abs(u)<.7&&z< -2.4+.65*drawers[floor].value)return false
   if(u>2.73&&Math.abs(z)<.56)return false
  }
  return true
 }
 function climb(dir,yaw,pitch){
  if(stair||!inside()||floor+dir<0||floor+dir>4)return
  if(player.z<1.45||Math.abs(player.x-7)>1.2){tell('Подойдите к лестнице со стороны входа');return}
  release();stair={from:player.clone(),yaw,pitch,dir,time:0}
 }
 function stairs(dt,aim){
  if(!stair)return false
  const s=stair;s.time+=dt
  const u=clamp((s.time-.55)/3.4,0,1),a=u*2*PI*s.dir
  const inMix=clamp(s.time/.55,0,1),outMix=clamp((s.time-3.95)/.55,0,1)
  player.set(7+sin(a)*.99,3.72+(floor+s.dir*u)*rise,cos(a)*.99)
  player.lerp(s.from,1-inMix).lerp(new V(7,3.72+(floor+s.dir)*rise,2.33),outMix)
  // The spiral starts at +Z, while the camera faces -Z at zero yaw.
  // Match (sin(yaw), -cos(yaw)) to the horizontal tangent of the path.
  const start=s.dir*PI/2
  const offset=Math.atan2(sin(s.yaw-start),cos(s.yaw-start))
  const ang=start-a+offset*(1-inMix)-start*outMix
  aim(ang,T.MathUtils.lerp(T.MathUtils.lerp(s.pitch,s.dir>0?.12:-.42,inMix),-.08,outMix))
  if(s.time>=4.5){
   floor+=s.dir;stair=null;aim(0,-.08);tell(rooms[floor])
  }
  return true
 }
 function snapshot(){
  return {floor,pumped,settings:objects.filter(o=>o.type!=='box').map(o=>o.value),
   goods:goods.map(g=>[g.node.position.toArray(),g.node.quaternion.toArray()])}
 }
 function restore(data){
  floor=data.floor;pumped=data.pumped
  objects.filter(o=>o.type!=='box').forEach((o,i)=>set(o,data.settings[i]))
  goods.forEach((g,i)=>{
   const [pos,q]=data.goods[i];g.node.position.fromArray(pos);g.node.quaternion.fromArray(q)
   g.body.setTranslation(g.node.position,true);g.body.setRotation(g.node.quaternion,true)
  })
 }
 const lensMat=[...mats].find(m=>m.name==='Lens')
 function powered(power){
  lens.intensity=power?18:0
  lensMat.emissiveIntensity=power?2:0
  lensMat.color.set(power?0xfff1b0:0x526165)
 }
 function physics(dt,active,power=true){
  powered(power)
  if(!active)release()
  if(grab&&grab.type==='box'){
   const dest=cam.getWorldDirection(new V()).multiplyScalar(1.22).add(cam.position)
   const v=dest.sub(grab.node.position)
   if(v.length()>2.6)release()
   else grab.body.setLinvel(v.multiplyScalar(11).clampLength(0,7),true)
  }else if(grab&&grab.node.getWorldPosition(new V()).distanceTo(player)>3.3)release()
  if(dt>0){
   const steps=Math.ceil(dt*60);world.timestep=dt/steps
   for(let i=0;i<steps;i++)world.step()
  }
  for(const g of goods){
   if(g.body.translation().y< -4)g.body.setTranslation(g.start,true)
   g.node.position.copy(g.body.translation());g.node.quaternion.copy(g.body.rotation())
  }
  for(let i=0;i<2;i++){
   lights[i].position.set(7+(i?2.35:-2.35),4.46+floor*rise,0)
   lights[i].intensity=!power||floor===4||levers[floor].value>.5?0:10
  }
  target=active&&!grab?find():null
 }
 function hint(){
  if(stair)return 'Винтовая лестница  ·  '+rooms[floor+stair.dir]
  const o=grab||target
  if(o)return {valve:pumped?'Резервный бак пуст':'ЛКМ — вращайте по часовой стрелке  ·  E — четверть оборота  ·  '+Math.round(valve.value*100)+'%',door:'Дверь  ·  ЛКМ + мышь в сторону или E',drawer:'Ящик  ·  Потяните ЛКМ вниз или нажмите E',lever:'Освещение  ·  ЛКМ вверх / вниз или E',box:'ЛКМ — держать  ·  ПКМ + мышь — вращать  ·  Отпустите, чтобы бросить'}[o.type]
  if(inside()){
   let text=(floor+1)+' этаж  ·  '+rooms[floor]
   if(panel())text+='  ·  E — прожектор'
   if(player.z>1.45&&Math.abs(player.x-7)<1.2)text+=(floor<4?'  ·  R — вверх':'')+(floor?'  ·  C — вниз':'')
   else if(!panel())text+='  ·  Лестница со стороны входа'
   return text
  }
  if(radius()<6&&player.z>3.5&&door.value<.6)return 'Наведите прицел на дверь и нажмите E'
 }
 reset()
 return {snapshot,restore,powered,lampCenter:lens.position,reset,begin,release,drag,climb,stairs,physics,use,allowed,inside,panel,hint,
  rotate(v){spin=v},get floor(){return floor},get busy(){return !!(grab||stair)}}
}
