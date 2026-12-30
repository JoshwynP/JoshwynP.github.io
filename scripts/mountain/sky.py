import numpy as np,numba as nb
from path import *;from bake_h import hh
H=np.load('H2.npy');HM=np.load('HM.npy');HO=np.load('HO.npy')
@nb.njit
def horizon(H,HM,HO,x,z,y,az):
    o=np.zeros((len(az),3))
    for i in range(len(az)):
        a=np.radians(az[i]);dx=np.sin(a);dz=-np.cos(a);b=-9.;s=40.
        while s<56000:
            e=(hh(H,HM,HO,x+dx*s,z+dz*s)-s*s/12742000-y)/s
            if e>b+1e-5:b=e;o[i,0]=np.degrees(np.arctan(e));o[i,1]=s
            s+=max(4.,s*.004)
    return o
from scipy.signal import find_peaks
if __name__=="__main__":
  for s in [0,300,690,1080,1470,1860,2280,2680,3080,3480,3880,4300,4700,5100,5500,5900]:
      x,z=P(min(s,L));y=hh(H,HM,HO,x,z)+7;az=np.arange(-180,180,.5);o=horizon(H,HM,HO,x,z,y,az)
      pk,pr=find_peaks(np.r_[o[:,0]],prominence=1.0)
      d=P(min(s+5,L))-P(max(s-5,0));hd=np.degrees(np.arctan2(d[0],-d[1]))
      print(f's{s} y{y:.0f} heading {hd:.0f}: '+'  '.join(f'[{az[k]:.0f} el{o[k,0]:.0f} {o[k,1]/1000:.1f}km p{p:.0f}]' for k,p in zip(pk,pr['prominences'])))
  