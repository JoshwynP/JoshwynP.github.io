import numpy as np,json,gzip,os
from PIL import Image
from scipy.ndimage import gaussian_filter as G,zoom,distance_transform_edt as edt,map_coordinates
from path import *
os.makedirs('out',exist_ok=True)
rng=np.random.default_rng(5)
def enc(n): # finer steps for gentle slopes
    return (.5+.5*np.sign(n)*np.sqrt(np.abs(n)))
def save(a,name,q,v=None):
    """a 0..1; places no camera can see are smoothed away so they cost nothing"""
    if v is not None:
        k=a.shape[0]//v.shape[0];m=np.repeat(np.repeat(v>0,k,0),k,1)
        idx=edt(~m,return_distances=False,return_indices=True);a=np.where(m,a,G(a[idx[0],idx[1]],6))
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1'));p=f'out/{name}.webp';im.save(p,quality=q,method=6);return os.path.getsize(p)//1024
def norm(A,c): gz,gx=np.gradient(A,c);l=1/np.sqrt(gx*gx+gz*gz+1);return -gx*l,-gz*l
def cc(A): return (A[:-1,:-1]+A[1:,:-1]+A[:-1,1:]+A[1:,1:])*.25
def noise(n,cell,seed):
    r=np.random.default_rng(seed);o=0;t=0
    for k in range(4):
        c=cell/2**k;m=int(n/c)+4;g=r.standard_normal((m,m)).astype('f4');i=np.arange(n)/c+1
        o=o+map_coordinates(g,np.meshgrid(i,i,indexing='ij'),order=1)*.55**k;t+=.55**k
    return o/t
from bake_h import hh as hgt
import numba as nb
HM=np.load('HM.npy');HO=np.load('HO.npy')
@nb.njit(parallel=True,fastmath=True)
def ts(H,HM,HO,t,tr,sun):
    o=np.zeros(len(t),nb.float32)
    for i in nb.prange(len(t)):
        x,y,z,h=t[i,0],t[i,1]+t[i,3]*.62,t[i,2],t[i,3];m=1.;s=5.
        while s<11000:
            q=y+sun[1]*s
            if q>3480:break
            X=x+sun[0]*s;Z=z+sun[2]*s;g=hgt(H,HM,HO,X,Z);dx=X-2600.
            if s<90 and abs(dx)<4090 and abs(Z)<4090:g+=tr[int((Z+4096)*.5),int((dx+4096)*.5)]*.8
            v=(q-g)/(s*.05+2.)+.5
            if v<m:
                m=v
                if m<=0:break
            s+=max(2.,s*.03)
        o[i]=max(0.,m)
    return o
def treesun(t):
    tr=np.zeros_like(H);a=np.load('trees.npy');j=((a[:,2]+4096)/2).astype(int).clip(0,4095);i=((a[:,0]-2600+4096)/2).astype(int).clip(0,4095);tr[j,i]=a[:,3]
    return ts(H,HM,HO,t[:,:4].astype('f4'),tr,sunv().astype('f4'))
V={k:np.load(f'V{k}.npy') for k in 'NMO'};H=np.load('H2.npy')
def forest(A,c,seed):
    gz,gx=np.gradient(A,c);s=np.hypot(gx,gz);n=noise(A.shape[0],320/c,seed)
    return np.clip((2060+n*170-A)/160,0,1)*np.clip((1.05-s)/.3,0,1)*np.clip(.75+n*.8,0,1)*np.clip((s-.04)/.08,.25,1)
lw=np.load('lw2.npy');dens=np.load('dens.npy');fN=forest(H,2.,1);fN=np.where(lw>.5,np.clip(dens*1.6,0,1),fN*.8)
D=np.load('D2.npy')
clear=18+46*np.clip(noise(4096,55,9),0,1.3)+18*np.clip(noise(4096,14,10),-.6,1)   # the run through the woods, with an uneven edge
fN*=np.clip((D-clear)/14,0,1)
nx,nz=norm(H,2.)
sz={}
sz['N_nx']=save(enc(nx),'N_nx',84,V['N']);sz['N_nz']=save(enc(nz),'N_nz',84,V['N'])
sz['N_sun']=save(np.load('sunN.npy'),'N_sun',62,V['N']);sz['N_sky']=save(np.load('skyN.npy')**2,'N_sky',80,V['N']);sz['N_for']=save(zoom(fN,.5,order=0),'N_for',50,V['N'])
for k,h in (('M',16384.),('O',57344.)):
    A=np.load(f'H{k}.npy');c=2*h/2048;B=cc(A);x,z=norm(B,c)
    sz[k+'_nx']=save(enc(x),k+'_nx',82,V[k]);sz[k+'_nz']=save(enc(z),k+'_nz',82,V[k]);sz[k+'_sun']=save(np.load(f'sun{k}.npy'),k+'_sun',65,V[k])
    sz[k+'_sky']=save(np.load(f'sky{k}.npy')**2,k+'_sky',78,V[k]);f=forest(B,c,2);sz[k+'_for']=save(zoom(f,.5,order=0),k+'_for',50,V[k])
print(sz,sum(sz.values()))
# --- keep each stop, and its view of its peak, open ---
def opened(t):
    import re
    keep=np.ones(len(t),bool);src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/mountain/stops.ts')).read()
    for s,X,Y,Z in re.findall(r"s: (\d+), peak: \[([-\d.]+), ([-\d.]+), ([-\d.]+)\]",src):
        s,X,Y,Z=map(float,(s,X,Y,Z));x,z=P(s);g=float(hgt(H,HM,HO,x,z))+3;az=np.degrees(np.arctan2(X-x,-(Z-z)));el=np.degrees(np.arctan2(Y-g,np.hypot(X-x,Z-z)))
        dx,dz=t[:,0]-x,t[:,2]-z;e=np.hypot(dx,dz)+.1;te=np.degrees(np.arctan2(t[:,1]+t[:,3]-g,e));a=(np.degrees(np.arctan2(dx,-dz))-az+180)%360-180
        keep&=~((e<30)|((np.abs(a)<13)&(te>el-3.5)&(e<np.hypot(X-x,Z-z)-60))|((np.abs(a)<40)&(e<34))|((np.abs(a)<30)&(e<220)&(te>el+3)))
    return keep
# --- trees: surveyed ones, plus scattered ones where the survey stops ---
t=np.load('trees.npy');t=t[t[:,4]>clear[((t[:,2]+4096)/2).astype(int).clip(0,4095),((t[:,0]-2600+4096)/2).astype(int).clip(0,4095)]];xs=2600-4096+(np.arange(4096)+.5)*2;zs=-4096+(np.arange(4096)+.5)*2
q=rng.random((4096,4096))<fN*(lw<=.5)*(D>clear+8)*4/70.;j,i=np.nonzero(q)
ex=np.c_[xs[i],H[j,i],zs[j],np.clip(rng.gamma(9,1.7,len(i)),5,32),D[j,i]];t=np.r_[t,ex]
vi=V['N'][((t[:,2]+4096)/16).astype(int).clip(0,511),((t[:,0]-2600+4096)/16).astype(int).clip(0,511)]>0
t=t[vi];far=(t[:,4]>1500)&(rng.random(len(t))<.35);t=t[~far]
t=t[opened(t)];t=t[np.argsort(t[:,4])];print('trees kept',len(t),[(k,(t[:,4]<k).sum()) for k in (100,300,600,1000,2000)])
lo,hi=float(H.min()),float(H.max())
x=((t[:,0]-2600+4096)/8192*65535).astype('<u2');z=((t[:,2]+4096)/8192*65535).astype('<u2');y=((t[:,1]-lo)/(hi-lo)*65535).round().astype('<u2');hh=np.clip(t[:,3]*6,0,255).astype('u1');s=rng.integers(0,256,len(t)).astype('u1')
vs=treesun(t);vb=(vs*255).astype('u1')
g=gzip.compress(b''.join(np.frombuffer(a.tobytes(),'u1').reshape(-1,2).T.tobytes() for a in (x,y,z))+hh.tobytes()+s.tobytes()+vb.tobytes(),9);open('out/trees.bin','wb').write(g);print('trees',len(g)//1024,'KB')
# --- ground beside the run, for the skier, camera, tracks and tree shadows ---
step=4.;ns=int(L//step)+1;lat=np.arange(-160,161,4.);S=np.arange(ns)*step;p=P(S);d=P(np.minimum(S+1,L))-P(np.maximum(S-1,0));d/=np.linalg.norm(d,axis=1)[:,None]
R=np.c_[-d[:,1],d[:,0]]  # right of travel (x east, z south)
X=p[:,None,0]+R[:,None,0]*lat;Z=p[:,None,1]+R[:,None,1]*lat
Y=map_coordinates(H,[(Z+4096)/2-.5,(X-2600+4096)/2-.5],order=1);a=np.round((Y-lo)/(hi-lo)*65535).astype('<u2');b=np.diff(a.astype(int),axis=0,prepend=0).astype('<i2')
g=gzip.compress(np.frombuffer(b.tobytes(),'u1').reshape(-1,2).T.tobytes(),9);open('out/strip.bin','wb').write(g);print('strip',ns,len(lat),len(g)//1024)
json.dump(dict(lo=lo,hi=hi,L=float(L),step=step,ns=ns,lat=[-160,4,len(lat)],path=[[round(float(u),2) for u in v] for v in P(np.linspace(0,L,121))],sun=[float(v) for v in sunv()],trees=len(t),mesh=json.load(open('out/mesh.json'))),open('out/world.json','w'))
