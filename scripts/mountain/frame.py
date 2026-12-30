"""For each stop, which peaks can share a picture with the skier? Prints the best few."""
import sys
from sky import *
from peaks import S
from scipy.signal import find_peaks
gr=lambda x,z:float(hh(H,HM,HO,x,z))
def frame(x,z,peak,want=50,py=.38,f=.56):
    X,Y,Z=peak;g=gr(x,z);az=np.arctan2(X-x,-(Z-z));best=(1e9,)
    for turn in range(-16,21,4):
        a0=az+np.radians(turn)
        for d in range(11,26,2):
            ex,ez=x-np.sin(a0)*d,z+np.cos(a0)*d;lo=max(gr(ex+i,ez+j) for i,j in((0,0),(2.5,0),(-2.5,0),(0,2.5),(0,-2.5)))+1.25-g
            mid=[gr(ex+(x-ex)*t,ez+(z-ez)*t)-g for t in(.25,.5,.75)]
            for h in np.arange(lo,lo+5,.7):
                fl=np.hypot(X-ex,Z-ez);hi=np.arctan2(Y-g-h-fl*fl/12742000,fl);T=np.tan(hi-np.arctan2(-h,d))
                if T<.05:continue
                a=(np.sqrt((py+f)**2+4*T*T*py*f)-py-f)/(2*T*py*f);fov=np.degrees(2*np.arctan(a));size=1.8/(np.hypot(d,h)*a)
                c=abs(fov-want)/9+abs(size-.27)*9+abs(turn-4)*.035+(5 if fov>66 or fov<30 else 0)+sum(4 for t,m in zip((.25,.5,.75),mid) if m>h+(.35-h)*t)
                if c<best[0]:best=(c,round(fov),turn,d,round(h,1),round(size,2))
    return best
for n,s0,a in S:
    if len(sys.argv)>1 and n not in sys.argv[1:]:continue
    r=[]
    for s in range(s0-120,s0+121,60):
        x,z=P(s);y=gr(x,z)+4;az=np.arange(0,360,.5);h=horizon(H,HM,HO,x,z,y,az);e=h[:,0];pk,pr=find_peaks(np.r_[e,e[:40]],prominence=1.2,distance=6)
        for k,p in zip(pk,pr['prominences']):
            k%=720;d=h[k,1]
            if d<400 or e[k]>24:continue
            q=np.radians(az[k]);X,Z=x+np.sin(q)*d,z-np.cos(q)*d;pp=(round(X,1),round(gr(X,Z),1),round(Z,1));b=frame(x,z,pp);r.append((b[0]-min(p,6)*.25,s,round(az[k]),round(float(e[k]),1),round(float(p),1),round(d),pp,b))
    r.sort(key=lambda q:q[0]);print(n);seen=[]
    for q in r:
        if any(abs(q[2]-o)<6 for o in seen):continue
        seen.append(q[2]);print('  %.1f s%d az%d el%.1f prom%.1f d%d %s %s'%(q[:6]+(str(q[6]),str(tuple(float(round(v,2)) for v in q[7])))))
        if len(seen)>5:break
