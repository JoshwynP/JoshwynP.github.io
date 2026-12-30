import json
from sky import *
S=[('magnet-forensics',300,-18),('geotab',690,12),('liftwerx-vr',1080,18),('cooperators',1470,26),('dematic',1860,13),('chrysalis',2280,-2),('tellme',2680,94),('clearcourse',3080,144),('bert',3480,-140),('kernel',3880,-112),('sw1ft-shot',4300,-82),
 ('awards',4700,-136),('teams',5100,-107),('waterloo',5500,100),('base',5900,-88)]
def prep():
    o=[]
    for n,s,a in S:
        x,z=P(s);g=hh(H,HM,HO,x,z)
        cx,cz=x-np.sin(np.radians(a))*13,z+np.cos(np.radians(a))*13;y=max(g+3.6,hh(H,HM,HO,cx,cz)+2.2)
        az=np.arange(a-4,a+4,.1);h=horizon(H,HM,HO,cx,cz,y,az);k=h[:,0].argmax();d=h[k,1];r=np.radians(az[k])
        px,pz=cx+np.sin(r)*d,cz-np.cos(r)*d
        o.append(dict(id=n,s=s,peak=[round(px,1),round(float(hh(H,HM,HO,px,pz)),1),round(pz,1)],cam=[cx,y,cz],az=float(az[k]),el=float(h[k,0]),d=d))
    return o
if __name__=='__main__':
    o=prep()
    for q in o:print(q['id'],q['s'],round(q['az']),round(q['el'],1),round(q['d']),q['peak'])
    json.dump(o,open('peaks.json','w'))
