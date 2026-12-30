import OpenEXR,numpy as np,sys
from PIL import Image
def rd(p): 
    with OpenEXR.File(p) as f:
        c=f.channels();return c['RGBA'].pixels if 'RGBA' in c else np.stack([c[k].pixels for k in 'RGBA'],-1)
if __name__=='__main__':
    a=rd('tree/0_0_sun.exr');b=rd('tree/0_0_sky.exr');L=a[...,:3]*np.array([1.25,1.1,.9])*1+b[...,:3]*np.array([.30,.42,.66])
    al=a[...,3:];bgc=np.array([.45,.55,.7]);im=L+bgc*(1-al);Image.fromarray((np.clip(im,0,1)**(1/2.2)*255).astype('u1')).save('t.png')
