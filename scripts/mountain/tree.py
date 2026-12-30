import bpy,numpy as np,math,sys
from mathutils import Vector
from path import SUN
sys.argv=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
var=int(sys.argv[0]);TW,TH=int(sys.argv[1]),int(sys.argv[2]);views=[int(v) for v in sys.argv[3].split(',')];spp=int(sys.argv[4])
rng=np.random.default_rng(100+var)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=spp;S.cycles.use_denoising=False;S.cycles.max_bounces=4;S.cycles.diffuse_bounces=3;S.render.film_transparent=True;S.render.threads_mode='FIXED';S.render.threads=2
def mat(n,col,rough=.8,sss=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough
    return m
need=mat('needle',(.028,.046,.026));bark=mat('bark',(.10,.075,.055));snow=mat('snow',(.9,.92,.95))
def mesh(name,V,F,m,smooth=False):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(v) for v in V] if not isinstance(V,np.ndarray) else V.tolist(),[],F.tolist() if isinstance(F,np.ndarray) else F);me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
Ht=1.0  # unit tall
form=[(.165,.85,.50),(.130,1.0,.32),(.190,.8,.55),(.150,.9,.85)][var]  # radius, taper, snow
R0,tp,sn=form
# trunk
nz=30;V=[];F=[]
for i in range(nz+1):
    t=i/nz;r=.011*(1-t)**.9+.0008
    for k in range(8): a=k*math.pi/4;V.append((r*math.cos(a),r*math.sin(a),t*.99))
for i in range(nz):
    for k in range(8): F.append((i*8+k,i*8+(k+1)%8,i*8+8+(k+1)%8,i*8+8+k))
mesh('trunk',V,F,bark)
NV=[];NF=[];SV=[];SF=[];nb=0;sb=0
def needles(p0,p1,n,ln,up):
    """needles around a twig, as thin triangles"""
    global nb
    t=rng.random(n)[:,None];c=p0*(1-t)+p1*t;d=p1-p0;d/=np.linalg.norm(d)+1e-9
    v=rng.normal(size=(n,3));v-=(v@d)[:,None]*d;v/=np.linalg.norm(v,axis=1)[:,None]+1e-9
    v[:,2]*=.6;dirs=v*.8+d*.75;w=np.cross(dirs,rng.normal(size=(n,3)));w/=np.linalg.norm(w,axis=1)[:,None]+1e-9
    l=ln*(.7+.6*rng.random(n))[:,None]
    a=c-w*l*.075;b=c+w*l*.075;e=c+dirs*l
    NV.append(np.stack([a,b,e],1).reshape(-1,3));NF.append(np.arange(n*3).reshape(-1,3)+nb);nb+=n*3
def blob(p0,p1,wd,th):
    """a pillow of snow lying along a bough"""
    global sb
    nu,nv=7,8;d=p1-p0;L=np.linalg.norm(d);d=d/L;side=np.cross(d,[0,0,1]);side/=np.linalg.norm(side)+1e-9;upv=np.array([0,0,1.])
    ph=rng.random(4)*6.28;V=[]
    for i in range(nu+1):
        t=i/nu;pr=math.sin(math.pi*min(max(t,.02),.98))**.55
        c=p0+d*L*t
        for k in range(nv):
            a=k/nv*2*math.pi;n=1+.28*math.sin(3*t*6.28+ph[0]+a*2)+.18*math.sin(a*3+ph[1]+t*9)
            V.append(c+side*math.cos(a)*wd*pr*n+upv*((math.sin(a)*th if math.sin(a)>0 else math.sin(a)*th*.25)*pr*n+th*.15))
    F=[(sb+i*nv+k,sb+i*nv+(k+1)%nv,sb+(i+1)*nv+(k+1)%nv,sb+(i+1)*nv+k) for i in range(nu) for k in range(nv)]
    SV.extend(V);SF.extend(F);sb+=len(V)
z=.045+.02*rng.random()
while z<.992:
    t=(z-.04)/.95;prof=max(1-t,.004)**tp*(1-.35*math.exp(-t*14))
    nbr=int(6+rng.random()*3) if t<.9 else 3
    a0=rng.random()*6.28
    for b in range(nbr):
        if rng.random()<.06:continue
        a=a0+b/nbr*6.283+rng.normal()*.18;ln=R0*prof*(.55+.62*rng.random())+.008*min(1,(1-t)*7)+.0015
        droop=-.72+.95*t+rng.normal()*.12;zz=z+rng.normal()*.006
        dr=np.array([math.cos(a),math.sin(a),0.]);sd=np.array([-math.sin(a),math.cos(a),0.])
        nl=.0125*(.35+.65*min(1,(1-t)*6))
        def pt(u): return dr*ln*u+np.array([0,0,zz+ln*(droop*u+.30*u*u)])
        prev=pt(0);n=6
        for i in range(1,n+1):
            c=pt(i/n);needles(prev,c,int(30+40*(ln/R0)),nl,0)
            if i>1:
                m=.55*ln*(1-(i-1)/n)**.8+.004
                for sgn in (-1,1):
                    tip=c+sd*sgn*m*(.8+.4*rng.random())+dr*m*.75+np.array([0,0,-.12*m+rng.normal()*.002])
                    needles(c,tip,int(16+700*m),nl,0)
                    if rng.random()<sn*.8 and m>.008: blob(c*.8+tip*.2,tip,.0052+.05*m,.0035+.03*m)
            prev=c
        if rng.random()<sn+.1: blob(pt(.25),pt(1.02),.006+.075*ln,.004+.042*ln)
    z+=(.017*(1-t)+.010)*(.8+.4*rng.random())
blob(np.array([0,0,.965]),np.array([.001,0,1.0]),.004,.004)
mesh('needles',np.concatenate(NV),np.concatenate(NF),need);mesh('snow',np.array(SV),np.array(SF),snow,True)
print('needles',nb//3,'snow',len(SF))
g=mesh('ground',[(-30,-30,0),(30,-30,0),(30,30,0),(-30,30,0)],[(0,1,2,3)],snow);g.visible_camera=False
# lights: one render with only the sun, one with only the sky
su=bpy.data.lights.new('sun','SUN');su.energy=math.pi;su.angle=.012;so=bpy.data.objects.new('sun',su);S.collection.objects.link(so)
A,E=math.radians(SUN[0]),math.radians(SUN[1]);sd=Vector((math.sin(A)*math.cos(E),math.cos(A)*math.cos(E),math.sin(E)))
so.rotation_euler=sd.to_track_quat('Z','Y').to_euler()
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background'];bg.inputs[0].default_value=(1,1,1,1)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
S.render.resolution_x,S.render.resolution_y=TW,TH;cam.ortho_scale=1.04;cam.sensor_fit='VERTICAL'
S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='32';S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='Raw'
for v in views:
    a=v/8*2*math.pi  # where the camera is, clockwise from grid north
    el=math.radians(7);d=Vector((math.sin(a)*math.cos(el),math.cos(a)*math.cos(el),math.sin(el)))
    co.location=Vector((0,0,.5))+d*5;co.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    for nm,se,be in (('sun',math.pi,0),('sky',0,1)):
        su.energy=se;bg.inputs[1].default_value=be;S.render.filepath=f'tree/{var}_{v}_{nm}.exr';bpy.ops.render.render(write_still=True)
