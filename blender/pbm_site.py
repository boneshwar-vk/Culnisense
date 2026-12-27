
import bpy, math, random, bmesh
from mathutils import Vector
import pbm_h
SC='PBM_Site'
def sc(): return bpy.data.scenes[SC]
def O(n): return bpy.data.objects.get(n)
def OA(p): return sorted([o for o in sc().objects if o.name.startswith(p)],key=lambda o:o.name)
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def seg(t,a,b): return ease((t-a)/(b-a)) if b>a else float(t>=a)
def lerp(a,b,k): return a+(b-a)*k
def lc(a,b,k): return tuple(lerp(a[i],b[i],k) for i in range(len(a)))
def pmat(name,col,rough=0.5,sss=0.0,coat=0.0,metal=0.0,spec=0.5):
    m=bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    b.inputs['Subsurface Weight'].default_value=sss
    b.inputs['Specular IOR Level'].default_value=spec
    if sss: b.inputs['Subsurface Radius'].default_value=(0.3,0.12,0.06); b.inputs['Subsurface Scale'].default_value=0.05
    return m
def setcol(m,c):
    [n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0].inputs['Base Color'].default_value=(*c,1)
def put(name,me,mat):
    o=bpy.data.objects.new(name,me); sc().collection.objects.link(o); o.data.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    return o
def bm2me(bm,name):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def sphere(name,r,mat,sx=1,sy=1,sz=1,seg_=20,noise=0.0,seed=0):
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg_,v_segments=seg_//2,radius=r)
    rnd=random.Random(seed)
    for v in bm.verts:
        n=1+noise*(rnd.random()-0.5); v.co.x*=sx*n; v.co.y*=sy*n; v.co.z*=sz*n
    return put(name,bm2me(bm,name),mat)
def arc(name,R,r,ang,mat,segs=24,flat=1.0):
    # torus segment (onion slice / cashew)
    bm=bmesh.new(); rings=[]
    for i in range(segs+1):
        a=-ang/2+ang*i/segs; ring=[]
        for j in range(10):
            b=2*math.pi*j/10; rr=R+r*math.cos(b)
            ring.append(bm.verts.new((rr*math.cos(a),rr*math.sin(a),r*math.sin(b)*flat)))
        rings.append(ring)
    for i in range(segs):
        for j in range(10):
            bm.faces.new((rings[i][j],rings[i][(j+1)%10],rings[i+1][(j+1)%10],rings[i+1][j]))
    for ring in (rings[0],rings[-1]):
        c=bm.verts.new(sum((v.co for v in ring),Vector())/len(ring))
        for j in range(10): 
            try: bm.faces.new((ring[j],ring[(j+1)%10],c))
            except: pass
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    return put(name,bm2me(bm,name),mat)
def cyl(name,r1,r2,d,mat,segs=24):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=segs,radius1=r1,radius2=r2,depth=d)
    return put(name,bm2me(bm,name),mat)
def disc(name,mat,N=96,R=26):
    me=bpy.data.meshes.new(name); v=[(0,0,0)]; f=[]
    for r in range(1,R+1):
        for s in range(N):
            a=2*math.pi*s/N; rr=r/R; z=0.004*(1-rr*rr)
            v.append((rr*math.cos(a),rr*math.sin(a),z))
    for s in range(N): f.append((0,1+s,1+(s+1)%N))
    for r in range(1,R):
        for s in range(N):
            a=1+(r-1)*N+s; b=1+(r-1)*N+(s+1)%N; c=1+r*N+s; d=1+r*N+(s+1)%N; f.append((a,c,d,b))
    me.from_pydata(v,[],f); me.update(); return put(name,me,mat)
def flecks(name,n,mat,rad,seed,size=0.012):
    rnd=random.Random(seed); bm=bmesh.new()
    for i in range(n):
        a=rnd.random()*6.283; r=math.sqrt(rnd.random())*rad; s=size*(0.6+0.8*rnd.random())
        bmesh.ops.create_icosphere(bm,subdivisions=1,radius=s,matrix=__import__('mathutils').Matrix.Translation((r*math.cos(a),r*math.sin(a),0)))
    o=put(name,bm2me(bm,name),mat); o.scale=(1,1,0.35); return o
def look(cam,target,az,el,d):
    t=Vector(target); a=math.radians(az); e=math.radians(el)
    cam.location=t+Vector((d*math.cos(e)*math.cos(a),d*math.cos(e)*math.sin(a),d*math.sin(e)))
    cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()

def setup():
    if SC in bpy.data.scenes: bpy.data.scenes.remove(bpy.data.scenes[SC])
    bpy.context.window.scene=bpy.data.scenes['PBM_Photoreal']
    bpy.ops.scene.new(type='FULL_COPY'); s=bpy.context.window.scene; s.name=SC
    for o in list(s.objects):
        if o.name.startswith(('KD_table','KD_steam','KD_simmer')): o.hide_render=True; o.hide_viewport=True
    # names without suffix for convenience
    for o in s.objects:
        if '.' in o.name and o.name.startswith('KD_'): o['base']=o.name.split('.')[0]
        else: o['base']=o.name
    s.render.film_transparent=False
    floor=bpy.data.meshes.new('SITE_floor'); floor.from_pydata([(-12,-12,0),(12,-12,0),(12,12,0),(-12,12,0)],[],[(0,1,2,3)])
    put('SITE_floor',floor,pmat('SITE_slate',(0.016,0.012,0.010),0.6,spec=0.25))
    rnd=random.Random(3)
    onion=pmat('SITE_onion',(0.92,0.82,0.86),0.35,sss=0.3)
    for i in range(20):
        o=arc('SITE_onion_%02d'%i,0.07+0.03*rnd.random(),0.012,math.radians(70+60*rnd.random()),onion,flat=0.6)
        a=rnd.random()*6.283; r=0.12+0.5*math.sqrt(rnd.random())
        o['rest']=(r*math.cos(a),r*math.sin(a),pbm_h.inner_z(r)+0.015); o['rz']=rnd.random()*6.283; o['d']=rnd.random()
    cashew=pmat('SITE_cashew',(0.86,0.70,0.46),0.5,sss=0.2)
    for i in range(10):
        o=arc('SITE_cashew_%02d'%i,0.045,0.024,math.radians(200),cashew,flat=0.85)
        a=rnd.random()*6.283; r=0.1+0.45*math.sqrt(rnd.random())
        o['rest']=(r*math.cos(a),r*math.sin(a),pbm_h.inner_z(r)+0.03); o['rz']=rnd.random()*6.283; o['d']=rnd.random()
    tom=pmat('SITE_tomato',(0.62,0.04,0.02),0.22,sss=0.25,coat=0.4)
    for i in range(14):
        o=sphere('SITE_tom_%02d'%i,0.075,tom,1,0.8,0.7,16,0.35,i)
        a=rnd.random()*6.283; r=0.1+0.5*math.sqrt(rnd.random())
        o['rest']=(r*math.cos(a),r*math.sin(a),pbm_h.inner_z(r)+0.05); o['rz']=rnd.random()*6.283; o['d']=rnd.random()
    gg=sphere('SITE_gg',0.06,pmat('SITE_gg',(0.80,0.66,0.38),0.6,sss=0.2),1.3,1.0,0.5,16,0.3,9)
    liq=pmat('SITE_liquid',(1.0,0.78,0.3),0.22,sss=0.15,coat=0.5)
    nt=liq.node_tree; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
    tc=nt.nodes.new('ShaderNodeTexCoord'); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=6; nz.inputs['Detail'].default_value=6
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=0.25
    nt.links.new(tc.outputs['Object'],nz.inputs['Vector']); nt.links.new(nz.outputs['Fac'],bp.inputs['Height']); nt.links.new(bp.outputs['Normal'],b.inputs['Normal'])
    disc('SITE_liquid',liq)
    ring=pmat('SITE_sheen',(0.85,0.38,0.03),0.08,coat=1.0)
    bm=bmesh.new(); bmesh.ops.create_circle(bm,cap_ends=False,segments=96,radius=1.0)
    inner=bmesh.ops.create_circle(bm,cap_ends=False,segments=96,radius=0.9)
    me=bpy.data.meshes.new('SITE_sheen'); 
    vs=[];fs=[];N=96
    for k,rad in enumerate((0.955,1.0)):
        for i in range(N): a=2*math.pi*i/N; vs.append((rad*math.cos(a),rad*math.sin(a),0.002*k))
    for i in range(N): j=(i+1)%N; fs.append((i,j,N+j,N+i))
    bm.free(); me.from_pydata(vs,[],fs); me.update(); put('SITE_sheen',me,ring)
    flecks('SITE_chilli',260,pmat('SITE_chillid',(0.55,0.02,0.01),0.7),0.8,5,0.010)
    flecks('SITE_garam',200,pmat('SITE_garamd',(0.22,0.10,0.04),0.7),0.8,6,0.009)
    wood=pmat('SITE_wood',(0.42,0.24,0.11),0.55)
    piv=bpy.data.objects.new('SITE_spoon',None); sc().collection.objects.link(piv)
    sh=cyl('SITE_spoon_shaft',0.03,0.026,1.6,wood); sh.parent=piv; sh.location=(0,0,0.86)
    pad=sphere('SITE_spoon_pad',0.13,wood,1.0,1.3,0.32,24); pad.parent=piv
    bub=pmat('SITE_bub',(0.75,0.22,0.06),0.15,coat=0.8)
    rb=random.Random(8)
    for i in range(18):
        o=sphere('SITE_bub_%02d'%i,0.04,bub,1,1,1,12); o['p']=(rb.random(),rb.random()*6.283,0.1+0.75*rb.random(),0.6+rb.random())
    # asset-only objects
    sphere('ASSET_tomato',0.3,pmat('ASSET_tomato',(0.62,0.03,0.015),0.2,sss=0.2,coat=0.5),1,1,0.86,40,0.04,1)
    cal=pmat('ASSET_calyx',(0.12,0.28,0.06),0.5)
    for k in range(5):
        l=sphere('ASSET_calyx_%d'%k,0.1,cal,1.0,0.25,0.06,12); l.parent=O('ASSET_tomato'); a=k*1.2566
        l.location=(0.08*math.cos(a),0.08*math.sin(a),0.255); l.rotation_euler=(0,0,a)
    c=cyl('ASSET_stem',0.018,0.012,0.08,cal,10); c.parent=O('ASSET_tomato'); c.location=(0,0,0.29)
    dch=pmat('ASSET_redchilli',(0.42,0.015,0.01),0.35,coat=0.4)
    bm=bmesh.new()
    pts=[]
    for i in range(30):
        u=i/29; a=u*1.0; pts.append(((math.sin(a)*0.9)*0.5,0,u*0.9))
    rings=[]
    for i,p in enumerate(pts):
        u=i/29; r=0.06*(1-u**1.6)+0.004; ring=[]
        for j in range(12):
            b=2*math.pi*j/12; ring.append(bm.verts.new((p[0]+r*math.cos(b),r*math.sin(b),p[2])))
        rings.append(ring)
    for i in range(29):
        for j in range(12): bm.faces.new((rings[i][j],rings[i][(j+1)%12],rings[i+1][(j+1)%12],rings[i+1][j]))
    put('ASSET_redchilli',bm2me(bm,'ASSET_redchilli'),dch)
    for o in sc().objects:
        if o.name.startswith('ASSET_') and o.parent is None: o.location=(40,0,0)
    cam=bpy.data.cameras.new('SITE_cam'); co=bpy.data.objects.new('SITE_cam',cam); sc().collection.objects.link(co); s.camera=co
    return s.name

def seq_setup():
    s=sc(); s.render.engine='BLENDER_EEVEE'; s.eevee.taa_render_samples=32
    try: s.eevee.use_raytracing=True
    except: pass
    s.render.film_transparent=False; s.render.resolution_x=1280; s.render.resolution_y=720
    s.render.image_settings.media_type='IMAGE'; s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=90
    co=O('SITE_cam'); co.data.lens=50; look(co,(0,0,0.18),-90,40,4.6)
    O('SITE_floor').hide_render=False
    for o in s.objects:
        if o.name.startswith('ASSET_'): o.hide_render=True
    for o in OA('KD_leaf')+[x for x in s.objects if x.get('base') in ('KD_methi','KD_chili','KD_gravy','KD_pool')]: o.hide_render=True
    sw=[x for x in s.objects if x.get('base')=='KD_swirl'][0]
    for m in list(sw.modifiers):
        if m.type=='BUILD': sw.modifiers.remove(m)
    bm=sw.modifiers.new('B','BUILD'); bm.frame_start=108; bm.frame_duration=10

C_BUT=(0.95,0.60,0.10); C_MUSH=(0.45,0.025,0.008); C_PUREE=(0.70,0.12,0.015); C_GRAVY=(0.58,0.075,0.01)
def state(i):
    s=sc(); s.frame_set(i); t=i/24.0
    base=lambda b:[x for x in s.objects if x.get('base')==b][0]
    liq=O('SITE_liquid'); m=bpy.data.materials['SITE_liquid']
    # liquid
    if t<0.15: liq.hide_render=True; z=0.055
    else:
        liq.hide_render=False
        if t<1.0: z=0.056; r=lerp(0.05,0.36,seg(t,0.15,0.4)); col=C_BUT
        elif t<2.0: k=seg(t,1.3,1.95); z=lerp(0.056,0.15,k); r=lerp(0.36,pbm_h.wall_r(0.15)*0.99,seg(t,1.3,1.6)); col=lc(C_BUT,C_MUSH,seg(t,1.25,1.7))
        elif t<3.0: k=seg(t,2.0,2.5); z=lerp(0.15,0.24,k); r=pbm_h.wall_r(z)*0.99; col=lc(C_MUSH,C_PUREE,k)
        else: k=seg(t,3.2,3.85); z=lerp(0.24,0.415,k); r=pbm_h.wall_r(z)*0.99; col=lc(C_PUREE,C_GRAVY,k)
        liq.location=(0,0,z); liq.scale=(r,r,1); setcol(m,col)
        spin=(t-2.0)*4.0 if 2.0<=t<3.0 else (0 if t<2 else 4.0+(t-3.0)*0.3)
        liq.rotation_euler=(0,0,spin)
    surf=z
    # butter pats
    bt=base('KD_butter')
    if bt.get('rest') is None: bt['rest']=tuple(bt.location); bt['rs']=tuple(bt.scale)
    rest=Vector(bt['rest']); rs=Vector(bt['rs'])
    def drop(t0,zl):
        fall=seg(t,t0,t0+0.15); melt=seg(t,t0+0.15,t0+0.38)
        bt.location=(0,0,lerp(zl+1.3,zl+0.03,fall*fall)); bt.scale=(rs.x*lerp(1,1.8,melt),rs.y*lerp(1,1.8,melt),rs.z*max(0.03,1-melt)); bt.hide_render=melt>0.97
    if t<0.0001: bt.hide_render=True
    elif t<0.4: drop(0.0,0.05)
    elif 3.0<=t<3.4: drop(3.0,0.24)
    elif t>=4.85:
        k=seg(t,4.85,4.98); bt.hide_render=False; bt.location=(rest.x,rest.y,lerp(rest.z+0.8,rest.z,k*k)); bt.scale=rs
    else: bt.hide_render=True
    # onion, cashew: fall then fry; vanish when blended
    ocol=lc((0.92,0.82,0.86),(0.80,0.52,0.20),seg(t,0.5,1.0)); setcol(bpy.data.materials['SITE_onion'],ocol)
    setcol(bpy.data.materials['SITE_cashew'],lc((0.86,0.70,0.46),(0.78,0.50,0.24),seg(t,0.6,1.0)))
    def fall(o,t0,dur=0.12,shrink=None):
        rp=Vector(o['rest']); k=(t-t0-o['d']*0.12)/dur
        if k<=0: o.hide_render=True; return
        kk=min(1,k); o.hide_render=False
        o.location=(rp.x,rp.y,lerp(rp.z+1.2,rp.z,kk*kk)); o.rotation_euler=((1-kk)*2.0,(1-kk)*1.3,o['rz']+(1-kk)*3)
        if t>=2.0: 
            b=seg(t,2.0+o['d']*0.15,2.25+o['d']*0.15); sc_=max(0.0,1-b); o.scale=(sc_,sc_,sc_); o.hide_render=sc_<0.02
            a=math.atan2(rp.y,rp.x)+b*3; rr=math.hypot(rp.x,rp.y)*(1-0.6*b); o.location=(rr*math.cos(a),rr*math.sin(a),rp.z)
        else: o.scale=(1,1,1)
    for o in OA('SITE_onion_'): fall(o,0.3)
    for o in OA('SITE_cashew_'): fall(o,0.45)
    for o in OA('SITE_tom_'):
        fall(o,1.1)
        if 1.0<=t<2.0 and not o.hide_render:
            k=seg(t,1.4,1.95); o.scale=(1+0.3*k,1+0.3*k,max(0.2,1-0.75*k))
    gg=O('SITE_gg')
    if 1.05<=t<1.6:
        gg.hide_render=False; k=seg(t,1.05,1.17); d=seg(t,1.3,1.6)
        gg.location=(0.12,0.05,lerp(1.3,0.09,k*k)); s_=max(0.01,1-d); gg.scale=(1+d,1+d,s_)
    else: gg.hide_render=True
    # sheen ring of butter at edge in step 4+
    sh=O('SITE_sheen'); k=seg(t,3.35,3.9); sh.hide_render=k<0.02
    R=pbm_h.wall_r(surf)*0.99; sh.location=(0,0,surf+0.003); sh.scale=(R,R,1)
    # dusts
    ch=O('SITE_chilli'); ch.hide_render=not(3.25<=t<3.75); 
    if not ch.hide_render: k=seg(t,3.25,3.38); ch.location=(0,0,surf+0.006+(1-k)*0.6); f=0.45+0.5*k; ch.scale=(f,f,0.35)
    ga=O('SITE_garam'); ga.hide_render=not(4.4<=t<4.8)
    if not ga.hide_render: k=seg(t,4.4,4.5); ga.location=(0,0,0.421+(1-k)*0.6); f=0.45+0.5*k; ga.scale=(f,f,0.35)
    # paneer
    for j,c in enumerate(OA('KD_cube_')):
        if c.get('rest') is None: c['rest']=tuple(c.location); c['rr']=tuple(c.rotation_euler)
        rp=Vector(c['rest']); t0=4.0+0.03*j; k=(t-t0)/0.16
        if k<=0: c.hide_render=True; continue
        c.hide_render=False; kk=min(1,k); zz=lerp(rp.z+1.2,rp.z,kk*kk)
        if k>1: zz=rp.z+0.025*max(0,1-(k-1)*3)*math.sin((k-1)*18)
        c.location=(rp.x,rp.y,zz); c.rotation_euler=(c['rr'][0]+(1-kk)*1.2,c['rr'][1]+(1-kk)*0.8,c['rr'][2]+(1-kk)*2)
    base('KD_swirl').hide_render=t<4.5
    # spoon
    piv=O('SITE_spoon'); win=[(0.55,0.97),(1.4,1.95),(3.4,3.95),(4.5,4.82)]
    on=None
    for a,b in win:
        if a<=t<b: on=(a,b)
    kids=list(piv.children)
    if on:
        a,b=on; ap=seg(t,a,a+0.08)*(1-seg(t,b-0.08,b)); ang=(t-a)*9.0; rad=0.4*ap
        piv.location=(rad*math.cos(ang),rad*math.sin(ang),surf+0.03+(1-ap)*1.2)
        piv.rotation_euler=(math.radians(16)*math.sin(ang),-math.radians(16)*math.cos(ang),ang)
        for k_ in kids: k_.hide_render=False
    else:
        for k_ in kids: k_.hide_render=True
    # bubbles
    for o in OA('SITE_bub_'):
        ph,ang,rr,sp=o['p']; on=(1.5<=t<2.0) or (3.45<=t<4.0)
        if not on: o.hide_render=True; continue
        k=((t*2.5*sp)+ph)%1.0; s_=math.sin(k*math.pi); o.hide_render=s_<0.08
        R=pbm_h.wall_r(surf)*0.8; o.location=(R*rr*math.cos(ang),R*rr*math.sin(ang),surf+0.008); o.scale=(s_,s_,s_*0.6)
        setcol(bpy.data.materials['SITE_bub'],lc(C_MUSH,C_GRAVY,float(t>3)))
def render_seq(i0,i1,d):
    s=sc()
    for i in range(i0,i1+1):
        state(i); s.render.filepath=d+'f_%03d.jpg'%i; bpy.ops.render.render(write_still=True,scene=SC)
