import numpy as np
from treeview import rd
from PIL import Image
import sys
A=np.zeros((2560,2560,4),'f4');N=[0.8,.9,.95]
for v in range(4):
    for k in range(8):
        try:a=rd(f'tree/{v}_{k}_sun.exr');b=rd(f'tree/{v}_{k}_sky.exr')
        except Exception as e:print(v,k,e);continue
        al=a[...,3:4];un=lambda q:q[...,:3]/np.maximum(q[...,3:4],1e-3)
        s=un(a).mean(-1);y=un(b).mean(-1)
        t=un(b);snow=np.clip((t[...,2]/np.maximum(t[...,1],1e-4)-.62)/.35,0,1)   # snow is neutral, needles are green
        o=np.stack([np.sqrt(np.clip(s,0,1)),np.sqrt(np.clip(y,0,1)),snow],-1)
        A[v*640:v*640+640,k*320:k*320+320]=np.concatenate([o,al],-1)
# bleed colour into the empty part so edges don't go dark
from scipy.ndimage import distance_transform_edt as edt
al=A[...,3];i=edt(al<.5,return_distances=False,return_indices=True);rgb=A[i[0],i[1],:3]
im=np.concatenate([rgb,al[...,None]],-1);im=(np.clip(im,0,1)*255+.5).astype('u1')
Image.fromarray(im).save('out/pines.webp',quality=72,method=6,alpha_quality=70);Image.fromarray(im).resize((1280,1280),Image.LANCZOS).save('out/pines-small.webp',quality=70,method=6,alpha_quality=70)
import os;print([os.path.getsize('out/'+f)//1024 for f in('pines.webp','pines-small.webp')])
