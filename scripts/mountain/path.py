import numpy as np
from scipy.interpolate import CubicSpline
K=np.array([(1078,2104),(1070,1960),(1050,1760),(1140,1480),(1400,1225),(1660,980),(1830,700),(2080,420),(2420,170),(2850,-60),(3350,-190),(3900,-170),(4450,-190),(5000,-260),(5500,-330),(5800,-360)],float)
for _ in range(3):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(K,axis=0).T))];cs=CubicSpline(d,K)
u=np.linspace(0,d[-1],20001);p=cs(u);a=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
L=a[-1]
def P(s): return cs(np.interp(s,a,u))
SUN=(108,27)
def sunv():
    A,e=np.radians(SUN);return np.array([np.sin(A)*np.cos(e),np.sin(e),-np.cos(A)*np.cos(e)])
