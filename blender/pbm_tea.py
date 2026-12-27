
import bpy, math, random
from mathutils import Vector
import pbm_menu as N, pbm_site as P
R,H,RB,TH,PW=0.72,0.5,0.70,0.03,1.0
def ir(z): return N.inner_r(R,H,RB,TH,PW,z)
C_W=(0.30,0.40,0.44); C_DARK=(0.16,0.05,0.015); C_TEA=(0.52,0.28,0.12); C_FROTH=(0.80,0.62,0.42)
def setup():
    s=bpy.data.scenes['PBM_Menu']; bpy.context.window.scene=s; N.clear()
    s.render.engine='BLENDER_EEVEE'; s.eevee.taa_render_samples=32
    try: s.eevee.use_raytracing=True
    except Exception: pass
    s.render.film_transparent=False; s.render.resolution_x=1280; s.render.resolution_y=720
    s.render.image_settings.file_format='JPEG'; s.render.image_settings.color_mode='RGB'; s.render.image_settings.quality=90
    fl=bpy.data.meshes.new('TF'); fl.from_pydata([(-12,-12,0),(12,-12,0),(12,12,0),(-12,12,0)],[],[(0,1,2,3)]); N.put('T_floor',fl,bpy.data.materials['SITE_slate'])
    pan=N.lathe('T_pan',N.vessel_prof(R,H,RB,TH,PW,0.02),N.M('MN_steel'))
    h=N.box('T_handle',0.9,0.09,0.05,bpy.data.materials['SITE_wood'],0.3); h.location=(R+0.5,0,H-0.06); h.rotation_euler=(0,-0.12,0)
    br=N.box('T_bracket',0.25,0.07,0.04,N.M('MN_steel'),0.3); br.location=(R+0.08,0,H-0.05)
    liq=N.liquid('T',C_W,ir(0.2),0.2,0.06,0.05,0.12); liq.name='T_liq'
    fr=N.liquid('TF',C_FROTH,ir(0.3),0.3,0.6,0.5,0.8); fr.name='T_froth'
    rnd=random.Random(4)
    for i in range(22):
        b=N.sphere('T_bub_%02d'%i,0.03,P.pmat('T_bubm',(0.85,0.9,0.92),0.05,coat=1.0) if i==0 else bpy.data.materials['T_bubm'],1,1,1,12); b['p']=(rnd.random(),rnd.random()*6.28,0.1+0.85*rnd.random(),0.6+rnd.random())
    tl=N.I_tea(); tl.name='T_leaves'; tl.scale=(4.2,4.2,1.0)
    for i in range(2): s_=N.I_sugar(i); s_.name='T_sugar_%d'%i; s_['xy']=(0.18*(1 if i else -1),0.1*i-0.05)
    st=N.cyl('T_stream',0.045,0.045,1.0,N.M('MN_milk'),16)
    cup,cir=N.V('T_cup',0.3,0.4,0.2,0.025,1.0,'MN_cream'); cup.location=(-1.55,-0.35,0)
    cl=N.liquid('TC',C_TEA,cir(0.1),0.1,0.15,0.3,0.12); cl.name='T_cupliq'; cl.location.x=-1.55; cl.location.y=-0.35
    cup['ir']=[cir(z) for z in [0.03,0.1,0.2,0.3,0.36]]
    stp=N.cyl('T_pour',0.03,0.03,1.0,bpy.data.materials['MN_liq_TC'],12)
    cam=bpy.data.objects['MN_cam']; cam.data.lens=46; P.look(cam,(-0.35,0,0.2),-90,38,5.2)
def O(n): return bpy.data.objects[n]
def state(i):
    s=bpy.context.scene; t=i/24.0; seg,lerp,lc=P.seg,P.lerp,P.lc
    liq=O('T_liq'); m=bpy.data.materials['MN_liq_T']; fr=O('T_froth')
    # level and colour
    z=0.2; col=C_W
    if t>=1: col=P.lc(C_W,C_DARK,seg(t,1.15,1.85))
    if t>=2:
        col=P.lc(C_DARK,C_TEA,seg(t,2.05,2.5)); z=lerp(0.2,0.29,seg(t,2.05,2.4))
    rise=seg(t,2.5,2.9)*(1-seg(t,3.0,3.25))       # froth climbs towards the rim, then the flame goes down
    pour=seg(t,3.45,3.95)
    z=z+0.13*rise-0.2*pour
    liq.location.z=max(0.06,z); r=ir(liq.location.z)*0.99; liq.scale=(r,r,1); P.setcol(m,col)
    b=[n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'][0]; b.inputs['Roughness'].default_value=lerp(0.06,0.2,seg(t,2,2.5))
    liq.hide_render=pour>0.97
    fk=rise if t<3.3 else 0; fr.hide_render=fk<0.03
    fr.location.z=liq.location.z+0.006; fr.scale=(r*(0.4+0.6*fk),r*(0.4+0.6*fk),1)
    # bubbles: rolling boil in step 1, foam in step 3
    on1=0.35<=t<1.9; on3=2.4<=t<3.2
    for o in [x for x in s.objects if x.name.startswith('T_bub_')]:
        ph,ang,rr,sp=o['p']
        if not (on1 or on3): o.hide_render=True; continue
        k=((t*(3.0 if on1 else 1.6)*sp)+ph)%1.0; sz=math.sin(k*math.pi)*(seg(t,0.35,0.8) if on1 else 1)
        o.hide_render=sz<0.08; R_=ir(liq.location.z)*0.85
        o.location=(R_*rr*math.cos(ang),R_*rr*math.sin(ang),liq.location.z+0.01); o.scale=(sz,sz,sz*(0.7 if on1 else 0.5))
        o.active_material=bpy.data.materials['T_bubm']
    P.setcol(bpy.data.materials['T_bubm'],(0.85,0.9,0.92) if t<2 else (0.82,0.66,0.48))
    # leaves and sugar
    tl=O('T_leaves'); k=seg(t,1.0,1.15); tl.hide_render=not(1.0<=t<2.3)
    tl.location=(0.0,0.0,lerp(liq.location.z+0.8,liq.location.z+0.006,k*k)); g=0.35+0.65*seg(t,1.0,1.35); tl.scale=(g*ir(liq.location.z)/0.55,g*ir(liq.location.z)/0.55,0.35)
    for j in range(2):
        o=O('T_sugar_%d'%j); k=seg(t,1.05+0.05*j,1.2+0.05*j); x,y=o['xy']; o.hide_render=not(1.05<=t<1.55)
        o.location=(x,y,lerp(liq.location.z+1.0,liq.location.z+0.02,k*k)); d=max(0.05,1-seg(t,1.25,1.55)); o.scale=(d,d,d)
    st=O('T_stream'); st.hide_render=not(2.05<=t<2.42)
    if not st.hide_render: L=1.6-liq.location.z; th=1-seg(t,2.32,2.42); st.scale=(th,th,L); st.location=(-0.1,0.05,liq.location.z+L/2)
    # pour into the cup
    cl=O('T_cupliq'); cup=O('T_cup'); show=seg(t,3.3,3.45); cup.hide_render=show<0.01; cl.hide_render=pour<0.02
    cup.location.z=lerp(-0.6,0,show) if show<1 else 0
    cz=lerp(0.04,0.34,pour); cl.location.z=cz; rr_=lerp(0.18,0.27,pour); cl.scale=(rr_,rr_,1)
    pp=O('T_pour'); pp.hide_render=not(3.45<=t<3.93)
    if not pp.hide_render:
        a=Vector((-0.62,-0.05,0.58)); b_=Vector((-1.55,-0.35,cz)); d=a-b_; pp.location=(a+b_)/2; pp.scale=(1,1,d.length)
        pp.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    pan=O('T_pan'); tip=seg(t,3.38,3.48)*(1-seg(t,3.92,4.0)); 
    for n in ['T_pan','T_handle','T_bracket','T_liq','T_froth']:
        o=O(n); o.rotation_euler.y=(o.get('ry',0) if 'ry' in o else (-0.12 if n=='T_handle' else 0))
    # keep it simple: the pan stays level and the stream shows the pour
def render(i0,i1,d):
    for i in range(i0,i1+1):
        state(i); bpy.context.scene.render.filepath=d+'f_%03d.jpg'%i; bpy.ops.render.render(write_still=True,scene='PBM_Menu')
