"""The tea pan of the dish page, a steel saucepan with one long handle, empty and with water at a rolling boil, black tea, milk tea that rises with froth, and the finished tea.
Usage: python3 blender/tea_pans.py empty|water|tea|froth|chai|depth <samples> <folder>. Needs bpy. tea_sheets.py makes the sheets of them."""
import bpy,os,sys,math,random
from mathutils import Vector
kind=sys.argv[1]; spp=int(sys.argv[2]) if len(sys.argv)>2 else 96
W,H=880,600; EL=math.radians(34.4); PX=286.; X0,Y0=304,196            # the rim is the unit: radius 1, its middle at X0, Y0 in the picture
DEEP=kind=='depth'; TALL=.98; AZ=math.radians(-32)                      # height of the pan; where the handle points
LEVEL={'empty':0,'water':.32,'tea':.32,'froth':.1,'chai':.2,'depth':.2}[kind]
wall=lambda z:.965-.05*max(0,z)                                        # inner radius at z below the rim
R=wall(LEVEL)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=spp; c.use_denoising=True; c.max_bounces=8; c.transparent_max_bounces=16; c.device='CPU'
sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=W/PX; cam.shift_x=-(X0-W/2)/W; cam.shift_y=-(H/2-Y0)/W; o=bpy.data.objects.new('c',cam); sc.collection.objects.link(o); sc.camera=o
d=Vector((0,-math.cos(EL),math.sin(EL))); d_eye=d.copy(); o.location=d*8; o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputWorld'); bg=nt.nodes.new('ShaderNodeBackground'); tc=nt.nodes.new('ShaderNodeTexCoord'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); ramp=nt.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.35; ramp.color_ramp.elements[0].color=(.13,.125,.125,1); ramp.color_ramp.elements[1].position=1; ramp.color_ramp.elements[1].color=(.62,.6,.57,1); mp=nt.nodes.new('ShaderNodeMath'); mp.operation='MULTIPLY_ADD'; mp.inputs[1].default_value=.5; mp.inputs[2].default_value=.5
nt.links.new(tc.outputs['Generated'],sep.inputs[0]); nt.links.new(sep.outputs['Z'],mp.inputs[0]); nt.links.new(mp.outputs[0],ramp.inputs[0]); nt.links.new(ramp.outputs[0],bg.inputs[0]); nt.links.new(bg.outputs[0],out.inputs[0]); bg.inputs[1].default_value=.75
def area(loc,size,e,col=(1,.95,.88)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; q=bpy.data.objects.new('a',l); q.location=loc; q.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(q)
area((-1.6,2.6,3.2),1.5,95); area((2.6,-1.6,2.4),1.1,40,(1,.97,.93)); area((2.2,2.4,1.8),.9,45,(.9,.95,1))
for az,size,power in ((-152,.75,22),(-118,.35,4),(-62,.28,2.2),(-30,.8,15)):                                      # the outside mirrors what is low in front of it
    a=math.radians(az); area((3.6*math.cos(a),3.6*math.sin(a),-2.4),size,power,(1,.95,.9))
def bsdf(name,col,rough=.08,sss=0,trans=0,ior=1.33,alpha=1,spec=.5):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=ior; b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.12,.07,.04); b.inputs['Subsurface Scale'].default_value=.4; b.inputs['Alpha'].default_value=alpha; return m,b
def bump(m,b,scale,strength,detail=3,kindn='ShaderNodeTexNoise'):
    t=m.node_tree; n=t.nodes.new(kindn); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=strength; bu.inputs['Distance'].default_value=.05; t.links.new(n.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],b.inputs['Normal'])
def film(name,tint,gloss=.9):                                  # a bubble: almost nothing, but it shines at its edge
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); out=t.nodes.new('ShaderNodeOutputMaterial'); mix=t.nodes.new('ShaderNodeMixShader'); tr=t.nodes.new('ShaderNodeBsdfTransparent'); gl=t.nodes.new('ShaderNodeBsdfGlossy'); fr=t.nodes.new('ShaderNodeLayerWeight'); fr.inputs[0].default_value=.42
    tr.inputs[0].default_value=(*tint,1); gl.inputs['Roughness'].default_value=.04; gl.inputs[0].default_value=(gloss,gloss,gloss,1); mu=t.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY_ADD'; mu.inputs[1].default_value=.85; mu.inputs[2].default_value=.05
    t.links.new(fr.outputs['Facing'],mu.inputs[0]); t.links.new(mu.outputs[0],mix.inputs[0]); t.links.new(tr.outputs[0],mix.inputs[1]); t.links.new(gl.outputs[0],mix.inputs[2]); t.links.new(mix.outputs[0],out.inputs[0]); return m
def lathe(name,prof,mat,n=192,lip=0):
    v=[];f=[]
    for r,z in prof:
        for i in range(n):
            a=2*math.pi*i/n; k=1+lip*max(0,1+z/.16)*sum(math.exp(-((math.atan2(math.sin(a-c),math.cos(a-c)))/.13)**2) for c in (AZ+math.pi/2,AZ-math.pi/2)) if z>-.16 else 1
            v.append((r*k*math.cos(a),r*k*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n): q=j*n+i; w=j*n+(i+1)%n; f.append((q,w,w+n,q+n))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.materials.append(mat); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=True
    return o
def steel(name,rough,scale,strength,col=(.72,.71,.69)):                 # brushed round the pan
    m,b=bsdf(name,col,rough); b.inputs['Metallic'].default_value=1; b.inputs['Anisotropic'].default_value=.55; t=m.node_tree
    tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1; n.inputs['Detail'].default_value=4
    bu=t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=strength; bu.inputs['Distance'].default_value=.01; tg=t.nodes.new('ShaderNodeTangent'); tg.direction_type='RADIAL'; tg.axis='Z'
    t.links.new(tc.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],n.inputs['Vector']); t.links.new(n.outputs[0],bu.inputs['Height']); t.links.new(bu.outputs[0],b.inputs['Normal']); t.links.new(tg.outputs[0],b.inputs['Tangent']); return m
OUT=steel('outside',.2,(1.5,1.5,90),.12); IN=steel('inside',.27,(1.5,1.5,70),.1); RIM=steel('rim',.12,(3,3,3),.02,(.8,.79,.77))
arc=lambda cx,cz,r,a,b,n:[(cx+r*math.cos(math.radians(a+(b-a)*i/n)),cz+r*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+1)]
lathe('out',[(.985,-.03)]+[(.985-.03*i/12,-.03-(TALL-.17)*i/12) for i in range(13)]+arc(.825,-TALL+.14,.13,0,-90,10)+[(0,-TALL+.01)],OUT,lip=.07)
lathe('in',[(.965,-.02)]+[(wall(z),-z) for z in [TALL*.82*i/12 for i in range(13)]]+arc(.785,-TALL*.82,.14,0,-90,10)+[(0,-TALL*.82-.14)],IN,lip=.07)
lathe('rim',arc(.982,0,.03,-90,270,18),RIM,lip=.07)
def loft(name,rings,mat,n=28):                                          # rings: distance along the handle, half width, half height, lift
    v=[];f=[]
    for d,w_,h_,z in rings:
        for i in range(n):
            a=2*math.pi*i/n; c,s_=math.cos(a),math.sin(a); e=.75; y=w_*abs(c)**e*(1 if c>0 else -1); zz=h_*abs(s_)**e*(1 if s_>0 else -1); v.append((d*math.cos(AZ)-y*math.sin(AZ),d*math.sin(AZ)+y*math.cos(AZ),z+zz))
    for j in range(len(rings)-1):
        for i in range(n): q=j*n+i; w=j*n+(i+1)%n; f.append((q,w,w+n,q+n))
    f+= [tuple(range(n))[::-1],tuple(range((len(rings)-1)*n,len(rings)*n))]
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.materials.append(mat); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
BLACK,bb=bsdf('bakelite',(.012,.011,.011),.32); bump(BLACK,bb,60,.06)
up=lambda d:-.16+.13*max(0,d-1)                                        # it rises a little away from the pan
loft('plate',[(.95,.15,.115,-.2),(1.0,.15,.115,-.2),(1.012,.14,.105,-.2)],RIM)
loft('neck',[(.99,.075,.04,up(1)),(1.12,.07,.036,up(1.12)),(1.26,.075,.05,up(1.26)),(1.3,.095,.066,up(1.3)),(1.34,.1,.07,up(1.34)),(1.36,.095,.066,up(1.36))],RIM)
loft('grip',[(1.35,.085,.058,up(1.35)),(1.37,.1,.07,up(1.37))]+[(1.43+.075*i,.1+.028*math.sin(i/9*math.pi*.9),.07+.012*math.sin(i/9*math.pi),up(1.43+.075*i)) for i in range(10)]+[(2.15,.1,.066,up(2.15)),(2.19,.075,.05,up(2.19)),(2.212,.035,.024,up(2.212))],BLACK)
for dy,dz in ((-.09,-.2),(.09,-.2)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.028,location=(1.012*math.cos(AZ)-dy*math.sin(AZ),1.012*math.sin(AZ)+dy*math.cos(AZ),dz)); bpy.context.object.data.materials.append(RIM); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_circle_add(vertices=160,radius=R,fill_type='NGON'); disc=bpy.context.object
random.seed(5)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=1); ball=bpy.context.object; bpy.ops.object.shade_smooth(); sc.collection.objects.unlink(ball) if ball.name in sc.collection.objects else None
def bub(x,y,r,m,sink=.35,flat=.9,z=0):
    me=ball.data; q=bpy.data.objects.new('b',me); q.location=(x,y,z-r*sink); q.scale=(r,r,r*flat); sc.collection.objects.link(q); q.material_slots[0].link='OBJECT'; q.material_slots[0].material=m
ball.data.materials.append(None)
def pack(n,rs,edge=1.,dens=lambda x,y:1,gap=.92,tries=200000,start=()):      # circles side by side, large ones first
    P=list(start); g={}; big=max(rs); cs=big*2
    def put(p): g.setdefault((int(p[0]//cs),int(p[1]//cs)),[]).append(p)
    for p in P: put(p)
    for r in sorted(rs,reverse=True):
        for _ in range(60):
            a=random.random()*6.2832; q=math.sqrt(random.random())*(R*edge-r*.6); x,y=q*math.cos(a),q*math.sin(a)
            if random.random()>dens(x,y): continue
            i,j=int(x//cs),int(y//cs)
            if all((x-u)**2+(y-v)**2>((r+s)*gap)**2 for di in(-1,0,1) for dj in(-1,0,1) for u,v,s in g.get((i+di,j+dj),())): p=(x,y,r); P.append(p); put(p); break
    return P[len(start):]
def leaves(n,z=.0,cl=1):
    m,b=bsdf('leaf',(.018,.008,.004),.45); cu=[]
    for i in range(14):
        bpy.ops.mesh.primitive_cylinder_add(vertices=7,radius=.007,depth=.05); q=bpy.context.object; me=q.data
        for v in me.vertices: v.co.x+=math.sin(v.co.z*42+i)*.006; v.co.y*=.6+.05*(i%5)
        me.materials.append(m); cu.append(me); bpy.data.objects.remove(q)
    for i in range(n):
        a=random.random()*6.2832; q=math.sqrt(random.random())*R*.95; o=bpy.data.objects.new('l',random.choice(cu)); o.location=(q*math.cos(a),q*math.sin(a),z); o.rotation_euler=(math.pi/2+random.uniform(-.3,.3),0,random.random()*6.28); s=random.uniform(.55,1.25); o.scale=(s,s,s); sc.collection.objects.link(o)
if kind=='empty': bpy.data.objects.remove(disc)
elif DEEP: pass
elif kind=='water':
    m=bpy.data.materials.new('w'); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.42,.5,.55,1); b.inputs['Roughness'].default_value=.03; b.inputs['Alpha'].default_value=.3; bump(m,b,7,.55); disc.data.materials.append(m)
    f=film('f',(.97,.98,.99)); f2=film('f2',(.93,.95,.96))
    d=lambda x,y:.05+.95*math.exp(-((x+.05)**2+(y-.02)**2)/.22)
    for x,y,r in pack(0,[random.uniform(.05,.085) for _ in range(34)]+[random.uniform(.022,.045) for _ in range(120)]+[random.uniform(.008,.02) for _ in range(420)],.95,d): bub(x,y,r,f if r>.03 else f2,.3)
elif kind=='tea':
    m,b=bsdf('t',(.16,.036,.006),.05); bump(m,b,6,.35); disc.data.materials.append(m); f=film('f',(.8,.42,.2)); f2=film('f2',(.9,.6,.36))
    d=lambda x,y:.25+.75*min(1,(math.hypot(x,y)/R)**3)
    for x,y,r in pack(0,[random.uniform(.03,.058) for _ in range(45)]+[random.uniform(.008,.026) for _ in range(420)],.985,d): bub(x,y,r,f if r>.03 else f2,.3)
    leaves(420,.002)
elif kind=='froth':
    m,b=bsdf('m',(.62,.36,.185),.35,.3); bump(m,b,14,.5); disc.data.materials.append(m); mats=[bsdf('b%d'%i,c,.24,.6)[0] for i,c in enumerate([(.66,.41,.23),(.7,.45,.265),(.62,.375,.205),(.73,.49,.3)])]
    def dome(x,y): return .11*(1-(math.hypot(x,y)/R)**4)
    P=pack(0,[random.uniform(.034,.055) for _ in range(26)]+[random.uniform(.014,.03) for _ in range(1500)]+[random.uniform(.006,.014) for _ in range(12000)],1.,gap=.8)
    f=film('f',(.93,.76,.58))
    for x,y,r in P: bub(x,y,r,f if r>.03 or random.random()<.12 else random.choice(mats),.45,.8,dome(x,y))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=48,radius=1); s=bpy.context.object; s.scale=(R*.985,R*.985,.1); s.data.materials.append(m); bpy.ops.object.shade_smooth()
else:
    m,b=bsdf('c',(.5,.235,.092),.1,.25); bump(m,b,2.2,.18,2); disc.data.materials.append(m); mats=[bsdf('b%d'%i,c,.1,.3)[0] for i,c in enumerate([(.6,.33,.16),(.68,.42,.23)])]; f=film('f',(.9,.7,.5))
    d=lambda x,y:min(1,(math.hypot(x,y)/R)**14)+.012
    for x,y,r in pack(0,[random.uniform(.018,.036) for _ in range(150)]+[random.uniform(.006,.017) for _ in range(1100)],.995,d): bub(x,y,r,f if random.random()<.45 else random.choice(mats),.35)
for q in [o for o in sc.objects if o.name[0]=='b' and o.data is ball.data]:
    x,y,_=q.location
    if q.type=='MESH' and math.hypot(x,y)+q.scale[0]>R*1.0: bpy.data.objects.remove(q)
pan={'out','in','rim','plate','neck','grip'}
for q in sc.objects:
    if q.type=='MESH' and q.name not in pan and not (q.name.startswith('Sphere') and q.scale[0]==1): q.location.z-=LEVEL
if DEEP:                                                               # how near each point is to the eye, as a grey
    m=bpy.data.materials.new('near'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); ou=t.nodes.new('ShaderNodeOutputMaterial'); em=t.nodes.new('ShaderNodeEmission'); ge=t.nodes.new('ShaderNodeNewGeometry'); vm=t.nodes.new('ShaderNodeVectorMath'); vm.operation='DOT_PRODUCT'; vm.inputs[1].default_value=d_eye; ma=t.nodes.new('ShaderNodeMapRange'); ma.inputs[1].default_value=-1.25; ma.inputs[2].default_value=1.25
    t.links.new(ge.outputs['Position'],vm.inputs[0]); t.links.new(vm.outputs['Value'],ma.inputs[0]); t.links.new(ma.outputs[0],em.inputs[0]); t.links.new(em.outputs[0],ou.inputs[0]); sc.view_layers[0].material_override=m; sc.view_settings.view_transform='Raw'; c.use_denoising=False
sc.render.filepath=os.path.join(os.path.abspath(sys.argv[3] if len(sys.argv)>3 else '.'),kind+'.png'); bpy.ops.render.render(write_still=True); print('done',kind,len(sc.objects))
