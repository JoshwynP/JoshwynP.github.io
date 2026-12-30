import numpy as np,numba as nb,time,gzip,json,sys
from path import *
from scipy.ndimage import maximum_filter,distance_transform_edt as edt
from bake_h import hh
t0=time.time()
small='small' in sys.argv;OUT='out/small' if small else 'out'
H=np.load('H2.npy');HN=np.load('HN.npy');HM=np.load('HM.npy');HO=np.load('HO.npy')
# where cameras can be: along the run, lifted a little for margin
cams=[]
for s in np.linspace(0,L,60):
    x,z=P(s)
    for ox,oz in ((0,0),(28,28),(-28,28),(28,-28),(-28,-28)):
        cams.append((x+ox,z+oz))
cams=np.array(cams)
@nb.njit(parallel=True,fastmath=True)
def vis(H,HM,HO,cx,h,m,cams,up):
    out=np.zeros((m,m),nb.uint8);c=2*h/m
    for j in nb.prange(m):
        for i in range(m):
            x=cx-h+(i+.5)*c;z=-h+(j+.5)*c;y=hh(H,HM,HO,x,z)+up
            for k in range(cams.shape[0]):
                a=cams[k,0];b=cams[k,1];g=hh(H,HM,HO,a,b)+18
                dx=x-a;dz=z-b;d=np.sqrt(dx*dx+dz*dz)
                yy=y-d*d/12742000.
                if d<150: out[j,i]=1;break
                s=20.;ok=True
                while s<d-c:
                    t=s/d;q=g+(yy-g)*t
                    if hh(H,HM,HO,a+dx*t,b+dz*t)-s*s/12742000.>q+c*.15+4: ok=False;break
                    s+=max(6.,s*.03)
                if ok: out[j,i]=1;break
    return out
VN=vis(H,HM,HO,2600.,4096.,512,cams,14.);VM=vis(H,HM,HO,2600.,16384.,512,cams,30.);VO=vis(H,HM,HO,2600.,57344.,512,cams,60.)
print('vis',VN.mean(),VM.mean(),VO.mean(),time.time()-t0)
for k,v in (('N',VN),('M',VM),('O',VO)): np.save(f'V{k}.npy',maximum_filter(v,3))
@nb.njit
def errors(A,tol,n):
    # right-triangulated irregular network, after Evans et al.; error divided by what is allowed there
    e=np.zeros((n,n),nb.float32);size=n-1;nt=size*size*2-2;np_=nt-size*size
    for i in range(nt-1,-1,-1):
        k=i+2;ax=ay=bx=by=cx=cy=0
        if k&1: bx=by=cx=size
        else: ax=ay=cy=size
        k>>=1
        while k>1:
            mx=(ax+bx)>>1;my=(ay+by)>>1
            if k&1: bx,by=ax,ay;ax,ay=cx,cy
            else: ax,ay=bx,by;bx,by=cx,cy
            cx,cy=mx,my;k>>=1
        mx=(ax+bx)>>1;my=(ay+by)>>1;cx=mx+my-ay;cy=my+ax-mx
        q=abs((A[ay,ax]+A[by,bx])/2-A[my,mx])/tol[my,mx]
        if q>e[my,mx]:e[my,mx]=q
        if i<np_:
            e[my,mx]=max(e[my,mx],e[(ay+cy)>>1,(ax+cx)>>1],e[(by+cy)>>1,(bx+cx)>>1])
    return e
def tris(e,n,keep):
    idx=np.full(n*n,-1,np.int64);V=[];T=[];st=[(0,0,n-1,n-1,n-1,0),(n-1,n-1,0,0,0,n-1)]
    def v(x,y):
        q=y*n+x
        if idx[q]<0: idx[q]=len(V);V.append((x,y))
        return idx[q]
    while st:
        ax,ay,bx,by,cx,cy=st.pop();mx,my=(ax+bx)>>1,(ay+by)>>1
        if abs(ax-cx)+abs(ay-cy)>1 and e[my,mx]>1:
            st.append((cx,cy,ax,ay,mx,my));st.append((bx,by,cx,cy,mx,my))
        elif keep(ax,ay,bx,by,cx,cy): T.append((v(ax,ay),v(bx,by),v(cx,cy)))
    return np.array(V),np.array(T)
line=P(np.linspace(0,L,400));out={}
from scipy.spatial import cKDTree
kd=cKDTree(line)
def zz(a): a=a.astype(np.int64);return ((a<<1)^(a>>63))
def pack(name,V,T,A,h,lo,hi):
    # order vertices along first use, delta code everything, then gzip
    first=T.ravel();o=np.full(len(V),-1);k=0;order=[]
    seen=np.zeros(len(V),bool);u,i=np.unique(first,return_index=True);order=u[np.argsort(i)];rank=np.empty(len(V),int);rank[order]=np.arange(len(order))
    V=V[order];T=rank[T];y=np.round((A[V[:,1],V[:,0]]-lo)/(hi-lo)*65535).astype(int)
    d=lambda a:zz(np.diff(a,prepend=0))
    vs=np.r_[d(V[:,0]),d(V[:,1]),d(y)].astype('<u4');ti=T.ravel();hw=np.maximum.accumulate(ti);ii=(np.r_[-1,hw[:-1]]+1-ti).astype('<u4')
    def var(a):
        by=[(a&255).astype('u1'),((a>>8)&255).astype('u1'),((a>>16)&255).astype('u1')];return b''.join(b.tobytes() for b in by)
    raw=var(vs)+var(ii);gz=gzip.compress(raw,9);open(f'{OUT}/{name}.bin','wb').write(gz)
    out[name]=dict(v=len(V),t=len(T),h=h,lo=lo,hi=hi);print(name,len(V),len(T),len(gz)//1024,'KB',time.time()-t0)
def run(name,A,h,V,q,floor,hole):
    n=2049;xv=2600+np.linspace(-h,h,n);zv=np.linspace(-h,h,n);X,Z=np.meshgrid(xv,zv)
    d=kd.query(np.c_[X.ravel(),Z.ravel()],workers=4)[0].reshape(n,n)
    vv=np.load(f'V{name}.npy')
    up=np.repeat(np.repeat(vv,4,0),4,1);up=np.pad(up,((0,1),(0,1)),'edge')
    tol=np.maximum(floor,d*q);tol=np.where(up>0,tol,1e6).astype('f4')
    # curvature of the earth is applied in the shader
    e=errors(A.astype('f4'),tol,n);c=2*h/2048
    def keep(ax,ay,bx,by,cx,cy):
        x0,x1=min(ax,bx,cx),max(ax,bx,cx);y0,y1=min(ay,by,cy),max(ay,by,cy)
        if hole:
            m=hole/c;C=1024
            if x0>=C-m+1 and x1<=C+m-1 and y0>=C-m+1 and y1<=C+m-1:return False
        return bool(vv[y0//4:(y1-1)//4+1,x0//4:(x1-1)//4+1].any())
    V_,T_=tris(e,n,keep);pack(name,V_,T_,A,h,float(A.min()),float(A.max()))
q=.0036 if small else .0016;k=2.2 if small else 1
run('N',HN,4096.,VN,q,.06*k,0)
run('M',HM,16384.,VM,q,1.*k,4096)
run('O',HO,57344.,VO,q,5.*k,16384)
json.dump(out,open(f'{OUT}/mesh.json','w'))
