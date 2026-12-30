import numpy as np,numba as nb,time
from scipy.ndimage import gaussian_filter as G,maximum_filter,zoom
from path import *
t0=time.time()
H=np.load('H2.npy');HM=np.load('HM.npy');HO=np.load('HO.npy');D=np.load('D2.npy')
sun=sunv().astype('f4');n=4096
xs=2600-4096+(np.arange(n)+.5)*2;zs=-4096+(np.arange(n)+.5)*2
@nb.njit(fastmath=True)
def bil(A,u,v):
    i=int(u);j=int(v);a=u-i;b=v-j
    return (A[j,i]*(1-a)+A[j,i+1]*a)*(1-b)+(A[j+1,i]*(1-a)+A[j+1,i+1]*a)*b
@nb.njit(fastmath=True)
def hh(H,HM,HO,x,z):
    dx=x-2600.
    if abs(dx)<4093 and abs(z)<4093: return bil(H,(dx+4096)*.5-.5,(z+4096)*.5-.5)
    if abs(dx)<16383 and abs(z)<16383: return bil(HM,(dx+16384)/16.,(z+16384)/16.)
    if abs(dx)<57343 and abs(z)<57343: return bil(HO,(dx+57344)/56.,(z+57344)/56.)
    return -1e4
@nb.njit(parallel=True,fastmath=True)
def sunvis(H,HM,HO,T,n,h,cx,sun,tr,s0,k):
    # T: ground of the target grid (cell centred), tr: tree tops above ground on the near grid
    out=np.zeros((n,n),nb.float32);c=2*h/n
    for j in nb.prange(n):
        for i in range(n):
            x=cx-h+(i+.5)*c;z=-h+(j+.5)*c;y=T[j,i]+.3+c*.05
            m=1.;s=s0
            while s<11000:
                q=y+sun[1]*s
                if q>3480:break
                X=x+sun[0]*s;Z=z+sun[2]*s;g=hh(H,HM,HO,X,Z)
                dx=X-2600.
                if s<140 and s>6 and abs(dx)<4090 and abs(Z)<4090:
                    g+=tr[int((Z+4096)*.5),int((dx+4096)*.5)]
                v=(q-g)/(s*k)+.5   # wide sun: soft edges that grow with distance
                if v<m:
                    m=v
                    if m<=0:break
                s+=max(s0*.7,s*.018)
            out[j,i]=max(0.,m)
    return out
@nb.njit(parallel=True,fastmath=True)
def skyvis(H,HM,HO,T,n,h,cx,far):
    out=np.zeros((n,n),nb.float32);c=2*h/n
    for j in nb.prange(n):
        for i in range(n):
            x=cx-h+(i+.5)*c;z=-h+(j+.5)*c;y=T[j,i]+.5;a=0.
            for q in range(12):
                an=(q+.5*((i+j)&1))*np.pi/6;dx=np.cos(an);dz=np.sin(an);t=0.;s=c*1.0
                while s<far:
                    e=(hh(H,HM,HO,x+dx*s,z+dz*s)-y)/s
                    if e>t:t=e
                    s*=1.28
                a+=1/(1+t*t)   # cos^2 of the horizon
            out[j,i]=a/12
    return out
# --- trees from the survey: local tops of the canopy ---
C=np.load('canopy2.npy').astype('f4');ox=int((xs[0]+6000)/2);oz=int((zs[0]+6000)/2)
c=np.zeros((n,n),'f4');w=6000-ox;c[:,:w]=C[oz:oz+n,ox:ox+w]
gz,gx=np.gradient(G(H,2),2);sl=np.hypot(gx,gz)
c[(sl>1.1)|(H>2320)|(c>45)]=0
top=(maximum_filter(G(c,.6),size=3)==G(c,.6))&(c>3.5)
jj,ii=np.nonzero(top);r=np.random.default_rng(1)
tx=xs[ii]+r.uniform(-.9,.9,len(ii));tz=zs[jj]+r.uniform(-.9,.9,len(ii));th=np.clip(c[jj,ii]*1.08,4,38);d=D[jj,ii]
keep=d>16+r.uniform(0,10,len(ii))
import json
for q in json.load(open('peaks.json')):   # leave each stop, and its view of its peak, open
    cx,cy,cz=q['cam'];dx,dz=tx-cx,tz-cz;e=np.hypot(dx,dz);el=np.degrees(np.arctan2(H[jj,ii]+th-cy,e));a=(np.degrees(np.arctan2(dx,-dz))-q['az']+180)%360-180
    sx,sz=P(q['s']);keep&=np.hypot(tx-sx,tz-sz)>30;keep&=~((np.abs(a)<13)&(el>q['el']-3.5)&(e<q['d']-60));keep&=~((np.abs(a)<40)&(e<34));keep&=~((np.abs(a)<30)&(e<220)&(el>q['el']+3))
tx,tz,th,d,ii,jj=[q[keep] for q in (tx,tz,th,d,ii,jj)]
print('trees',len(tx),'within 200m of run',(d<200).sum(),'500',(d<500).sum(),np.percentile(th,[5,50,95]),time.time()-t0)
np.save('trees.npy',np.c_[tx,H[jj,ii],tz,th,d].astype('f4'))
tr=np.zeros((n,n),'f4');tr[jj,ii]=th*.8;tr=np.maximum(tr,maximum_filter(tr,size=3)*.45)
dens=G((c>3).astype('f4'),3);np.save('dens.npy',dens)
trf=tr*(np.clip((D-60)/40,0,1))   # trees by the run get crisp shadows of their own
S=sunvis(H,HM,HO,H,4096,4096.,2600.,sun,trf.astype('f4'),1.6,.014);print('sun near',time.time()-t0)
np.save('sunN.npy',S)
z0=np.zeros((n,n),'f4')
def cc(A,m): return (A[:-1,:-1]+A[1:,:-1]+A[:-1,1:]+A[1:,1:])*.25
TM=cc(HM,0);TO=cc(HO,0)
np.save('sunM.npy',sunvis(H,HM,HO,TM,2048,16384.,2600.,sun,z0,14.,.02));print('mid',time.time()-t0)
np.save('sunO.npy',sunvis(H,HM,HO,TO,2048,57344.,2600.,sun,z0,50.,.03));print('outer',time.time()-t0)
h1=(H[::2,::2]+H[1::2,::2]+H[::2,1::2]+H[1::2,1::2])/4
np.save('skyN.npy',skyvis(H,HM,HO,h1,2048,4096.,2600.,5000.));print('ao',time.time()-t0)
np.save('skyM.npy',skyvis(H,HM,HO,TM[::2,::2].copy(),1024,16384.,2600.,8000.))
np.save('skyO.npy',skyvis(H,HM,HO,TO[::2,::2].copy(),1024,57344.,2600.,9000.));print('ao',time.time()-t0)
from PIL import Image
Image.fromarray((np.concatenate([S[::4,::4],zoom(np.load('skyN.npy'),.5,order=0)],1)*255).astype('u1')).save('bake.png')
