import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Build once and share the geometry and finishes between all pickup locations.
export function makeJerrycan(){
 const can=new T.Group(),parts=new Map()
 const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const enamel=finish(0xe23c0e,.23,.51),rim=finish(0xb22c0e,.28,.46)
 const cap=finish(0x20272a,.24,.55),metal=finish(0xb3ada0,.55,.34)
 enamel.emissive.set(0x481504)
 function add(mat,geometry){
  if(!parts.has(mat))parts.set(mat,[])
  parts.get(mat).push(geometry.index?geometry.toNonIndexed():geometry)
 }
 function profile(mat,points,depth,bevel,z=0){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  const g=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4})
  add(mat,g.translate(0,0,z-depth/2))
 }
 function rounded(mat,x,y,z,w,h,d,b,angle=0){
  add(mat,new RoundedBoxGeometry(w,h,d,2,b).rotateZ(angle).translate(x,y,z))
 }
 // Rolled bottom lip, two pressed halves and a raised weld along their join.
 const side=[[-.352,.091],[.352,.091],[.352,.715],[.279,.831],[-.13,.831],[-.352,.713]]
 profile(enamel,side,.25,.055)
 profile(rim,side,.012,.064)
 rounded(rim,0,.043,0,.818,.083,.37,.037)
 rounded(enamel,0,.072,0,.826,.045,.378,.021)
 const grip=[[-.126,.868],[-.057,1.037],[-.02,1.064],[.29,1.064],[.325,1.033],[.393,.772],[.318,.8],[.27,.978],[.008,.978],[-.045,.868]]
 for(const z of [-.112,0,.112])profile(enamel,grip,.033,.013,z)
 // Inclined filler neck with a gasket, knurled cap and metal latch.
 const tilt=.49
 function neck(g,material){
  add(material,g.rotateZ(tilt).translate(-.269,.824,0))
 }
 function disk(mat,r,y,h){
  neck(new T.CylinderGeometry(r,r,h,24).translate(0,y,0),mat)
 }
 disk(rim,.126,0,.046);disk(metal,.113,.038,.047)
 disk(cap,.126,.094,.083);disk(metal,.081,.138,.009)
 for(let i=0;i<14;i++)neck(new T.BoxGeometry(.025,.064,.015).translate(0,.094,.127).rotateY(i*Math.PI/7),cap)
 neck(new RoundedBoxGeometry(.178,.028,.042,2,.008).translate(0,.151,0),cap)
 // Stamped reinforcing ribs on both broad faces.
 for(const sign of [-1,1]){
  for(const k of [-1,1]){
   rounded(rim,0,.412,sign*.177,.78,.082,.031,.015,k*.746)
   rounded(enamel,0,.416,sign*.189,.768,.063,.042,.02,k*.746)
  }
  rounded(enamel,0,.415,sign*.2,.228,.134,.046,.022)
 }
 for(const [mat,geos] of parts){
  const mesh=new T.Mesh(mergeGeometries(geos),mat)
  mesh.castShadow=mesh.receiveShadow=true;can.add(mesh)
 }
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#ffedbd';ctx.font='900 100px Arial';ctx.textAlign='center'
 ctx.fillText('20 L',256,100)
 const stamp=new T.CanvasTexture(canvas);stamp.colorSpace=T.SRGBColorSpace
 const label=new T.Mesh(new T.PlaneGeometry(.458,.114),new T.MeshBasicMaterial({map:stamp,alphaTest:.4}))
 for(const sign of [-1,1]){
  const print=label.clone()
  print.position.set(0,.7,sign*.181);print.rotation.y=sign===1?0:Math.PI
  can.add(print)
 }
 return can
}
