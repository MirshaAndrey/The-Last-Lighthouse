"""Build the standalone lighthouse in a fresh Blender background session."""
import bpy, math, os
from math import sin,cos,pi
from collections import defaultdict
out=os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={'Lime':'d5c9ac','Oxide':'922f25','Steel':'273537','Brass':'cd934c','Oak':'855239','Teak':'603826','Pine':'b48150','Enamel':'29615b','Canvas':'c2ad86','Ink':'101b20','Light':'ffb948','Lens':'fff1b0','Glass':'486776','Paper':'e4d9bb'}
materials={}
for name,col in palette.items():
 m=bpy.data.materials.new(name);m.use_nodes=True
 rgb=[(v/255)**2.2 for v in bytes.fromhex(col)]+[1]
 bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 m.diffuse_color=bs.inputs['Base Color'].default_value=rgb
 bs.inputs['Metallic'].default_value=.68 if name in ('Steel','Brass') else .05
 bs.inputs['Roughness'].default_value=.36 if name in ('Steel','Brass','Enamel') else .78
 if name in ('Light','Lens'):
  bs.inputs['Emission Color'].default_value=rgb;bs.inputs['Emission Strength'].default_value=2
 materials[name]=m
parts=defaultdict(lambda: [[],[],[]])
origins={}
def solid(c,vs,fs):
 v,f,m=parts[group];n=len(v)
 v.extend((x,-z,y) for x,y,z in vs)
 f.extend(tuple(n+i for i in face) for face in fs)
 m.extend([c]*len(fs))
faces=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
def box(c,x,y,z,w,h,d,a=0):
 solid(c,[(x+i*w*cos(a)/2+k*d*sin(a)/2,y+j*h/2,z+k*d*cos(a)/2-i*w*sin(a)/2) for j in (-1,1) for i,k in [(-1,-1),(1,-1),(1,1),(-1,1)]],faces)
def ring(c,y,r,R,h,a=0,b=2*pi,n=48):
 for i in range(n):
  l=a+(b-a)*i/n;u=a+(b-a)*(i+1)/n
  solid(c,[(rad*sin(t),y+j*h/2,rad*cos(t)) for j in [-1,1] for rad,t in [(r,l),(r,u),(R,u),(R,l)]],faces)
def pole(c,x,y,z,r,h,n=10,top=None):
 vs=[(x+sin(i*2*pi/n)*w,y+j*h/2,z+cos(i*2*pi/n)*w) for j,w in [(-1,r),(1,r if top is None else top)] for i in range(n)]
 solid(c,vs,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
def action(name,x,y,z):
 global group
 group=name;origins[name]=(x,y,z)
for level in range(5):
 y=level*3.55
 base=['Entry','Workshop','Cabin','Radio','Gallery'][level]
 group=base
 for j in range(32):
  a=j*pi/16
  ring('Oak' if j%3 else 'Teak',y-.085,.14 if not level else 1.49,3.88,.17,a+.001,a+pi/16-.001,2)
 ring('Brass',y,1.48,1.54,.025)
 ring('Steel',y+.1,3.65,3.88,.2)
 ring('Steel',y+3.35,3.54,3.93,.17)
 if level<4:
  for j in range(48):
   a=(j-.5)*pi/24;b=a+pi/24
   c='Oxide' if level in [1,3] else 'Lime'
   if level==0 and min(j,48-j)<=1:
    ring(c,y+3,3.71,3.98,.98,a,b,1)
   elif j%12 in [5,6,7]:
    ring(c,y+.52,3.71,3.98,1.04,a,b,1)
    ring(c,y+2.98,3.71,3.98,1.08,a,b,1)
   else:ring(c,y+1.74,3.71,3.98,3.48,a,b,1)
  for j in range(4):
   a=pi/4+j*pi/2
   for off in [-.73,0,.73]:
    box('Steel',3.75*sin(a)+off*cos(a),y+1.74,3.75*cos(a)-off*sin(a),.085,1.46,.26,a)
   for h in [1.04,1.75,2.44]:box('Pine',3.76*sin(a),y+h,3.76*cos(a),1.65,.08,.4,a)
  for j in range(20):
   a=j*pi/10;h=y+(j+1)*3.55/20
   ring('Pine',h-.06,.15,1.485,.12,a,a+pi/10,2)
   ring('Steel',h-.1,1.4,1.49,.2,a,a+pi/10,2)
   if j not in [0,1,18,19]:
    pole('Steel',1.44*sin(a),h+.43,1.44*cos(a),.031,.94)
    ring('Brass',h+.91,1.405,1.48,.078,a,a+pi/10,2)
  pole('Steel',0,y+1.76,0,.175,3.55,20)
  for j in range(8):
   a=pi*j/4
   if j%2 or (level==0 and not j):continue
   pole('Brass',3.56*sin(a),y+1.72,3.56*cos(a),.065,3.44)
   for h in [.3,2.85]:pole('Steel',3.56*sin(a),y+h,3.56*cos(a),.11,.11)
  for k in [-1,1]:
   pole('Steel',k*2.35,y+3.15,0,.05,.57)
   pole('Enamel',k*2.35,y+2.86,0,.36,.22,16,.12)
   pole('Light',k*2.35,y+2.66,0,.14,.22)
  # Cabinet and working drawer
  box('Oak',0,y+1.01,-3.05,2.64,.13,.94)
  box('Teak',0,y+.33,-3.12,2.42,.66,.72)
  for k in [-1,1]:
   box('Pine',k*.582,y+.793,-3.08,.63,.32,.68)
   box('Steel',k*1.18,y+.49,-3.09,.13,.98,.81)
   box('Oak',k*.605,y+.36,-2.742,1.14,.51,.06)
   box('Brass',k*.32,y+.43,-2.69,.16,.07,.065)
  action('Drawer'+str(level),0,y+.79,-2.66)
  box('Pine',0,y+.79,-2.64,1.01,.31,.09)
  box('Brass',0,y+.79,-2.55,.32,.05,.1)
  box('Oak',0,y+.66,-3,.96,.055,.68)
  for k in [-1,1]:box('Oak',k*.46,y+.78,-3,.055,.25,.68)
  box('Paper',0,y+.7,-2.96,.41,.025,.33,.15)
  for j in range(6):box('Ink',-.14+j*.052,y+.714,-2.96,.011,.01,.205,.15)
  group=base
  if level in [0,3]:
   box('Enamel',0,y+1.44,-3.16,1.6,.71,.56)
   box('Ink',-.32,y+1.52,-2.864,.8,.36,.035)
   for k in range(10):box('Light',-.63+k*.069,y+1.53,-2.84,.017,.09+(k%3)*.053,.014)
   for k in range(4):box('Brass',.14+k*.17,y+1.32,-2.82,.105,.105,.12)
   for j in range(6):box('Steel',.45,y+1.49+j*.038,-2.867,.47,.018,.045)
  else:
   for j in range(9):box(['Enamel','Teak','Pine'][j%3],-.93+j*.126,y+1.27,-3.16,.103,.36+.07*(j%3),.34)
  if level==1:
   # The wheel is in the XY plane, facing the aisle.
   box('Enamel',.63,y+1.59,-3.35,.94,1.04,.29)
   for k in [-1,1]:pole('Brass',.63+k*.36,y+2.64,-3.39,.055,1.4)
   action('Valve',.63,y+1.62,-3.02)
   def spoke(a,r,w,h):
    solid('Oxide',[(.63+(r+i*w/2)*cos(a)-j*h/2*sin(a),y+1.62+(r+i*w/2)*sin(a)+j*h/2*cos(a),-3.02+k*.045) for j in [-1,1] for i,k in [(-1,-1),(1,-1),(1,1),(-1,1)]],faces)
   for j in range(24):spoke(j*pi/12,.342,.065,.1)
   for j in range(5):spoke(j*2*pi/5,.17,.34,.043)
   box('Brass',.63,y+1.62,-3.02,.14,.14,.19)
   box('Pine',.63,y+1.96,-2.91,.078,.078,.17)
   group=base
  if level==2:
   for k in range(4):
    box('Pine',-3.14,y+.86,-1.11+.13*k,.76,.044,.061)
   for k in [-1,1]:
    box('Teak',-3,y+.68,k*1.23,1.15,1.32,.085)
    for v in [-1,1]:pole('Pine',-3+v*.52,y+.73,k*1.23,.06,1.46)
   for j in range(3):box('Brass',-2.95,y+.906,.86+j*.083,1.134,.022,.035)
  if level==3:
   for k in [-1,1]:pole('Steel',k*.68,y+2.26,-3.28,.026,1.42)
  # Bunk / storage shelves
  if level==2:
   box('Teak',-2.99,y+.32,0,1.12,.54,2.48)
   box('Canvas',-2.98,y+.68,0,1.1,.22,2.43)
   box('Enamel',-2.95,y+.84,.36,1.13,.12,1.66)
   box('Paper',-2.99,y+.88,-.82,.83,.18,.41)
  else:
   for h in [.23,.91,1.59,2.27]:box('Teak',-3.14,y+h,0,.7,.072,2.44)
   for k in [-1,1]:box('Steel',-2.83,y+1.22,k*1.18,.09,2.34,.08)
   for j in range(11):
    pole(['Brass','Enamel','Oxide'][j%3],-3.1,y+.47+.68*(j//4),-.83+.51*(j%4),.15,.4,12)
  box('Steel',3.49,y+1.54,0,.23,1.05,.88)
  box('Brass',3.35,y+1.54,0,.07,.83,.32)
  action('Lever'+str(level),3.3,y+1.5,0)
  box('Steel',3.16,y+1.5,0,.38,.085,.09)
  box('Oxide',2.97,y+1.5,0,.14,.14,.36)
  group=base
 else:
  lift=1.5  # Keep the lower rim above the stair exit.
  ring('Steel',y-.14,3.63,4.38,.29)
  for j in range(24):
   a=j*pi/12
   pole('Steel',4.28*sin(a),y+.53,4.28*cos(a),.04,1.09)
   if j%2==0:pole('Enamel',3.5*sin(a),y+1.69+lift/2,3.5*cos(a),.097,3.42+lift)
  for h in [.46,1.08]:ring('Steel',y+h,4.24,4.32,.073)
  pole('Steel',0,y+(.98+lift)/2,0,.35,.98+lift)
  y+=lift
  for j in range(12):pole('Lens',0,y+1+j*.144,0,.87+.16*sin(j*.52),.122,24)
  for h in [.91,2.72]:pole('Brass',0,y+h,0,1.16,.12,24)
  pole('Oxide',0,y+4.22,0,4.15,1.61,48,.32)
  pole('Steel',0,y+5.46,0,.084,1.4)
  pole('Brass',0,y+6.19,0,.16,.23)
group='Entry'
for k in [-1,1]:box('Steel',k*.82,1.29,3.92,.15,2.6,.41)
box('Steel',0,2.59,3.92,1.86,.16,.42)
box('Light',0,2.91,4.08,.74,.18,.18)
action('Door',-.744,0,3.92)
box('Teak',0,1.24,3.92,1.47,2.47,.095)
for j in range(8):box('Enamel',-.645+j*.184,1.24,3.92,.18,2.48,.109)
for h in [.25,2.2]:box('Steel',0,h,3.92,1.47,.13,.16)
box('Brass',.51,1.18,3.92,.26,.089,.32)
for name,(verts,polys,cols) in parts.items():
 x,y,z=origins.get(name,(0,0,0))
 mesh=bpy.data.meshes.new(name)
 mesh.from_pydata([(a-x,b+z,c-y) for a,b,c in verts],[],polys)
 obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location=(x,-z,y)
 names=list(dict.fromkeys(cols))
 for c in names:mesh.materials.append(materials[c])
 for face,c in zip(mesh.polygons,cols):face.material_index=names.index(c)
 mesh.update()
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_location=(0,0,10)
  area.spaces.active.region_3d.view_distance=33
  area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'Lighthouse.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'tower.glb'))
