import {makeJerrycan} from './jerrycan.js'
import {buildCellar} from './cellar.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {createKeeper} from './keeper.js'
window.ready=(async()=>{
const $=s=>document.querySelector(s), r=new T.WebGLRenderer({antialias:true}), scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.06,430)
// Keep the title scene independent of WebGL buffer clears during fullscreen changes.
const backdrop=document.createElement('canvas')
backdrop.hidden=true
backdrop.style.cssText='width:100%;height:100%;object-fit:cover'
document.body.prepend(r.domElement,backdrop)
function captureTitle(){
 const source=r.domElement,scale=Math.min(1,2048/Math.max(source.width,source.height))
 backdrop.width=Math.round(source.width*scale)
 backdrop.height=Math.round(source.height*scale)
 backdrop.getContext('2d',{alpha:false}).drawImage(source,0,0,backdrop.width,backdrop.height)
}
const V=T.Vector3,pi=Math.PI,tau=2*pi,{sin,cos,hypot,atan2}=Math
let seed=76
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const reflection=new T.WebGLRenderTarget(640,360),refCam=cam.clone()
const uniforms={storm:{value:.5},strike:{value:0},mist:{value:new V()},density:{value:0},deep:{value:new T.Vector4(0,0,0,0)},daylight:{value:0},mirror:{value:reflection.texture},screen:{value:new T.Vector2()},time:{value:0},night:{value:0}}
const shared=`
varying vec3 p;
uniform float time,night,daylight,storm,strike,density;uniform vec3 mist;uniform vec4 deep;
uniform sampler2D mirror;uniform vec2 screen;
vec3 sun=normalize(vec3(.093,.112,-1.));
float hash(vec2 a){return fract(sin(dot(a,vec2(41.3,289.1)))*43758.54);}
float noise(vec2 a){
 vec2 i=floor(a),f=fract(a); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
function shader(geo,vert,frag){
 const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:shared+`void main(){p=(modelMatrix*vec4(position,1.)).xyz;`+vert+`gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,fragmentShader:shared+`void main(){vec3 d=normalize(p-cameraPosition);`+frag+`}`}))
 scene.add(m);return m
}
const sky=shader(new T.SphereGeometry(310,48,30),'',`
float h=max(d.y,0.);
float s=distance(d,normalize(vec3(.104,.20,-1.)));
vec2 uv=d.xz/(h+.13)*1.75+vec2(time*.032,time*.009);
float c=noise(uv)*.48+noise(uv*2.2)*.26+noise(uv*5.)*.15+noise(uv*12.)*.075+noise(uv*27.)*.035;
float clouds=smoothstep(.29,.69,c+.06*storm);
vec3 col=mix(vec3(.34,.46,.51),vec3(.032,.066,.115),clouds);
col*=1.-.59*night;
col+=vec3(.63,.77,.79)*(.52*exp(-s*7.)+.78*(1.-smoothstep(.04,.042,s)))*(1.-clouds*.84);
col+=vec3(.58,.76,.9)*strike*(1.-.63*clouds);
col=mix(mist,col,smoothstep(.0,.24,h));
gl_FragColor=vec4(col,1.);`)
const sea=shader(new T.PlaneGeometry(480,480,390,390).rotateX(-pi/2),`
p.y=(.3+.32*storm)*sin(p.x*.32+p.z*.54+time*1.55)+.21*sin(p.z*.97-time*1.7)+.11*cos(p.x*1.24+time);
`,`
vec3 n=normalize(cross(dFdx(p),dFdy(p)));
float h=abs(d.y);
float a=noise(p.xz*vec2(.73,2.6)+time*.52);
float shore=min(min(length(p.xz-vec2(7.,0.))-16.,length(p.xz-vec2(1.9,90.))-13.),min(length(p.xz-vec2(-66.,23.))-14.,length(p.xz-vec2(70.,23.))-12.));
vec2 uv=gl_FragCoord.xy/screen;
vec2 distort=vec2(n.x*.077,.056*n.z+.036*(a-.5));
vec3 refl=texture2D(mirror,clamp(vec2(uv.x,1.-uv.y)+distort,.002,.998)).rgb;
vec3 col=vec3(.017,.063,.085)+vec3(.04,.12,.132)*(.46+a*.42+n.z);
col+=vec3(.025,.093,.09)*(1.-smoothstep(1.,10.,shore));
col*=1.-night*.44;
col=mix(col,pow(refl,vec3(.74)),.54*(1.-smoothstep(.02,.69,h)));
float gl=exp(-abs(d.x-.1+distort.x)*10.)*smoothstep(.2,1.,-d.z);
col+=vec3(.51,.71,.75)*smoothstep(.52,.83,a+n.z*.54)*gl;
if(deep.w>0.){
 vec2 off=p.xz-deep.xy+distort*6.;
 vec2 v=vec2(cos(deep.z),sin(deep.z));
 float x=dot(off,v), y=dot(off,vec2(-v.y,v.x));
 y+=sin(x*.37+time*3.)*smoothstep(1.,12.,-x)*2.;
 float body=length(vec2((x-2.)*.33,y));
 float fin=abs(y)+abs(x+abs(y)*.94-2.)*3.;
 float tail=abs(y)+abs(x+11.+abs(y)*.56)*4.;
 float mask=min(body-3.1,min(fin-8.,min(tail-5.,length(vec2((x+5.4)*.192,y))-1.38)));
 col=mix(col,vec3(.002,.009,.016),deep.w*(1.-smoothstep(-.5,.45,mask))*.95);
}
shore+=noise(p.xz*.48)*1.3;
float foam=max(smoothstep(.38,.77,p.y)*.61,1.-smoothstep(.16,1.38,abs(shore-2.2-.55*sin(time*2.))));
col+=vec3(.4,.54,.54)*foam*smoothstep(.33,.79,a)*(1.-night*.48);
col+=strike*vec3(.24,.42,.51)*a;
float haze=length(cameraPosition-p)*density;
float bank=noise(p.xz*.042+vec2(time*.037,time*.012))*.69+noise(p.xz*.097-time*.021)*.31;
haze*=1.+smoothstep(.43,.82,bank)*.64;
col=mix(col,mist,1.-exp(-haze*haze));
gl_FragColor=vec4(col,1.);`)
scene.fog=new T.FogExp2(0xec9077,.009)
const hemi=new T.HemisphereLight(0xffe1d1,0x9888ac,1.32),sun=new T.DirectionalLight(0xffb35e,2.35)
r.shadowMap.enabled=true
r.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-99,right:99,top:99,bottom:-99,near:1,far:400})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.normalBias=.085;sun.shadow.bias=-.00022
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true
sun.position.set(-105,95,-45);scene.add(hemi,sun)
const mats=new Map(),batches=new Map(),boxGeo=new T.BoxGeometry(),rockGeo=new T.DodecahedronGeometry()
function mesh(g,c,x,y,z,parent=scene){
 if(!mats.has(c))mats.set(c,typeof c==='string'&&c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c,flatShading:true}))
 let o=new T.Mesh(g,mats.get(c));o.position.set(x,y,z);parent.add(o);return o
}
function box(c,x,y,z,w,h,d,parent){let o=mesh(boxGeo,c,x,y,z,parent);o.scale.set(w,h,d);return o}
function cyl(c,x,y,z,top,bot,h,n=24,parent){return mesh(new T.CylinderGeometry(top,bot,h,n),c,x,y,z,parent)}
function rock(c,x,y,z,w,h,d,parent){let o=mesh(rockGeo,c,x,y,z,parent);o.scale.set(w,h,d);o.rotation.y=rand()*6;return o}
const iron=0x202534,red=0xb62e23,white=0xffebc7,wood=0x704035,gold='!#ffbb50',light='!#fff5ac'
for(let i=0;i<92;i++){
 let a=i*2.4,b=160+rand()*32
 rock(0x554961,sin(a)*b,-5,cos(a)*b,9+rand()*21,11+rand()*19,10)
}
cyl(0x514354,7,.54,0,16,17,2.6,64)
cyl(0x42503a,7,1.82,0,15.9,16.25,.34,64)
const blocks=[]
for(let i=0;i<155;i++){
 let a=i*2.4,b=16+rand()*1.3,x=7+sin(a)*b,z=cos(a)*b
 if(Math.abs(x-5)<2&&z>0)continue
 rock([0x393749,0x594654,0x403844][i%3],x,.45,z,1+rand()*1.9,.7+rand()*1.9,1+rand()*1.6)
}
for(let i=0;i<1700;i++){
 let a=rand()*tau,b=4.1+rand()*11.7,x=7+sin(a)*b,z=cos(a)*b
 if(Math.abs(x-5)<2&&z>0)continue
 const h=.12+rand()*.38
 cyl([0xc69840,0x918532,0x545531][i%3],x,2+h*.35,z,0,h*.31,h,4).rotation.z=rand()-.5
}
function pine(x,z,h){
 blocks.push([x,z,.45])
 cyl(wood,x,2+h*.29,z,.1,.24,h*.58,7)
 for(let j=0;j<4;j++)cyl([0x122f31,0x194039,0x235043,0x315d43][j],x,2+h*(.4+j*.148),z,0,h*(.25-j*.038),h*.42,8)
}
for(let i=0;i<35;i++){
 let a=i*2.4,b=10+rand()*5,x=7+sin(a)*b,z=cos(a)*b
 if(z<2||x>15||x<0)pine(x,z,2+rand()*5)
}
for(let i=0;i<20;i++){
 let x=rand()*23-5,z=rand()*17-8
 if(hypot(x-7,z)<5||(z>0&&x>3&&x<10))continue
 rock(0x53464a,x,2,z,.85,.3+rand()*.6,.69);blocks.push([x,z,.78])
}
for(let i=0;i<28;i++)box(wood,5,1.9,14+i*.46,2.85,.2,.435)
for(let z=15;z<27;z+=2.7)for(let x of [3.65,6.35]){
 cyl(wood,x,1,z,.16,.19,3,9);cyl(0xb38656,x,2.3,z,.18,.18,.18,9)
}
for(let i=1;i<6;i++)box(0xaa8052,5.5+i*.22,2.01,3+i*1.95,2.6,.04,2.4).rotation.y=.2
// Keeper's quarters
box(white,13,3.32,4,4,2.64,3.6);blocks.push([13,4,2.65])
for(let k of [-1,1]){
 box(red,13,5.19,4+k*1.04,4.65,.24,2.65).rotation.x=k*.62
 box(gold,13+k,3.44,5.82,.82,.94,.06);box(wood,13+k,3.44,5.87,.07,1,.08)
}
// Roof trim, shutters, plank siding and a porch
for(let k of [-1,1]){
 box(iron,13,4.44,4+2.12*k,4.83,.15,.17)
 box(wood,13+k,2.89,5.92,1.15,.11,.23)
 box(wood,13+k,3.48,5.9,1,.075,.08)
 for(let h of [-1,1])box(0x28515a,13+k+h*.56,3.44,5.86,.21,1.08,.11)
}
box(wood,13,3.06,5.83,.76,2.12,.16)
box(iron,13,3.97,5.92,.52,.22,.07)
box(0xbf8b62,13,2.1,6.18,1.18,.2,.65)
for(let j=0;j<8;j++)box(wood,13,2.2+j*.29,5.803,4,.014,.013)
box(wood,14,5.9,4.5,.55,1.85,.58)
// An approach vector points from the landing towards the centre.
const ports=[
 {name:'Маяк',x:7,z:0,r:16,dx:0,dz:-1,bx:1.9,bz:23,px:5,pz:23},
 {name:'Обсерватория',x:1.9,z:90,r:13,dx:0,dz:1,reward:'Линза • луч стал шире'},
 {name:'Сосновый мыс',x:-66,z:23,r:14,dx:-1,dz:0,reward:'Доски • прочность +2'},
 {name:'Каменные врата',x:70,z:23,r:12,dx:1,dz:0,reward:'Запас топлива +54 с'}
]
function lantern(x,z,y=2){
 cyl(iron,x,y+.87,z,.075,.12,1.8,8)
 cyl(gold,x,y+1.91,z,.17,.17,.45,8)
 cyl(iron,x,y+2.21,z,.03,.32,.21,8)
}
for(let z of [16,25.8])for(let x of [3.65,6.35])lantern(x,z,2.5)
for(let i=1;i<4;i++){
 const p=ports[i],{x,z,r:R,dx,dz}=p
 const pos=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx]
 ;[p.bx,p.bz]=pos(-R-8,0)
 ;[p.px,p.pz]=pos(-R-4,0)
 cyl(0x494452,x,.4,z,R,R+1,2.6,48)
 cyl([0,0xb19757,0x567544,0x977064][i],x,1.8,z,R,R+.12,.4,48)
 for(let j=0;j<96;j++){
  const a=j*2.4,[u,v]=pos(R*cos(a),R*sin(a))
  if(cos(a)<-.96)continue
  rock([0x474354,0x73565a,0x594951][j%3],u,.55,v,1+rand(),1+rand()*1.7,1+rand())
 }
 for(let j=0;j<520;j++){
  const a=j*2.4,b=rand()*R
  if(Math.abs(b*sin(a))<2)continue
  const [u,v]=pos(b*cos(a),b*sin(a))
  cyl(i===2?0x8d993d:0xd29a45,u,2.13,v,0,.14,.55*rand()+.2,4)
 }
 for(let j=0;j<17;j++){
  const [u,v]=pos(-R+1-j*.42,0)
  box(j%2?wood:0x965839,u,1.9,v,dx?.4:3,.2,dx?3:.4)
  if(j%8===0)for(let k of [-1,1]){
   cyl(wood,u+dz*k*1.4,1,v+dx*k*1.4,.17,.19,3,8)
   if(j===16)lantern(u+dz*k*1.4,v+dx*k*1.4,2.5)
  }
 }
 for(let j=0;j<13;j++){
  const [u,v]=pos(-R+1+j,0)
  box(0xb08858,u,2.005,v,dx?1.03:2,.025,dx?2:1.03)
 }
 if(i===1){
  cyl(white,x,4.5,z+5,4,4.5,5);blocks.push([x,z+5,4.45])
  cyl(iron,x,7,z+5,4.3,4.3,.5)
  mesh(new T.SphereGeometry(4,20,10,0,tau,0,pi/2),0x467882,x,7.25,z+5)
  for(let j=0;j<12;j++){
   let a=j*tau/12
   box(gold,x+4.23*sin(a),5.5,z+5+4.23*cos(a),.78,1.45,.2).rotation.y=a
  }
  cyl(iron,x,10,z+5,.11,.11,9,8);rock(gold,x,14.55,z+5,.26,.26,.26)
  for(let k of [-1,1])for(let j=0;j<5;j++)pine(x+k*(6+rand()*3),z-5+j*2,3+rand()*4)
 }else if(i===2){
  for(let j=0;j<55;j++){
   let a=j*2.4,b=5+rand()*8
   if(Math.abs(sin(a)*b)>2.5)pine(x+cos(a)*b,z+sin(a)*b,5+rand()*9)
  }
  for(let j=0;j<6;j++)cyl(0xb87641,x-5,2.4+Math.floor(j/3)*.75,z+j%3,.43,.43,5,10).rotation.z=pi/2
  blocks.push([x-5,z+1,2])
 }else{
  for(let k of [-1,1]){
   for(let j=0;j<5;j++)rock(0x674951,x+4,3+j*2,z+k*(5-j*.44),2.8,3,2.65)
   blocks.push([x+4,z+k*4,2.8])
   for(let j=0;j<8;j++)rock(0x865953,x-6+rand()*11,2,z+k*(7+rand()*2),1.6,rand()*4,1.6)
  }
  rock(0x9a6655,x+4,12,z,3,2.4,5)
 }
}

// Batch static geometry by material
for(let o of [...scene.children]){
 if(!o.isMesh||o.material.isShaderMaterial)continue
 o.updateMatrix()
 let g=o.geometry.clone().applyMatrix4(o.matrix)
 if(!batches.has(o.material))batches.set(o.material,[])
 batches.get(o.material).push(g.index?g.toNonIndexed():g)
 scene.remove(o)
}
for(let [m,gs] of batches){
 const obj=new T.Mesh(mergeGeometries(gs),m)
 obj.castShadow=obj.receiveShadow=true;scene.add(obj)
}
batches.clear()
const beam=new T.Group();scene.add(beam)
for(let j=1;j<=5;j++){
 const cone=new T.Mesh(new T.CylinderGeometry(.44,4+j*1.38,72,32,1,true).translate(0,-36,0).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xffdda3,transparent:true,opacity:.045,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}))
 beam.add(cone)
}
const cv=document.createElement('canvas');cv.width=cv.height=128
let ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#ffffffff');grad.addColorStop(.25,'#ffaa44aa');grad.addColorStop(1,'#ff850000')
ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
const tex=new T.CanvasTexture(cv)
function glow(parent,x,y,z,size,color=0xffffff){
 let s=new T.Sprite(new T.SpriteMaterial({map:tex,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 parent.add(s);s.position.set(x,y,z);s.scale.setScalar(size);return s
}
for(let p of ports){
 if(p===ports[0]){for(let x of [3.65,6.35])for(let z of [16,25.8])glow(scene,x,4.44,z,2.6);continue}
 for(let k of [-1,1])glow(scene,p.px-1.72*p.dx+p.dz*k*1.4,4.43,p.pz-1.72*p.dz+p.dx*k*1.4,3)
}
const flare=glow(scene,7,18,0,10);flare.material.depthTest=false
const boat=new T.Group(),wake=new T.Group()
scene.add(boat,wake)
const crates=ports.slice(1).map(p=>{
 const g=new T.Group();scene.add(g);g.position.set(p.x,2,p.z)
 box(wood,0,.53,0,1.55,1.06,1.22,g)
 for(let k of [-1,1])box(iron,.55*k,.53,0,.14,1.12,1.29,g)
 box(gold,0,.79,0,1.6,.085,1.26,g)
 rock(light,0,2,0,.21,.34,.21,g);glow(g,0,2,0,2.5)
 g.visible=false;return g
})
// Bow along local -Z. Planked hull with a tapered keel.
const sections=[[-3.4,.05,1.25],[-2.2,1.05,1.05],[-.9,1.33,.94],[2.65,1.23,.89]]
for(let k of [-1,1]){
 for(let j=1;j<sections.length;j++){
  let [z,w,h]=sections[j-1],[Z,W,H]=sections[j]
  for(let [a,b,c] of [[-.5,.31,0x153747],[.31,.47,white],[.47,.9,0xbd4323],[.9,1,0xffca77]]){
   const pt=(v,x,y)=>[k*x*(.83+.17*v),v*y,v<0?z+.28:z]
   const quad=[pt(a,w,h),pt(b,w,h),[k*W*(.83+.17*b),b*H,Z],[k*W*(.83+.17*a),a*H,Z]]
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(quad.flat(),3));g.setIndex([0,1,2,2,3,0]);g.computeVertexNormals()
   mesh(g,c,0,0,0,boat).material.side=T.DoubleSide
  }
 }
 box(white,k*1.24,.94,.8,.13,.1,3.7,boat)
 for(let z of [-.42,1.88])mesh(new T.TorusGeometry(.31,.1,7,16),iron,k*1.3,.55,z,boat).rotation.y=pi/2
 box(iron,k*.83,1.38,-.71,.07,1.18,.08,boat)
}
box(0xb54729,0,.34,2.59,2.39,1.07,.12,boat)
box(wood,0,.32,.74,2.28,.16,3.6,boat)
box(wood,0,.55,-1.5,1.85,.54,1.37,boat)
box(white,0,1.03,-.7,1.75,.39,.54,boat)
box(iron,0,1.92,-.71,1.76,.1,.11,boat)
box(0x91c7ce,0,1.55,-.71,1.61,.65,.045,boat).material.transparent=true
mats.get(0x91c7ce).opacity=.43
for(let z of [.46,1.88])box(0xbf7749,0,.79,z,2.24,.16,.49,boat)
box(iron,0,.62,2.94,.83,1.26,.72,boat);box(white,0,.93,2.94,.86,.12,.74,boat)
cyl(iron,-1,1.93,1.7,.034,.052,2.26,8,boat)
box(red,-.63,2.73,1.7,.74,.44,.04,boat);glow(boat,-1,3.08,1.7,.86)
for(let j=0;j<64;j++)rock(0xa1e6e7,0,0,0,.22,.055,.44,wake)
let sailing=false,speed=0,heading=pi,port=ports[0],lens=false
function moor(p){
 sailing=false;port=p;speed=0;boat.position.set(p.bx,0,p.bz)
 heading=atan2(-p.dx,p.dz)
}
moor(port)
const distance=(o,x,z)=>hypot(o.x-x,o.z-z)
const nearest=()=>ports.reduce((a,b)=>distance(boat.position,a.bx,a.bz)<distance(boat.position,b.bx,b.bz)?a:b)
const atPier=()=>distance(player,port.px,port.pz)<3.3
function interact(){
 if(sailing){
  const p=nearest()
  if(distance(boat.position,p.bx,p.bz)>9){tell('Подойдите ближе к причалу');return}
  moor(p);player.set(p.px,3.72,p.pz);yaw=atan2(p.dx,-p.dz);pitch=-.09;tell(p.name)
 }else if(atPier()){
  sailing=true;tell('W — отойти от причала　·　A / D — поворот');tone(95)
 }else if(port!==ports[0]){
  const g=crates[ports.indexOf(port)-1]
  if(g.visible&&distance(player,port.x,port.z)<2.7){
   g.visible=false;tell(port.reward);tone(750)
   if(story){
    if(g===crates[0]){lens=true;s.items.push('Линза')}
    else if(g===crates[1]){s.cells+=2;tell('Запасные батарейки  +2')}
    else {s.cans+=2;tell('Дизель  +2')}
   }
   else if(g===crates[0])lens=true
   else if(g===crates[1])hp+=2
   else fuel+=54
  }else tell('Вернитесь к причалу')
 }else return false
 return true
}
function drive(dt,steer,power){
 heading+=steer*dt*1.78
 speed=T.MathUtils.damp(speed,power>0?13:power<0?-6:0,power?2.3:3.7,dt)
 let x=boat.position.x+sin(heading)*speed*dt,z=boat.position.z-cos(heading)*speed*dt
 if(Math.abs(x)>100||z>119||z< -48||ports.some(p=>distance(p,x,z)<p.r+4||
   (p!==ports[0]&&Math.abs((x-p.x)*p.dz-(z-p.z)*p.dx)<3.3&&distance(p,x,z)<p.r+8))||
 (Math.abs(x-5)<2.8&&z>14&&z<29)){
  speed=0
 }else boat.position.set(x,0,z)
 cam.fov=68;cam.position.set(boat.position.x-10*sin(heading),5.7,boat.position.z+10*cos(heading))
 cam.lookAt(boat.position.x+4*sin(heading),1.6,boat.position.z-4*cos(heading))
}
function floatBoat(){
 let {x,z}=boat.position
 boat.position.y=swell(x,z)*.81+.09
 boat.rotation.set((swell(x+sin(heading)*2,z-cos(heading)*2)-swell(x-sin(heading)*2,z+cos(heading)*2))*.17+speed*.004,-heading,.084*cos(t*1.66),'YXZ')
 wake.visible=sailing&&Math.abs(speed)>1
 if(wake.visible){
  wake.position.set(x,boat.position.y,z);wake.rotation.y=-heading
  wake.children.forEach((o,i)=>{
   const f=(i/64+t*1.25)%1
   o.position.set((i%2?1:-1)*(.9+f*2.6+.2*sin(i)),.17+.14*sin(i+t*4),1+f*Math.abs(speed))
   o.scale.set(.22*(1-f),.08,.58*(1-f))
  })
 }
}

const birds=[]
for(let i=0;i<8;i++){
 let g=new T.Group();scene.add(g)
 for(let k of [-1,1])box(iron,k*.36,0,0,.79,.085,.22,g)
 birds.push(g)
}
const grain=document.createElement('canvas')
grain.width=grain.height=144
const grainCtx=grain.getContext('2d'),pixels=grainCtx.createImageData(144,144)
for(let i=0;i<pixels.data.length;i+=4){
 const c=Math.random()*255
 pixels.data.set([c,c,c,255],i)
}
grainCtx.putImageData(pixels,0,0)
$('#grain').style.backgroundImage='url('+grain.toDataURL()+')'
let t=0
function resize(){
 r.setPixelRatio(Math.min(1.65,devicePixelRatio));r.setSize(innerWidth,innerHeight);r.getDrawingBufferSize(uniforms.screen.value);reflection.setSize(Math.ceil(innerWidth*.55),Math.ceil(innerHeight*.55));cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
}
resize();window.onresize=resize
function menuView(){
 cam.fov=48;cam.updateProjectionMatrix()
 cam.position.set(cam.aspect<1?1: -4,5.1,42)
 cam.rotation.set(.019,0,0);tower=false
 beam.scale.x=1;beam.rotation.set(0,1.19+.28*sin(t*.4),0,'YXZ')
}
function swell(x,z){
 return (.3+.32*storm)*sin(x*.32+z*.54+t*1.55)+.21*sin(z*.97-t*1.7)+.11*cos(x*1.24+t)
}
function render(){
 atmosphere()
 uniforms.time.value=t
 birds.forEach((g,i)=>{
 g.visible=!tower||state==='menu'||state==='lost'||state==='won'
 g.position.set(-5+i*1.7+3*sin(t*.22+i),10+i%3*1.2+sin(i*11+t*.48),-17-i*2)
 g.children.forEach((w,j)=>{w.rotation.z=(j?1:-1)*(.28+.27*sin(t*3+i));w.position.y=.35*Math.abs(w.rotation.z)})
 })
 floatBoat()
 if(state!=='game'||!tower&&!keeper.inside()&&!(story&&s.below)){
  refCam.copy(cam);refCam.position.y*=-1
  const dir=cam.getWorldDirection(new V());dir.y*=-1
  refCam.lookAt(dir.add(refCam.position))
  sea.visible=false;sky.position.copy(refCam.position)
  r.setRenderTarget(reflection);r.render(scene,refCam);r.setRenderTarget(null);sea.visible=true
 }
 sky.position.copy(cam.position);r.render(scene,cam)
}
const main=$('main'),hud=$('#hud'),keys=new Set(),player=new V(),cans=[],foes=[]
const keeper=await createKeeper(scene,cam,player,cue,tell,()=>{
 if(story){s.tank+=90;tell('В резерве ещё 90 с топлива')}
 else {fuel+=24;tell('Резервный бак  ·  +24 с топлива')}
},i=>{
 if(story&&i===1&&!s.fuse&&!s.installed){s.fuse=true;journal('Нашёл предохранитель в мастерской.')}
})
beam.position.copy(keeper.lampCenter);flare.position.copy(keeper.lampCenter)
$('#start').disabled=false
let state='menu',tower=false,round,remaining,fuel,hp,night,spawn,angle,yaw,pitch,move,flash=0,message='',sound=false,ac,volume
// First shift. The clock advances only while the player is in control.
const cellar=buildCellar(scene),saveKey='lastlight.shift.v1'
const watcher=new T.Group();scene.add(watcher);watcher.position.set(5,2,14.3);watcher.visible=false
const black='!#070d11'
rock(black,0,2.86,0,.23,.345,.235,watcher)
cyl(black,0,1.78,0,.32,.48,1.7,9,watcher)
for(const k of [-1,1]){
 box(black,k*.19,.59,0,.14,1.18,.16,watcher)
 box(black,k*.41,1.81,0,.12,1.58,.12,watcher).rotation.z=k*.11
}
let story=true,s,book='',saveTimer=0,lookTime=0
function newShift(){
 return {elapsed:0,cans:0,battery:100,cells:2,fuse:false,installed:false,running:false,power:false,tank:0,
  below:false,trip:false,seen:false,reported:false,dark:0,notes:[],items:[]}
}
function clockText(){
 const minutes=Math.floor(600+Math.min(s.elapsed,1200)*.5+Math.max(s.elapsed-1200,0)*600/420)
 return [Math.floor(minutes/60)%24,minutes%60].map(n=>String(n).padStart(2,'0')).join('∶')
}
function journal(line){
 s.notes.unshift(clockText()+'   '+line)
 tone(530);tell(line)
}
function objective(){
 if(s.tank+240*s.cans<Math.max(0,1620-Math.max(s.elapsed,1200))&&!s.trip)return s.tank||s.cans?'Найдите ещё одну канистру • E':'Найдите две канистры • E у канистры'
 if(!s.fuse&&!s.installed)return keeper.floor===1?'Обойдите лестницу • откройте ящик стола':'Мастерская • R у лестницы в маяке'
 if(s.below){
  if(!s.running)return 'Дизель слева • заправьте и запустите'
  if(!s.power)return s.installed?'Включите рубильник на щитке справа':'Вставьте предохранитель в щиток справа'
  return s.trip?'Осмотрите причал • выход по лестнице':'Маяк работает • выход по лестнице'
 }
 if(!s.running&&s.tank===0&&!s.cans)return 'Бак пуст • подберите канистру на острове'
 if(!s.running||!s.power)return 'Спуститесь в подвал • C у лестницы на первом этаже'
 if(s.trip&&!s.seen)return 'Выйдите из маяка и осмотрите причал'
 if(s.seen&&!s.reported)return 'Ответьте на вызов • радио на четвёртом этаже'
 if(s.reported)return s.tank<1620-s.elapsed?'Долейте топливо в подвале до рассвета':'Завершите смену у кровати на третьем этаже'
 if(!night)return 'Маяк работает • пробел в башне, чтобы дождаться ночи'
 return 'Ночная вахта • проверьте причал или нажмите пробел в башне'
}
function taskHint(){
 if(s.below){
  if(player.z>1.6&&!s.power)return 'W — к оборудованию   ·   R — в вестибюль'
  if(player.z>1.6)return 'R — подняться в вестибюль'
  if(player.z<-.75&&player.x<6.8)return s.cans?'E — залить топливо и запустить дизель':s.running?'Дизель работает':'E — запустить дизель'
  if(player.z<-.75&&player.x>7.2)return s.power?'Питание подано':s.installed?'E — поднять рубильник':'E — установить предохранитель'
  return 'Дизель слева   ·   Щиток справа   ·   Выход у лестницы'
 }
 if(keeper.inside()&&!keeper.busy){
  if(keeper.floor===2&&player.x<5.6)return s.reported?'E — закончить вахту у кровати':'E — сохранить у кровати'
  if(keeper.floor===3&&player.z< -1.3&&s.seen&&!s.reported)return 'E — принять вызов на частоте 156,8 МГц'
  if(keeper.floor===0&&player.z>1.45&&Math.abs(player.x-7)<1.2&&keeper.hint()?.startsWith('1 этаж'))return 'R — мастерская   ·   C — подвал   ·   Выход через дверь'
 }
}
function storyUse(){
 if(s.below){
  if(player.z<-.75&&player.x<6.8){
   if(s.cans){s.tank+=s.cans*240;s.cans=0}
   if(!s.tank)tell('Нужна канистра дизельного топлива')
   else {s.running=true;journal('Дизель запущен. Проверить щиток.');cue(83,1.6,.2,-.65)}
  }else if(player.z<-.75&&player.x>7.2){
   if(!s.installed){
    if(s.fuse){s.fuse=false;s.installed=true;journal('Предохранитель на месте. Поднять рубильник.')}
    else tell('Предохранитель в ящике стола на втором этаже')
   }else if(!s.running)tell('Запустите дизель слева')
   else if(!s.power){s.power=true;s.dark=0;journal(s.trip?'Свет вернулся. Кто стоит на причале?':'Линза вращается. До темноты есть время.');cue(165,.4,.1,.5)}
  }else tell('Подойдите к дизелю или щитку')
  return true
 }
 if(!keeper.inside()||keeper.busy)return false
 if(keeper.floor===3&&player.z< -1.3&&s.seen&&!s.reported){
  s.reported=true;transmission('Пост семь, приём. Тот, кто стоит у воды, не ваш сменщик.')
  journal('Береговая служба ответила. До утра никого не впускать.');saveShift();return true
 }
 if(keeper.floor===2&&player.x<5.6){
  if(s.reported&&s.power&&s.tank>=1620-s.elapsed){
   advanceTime(1620-s.elapsed);finishShift(true)
  }else if(s.reported)tell('До рассвета не хватит топлива. Проверьте дизель.')
  else saveShift(true)
  return true
 }
 return false
}
function cellarStairs(dir){
 if(s.below){
  if(dir>0&&player.z>1.6){
   s.below=false;player.set(7,3.72,2.33);yaw=pi;pitch=0;tell('Вестибюль')
  }else tell('Подойдите к лестнице у выхода и нажмите R')
  return true
 }
 if(dir<0&&!keeper.floor&&keeper.inside()&&!keeper.busy){
  if(player.z>1.45&&Math.abs(player.x-7)<1.2){
   s.below=true;player.set(7,-6.28,2.7);yaw=0;pitch=-.11;tell('Подвал  •  Дизельная')
  }else tell('Спуск у лестницы со стороны входа')
  return true
 }
 return false
}
function advanceTime(dt){
 const end=s.elapsed+dt
 if(s.running){
  s.tank=Math.max(0,s.tank-Math.max(0,Math.min(1200,end)-s.elapsed)*.04-Math.max(0,end-Math.max(1200,s.elapsed)))
  if(s.tank<=0){s.power=s.running=false;tell('Дизель остановился. Бак пуст.')}
 }
 s.elapsed=end;night=end>=1200
 if(end>=1290&&!s.trip){
  s.trip=true;s.power=false
  journal('Щиток выбило. Вернуться в подвал и включить рубильник.')
  transmission('…у вас на причале… не подходите…');cue(65,2,.24,.5)
 }
}
function finishShift(won){
 stop(won?'won':'lost')
 $('#label').textContent=won?'Первая смена завершена':'Смена сорвана'
 $('#desc').textContent=won?'06∶00. Вахта сдана. В журнале появилась вторая подпись. Почерк твой.':s.dark>=150?'Маяк слишком долго оставался в темноте.':'Рассвет. Береговая служба так и не получила ваш ответ.'
}
function tickShift(dt){
 advanceTime(dt)
 if(torchOn&&!sailing){
  s.battery=Math.max(0,s.battery-dt/2.4)
  if(!s.battery){torchOn=false;tell('Фонарик разряжен  ·  B — сменить батарейку')}
 }
 if(night&&!s.power)s.dark+=dt
 if(s.dark>=150||s.elapsed>=1620){finishShift(s.power&&s.reported);return}
 const v=night?Math.min(1,.6+(s.elapsed-1200)/25,(1620-s.elapsed)/35):Math.max(0,(s.elapsed-1080)/200)
 uniforms.night.value=v;uniforms.daylight.value=Math.min(1,s.elapsed/36,Math.max(0,(1120-s.elapsed)/250))
 walk(dt);cam.updateProjectionMatrix()
 keeper.physics(dt,!s.below&&!sailing,s.power)
 cellar.update(s,dt)
 if(s.power)angle+=dt*.58
 beam.visible=s.power;flare.visible=s.power&&!keeper.inside()
 beam.scale.x=lens?1.65:1;beam.rotation.set(Math.atan2(beam.position.y,35),angle,0,'YXZ')
 watcher.visible=s.trip&&s.power&&!s.seen&&!s.below
 if(watcher.visible&&!sailing&&!keeper.inside()&&distance(player,5,14)<16){
  const dir=new V(5,4,14).sub(cam.position).normalize()
  if(cam.getWorldDirection(new V()).dot(dir)>.86)lookTime+=dt
  if(lookTime>1.6){
   watcher.visible=false;s.seen=true;cue(54,3,.26,-.4)
   journal('На пирсе был человек. Моргнул — и он исчез.');transmission('Пост семь, ответьте. Радиорубка, четвёртый этаж.')
  }
 }
 saveTimer+=dt
 if(saveTimer>=25&&!s.dark){saveShift();saveTimer=0}
}
function itemList(){
 const list=[['Фонарик',Math.ceil(s.battery)+'%','M6 3h12l-3 7v11H9V10Z M8 8h8'],['Батарейки',s.cells,'M8 5h8v16H8z M10 2h4 M10 10h4 M12 8v4'],['Журнал','J','M5 3h14v18H5z M9 3v18 M12 9h4'],['Часы','T','M9 6V2h6v4 M9 18v4h6v-4 M12 8v4l3 2 M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0']]
 if(s.cans)list.push(['Дизель','× '+s.cans,'M4 9l6-3h8l2 3v12H4Z M10 6l2-4h5l1 4 M4 6l3-1.5 M8 11l8 7 M16 11l-8 7'])
 if(s.fuse)list.push(['Предохранитель','Щиток','M9 3h6v18H9Z M9 7h6 M9 17h6'])
 for(const name of s.items)list.push([name,'Установлено','M3 12l6 6L21 6'])
 return list
}
function showBook(code){
 book=book===code?'':code;keys.clear();keeper.release()
 const el=$('#folio');el.hidden=!book
 if(!book)return
 const heading='<em>ПОСТ 07　/　ПЕРВАЯ СМЕНА</em>'
 let html
 if(code==='Tab'){
  const list=itemList()
  html=heading+'<h2>Рюкзак</h2><div id="slots">'+Array.from({length:12},(_,i)=>{
   const item=list[i]
   return '<section><i>'+String(i+1).padStart(2,'0')+'</i>'+(item?'<svg viewBox="0 0 24 24"><path d="'+item[2]+'"/></svg>'+item[0]+' <b>'+item[1]+'</b>':'')+'</section>'
  }).join('')+'</div><p>1 — фонарь　·　2 — батарейка　·　3 — журнал　·　4 — часы</p>'
 }else if(code==='KeyJ'){
  html=heading+'<h2>Журнал смотрителя</h2><b>'+objective()+'</b><p>13 октября 1987 г. Сменщик не вышел встречать. В столе мастерской оставил предохранитель. Двух канистр хватит до утра. В 20 часов жду вызов с берега.</p>'+s.notes.map(line=>'<p>'+line+'</p>').join('')
 }else{
  const [h,m]=clockText().split('∶').map(Number)
  html=heading+'<div id="watch"><strong>12</strong><i style="height:53px;transform:rotate('+(h*30+m*.5)+'deg)"></i><i style="height:79px;transform:rotate('+m*6+'deg)"></i><span>'+clockText()+'</span></div><p>Закат в 20∶00　·　Смена до 06∶00</p>'
 }
 el.innerHTML='<article '+(code==='KeyJ'?'id="paper"':'')+'>'+html+'<em>TAB　РЮКЗАК　 /　 J　ЖУРНАЛ　 /　 T　ЧАСЫ　 /　 ПРОБЕЛ　ЗАКРЫТЬ</em></article>'
}
function readSave(){
 try{const data=JSON.parse(localStorage.getItem(saveKey));return data?.v===1?data:null}catch{return null}
}
function saveShift(manual=false){
 if(keeper.busy||sailing){if(manual)tell('Сохранение доступно на суше вне взаимодействия');return}
 try{
  localStorage.setItem(saveKey,JSON.stringify({v:1,s,player:player.toArray(),yaw,pitch,angle,torchOn,lens,port:ports.indexOf(port),cans:cans.map(g=>g.visible),crates:crates.map(g=>g.visible),house:keeper.snapshot()}))
  if(manual)tell('Смена сохранена')
 }catch{if(manual)tell('Браузер запретил локальное сохранение')}
}
function restoreShift(d){
 s=d.s;player.fromArray(d.player);yaw=d.yaw;pitch=d.pitch;angle=d.angle;torchOn=d.torchOn;lens=d.lens
 moor(ports[d.port]);keeper.restore(d.house)
 cans.forEach((g,i)=>g.visible=d.cans[i]);crates.forEach((g,i)=>g.visible=d.crates[i])
 night=s.elapsed>=1200
}
function shiftKeys(code){
 if(code==='Digit1')code='KeyF'
 if(code==='Digit2')code='KeyB'
 if(code==='Digit3')code='KeyJ'
 if(code==='Digit4')code='KeyT'
 if(book&&['PageUp','PageDown','ArrowUp','ArrowDown'].includes(code)){
  $('#folio article').scrollBy(0,code.endsWith('Up')?-100:100);return true
 }
 if(book&&(code==='KeyF'||code==='KeyB')){
  showBook(book)
  if(code==='KeyF'){if(!sailing&&s.battery)torchOn=!torchOn;return true}
 }
 if(['Tab','KeyJ','KeyT'].includes(code)){showBook(code);return true}
 if(book){if(['Escape','Space'].includes(code))showBook(book);return true}
 if(code==='KeyK'){saveShift(true);return true}
 if(code==='KeyB'){
  if(s.cells&&s.battery<99){s.battery=100;s.cells--;torchOn=true;tell('Батарейка заменена')}
  else tell(s.cells?'Батарейка заряжена':'Запасных батареек нет')
  return true
 }
 if(code==='KeyF'&&!s.battery){tell('B — сменить батарейку');return true}
 if(code==='Space'){
  if(!s.below&&keeper.inside()&&s.power&&!keeper.busy&&!s.trip&&!sailing){
   torchOn=false;advanceTime((night?1290:1200)-s.elapsed)
   if(!s.trip)journal('20∶00. Стемнело. На берегу что-то шевелится.')
  }else tell(objective())
  return true
 }
 if(!sailing&&(code==='KeyC'||code==='KeyR'))return cellarStairs(code==='KeyR'?1:-1)
 if(code==='KeyE'&&!sailing){
  if(storyUse())return true
  const g=nearby()
  if(g&&!keeper.inside()){g.visible=false;s.cans++;tone(620);tell('Дизель  +1　·　В рюкзаке '+s.cans);return true}
 }
 return false
}

// Weather and encounters use simulation time, so pausing freezes the storm.
const torch=new T.SpotLight(0xffedbf,90,32,.37,.59,1.55)
torch.castShadow=true;torch.shadow.mapSize.set(768,768)
torch.shadow.camera.near=.08;torch.shadow.normalBias=.025;torch.shadow.bias=-.00025
scene.add(torch,torch.target)
const rainGeo=new T.BufferGeometry(),drops=new Float32Array(1800*6)
rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xbad8e2,transparent:true,opacity:.2,depthWrite:false}))
rain.frustumCulled=false;scene.add(rain)
$('#flashes').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches
const bolt=new T.Group();scene.add(bolt)
function lightning(){
 for(const l of bolt.children){l.geometry.dispose();l.material.dispose()}
 bolt.clear()
 const front=cam.getWorldDirection(new V());front.y=0;front.normalize()
 bolt.position.copy(cam.position).addScaledVector(front,57)
 bolt.position.y=0;bolt.rotation.y=atan2(front.x,front.z)
 let x=Math.random()*42-21
 function fork(y,x,len,dx){
  const pts=[new V(x,y,0)]
  for(let i=0;i<len;i++){
   x+=dx+Math.random()*3-1.5;y-=1.45
   pts.push(new V(x,y,0))
   if(len>15&&i%6===2)fork(y,x,7,Math.random()>.5?1.1:-1.1)
  }
  bolt.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xd2eaff,fog:false})))
 }
 fork(38,x,27,.1)
}
let storm=.6,weatherTime=0,thunderAt=9,nextEvent=14,pass=-1,radioTime=0,flicker=0,torchOn=true,sailed=0,firstPass=true
const reports=['Смотритель… кто стоит за вами?','У нас на радаре два маяка.','Не отвечайте на стук снизу.','Мы видим ваш свет.','Это не остров. Оно движется.']
function transmission(line){
 $('#radio').textContent='◉   156,8 МГц     /     '+line
 radioTime=5
 cue(780,.45,.09,-.5,true);cue(410,.26,.05,.2)
}
function encounter(){
 const event=Math.random()
 if(sailing){
  pass=0;firstPass=false
  cue(57,5,.2,-.8);cue(74,3,.09,.85,false,1.8)
 }else if(event<.2){
  const source=ports[1+Math.floor(Math.random()*3)]
  const delta=new V(source.x,3,source.z).sub(cam.position)
  const level=.24/(1+delta.length()/55)
  const pan=delta.normalize().dot(new V(1,0,0).applyQuaternion(cam.quaternion))
  cue(104,4.6,level,pan);cue(156,4.1,level*.53,pan)
  transmission('Туманная сирена… Но там давно никого нет.')
 }else if(event<.42&&!tower){
  flicker=2.4;cue(136,.8,.1,.85)
  transmission('Сигнал пропадает…')
 }else if(event<.64){
  for(let j=0;j<3;j++)cue(117,.34,.18,.85,false,j*.78)
  transmission('Слышите? Опять три удара.')
 }else transmission(reports[Math.floor(Math.random()*reports.length)])
}
function weather(dt){
 weatherTime+=dt
 storm=.53+.45*sin(weatherTime*.117+.1)
 if(weatherTime>thunderAt){
  thunderAt=weatherTime+13+Math.random()*14
  if(storm>.34&&!tower&&!(story&&s?.below)){
   lightning();uniforms.strike.value=.76
   cue(135,4,.6,Math.random()*1.6-.8,true,.65);cue(53,3,.15,.2,false,.8)
  }
 }
 uniforms.strike.value=Math.max(0,uniforms.strike.value-dt*2.3)
 if(!$('#flashes').checked)uniforms.strike.value=0
 bolt.visible=uniforms.strike.value>.17&&!tower
 radioTime-=dt;flicker-=dt
 if(state==='game'){
  if(sailing&&Math.abs(speed)>1)sailed+=dt
  if((weatherTime>nextEvent&&(!story||!s.trip))||(firstPass&&sailed>1.25&&sailing)){
   encounter();nextEvent=weatherTime+(story?65:15)+Math.random()*16
  }
 }
 $('#radio').hidden=radioTime<=0
 const deep=uniforms.deep.value
 if(!sailing)pass=-1
 if(pass>=0){
  pass+=dt
  const side=(pass-2)*8
  deep.set(boat.position.x+cos(heading)*side+sin(heading)*3,boat.position.z+sin(heading)*side-cos(heading)*3,heading,Math.min(1,pass*2,Math.max(0,4-pass)))
  if(pass>4)pass=-1
 }else deep.w=0
}
function atmosphere(){
 const active=state==='game',overhead=active&&tower
 const n=uniforms.night.value,f=uniforms.strike.value
 const fog=active?.018+.021*(.5+.5*sin(weatherTime*.17)):.014
 const mist=uniforms.mist.value.set(.39,.49,.54).multiplyScalar(1-.69*n+.23*uniforms.daylight.value).addScalar(f*.44)
 uniforms.density.value=scene.fog.density=overhead?.005:fog
 scene.fog.color.setRGB(mist.x,mist.y,mist.z,T.SRGBColorSpace)
 uniforms.storm.value=storm
 hemi.color.set(0x95b5cd);hemi.groundColor.set(0x484357)
 hemi.intensity=(active?1.03:.94)+.42*uniforms.daylight.value-.56*n+f*3
 sun.color.set(0xafd1eb);sun.intensity=.66-.43*n+f*2
 torch.visible=active&&!tower&&!sailing&&torchOn&&(flicker<=0||sin(t*27)>.12)
 torch.intensity=keeper.inside()?34:90
 torch.position.copy(cam.position);torch.position.y-=.17
 torch.target.position.copy(cam.position).addScaledVector(cam.getWorldDirection(new V()),10)
 rain.visible=!(active&&story&&s.below)&&!overhead&&storm>.22&&!(active&&!sailing&&keeper.inside())
 if(rain.visible){
  rain.position.copy(cam.position)
  rain.material.opacity=.035+.18*storm
  for(let i=0;i<drops.length;i+=6){
   const x=((i*.771+t*3.8)%32)-16,y=10-((t*19+i*.397)%21),z=(i*1.429%32)-16
   drops[i]=x;drops[i+1]=y;drops[i+2]=z
   drops[i+3]=x+.073;drops[i+4]=y-.36;drops[i+5]=z
  }
  rainGeo.attributes.position.needsUpdate=true
 }
 if(sound&&ac){
  const diesel=active&&story&&s.running&&!sailing
  rainGain.gain.setTargetAtTime(rain.visible?storm*.31:0,ac.currentTime,.23)
  wind.frequency.setTargetAtTime(220+storm*680,ac.currentTime,.24)
  motor.frequency.setTargetAtTime(diesel?56+sin(t*10):36+Math.abs(speed)*3,ac.currentTime,.1)
  engine.gain.setTargetAtTime(sailing?.065:diesel?(s.below?.09:keeper.inside()?.025:0):0,ac.currentTime,.14)
 }
}
let wind,engine,motor,noiseBuffer,rainGain
function cue(freq,duration,gain,pan,noisy=false,delay=0){
 if(!sound)return
 const at=ac.currentTime+delay,g=ac.createGain(),p=ac.createStereoPanner()
 p.pan.value=pan
 let src
 if(noisy){
  src=ac.createBufferSource();src.buffer=noiseBuffer
  const filter=ac.createBiquadFilter();filter.frequency.value=freq
  src.connect(filter).connect(g)
 }else{
  src=ac.createOscillator();src.frequency.value=freq
  src.frequency.exponentialRampToValueAtTime(freq*.52,at+duration)
  src.connect(g)
 }
 g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(gain,at+Math.min(.12,duration*.1))
 g.gain.exponentialRampToValueAtTime(.001,at+duration)
 g.connect(p).connect(volume);src.start(at);src.stop(at+duration)
}

function audio(){
 sound=!sound
 if(!ac){
 ac=new AudioContext();volume=ac.createGain();volume.connect(ac.destination)
 const b=ac.createBuffer(1,ac.sampleRate*6,ac.sampleRate),data=b.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=(Math.random()-.5)*(.23+.11*sin(i/data.length*tau))
 let src=ac.createBufferSource(),filter=ac.createBiquadFilter();filter.frequency.value=500;src.buffer=b;src.loop=true;src.connect(filter).connect(volume);src.start()
 wind=filter;noiseBuffer=b
 const hiss=ac.createBiquadFilter()
 hiss.type='highpass';hiss.frequency.value=1900
 rainGain=ac.createGain();rainGain.gain.value=0
 src.connect(hiss).connect(rainGain).connect(volume)
 engine=ac.createGain();engine.gain.value=0;motor=ac.createOscillator()
 motor.type='triangle';motor.connect(engine).connect(volume);motor.start()
 }
 if(state!=='pause')ac.resume();volume.gain.value=sound?.55:0
 $('#waves').setAttribute('d',sound?'M16 8q4 4 0 8M19 5q7 7 0 14':'M17 9l5 6m0-6-5 6')
}
function tone(f){
 if(!sound)return
 let o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(f*1.4,ac.currentTime+.3);g.gain.value=.22;g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.42);o.connect(g).connect(volume);o.start();o.stop(ac.currentTime+.45)
}
$('#audio').onclick=audio
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
$('#help').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
const jerrycan=makeJerrycan()
for(let [x,z] of [[4.3,11],[9.8,7],[1.6,3],[11,-4],[3,-6]]){
 let g=new T.Group();scene.add(g);g.position.set(x,2,z);cans.push(g)
 const model=jerrycan.clone()
 model.rotation.y=[-.35,.41,.28,-.52,.24][cans.length-1]
 g.add(model)
 const marker=new T.Group();marker.name='Pickup';g.add(marker)
 cyl(light,0,0,0,.15,0,.24,4,marker);glow(marker,0,.05,0,1.02)
 g.visible=false
}
function addFoe(){
 const g=new T.Group();scene.add(g)
 let a=rand()*tau
 cue(91,1.7,.15,sin(a))
 rock(0x101124,0,1.5,0,1.35,2.5,1.32,g)
 for(let k of [-1,1]){
 rock(0x121323,k*1.36,.6,0,.53,1.98,.5,g).rotation.z=-k*.46
 glow(g,k*.48,2.6,1.13,2.5,0xff3311)
 rock('!#ff3a23',k*.46,2.55,1.14,.28,.25,.28,g)
 }
 let marker=glow(g,0,4.4,0,6,0xff2010);marker.material.depthTest=false
 cyl('!#ff472e',0,4.31,0,.53,.53,.12,8,g)
 foes.push({g,a,d:31,hit:0,marker})
}
function clearFoes(){
 for(let f of foes)scene.remove(f.g)
 foes.length=0
}
function daylight(v){
 const noon=state==='game'&&!night?Math.min(1,remaining/32,(120-remaining)/12):0
 uniforms.daylight.value=noon
 
 uniforms.night.value=v
}
function day(){
 night=false;remaining=120;tower=false;clearFoes()
 cans.forEach(g=>g.visible=true)
}
function reset(){
 s=newShift();saveTimer=lookTime=0;book='';$('#folio').hidden=true
 cellar.room.visible=watcher.visible=false
 keeper.reset()
 weatherTime=sailed=radioTime=flicker=0;thunderAt=6+Math.random()*5;nextEvent=11+Math.random()*6
 firstPass=torchOn=true;pass=-1;uniforms.strike.value=0
 moor(ports[0]);lens=false;crates.forEach(g=>g.visible=true);round=1;fuel=8;hp=5;angle=0;move=yaw=flash=0;pitch=-.1
 player.set(5,3.72,21);day()
 if(story){torchOn=false;nextEvent=70}
}
function stop(result){
 book='';$('#folio').hidden=true
 $('#classic').hidden=result==='pause'
 $('#resume').hidden=result==='pause'||!readSave()
 $('#shortcuts').hidden=true
 keeper.release()
 if(ac&&result==='pause')ac.suspend()
 backdrop.hidden=result!=='pause'
 state=result;keys.clear();document.exitPointerLock?.()
 main.hidden=$('#shade').hidden=$('footer').hidden=false;hud.hidden=true
 $('#label').textContent=result==='pause'?'Пауза':result==='won'?'Вы спасли маяк':'Маяк погас'
 $('#desc').textContent=result==='pause'?'':result==='won'?'Три ночи позади. На горизонте показался спасательный корабль.':'Тени разрушили маяк. Соберите топливо и удерживайте луч на каждой тени.'
 $('#play').textContent=result==='pause'?'Продолжить':story?'Начать заново':'Начать смену'
 if(result!=='pause'){
 keeper.powered(true);cellar.room.visible=watcher.visible=false
 moor(ports[0]);crates.forEach(g=>g.visible=false);clearFoes();cans.forEach(g=>g.visible=false);daylight(0);beam.visible=flare.visible=true
 }
}
function lock(){r.domElement.requestPointerLock?.()?.catch(()=>{})}
function startGame(mode,save){
 if(state!=='pause')story=mode
 $('#hud').classList.toggle('shift',story)
 $('#shortcuts').hidden=!story
 if(state!=='pause'){
  if(state==='menu'){menuView();render();captureTitle()}
  reset()
  if(save)restoreShift(save)
 }
 backdrop.hidden=true
 if(ac)ac.resume()
 state='game';main.hidden=$('#shade').hidden=$('footer').hidden=true;hud.hidden=false
 lock()
}
$('#resume').hidden=!readSave()
$('#resume').onclick=()=>startGame(true,readSave())
$('#classic').onclick=()=>startGame(false)
$('#start').onclick=()=>startGame(true)
r.domElement.onclick=()=>{if(state==='game')lock()}
document.onpointerlockchange=()=>{if(!document.pointerLockElement&&state==='game')stop('pause')}
window.onblur=()=>{if(state==='game')stop('pause')}
function look(dx,dy){
 if(book||sailing||keeper.drag(dx,dy))return
 if(tower)angle+=dx*.005
 else {yaw+=dx*.0026;pitch=T.MathUtils.clamp(pitch-dy*.0026,-1.4,1.48)}
}
r.domElement.onmousedown=e=>{
 if(state!=='game'||book||sailing||tower||story&&s.below)return
 if(e.button===0)keeper.begin()
 if(e.button===2)keeper.rotate(true)
}
document.onwheel=e=>{if(book)$('#folio article').scrollBy(0,e.deltaY)}
document.onmouseup=e=>{if(e.button===0)keeper.release();if(e.button===2)keeper.rotate(false)}
r.domElement.oncontextmenu=e=>e.preventDefault()
document.onmousemove=e=>{if(state==='game'&&(document.pointerLockElement||e.buttons))look(e.movementX,e.movementY)}
const nearby=()=>cans.find(g=>g.visible&&hypot(player.x-g.position.x,player.z-g.position.z)<2.25)
function tell(s){message=s;flash=s.length>36?4:1.65}
window.onkeydown=e=>{
 if(state!=='game')return
 if(e.code==='Tab')e.preventDefault()
 if(e.repeat)return
 if(story&&e.code==='Digit1'&&!book){
  if(!sailing&&s.battery)torchOn=!torchOn
  return
 }
 if(story&&shiftKeys(e.code))return
 keys.add(e.code)
 if(e.code==='Escape'||e.code==='KeyP')stop('pause')
 if(e.code==='KeyM')audio()
 if(e.code==='KeyF'&&!tower&&!sailing){torchOn=!torchOn;cue(485,.085,.07,.1)}
 if(e.code==='Space'&&tower&&!night){remaining=Math.min(remaining,1);flash=0}
 if(!tower&&!sailing&&['KeyR','KeyC'].includes(e.code))keeper.climb(e.code==='KeyR'?1:-1,yaw,pitch)
 if(e.code==='KeyE'){
 if(!tower&&!sailing&&keeper.use())return
 if(interact())return
 let g=nearby()
 if(tower){tower=false;yaw=keeper.floor===4?0:pi;pitch=0}
 else if(!story&&keeper.panel()){tower=true;flash=0;tone(240)}
 else if(g&&!story){g.visible=false;fuel+=18;tone(620);tell('Топливо  +18 с')}
 else tell(story?objective():'Подойдите к канистре или войдите в маяк')
 }
}
window.onkeyup=e=>keys.delete(e.code)
function canWalk(x,z){
 if(story&&s.below)return Math.abs(x-7)<3.97&&z<3.18&&z>(x<7?-1.77:-2.62)
 if(port!==ports[0]){
  let u=(x-port.x)*port.dx+(z-port.z)*port.dz,v=(x-port.x)*port.dz-(z-port.z)*port.dx
  if(hypot(u,v)>port.r-.6&&!(Math.abs(v)<1.27&&u<0&&u> -port.r-5.6))return false
  return !blocks.some(([a,b,c])=>hypot(x-a,z-b)<c)
 }
 let d=hypot(x-7,z)
 if(d>15.6&&!(Math.abs(x-5)<1.24&&z>14&&z<26.4))return false
 if(!keeper.allowed(x,z))return false
 return !blocks.some(([a,b,c])=>hypot(x-a,z-b)<c)
}
function walk(dt){
 let side=+keys.has('KeyD')-keys.has('KeyA'),forward=+keys.has('KeyW')-keys.has('KeyS')
 let turn=+keys.has('ArrowRight')-keys.has('ArrowLeft')
 if(sailing)return drive(dt,side+turn,forward)
 if(tower){
 angle+=(side+turn)*dt*2.45
 cam.fov=66;cam.position.set(7,60,.1);cam.lookAt(7,0,0);return
 }
 if(!(story&&s.below)&&keeper.stairs(dt,(a,b)=>{yaw=a;pitch=b})){
  cam.position.copy(player);cam.rotation.set(pitch,-yaw,0,'YXZ');return
 }
 if(turn)look(turn*dt*760,0)
 let v=dt*(keeper.inside()?2.55:keys.has('ShiftLeft')?7:4.4)/Math.max(1,hypot(side,forward))
 let x=player.x+(cos(yaw)*side+sin(yaw)*forward)*v,z=player.z+(sin(yaw)*side-cos(yaw)*forward)*v
 if(canWalk(x,player.z))player.x=x
 if(canWalk(player.x,z))player.z=z
 if(side||forward)move+=v*2.3
 cam.position.copy(player);cam.position.y+=.045*sin(move);cam.rotation.set(pitch,-yaw,0,'YXZ');cam.fov=74
}
function update(dt){
 weather(dt);flash-=dt
 if(story){
  tickShift(dt)
  if(state!=='game')return
 }else{
 remaining-=dt
 if(remaining<=0){
 if(!night){night=true;remaining=36;spawn=0;tone(110)}
 else if(round===3){stop('won');return}
 else {round++;day();yaw=pi;pitch=0;tell('Рассвет • Канистры пополнены');tone(480)}
 }
 daylight(T.MathUtils.clamp(night?Math.min((36-remaining)/4+.6,remaining/4):(.6-remaining*.1),0,1))
 walk(dt);cam.updateProjectionMatrix();keeper.physics(dt,!tower&&!sailing)
 if(!tower)angle+=dt*.49
 if(night&&tower)fuel=Math.max(0,fuel-dt)
 beam.visible=flare.visible=tower&&fuel>0
 beam.scale.x=lens?1.65:1;beam.rotation.set(Math.atan2(beam.position.y,35),angle,0,'YXZ')
 if(night){
 spawn-=dt
 if(spawn<=0&&remaining>9){addFoe();spawn=6.1-round*1.05;tone(145)}
 for(let i=foes.length-1;i>=0;i--){
 let f=foes[i]
 f.d-=dt*(2.2+.35*round)
 f.g.position.set(7+sin(f.a)*f.d,(f.d<16.6?2:0)+.25*sin(t*4+i),cos(f.a)*f.d)
 f.g.rotation.y=f.a+pi
 let lit=beam.visible&&cos(angle-f.a)>(lens?.935:.976)
 f.hit=lit?f.hit+dt:Math.max(0,f.hit-dt*.25)
 f.marker.material.color.set(lit?0xffff88:0xff2010)
 f.g.scale.setScalar(1-f.hit*.83)
 if(f.hit>.62||f.d<3){
 scene.remove(f.g);foes.splice(i,1)
 if(f.hit>.62)tone(410)
 else {hp--;tone(60);tell('Тень добралась до маяка  −1');if(hp<=0){stop('lost');return}}
 }
 }
 }
 }
 cans.forEach((g,i)=>{g.getObjectByName('Pickup').position.y=1.6+.1*sin(t*3+i)})
 $('#dot').hidden=tower||sailing
 if(story){
  const warning=night&&!s.power?'　⚠ '+Math.ceil(150-s.dark)+' с':''
  const stats='<em>ВАХТА  01　 /　'+clockText()+'　 /　'+(s.power?'СВЕТ':s.running?'ДИЗЕЛЬ':'РЕЗЕРВ')+warning+'</em><br>'+objective()+'<br><span style="color:#b4c3c5;font-size:12px">Бак '+Math.ceil(s.tank)+' с　 ·　 Канистры '+s.cans+'　 ·　 Фонарь '+Math.ceil(s.battery)+'%</span>'
  if($('#stats').innerHTML!==stats)$('#stats').innerHTML=stats
 }else $('#stats').innerHTML='<b>'+(night?'Ночь ':'День ')+round+' / 3　 ·　'+Math.floor(Math.ceil(remaining)/60)+':'+String(Math.ceil(remaining)%60).padStart(2,'0')+'</b><br>Топливо　'+Math.ceil(fuel)+' с<br>Маяк　<span style="color:#ffaf72">'+ '◆ '.repeat(hp)+'◇ '.repeat(Math.max(0,5-hp))+'</span>'+(!tower&&!sailing?'<br><small class="torch">F　Фонарик '+(torchOn?'вкл':'выкл')+'</small>':'')
 const map=$('#map');map.toggleAttribute('hidden',tower||keeper.inside()||story&&!sailing&&!keys.has('KeyG'))
 const loc=sailing?boat.position:player
 $('#position').setAttribute('transform','translate('+loc.x+' '+loc.z+') rotate('+(sailing?heading:yaw)*180/pi+')')
 const p=nearest(),dist=distance(boat.position,p.bx,p.bz)
 const stash=crates[ports.indexOf(port)-1]
 let tip=!tower&&!sailing&&keeper.hint()
 if(story&&!sailing)tip=taskHint()||tip?.replace('  ·  E — прожектор','')
 $('#hint').textContent=flash>0?message:tip?tip:sailing?(dist<9?'E — высадиться • '+p.name+'　·　W — ход　A / D — руль':p.name+' • '+Math.round(dist)+' м до причала　·　W / S — ход　A / D — руль'):atPier()?'E — сесть в лодку　·　W — '+(port===ports[0]?'к маяку':'вперёд'):stash?(stash.visible?(distance(player,port.x,port.z)<2.7?'E — открыть ящик':port.name+'　·　Найдите ящик в центре острова'):'Припасы собраны　·　Вернитесь к лодке'):tower?(fuel<=0?'Бак пуст  ·  E — спуститься за топливом':(night?'Удерживайте луч на красных метках':'Пробел — начать ночь')+'　·　A / D — поворот　·　E — вниз'):story?(nearby()?'E — взять канистру':''):nearby()?'E　 Подобрать топливо  +18 с':(fuel<36?'Соберите топливо  ·  '+Math.ceil((36-fuel)/18)+' шт.':'Войдите в маяк со стороны причала')+'　·　WASD — идти　·　Esc — пауза'
 $('#hint').hidden=!$('#hint').textContent
}
let last=performance.now()
function frame(now){
 let dt=Math.min(.1,(now-last)/1000);last=now
 if(state!=='pause'&&!book){
 t+=dt
 if(state==='game')update(dt)
 else {menuView();weather(dt)}
 render()
 }
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

})().catch(e=>{document.querySelector('#desc').textContent='Ошибка загрузки маяка';throw e})
