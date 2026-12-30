import numpy as np,time
from scipy.ndimage import gaussian_filter as G,zoom,map_coordinates,distance_transform_edt as edt
from path import *
t0=time.time()
CXN,HN=2600.,4096.   # near square centre x, half size (z centre 0)
n4=np.load('near4.npy');dtm=np.load('dtm2.npy');far=np.load('far40.npy')
# --- noise ---
rng=np.random.default_rng(7)
def fbm(n,cell,oct=5,ridged=False,seed=0):
    r=np.random.default_rng(seed);out=np.zeros((n,n),'f4');amp=1.;tot=0
    for o in range(oct):
        c=cell/2**o
        if c<1.5:break
        m=int(n/c)+4;g=r.standard_normal((m,m)).astype('f4')
        i=np.arange(n)/c+1
        q=map_coordinates(g,np.meshgrid(i,i,indexing='ij'),order=3 if o<3 else 1,mode='nearest').astype('f4')
        if ridged:q=1-2*np.abs(q).clip(0,1)
        out+=amp*q;tot+=amp;amp*=.52
    return out/tot
def slope(a,r): gy,gx=np.gradient(a,r);return np.hypot(gx,gy)
# --- near 2 m ---
n=4096;res=2.
xs=CXN-HN+(np.arange(n)+.5)*res;zs=-HN+(np.arange(n)+.5)*res
def grid(A,h,r,xs,zs,order=1):
    jj,ii=np.meshgrid((zs+h)/r-.5,(xs+h)/r-.5,indexing='ij');return map_coordinates(A,[jj,ii],order=order,mode='nearest')
H=grid(n4,6000,4,xs,zs).astype('f4')
fx=grid(far,60000,40,xs,zs,3).astype('f4')
X,Z=np.meshgrid(xs,zs)
edge=np.clip((5960-X)/300,0,1);H=H*edge+fx*(1-edge)
i0=int((xs[0]+6000)/2);w=6000-i0;j0=int((zs[0]+6000)/2)
sub=np.full((n,n),np.nan,'f4');sub[:,:w]=dtm[j0:j0+n,i0:i0+w]
ok=np.isfinite(sub);dd=edt(ok)*res;wt=np.clip((dd-330)/60,0,1)*(X<5600)
H=np.where(ok,H*(1-wt)+np.nan_to_num(sub)*wt,H).astype('f4');del dtm,sub
lw=np.clip(grid(np.load('near4w.npy'),6000,4,xs,zs),0,1)*edge
# rock detail where only the coarse model exists
sl=slope(G(H,6),res);st=np.clip((sl-.55)/.5,0,1)
H+=(1-lw)*st*(fbm(n,90,5,True,3)*34+fbm(n,22,4,True,4)*9)
# winter snow fills hollows on gentle ground
b=G(H,4);sb=slope(G(H,8),res);k=np.clip((.95-sb)/.35,0,1)*.85
H=H*(1-k)+b*k
print('near base',time.time()-t0)
# --- summit knoll and the run ---
r=np.hypot(X-1078,Z-2112);dome=2987.5-14*(r/62)**2-6*(r/62)**4
q=np.clip((dome-H)/8+.5,0,1);H=H*(1-q)+dome*q+2*q*(1-q)
line=P(np.linspace(0,L,3000));mask=np.ones((n,n),bool)
ii=((line[:,0]-xs[0])/res).round().astype(int);jj=((line[:,1]-zs[0])/res).round().astype(int);mask[jj,ii]=False
D=edt(mask)*res
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
far_from_top=ss(60,140,r)
for s,a,c in ((9,150,60),(16,70,22)):
    m=(1-ss(c,a,D))*far_from_top; H=H*(1-m)+G(H,s)*m
H=G(H,.7)
np.save('H2.npy',H.astype('f4'));np.save('D2.npy',D.astype('f4'));np.save('lw2.npy',lw.astype('f4'));print('near',H.min(),H.max(),time.time()-t0)
# --- middle 32 km at 16 m, outer 120 km at 58.6 m (vertex centred, 2049) ---
def vgrid(cx,h): return cx+np.linspace(-h,h,2049),np.linspace(-h,h,2049)
def near_at(xv,zv): return map_coordinates(H,np.meshgrid((zv+HN)/res-.5,(xv-CXN+HN)/res-.5,indexing='ij'),order=1,mode='nearest')
for name,cx,h in (('M',CXN,16384.),('O',CXN,57344.)):
    xv,zv=vgrid(cx,h);A=grid(far,60000,40,xv,zv,3).astype('f4');cell=2*h/2048
    s=np.clip((slope(A,cell)-.5)/.5,0,1)
    A+=s*fbm(2049,14 if name=='M' else 8,4,True,5)*(36 if name=='M' else 40)
    # the inner square follows the near ground so the edges meet
    Xv,Zv=np.meshgrid(xv,zv);e=np.maximum(np.abs(Xv-CXN),np.abs(Zv));N_=near_at(xv,zv);m=1-ss(HN-20,HN+260,e)
    A=A*(1-m)+N_*m
    np.save(f'H{name}.npy',A.astype('f4'))
xv,zv=vgrid(CXN,HN);np.save('HN.npy',near_at(xv,zv).astype('f4'))
print('done',time.time()-t0)
s=np.linspace(0,L,31);print(L,[int(map_coordinates(H,[[(z+HN)/2-.5],[(x-CXN+HN)/2-.5]],order=1)[0]) for x,z in P(s)])
