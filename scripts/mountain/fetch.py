from dem import *
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
import time
CX,CY=-1499500.,451000.
def merged(h,res):
    b=(CX-h,CY+h,CX+h,CY-h)
    a=lidar(*b,res);m=coarse(*b,res);ok=np.isfinite(a)
    # remove speckle at the survey edge, then feather lidar into the national model
    d=edt(ok)*res; w=np.clip((d-40)/300,0,1); w=w*w*(3-2*w)
    diff=np.where(ok,a-m,0)
    return m+diff*w, w
t=time.time()
n,w=merged(6000,4);np.save('near4.npy',n.astype('f4'));np.save('near4w.npy',w.astype('f4'));print(n.shape,n.min(),n.max(),time.time()-t)
f=coarse(CX-60000,CY+60000,CX+60000,CY-60000,40)
print(np.isnan(f).mean(),np.nanmin(f),np.nanmax(f));f=np.where(np.isnan(f)|(f<-100),np.nanmedian(f),f);np.save('far40.npy',f.astype('f4'));print(f.shape,time.time()-t)
s=lidar(CX-6000,CY+6000,CX+6000,CY-6000,2,'dsm');g=lidar(CX-6000,CY+6000,CX+6000,CY-6000,2,'dtm')
c=np.nan_to_num(s-g);np.save('canopy2.npy',np.clip(c,0,60).astype('f2'));np.save('dtm2.npy',g.astype('f4'));print('canopy',c.max(),(c>4).mean(),time.time()-t)
