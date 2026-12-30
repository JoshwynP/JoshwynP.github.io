import numpy as np,numba as nb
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
