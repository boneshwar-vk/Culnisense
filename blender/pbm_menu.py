
import bpy, math, random, bmesh
from mathutils import Vector, Matrix
import pbm_site as P
SC='PBM_Menu'
OUT='/Users/sethumathavan/Desktop/culnisense-run/paneer_realistic/menu/'
def sc(): return bpy.data.scenes[SC]
def link(o):
    sc().collection.objects.link(o); return o
def mat(name,col,rough=0.5,**k):
    m=bpy.data.materials.get(name)
    return m if m else P.pmat(name,col,rough,**k)
def M(name):
    return bpy.data.materials[name]
def put(name,me,m):
    o=bpy.data.objects.new(name,me); link(o)
    if m: o.data.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    return o
def bm2me(bm,name):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def lathe(name,prof,m,N=96):
    bm=bmesh.new(); rings=[]
    for (r,z) in prof:
        r=max(r,0.0005); rings.append([bm.verts.new((r*math.cos(2*math.pi*i/N),r*math.sin(2*math.pi*i/N),z)) for i in range(N)])
    for a,b in zip(rings,rings[1:]):
        for i in range(N): bm.faces.new((a[i],a[(i+1)%N],b[(i+1)%N],b[i]))
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.0008)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return put(name,bm2me(bm,name),m)
def vessel_prof(R,H,rb,th,p,lip=0.015,n=24):
    out=[(0,0)]+[(rb+(R-rb)*(i/n)**p,H*i/n) for i in range(n+1)]
    rim=[(R+lip*0.3,H+lip*0.5),(R-th*0.5,H+lip*0.6)]
    inn=[(rb-th+(R-th-rb+th)*(i/n)**p,th+(H-th)*i/n) for i in range(n,-1,-1)]+[(0,th)]
    return out+rim+inn
def inner_r(R,H,rb,th,p,z):
    k=max(0,min(1,(z-th)/(H-th))); return rb-th+(R-rb)*k**p
def sphere(name,r,m,sx=1,sy=1,sz=1,seg=20,noise=0.0,seed=0):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=max(6,seg//2),radius=r)
    rnd=random.Random(seed)
    for v in bm.verts:
        n=1+noise*(rnd.random()-0.5); v.co.x*=sx*n; v.co.y*=sy*n; v.co.z*=sz*n
    return put(name,bm2me(bm,name),m)
def box(name,a,b,c,m,bev=0.15,noise=0.0,seed=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1.0)
    bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bev,segments=3,affect='EDGES')
    rnd=random.Random(seed)
    for v in bm.verts: v.co.x*=a*(1+noise*(rnd.random()-.5)); v.co.y*=b*(1+noise*(rnd.random()-.5)); v.co.z*=c*(1+noise*(rnd.random()-.5))
    return put(name,bm2me(bm,name),m)
def cyl(name,r1,r2,d,m,seg=24):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r1,radius2=r2,depth=d)
    return put(name,bm2me(bm,name),m)
def leaf(name,m,L=0.12,W=0.05,seed=0):
    bm=bmesh.new(); rnd=random.Random(seed); n=12; vs=[]
    top=bm.verts.new((L,0,0)); bot=bm.verts.new((0,0,0))
    left=[bm.verts.new((L*i/n, W*math.sin(math.pi*i/n), 0.01*math.sin(math.pi*i/n))) for i in range(1,n)]
    right=[bm.verts.new((L*i/n,-W*math.sin(math.pi*i/n), 0.01*math.sin(math.pi*i/n))) for i in range(1,n)]
    mid=[bm.verts.new((L*i/n,0,-0.004)) for i in range(1,n)]
    chain=[bot]+mid+[top]
    for side in (left,right):
        s=[bot]+side+[top]
        for i in range(len(s)-1):
            try: bm.faces.new((chain[i],chain[i+1],s[i+1],s[i]) if side is left else (chain[i],s[i],s[i+1],chain[i+1]))
            except Exception: pass
    o=put(name,bm2me(bm,name),m)
    s=o.modifiers.new('S','SOLIDIFY'); s.thickness=0.004
    return o
def cluster(name,maker,n,rad,seed,zj=0.0):
    rnd=random.Random(seed); objs=[]
    for i in range(n):
        o=maker(i); a=rnd.random()*6.283; r=math.sqrt(rnd.random())*rad
        o.location=(r*math.cos(a),r*math.sin(a),zj*rnd.random()); o.rotation_euler=(rnd.random()*6.28,rnd.random()*6.28,rnd.random()*6.28); objs.append(o)
    return join(name,objs)
def join(name,objs):
    for o in objs:
        for md in list(o.modifiers):
            bpy.context.view_layer.objects.active=o
            try: bpy.ops.object.modifier_apply(modifier=md.name)
            except Exception: pass
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=name
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY',center='BOUNDS'); o.location=(0,0,0)
    return o
def liquid(name,col,r,z,rough=0.25,sss=0.15,bump=0.25):
    m=P.pmat('MN_liq_'+name,col,rough,sss=sss,coat=0.5)
    nt=m.node_tree; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
    tc=nt.nodes.new('ShaderNodeTexCoord'); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=6; nz.inputs['Detail'].default_value=6
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump
    nt.links.new(tc.outputs['Object'],nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    o=P.disc('MN_liq_'+name,m); 
    for c in list(o.users_collection): c.objects.unlink(o)
    link(o); o.location=(0,0,z); o.scale=(r,r,1); return o
def scatter(objs_maker,n,rad,z,seed,minsep=0.0,zr=0.0):
    rnd=random.Random(seed); pts=[]; out=[]
    tries=0
    while len(pts)<n and tries<4000:
        tries+=1; a=rnd.random()*6.283; r=math.sqrt(rnd.random())*rad; p=(r*math.cos(a),r*math.sin(a))
        if all((p[0]-q[0])**2+(p[1]-q[1])**2>minsep**2 for q in pts): pts.append(p)
    for i,p in enumerate(pts):
        o=objs_maker(i); o.location=(p[0],p[1],z+zr*rnd.random()); o.rotation_euler=(rnd.uniform(-.3,.3),rnd.uniform(-.3,.3),rnd.random()*6.28); out.append(o)
    return out

# ---------- materials ----------
def mats():
    mat('MN_steel',(0.78,0.78,0.80),0.22,metal=1.0)
    mat('MN_brass',(0.80,0.55,0.20),0.28,metal=1.0)
    mat('MN_stone',(0.035,0.03,0.028),0.45,coat=0.3)
    mat('MN_cream',(0.86,0.82,0.74),0.3,coat=0.4)
    mat('MN_leaf',(0.10,0.30,0.05),0.45,sss=0.2)
    mat('MN_curry',(0.06,0.20,0.03),0.4,sss=0.2)
    mat('MN_bay',(0.35,0.36,0.14),0.55)
    mat('MN_chick',(0.72,0.52,0.26),0.55,sss=0.25)
    mat('MN_lentil',(0.85,0.55,0.06),0.45)
    mat('MN_garlic',(0.92,0.88,0.80),0.4,sss=0.3)
    mat('MN_ginger',(0.72,0.55,0.32),0.65)
    mat('MN_card',(0.30,0.42,0.12),0.55)
    mat('MN_cinn',(0.38,0.16,0.06),0.7)
    mat('MN_clove',(0.18,0.07,0.03),0.7)
    mat('MN_tea',(0.06,0.035,0.02),0.6)
    mat('MN_sugar',(0.95,0.95,0.94),0.6,sss=0.3)
    mat('MN_milk',(0.95,0.94,0.90),0.15,sss=0.5,coat=0.6)
    mat('MN_potato',(0.80,0.62,0.32),0.5,sss=0.2)
    mat('MN_skin',(0.55,0.36,0.18),0.6)
    mat('MN_capsicum',(0.08,0.35,0.04),0.18,coat=0.6)
    mat('MN_lemon',(0.95,0.78,0.12),0.3,sss=0.3)
    mat('MN_pav',(0.62,0.32,0.10),0.55)
    mat('MN_pavtop',(0.55,0.25,0.06),0.35,coat=0.4)
    mat('MN_raisin',(0.22,0.08,0.04),0.35,coat=0.4)
    mat('MN_rice',(0.95,0.94,0.90),0.4,sss=0.3)
    mat('MN_sev',(0.92,0.66,0.18),0.5)
    mat('MN_coconut',(0.95,0.93,0.88),0.5)
    mat('MN_coshell',(0.32,0.18,0.08),0.8)
    mat('MN_sprout',(0.55,0.42,0.20),0.5)
    mat('MN_dosa',(0.78,0.48,0.16),0.55)
    mat('MN_kesari',(0.95,0.52,0.08),0.4,sss=0.2)
    mat('MN_cumin',(0.30,0.20,0.08),0.7)
    mat('MN_saffron',(0.80,0.12,0.02),0.4)
    g=bpy.data.materials.get('MN_glass')
    if not g:
        g=P.pmat('MN_glass',(0.95,0.97,0.96),0.03); b=[n for n in g.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
        b.inputs['Transmission Weight'].default_value=1.0; b.inputs['IOR'].default_value=1.45

# ---------- ingredients (each returns one object at the origin) ----------
def I_tomato(i=0): return dup('ASSET_tomato',0.5)
def dup(n,s=1.0):
    src=bpy.data.objects[n]; o=src.copy(); link(o); o.parent=None; o.scale=(s,s,s); o.hide_render=False; o.rotation_euler=(0,0,0)
    for ch in src.children:
        c=ch.copy(); link(c); c.parent=o; c.matrix_parent_inverse=ch.matrix_parent_inverse.copy(); c.hide_render=False
    return o
def I_onion(i=0):
    o=dup('SITE_onion_03',2.2); return o
def I_chilli(i=0): return dup('ASSET_redchilli',0.8)
def I_greenchilli(i=0):
    o=dup('ASSET_redchilli',0.8); o.data=o.data.copy(); o.data.materials[0]=M('MN_capsicum'); return o
def I_cashew(i=0): return relink(P.arc('MN_cashew%d'%i,0.05,0.03,math.radians(150),bpy.data.materials['SITE_cashew'],flat=0.8))
def relink(o):
    for c in list(o.users_collection): c.objects.unlink(o)
    link(o); o.hide_render=False; return o
def I_paneer(i=0):
    src=[o for o in bpy.data.scenes['PBM_Site'].objects if o.name.startswith('KD_cube_')][0]; o=src.copy(); link(o); o.scale=(1,1,1); o.hide_render=False; o.rotation_euler=(0.1,0.05,0.5); return o
def I_butter(i=0):
    src=[o for o in bpy.data.scenes['PBM_Site'].objects if o.get('base')=='KD_butter'][0]; o=src.copy(); link(o); o.hide_render=False; o.scale=src.get('rs',src.scale); return o
def I_coriander(i=0): return leaf('MN_cor%d'%i,M('MN_leaf'),0.13,0.06,i)
def I_curry(i=0): return leaf('MN_cur%d'%i,M('MN_curry'),0.15,0.04,i)
def I_bay(i=0): return leaf('MN_bay%d'%i,M('MN_bay'),0.30,0.07,i)
def I_chickpea(i=0): return sphere('MN_ch%d'%i,0.055,M('MN_chick'),1,0.95,0.9,16,0.25,i)
def I_lentils(i=0): return cluster('MN_lentils',lambda k:sphere('l%d'%k,0.022,M('MN_lentil'),1,1,0.45,10),40,0.12,3,0.03)
def I_garlic(i=0): return sphere('MN_ga%d'%i,0.07,M('MN_garlic'),0.7,1.0,1.2,18,0.1,i)
def I_ginger(i=0):
    parts=[sphere('g%d'%k,0.06,M('MN_ginger'),1.6 if k==0 else 1,0.8,0.7,14,0.3,k) for k in range(3)]
    parts[1].location=(0.08,0.05,0.02); parts[2].location=(-0.07,0.06,0.01); return join('MN_ginger',parts)
def I_cardamom(i=0): return sphere('MN_card%d'%i,0.04,M('MN_card'),1.0,0.75,0.75,16,0.15,i)
def I_cinnamon(i=0):
    o=cyl('MN_cinn',0.035,0.035,0.4,M('MN_cinn'),14); o.rotation_euler=(0,math.pi/2,0); return o
def I_clove(i=0):
    a=cyl('c',0.008,0.004,0.09,M('MN_clove'),8); b=sphere('cb',0.02,M('MN_clove'),1,1,1,10); b.location=(0,0,0.05); return join('MN_clove',[a,b])
def I_tea(i=0): return cluster('MN_tealeaves',lambda k:sphere('t%d'%k,0.02,M('MN_tea'),1,0.6,0.35,8,0.6,k),45,0.13,5,0.04)
def I_sugar(i=0): return box('MN_sugar%d'%i,0.07,0.07,0.07,M('MN_sugar'),0.02,0.08,i)
def I_milk(i=0):
    j=lathe('MN_jug',[(0,0),(0.12,0),(0.13,0.05),(0.11,0.2),(0.12,0.26),(0.115,0.26),(0.105,0.2),(0.12,0.05),(0.11,0.015),(0,0.015)],M('MN_glass'),48)
    mk=lathe('MN_milkbody',[(0,0.016),(0.112,0.016),(0.122,0.05),(0.104,0.2),(0,0.2)],M('MN_milk'),48)
    l=P.disc('MN_milkt',M('MN_milk')); 
    for c in list(l.users_collection): c.objects.unlink(l)
    link(l); l.scale=(0.104,0.104,1); l.location=(0,0,0.2); return join('MN_milkjug',[j,mk,l])
def I_potato(i=0): return sphere('MN_po%d'%i,0.09,M('MN_potato'),1.2,1.0,0.9,20,0.15,i)
def I_capsicum(i=0):
    o=sphere('MN_cap',0.14,M('MN_capsicum'),1,1,1.1,24,0.18,2); s=cyl('st',0.015,0.012,0.07,M('MN_leaf'),8); s.location=(0,0,0.16); return join('MN_capsicum',[o,s])
def I_lemon(i=0):
    o=sphere('MN_lem',0.1,M('MN_lemon'),1,1,1,24); bpy.context.view_layer.update()
    bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(1,0,0),clear_inner=True)
    bmesh.ops.contextual_create(bm,geom=[e for e in bm.edges if e.is_boundary]); bm.to_mesh(o.data); bm.free(); o.scale=(1,1.25,1); return o
def I_pav(i=0):
    parts=[]
    for k in range(2):
        b=sphere('pb%d'%k,0.12,M('MN_pavtop'),1.0,1.0,0.62,28,0.05,k+i); b.location=(k*0.23,0,0.0)
        bm=bmesh.new(); bm.from_mesh(b.data)
        for v in bm.verts:
            if v.co.z<-0.02: v.co.z=-0.02+(v.co.z+0.02)*0.15
        bm.to_mesh(b.data); bm.free(); parts.append(b)
    return join('MN_pav%d'%i,parts)
def I_raisin(i=0): return sphere('MN_ra%d'%i,0.03,M('MN_raisin'),1.3,0.9,0.7,12,0.4,i)
def I_rice(i=0): return cluster('MN_rice',lambda k:sphere('r%d'%k,0.012,M('MN_rice'),2.6,1,1,8),50,0.12,7,0.02)
def I_sev(i=0):
    def piece(k):
        o=cyl('s%d'%k,0.007,0.007,0.06+0.04*random.random(),M('MN_sev'),6); return o
    return cluster('MN_sev',piece,70,0.13,9,0.04)
def I_coconut(i=0):
    o=sphere('MN_coco',0.12,M('MN_coconut'),1,1,0.5,20); bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,0),plane_no=(0,0,1),clear_outer=True)
    bm.to_mesh(o.data); bm.free(); s=o.modifiers.new('S','SOLIDIFY'); s.thickness=0.03; o.data.materials.append(M('MN_coshell')); s.material_offset=1
    return o
def I_sprouts(i=0):
    def sp(k):
        a=sphere('sp%d'%k,0.025,M('MN_sprout'),1.2,0.9,0.9,10,0.2,k); t=cyl('tl%d'%k,0.005,0.003,0.06,M('MN_garlic'),6); t.location=(0.04,0,0); t.rotation_euler=(0,1.3,0); return join('spj%d'%k,[a,t])
    return cluster('MN_sprouts',sp,24,0.11,11,0.03)
def I_cumin(i=0): return cluster('MN_cumin',lambda k:sphere('cu%d'%k,0.012,M('MN_cumin'),2.4,0.8,0.8,8,0.3,k),40,0.1,13,0.02)
def I_saffron(i=0): return cluster('MN_saffron',lambda k:cyl('sa%d'%k,0.004,0.002,0.09,M('MN_saffron'),6),14,0.06,15,0.02)
def I_rava(i=0): return cluster('MN_rava',lambda k:sphere('rv%d'%k,0.01,M('MN_cream'),1,1,1,6,0.5,k),90,0.12,17,0.05)
def I_peas(i=0): return cluster('MN_peas',lambda k:sphere('pe%d'%k,0.025,M('MN_capsicum'),1,1,1,12),18,0.1,19,0.03)

ING={'tomato':I_tomato,'onion':I_onion,'chilli':I_chilli,'green-chilli':I_greenchilli,'cashew':I_cashew,'paneer':I_paneer,'butter':I_butter,
 'coriander':I_coriander,'curry-leaf':I_curry,'bay-leaf':I_bay,'chickpea':I_chickpea,'lentils':I_lentils,'garlic':I_garlic,'ginger':I_ginger,
 'cardamom':I_cardamom,'cinnamon':I_cinnamon,'clove':I_clove,'tea-leaves':I_tea,'sugar':I_sugar,'milk':I_milk,'potato':I_potato,
 'capsicum':I_capsicum,'lemon':I_lemon,'pav':I_pav,'raisin':I_raisin,'rice':I_rice,'sev':I_sev,'coconut':I_coconut,'sprouts':I_sprouts,
 'cumin':I_cumin,'saffron':I_saffron,'rava':I_rava,'peas':I_peas}

def setup():
    if SC in bpy.data.scenes: bpy.data.scenes.remove(bpy.data.scenes[SC])
    s=bpy.data.scenes.new(SC); site=bpy.data.scenes['PBM_Site']
    s.world=site.world
    for o in site.objects:
        if o.type=='LIGHT': s.collection.objects.link(o)
    cam=bpy.data.cameras.new('MN_cam'); co=bpy.data.objects.new('MN_cam',cam); s.collection.objects.link(co); s.camera=co; cam.clip_start=0.01
    s.render.engine='CYCLES'; s.cycles.samples=64; s.cycles.use_denoising=True
    try: s.cycles.device='GPU'
    except Exception: pass
    s.render.film_transparent=True; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Punchy'
    s.render.image_settings.media_type='IMAGE'; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    bpy.context.window.scene=s; mats()
def clear():
    for o in list(sc().objects):
        if o.type not in ('LIGHT','CAMERA'): bpy.data.objects.remove(o)
def frame(path,res,el=30,az=-90,lens=70,margin=1.12,target=None):
    s=sc(); bpy.context.view_layer.update()
    obs=[o for o in s.objects if o.type in('MESH',) and not o.hide_render]
    dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in obs:
        e=o.evaluated_get(dg); me=e.to_mesh(); mw=e.matrix_world
        pts+=[mw@v.co for v in me.vertices]; e.to_mesh_clear()
    ctr=sum(pts,Vector())/len(pts) if target is None else Vector(target); rad=max((p-ctr).length for p in pts)
    s.render.resolution_x,s.render.resolution_y=res; cam=bpy.data.objects['MN_cam']; cam.data.lens=lens
    fov=2*math.atan(18/lens)*min(1,res[1]/res[0]) if res[0]>res[1] else 2*math.atan(18/lens)
    P.look(cam,ctr,az,el,rad/math.sin(fov/2)*margin)
    s.render.filepath=path; bpy.ops.render.render(write_still=True,scene=SC)
def render_ing(name):
    clear(); o=ING[name](0); o.location=(0,0,0.6); bpy.context.view_layer.update()
    frame(OUT+'ing/'+name+'.png',(600,600),el=32,lens=85,margin=1.15)


import pbm_h
def kadhai():
    site=bpy.data.scenes['PBM_Site']; out=[]
    for o in site.objects:
        b=o.get('base','')
        if b=='KD_kadhai' or b.startswith(('KD_handle','KD_plate','KD_rivet')):
            c=o.copy(); link(c); c.hide_render=False; out.append(c)
    return out
def KZ(z=0.40): return z, pbm_h.wall_r(z)*0.99
def V(name,R,H,rb,th,p,m,lip=0.015):
    o=lathe(name,vessel_prof(R,H,rb,th,p,lip),M(m)); return o,(lambda z:inner_r(R,H,rb,th,p,z))
def sink(objs,z,depth=0.4):
    for o in objs:
        bpy.context.view_layer.update(); dims=o.dimensions; o.location.z=z+dims.z*(0.5-depth)
def place(maker,n,rad,z,seed,minsep=0.12,depth=0.45,scale=1.0):
    objs=scatter(maker,n,rad,z,seed,minsep)
    rnd=random.Random(seed+99)
    for o in objs:
        o.scale=tuple(v*scale for v in o.scale)
        if o.name.startswith('ASSET_redchilli'): o.rotation_euler=(math.pi/2-0.1,0,rnd.random()*6.28)
    sink(objs,z,depth); return objs
def lid(o,z): o.location.z=z; return o

def D_tea():
    o,ir=V('cup',0.36,0.48,0.24,0.03,1.0,'MN_cream'); 
    sa,_=V('saucer',0.66,0.06,0.42,0.025,2.0,'MN_cream'); o.location.z=0.035
    h=bpy.data.meshes.new('h'); bm=bmesh.new(); bmesh.ops.create_circle(bm,segments=4,radius=0.01); bm.free()
    t=bpy.ops.mesh.primitive_torus_add(major_radius=0.12,minor_radius=0.025,location=(0.4,0,0.29),rotation=(math.pi/2,0,0))
    hd=bpy.context.active_object
    for c in list(hd.users_collection): c.objects.unlink(hd)
    link(hd); hd.data.materials.append(M('MN_cream')); hd.scale=(0.8,1.2,1)
    liquid('tea',(0.50,0.24,0.10),ir(0.40),0.435,0.15,0.3,0.12)
    for k,(x,y) in enumerate([(-0.48,-0.18),(-0.5,0.05)]):
        s=I_sugar(k); s.location=(x,y,0.09)
def D_masala_chai():
    o,ir=V('glass',0.30,0.62,0.22,0.018,1.0,'MN_glass',0.006)
    body=lathe('chai',[(0,0.02),(ir(0.02)*0.98,0.02),(ir(0.5)*0.985,0.5),(0,0.5)],P.pmat('MN_chaiB',(0.52,0.27,0.11),0.2,sss=0.4,coat=0.4))
    froth=liquid('froth',(0.80,0.62,0.42),ir(0.5)*0.985,0.503,0.5,0.5,0.6)
    c=I_cinnamon(); c.location=(0.55,-0.1,0.04); c.rotation_euler=(0,math.pi/2,0.5)
    for k,(x,y) in enumerate([(-0.5,-0.15),(-0.42,0.08),(0.35,-0.38)]):
        a=I_cardamom(k); a.location=(x,y,0.03)
    g=I_ginger(); g.location=(-0.15,-0.5,0.05); g.scale=(0.8,0.8,0.8)
def D_dal_tadka():
    o,ir=V('katori',0.72,0.38,0.36,0.03,0.6,'MN_brass')
    z=0.32; liquid('dal',(0.80,0.48,0.05),ir(z),z,0.3,0.2,0.35)
    place(I_coriander,7,0.45,z,1,0.12,0.6)
    place(I_chilli,2,0.3,z,2,0.2,0.65,0.8)
    cu=I_cumin(); cu.location=(0.05,0.08,z+0.005); cu.scale=(2.2,2.2,1)
    gl=place(I_garlic,4,0.4,z,3,0.14,0.75,0.45)
def D_chana_masala():
    ks=kadhai(); z,r=KZ(0.40); liquid('chana',(0.40,0.11,0.025),r,z,0.3,0.15,0.3)
    place(I_chickpea,30,0.7,z,4,0.15,0.5,1.6)
    place(I_onion,5,0.6,z,5,0.2,0.6,0.9)
    place(I_coriander,8,0.6,z,6,0.12,0.6)
    place(I_greenchilli,2,0.4,z,7,0.3,0.6,0.8)
def D_plain_dosa():
    pl,_=V('plate',1.3,0.09,0.98,0.03,2.2,'MN_stone')
    d=cyl('dosa',0.17,0.13,1.75,M('MN_dosa'),32); d.rotation_euler=(0,math.pi/2,0.25); d.location=(0.05,0.18,0.26)
    s=d.modifiers.new('B','BEVEL'); s.width=0.05; s.segments=3
    for nm,col,x,y in [('sambar',(0.55,0.22,0.05),-0.45,-0.55),('chutney',(0.90,0.88,0.78),0.45,-0.55)]:
        b,ir=V(nm+'b',0.28,0.2,0.16,0.015,0.8,'MN_steel'); b.location=(x,y,0.06)
        l=liquid(nm,col,ir(0.16),0.06+0.16,0.35,0.3,0.4); l.location.x=x; l.location.y=y
    cl=I_curry(); cl.location=(0.42,-0.5,0.24); cl.scale=(0.8,0.8,0.8)
def D_misal_pav():
    o,ir=V('bowl',0.8,0.46,0.38,0.035,0.55,'MN_stone'); o.location=(-0.25,0.15,0)
    z=0.40; l=liquid('misal',(0.52,0.07,0.02),ir(z),z,0.25,0.15,0.3); l.location.x=-0.25; l.location.y=0.15
    sv=I_sev(); sv.scale=(3.2,3.2,1.6); sv.location=(-0.25,0.12,z+0.03)
    on=place(I_onion,4,0.3,z+0.05,8,0.15,0.3,0.7)
    for x in on: x.location.x-=0.25; x.location.y+=0.15
    cor=place(I_coriander,5,0.35,z+0.07,9,0.12,0.3)
    for x in cor: x.location.x-=0.25; x.location.y+=0.15
    pv=I_pav(); pv.location=(0.62,-0.42,0.07); pv.rotation_euler=(0,0,0.7); pv.scale=(1.3,1.3,1.3)
    lm=I_lemon(); lm.location=(0.62,0.3,0.1); lm.rotation_euler=(0,math.pi/2,0.4)
def D_pav_bhaji():
    pl,_=V('plate',1.3,0.09,0.98,0.03,2.2,'MN_stone')
    bh=sphere('bhaji',0.55,P.pmat('MN_bhaji',(0.60,0.14,0.03),0.35,sss=0.2,coat=0.3),1.1,1.0,0.32,40,0.08,3); bh.location=(-0.3,0.15,0.11)
    b=I_butter(); b.location=(-0.32,0.12,0.27); b.scale=tuple(v*1.4 for v in b.scale)
    cor=place(I_coriander,6,0.35,0.26,10,0.12,0.2)
    for x in cor: x.location.x-=0.3; x.location.y+=0.15
    on=place(I_onion,3,0.3,0.25,11,0.15,0.2,0.7)
    for x in on: x.location.x-=0.3; x.location.y+=0.15
    pv=I_pav(); pv.location=(0.6,-0.3,0.12); pv.rotation_euler=(0,0,0.9); pv.scale=(1.5,1.5,1.5)
    lm=I_lemon(); lm.location=(0.55,0.55,0.15); lm.rotation_euler=(0,math.pi/2,1.0)
def D_sev_tameta():
    ks=kadhai(); z,r=KZ(0.40); liquid('sevt',(0.58,0.06,0.015),r,z,0.25,0.15,0.35)
    for k,(x,y) in enumerate([(0.0,0.05),(-0.35,-0.2),(0.3,-0.25)]):
        s=I_sev(); s.location=(x,y,z+0.02); s.scale=(2.4,2.4,1.4)
    place(I_coriander,9,0.65,z+0.04,12,0.12,0.3)
    place(I_greenchilli,2,0.45,z,13,0.3,0.6,0.8)
def D_alur_dom():
    o,ir=V('bowl',0.85,0.48,0.4,0.035,0.55,'MN_stone')
    z=0.41; liquid('alur',(0.55,0.15,0.02),ir(z),z,0.25,0.15,0.3)
    place(I_potato,9,0.5,z,14,0.24,0.45,1.15)
    place(I_coriander,6,0.55,z+0.02,15,0.12,0.5)
    place(I_greenchilli,2,0.4,z,16,0.3,0.6,0.8)
    bl=I_bay(); bl.location=(0.35,-0.2,z+0.01); bl.scale=(0.8,0.8,0.8)
def D_rava_kesari():
    pl,_=V('plate',0.95,0.08,0.7,0.03,2.2,'MN_stone')
    k=sphere('kesari',0.48,M('MN_kesari'),1,1,0.55,40,0.04,4); k.location=(0,0,0.12)
    bm=bmesh.new(); bm.from_mesh(k.data)
    for v in bm.verts:
        if v.co.z<0: v.co.z*=0.15
    bm.to_mesh(k.data); bm.free()
    import math as _m
    for i in range(6):
        a=i*1.047+0.3; c=I_cashew(i); c.location=(0.28*_m.cos(a),0.28*_m.sin(a),0.12+0.2); c.rotation_euler=(0.6,0.2,a)
    for i in range(7):
        a=i*0.9; r_=I_raisin(i); r_.location=(0.18*_m.cos(a)+0.03,0.18*_m.sin(a),0.12+0.25)
    sf=I_saffron(); sf.location=(0,0,0.40)
DISHES={'tea':D_tea,'masala-chai':D_masala_chai,'dal-tadka':D_dal_tadka,'chana-masala':D_chana_masala,'plain-dosa':D_plain_dosa,
 'misal-pav':D_misal_pav,'pav-bhaji':D_pav_bhaji,'sev-tameta':D_sev_tameta,'alur-dom':D_alur_dom,'rava-kesari':D_rava_kesari}
def render_dish(name,res=(1400,1000)):
    clear(); DISHES[name]()
    frame(OUT+'dish/'+name+'.png',res,el=34,az=-100,lens=60,margin=1.04)
