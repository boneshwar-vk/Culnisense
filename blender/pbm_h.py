
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix, noise as mn

R=1.0; H=0.56; TH=0.05
Ri=R-TH; Hi=H-TH
GZ=0.40          # gravy base level
ZE=GZ+0.034      # gravy level at the wall

def inner_z(r):
    x=min(r/Ri,1.0)
    return H-Hi*math.sqrt(max(0.0,1-x*x))
def wall_r(z):
    t=(H-z)/Hi
    return Ri*math.sqrt(max(0.0,1-t*t))
RG=wall_r(ZE)*0.997

def smooth(a,b,x):
    t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)

def gravy_h(x,y,cubes,rg=RG):
    r=math.hypot(x,y)
    edge=1-smooth(0.80*rg,rg,r)
    und=(0.011*mn.noise((x*2.3+5,y*2.3,1.7))+0.005*mn.noise((x*7.1,y*7.1+9,3.3))+0.002*mn.noise((x*19,y*19,6.1)))*edge
    ring=0.0
    for (cx,cy,cr) in cubes:
        d=math.hypot(x-cx,y-cy)
        ring+=0.020*math.exp(-((d-cr-0.015)/0.04)**2)
    men=0.034*math.exp(-(rg-r)/0.045)
    return GZ+und+ring*edge+men

def mesh_obj(name,verts,faces,sc,col=None,smooth_shade=True):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new(name,me); (col or sc.collection).objects.link(ob)
    if smooth_shade:
        for p in me.polygons: p.use_smooth=True
    return ob

def tube(pts,radii,n=14,flat=1.0,up=(0,1,0)):
    pts=[Vector(p) for p in pts]; V=[];F=[]
    m=len(pts)
    for i,p in enumerate(pts):
        if i==0: t=pts[1]-pts[0]
        elif i==m-1: t=pts[-1]-pts[-2]
        else: t=pts[i+1]-pts[i-1]
        t.normalize()
        u=Vector(up)
        b=t.cross(u)
        if b.length<1e-6: u=Vector((1,0,0)); b=t.cross(u)
        b.normalize(); nn=b.cross(t).normalize() if False else b.cross(t); nn.normalize()
        r=radii[i] if hasattr(radii,'__len__') else radii
        for k in range(n):
            a=2*math.pi*k/n
            V.append(p+b*(math.cos(a)*r)+nn*(math.sin(a)*r*flat))
    for i in range(m-1):
        for k in range(n):
            a=i*n+k; b2=i*n+(k+1)%n
            F.append((a,b2,b2+n,a+n))
    V.append(pts[0]); V.append(pts[-1]); c0=len(V)-2; c1=len(V)-1
    for k in range(n):
        F.append((c0,(k+1)%n,k)); 
        F.append((c1,(m-1)*n+k,(m-1)*n+(k+1)%n))
    return V,F

def newmat(name):
    m=bpy.data.materials.get(name)
    if m: bpy.data.materials.remove(m)
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    nt=m.node_tree; nt.nodes.clear(); return m,nt
def N(nt,t,loc=(0,0),**kw):
    n=nt.nodes.new(t); n.location=loc
    for k,v in kw.items(): setattr(n,k,v)
    return n
def L(nt,a,ao,b,bi):
    nt.links.new(a.outputs[ao] if not isinstance(ao,int) else a.outputs[ao], b.inputs[bi] if not isinstance(bi,int) else b.inputs[bi])
def val(n,name,v):
    n.inputs[name].default_value=v
def ramp(nt,stops,loc=(0,0)):
    r=N(nt,'ShaderNodeValToRGB',loc)
    e=r.color_ramp.elements
    while len(e)>2: e.remove(e[-1])
    e[0].position,e[0].color=stops[0]
    e[1].position,e[1].color=stops[1]
    for p,c in stops[2:]:
        x=e.new(p); x.color=c
    return r
def mix(nt,loc=(0,0)):
    return N(nt,'ShaderNodeMix',loc,data_type='RGBA')
