"""Models the skier: a body built from soft shapes around a skeleton, then bent into the poses the site blends between."""
import numpy as np,gzip,json
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
A=lambda *v:np.array(v,float)
# --- joints. x = skier's left, y = up, z = forward ---
def mirror(j):
    o={}
    for k,v in j.items():
        q=k[:-1]+('R' if k[-1]=='L' else 'L') if k[-2:] in('_L','_R') else k;o[q]=v*A(-1,1,1)
    return o
def pose(**k):
    b=dict(ankle_L=A(.17,.17,-.03),knee_L=A(.20,.53,.20),hip_L=A(.105,.82,-.17),pelvis=A(0,.86,-.17),belly=A(0,1.02,-.07),chest=A(0,1.22,.06),neck=A(0,1.40,.17),head=A(0,1.535,.23),
      shoulder_L=A(.195,1.335,.115),elbow_L=A(.39,1.10,.22),hand_L=A(.37,1.03,.50),tip_L=A(.60,.22,-.32),toe_L=A(.17,.17,.97),up_L=A(.17,1.17,-.03))
    b.update({q[:-1]+'R':v*A(-1,1,1) for q,v in list(b.items()) if q[-2:]=='_L'});b['face']=A(0,1.53,1.23);b['side']=A(1,.86,-.17);b['cside']=A(1,1.22,.06)
    b.update({q:np.array(v,float) for q,v in k.items()});return b
bind=pose(ankle_L=(.19,.17,-.03),knee_L=(.215,.54,.17),ankle_R=(-.19,.17,-.03),knee_R=(-.215,.54,.17),toe_L=(.19,.17,.97),toe_R=(-.19,.17,.97),up_L=(.19,1.17,-.03),up_R=(-.19,1.17,-.03),elbow_L=(.42,1.11,.20),elbow_R=(-.42,1.11,.20))
# turning left: hips to the inside, inside knee bent, chest facing down the hill
turn=pose(ankle_L=(.20,.25,.07),knee_L=(.38,.55,.31),hip_L=(.33,.80,-.10),pelvis=(.225,.81,-.15),hip_R=(.12,.79,-.19),ankle_R=(-.14,.17,-.07),knee_R=(.02,.52,.16),
  belly=(.18,.97,-.06),chest=(.09,1.16,.07),neck=(.03,1.33,.18),head=(.015,1.465,.25),shoulder_L=(.275,1.30,.12),shoulder_R=(-.11,1.24,.155),elbow_L=(.50,1.12,.28),hand_L=(.47,1.07,.58),elbow_R=(-.33,1.01,.27),hand_R=(-.33,.93,.55),
  tip_L=(.80,.36,-.22),tip_R=(-.72,.19,-.27),toe_L=(.20,.25,1.07),toe_R=(-.14,.17,.93),up_L=(.62,1.16,.07),up_R=(.26,1.09,-.07),face=(-.10,1.42,1.24),side=(1.2,.92,-.35),cside=(1.05,1.30,-.10))
stand=pose(ankle_L=(.15,.17,0),knee_L=(.165,.60,.12),hip_L=(.10,1.0,-.03),pelvis=(0,1.03,-.03),belly=(0,1.19,-.01),chest=(0,1.41,.02),neck=(0,1.60,.05),head=(0,1.745,.09),shoulder_L=(.20,1.52,.02),elbow_L=(.36,1.25,.05),hand_L=(.37,1.17,.31),tip_L=(.46,.03,.36),
  ankle_R=(-.15,.17,0),knee_R=(-.165,.60,.12),hip_R=(-.10,1.0,-.03),shoulder_R=(-.20,1.52,.02),elbow_R=(-.36,1.25,.05),hand_R=(-.37,1.17,.31),tip_R=(-.46,.03,.36),toe_L=(.15,.17,1),toe_R=(-.15,.17,1),up_L=(.15,1.17,0),up_R=(-.15,1.17,0),face=(0,1.72,1.09),side=(1,1.03,-.03),cside=(1,1.41,.02))
stride=pose(ankle_L=(.13,.17,.34),knee_L=(.15,.58,.42),hip_L=(.10,.94,.03),pelvis=(0,.96,-.02),belly=(0,1.12,.03),chest=(0,1.32,.13),neck=(0,1.49,.23),head=(0,1.63,.29),hip_R=(-.10,.95,-.05),knee_R=(-.14,.55,-.02),ankle_R=(-.13,.22,-.38),
  shoulder_L=(.20,1.43,.12),shoulder_R=(-.20,1.43,.20),elbow_L=(.31,1.20,-.06),hand_L=(.31,1.02,.10),elbow_R=(-.32,1.22,.36),hand_R=(-.30,1.28,.62),tip_L=(.36,.04,-.50),tip_R=(-.38,.05,.42),toe_L=(.13,.17,1.34),toe_R=(-.13,.17,.62),up_L=(.13,1.17,.34),up_R=(-.13,1.21,-.33),face=(0,1.56,1.28),side=(1,.96,-.10),cside=(1,1.32,.05))
def fix(p): # keep limbs the length they are in the bind pose, so nothing stretches
    q=dict(p);ln=lambda a,b:np.linalg.norm(bind[a]-bind[b])
    for s in 'LR':
        a,k,h=q['ankle_'+s],q['knee_'+s],q['hip_'+s];l1,l2=ln('ankle_'+s,'knee_'+s),ln('knee_'+s,'hip_'+s)
        d=h-a;D=min(np.linalg.norm(d),(l1+l2)*.995);u=d/np.linalg.norm(d);h=a+u*D;x=(l1*l1-l2*l2+D*D)/(2*D);r=np.sqrt(max(l1*l1-x*x,0));m=k-a;m=m-u*(m@u);m/=np.linalg.norm(m);q['knee_'+s]=a+u*x+m*r;q['hip_'+s]=h
        a,k,h=q['shoulder_'+s],q['elbow_'+s],q['hand_'+s];l1,l2=ln('shoulder_'+s,'elbow_'+s),ln('elbow_'+s,'hand_'+s)
        d=h-a;D=min(np.linalg.norm(d),(l1+l2)*.99);u=d/np.linalg.norm(d);h=a+u*D;x=(l1*l1-l2*l2+D*D)/(2*D);r=np.sqrt(max(l1*l1-x*x,0));m=k-a;m=m-u*(m@u);m/=np.linalg.norm(m);q['elbow_'+s]=a+u*x+m*r;q['hand_'+s]=h
        t=q['tip_'+s]-h;q['tip_'+s]=h+t/np.linalg.norm(t)*ln('hand_'+s,'tip_'+s)
    return q
bind['tip_L']=bind['hand_L']+(bind['tip_L']-bind['hand_L'])/np.linalg.norm(bind['tip_L']-bind['hand_L'])*1.08;bind['tip_R']=bind['tip_L']*A(-1,1,1)
poses=[pose(),turn,mirror(turn),stand,stride,mirror(stride)]
for p in (poses[2],poses[5]): # mirroring flips the helper directions; point them back
    p['side']=2*p['pelvis']-p['side'];p['cside']=2*p['chest']-p['cside']
poses=[fix(p) for p in poses]
# --- bones: origin, along, sideways reference ---
def frame(o,y,x):
    y=y/np.linalg.norm(y);x=x-y*(x@y);x/=np.linalg.norm(x);z=np.cross(x,y);return np.stack([x,y,z],1),o
def frames(p):
    f={}
    f['pelvis']=frame(p['pelvis'],p['belly']-p['pelvis'],p['side']-p['pelvis']);f['chest']=frame(p['chest'],p['neck']-p['belly'],p['cside']-p['chest'])
    mid=(p['side']-p['pelvis']+p['cside']-p['chest']);f['belly']=frame(p['belly'],p['chest']-p['pelvis'],mid)
    f['head']=frame(p['head'],np.cross(p['face']-p['head'],np.cross(A(0,1,0),p['face']-p['head'])),np.cross(A(0,1,0),p['face']-p['head']))
    for s in 'LR':
        k=p['knee_'+s];side=p['side']-p['pelvis']
        f['thigh_'+s]=frame(p['hip_'+s],k-p['hip_'+s],-side);f['shin_'+s]=frame(k,p['ankle_'+s]-k,-side)
        f['foot_'+s]=frame(p['ankle_'+s],p['up_'+s]-p['ankle_'+s],np.cross(p['up_'+s]-p['ankle_'+s],p['toe_'+s]-p['ankle_'+s]))
        e=p['elbow_'+s];n=np.cross(p['hand_'+s]-e,p['shoulder_'+s]-e);
        f['arm_'+s]=frame(p['shoulder_'+s],e-p['shoulder_'+s],n);f['fore_'+s]=frame(e,p['hand_'+s]-e,n)
        f['pole_'+s]=frame(p['hand_'+s],p['tip_'+s]-p['hand_'+s],p['cside']-p['chest'])
    return f
B0=frames(bind);names=list(B0)
# --- soft shapes ---
def cap(P,a,b,r0,r1,flat=None):
    ab=b-a;t=np.clip(((P-a)@ab)/(ab@ab),0,1);q=P-a-t[...,None]*ab
    if flat is not None: ax,k=flat;q=q+ax*((q@ax)*(k-1))[...,None]
    return np.linalg.norm(q,axis=-1)-(r0+(r1-r0)*t),t
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
rng=np.random.default_rng(3)
def nz(P,f,seed):
    r=np.random.default_rng(seed);o=0
    for _ in range(5): d=r.normal(size=3);d/=np.linalg.norm(d);o=o+np.sin(P@d*f*(.7+.6*r.random())+r.random()*6.28)
    return o/5
j=bind;X=A(1,0,0);Zf=A(0,0,1)
def torso(P):
    d,t=cap(P,j['pelvis']+A(0,-.02,0),j['belly'],.182,.158,(Zf,1.14));e,t2=cap(P,j['belly'],j['chest']+A(0,.05,0),.150,.165,(Zf,1.22));d=smin(d,e,.09)
    s,_=cap(P,j['shoulder_L']-A(.05,0,0),j['shoulder_R']+A(.05,0,0),.092,.092);d=smin(d,s,.10);n,_=cap(P,j['neck']-A(0,.05,.03),j['neck']+A(0,.035,.02),.085,.076);d=smin(d,n,.05)
    ax=(j['neck']-j['pelvis']);L=np.linalg.norm(ax);u=((P-j['pelvis'])@ax)/L
    return d-(np.abs(np.sin(u*np.pi/.066))**.6-.6)*.011-nz(P,38,1)*.003
def arm(P,s):
    a,b,c=j['shoulder_'+s],j['elbow_'+s],j['hand_'+s];d,t=cap(P,a,b,.082,.066);e,t2=cap(P,b,b+(c-b)*.86,.066,.050);d=smin(d,e,.035)
    L=np.where(t<1,t*np.linalg.norm(b-a),np.linalg.norm(b-a)+t2*np.linalg.norm(c-b));return d-(np.abs(np.sin(L*np.pi/.062))**.6-.6)*.008-nz(P,45,2)*.003
def legs(P):
    d=None
    for s in 'LR':
        h,k,a=j['hip_'+s],j['knee_'+s],j['ankle_'+s];e,t=cap(P,h,k,.106,.086);f,t2=cap(P,k,a+(k-a)*.16,.084,.093);e=smin(e,f,.05)
        e=e-nz(P,40,4)*.006-nz(P*A(1,2.2,1),75,5)*.0035;d=e if d is None else np.minimum(d,e)
    p,_=cap(P,j['pelvis']+A(-.05,-.02,-.01),j['pelvis']+A(.05,-.02,-.01),.122,.122);return smin(d,p,.06)
def boot(P,s):
    a=j['ankle_'+s];k=j['knee_'+s];u=(k-a)/np.linalg.norm(k-a);d,_=cap(P,a+A(0,.0,-.02),a+u*.09,.062,.066);e,_=cap(P,a+A(0,-.055,-.075),a+A(0,-.07,.17),.052,.042,(A(0,1,0),1.05));f,_=cap(P,a+A(0,-.115,-.10),a+A(0,-.115,.19),.028,.028,(X,.75));return smin(smin(d,e,.03),f,.012)
def glove(P,s):
    h=j['hand_'+s];b=j['elbow_'+s];u=(h-b)/np.linalg.norm(h-b);d,_=cap(P,h-u*.085,h-u*.02,.046,.044);e,_=cap(P,h-A(0,.03,0),h+A(0,.035,0),.045,.043);return smin(d,e,.03)
hd=j['head']
def helmet(P):
    q=(P-hd-A(0,.018,-.012))/A(.108,.118,.132);d=(np.linalg.norm(q,axis=-1)-1)*.112;cut=(P@A(0,-.55,.835)-(hd@A(0,-.55,.835))-.052);low=-(P[...,1]-(hd[1]-.075));d=np.maximum(np.maximum(d,cut),low)
    r,_=cap(P,hd+A(-.085,-.07,-.01),hd+A(-.085,.0,-.02),.030,.034);r2,_=cap(P,hd+A(.085,-.07,-.01),hd+A(.085,.0,-.02),.030,.034);d=smin(d,np.minimum(r,r2),.02)
    v=np.abs(P[...,0]-hd[0]);groove=np.exp(-((v-.036)/.007)**2)*(P[...,1]>hd[1]+.07);return d+groove*.006
def face(P): q=(P-hd-A(0,-.012,.012))/A(.080,.108,.098);d=(np.linalg.norm(q,axis=-1)-1)*.088;n,_=cap(P,hd+A(0,-.09,-.01),j['neck'],.066,.076);c,_=cap(P,hd+A(-.02,-.075,.075),hd+A(.02,-.075,.075),.034,.034);return smin(smin(d,n,.04),c,.03)
def goggle(P): d,_=cap(P,hd+A(-.045,.012,.083),hd+A(.045,.012,.083),.040,.040,(Zf,1.15));b=(np.linalg.norm((P-hd-A(0,.01,.0))/A(.1,.1,.128),axis=-1)-1)*.1;return np.maximum(d,b)
def strap(P): q=(P-hd-A(0,.018,-.012))/A(.108,.118,.132);d=(np.linalg.norm(q,axis=-1)-1.035)*.112;return np.maximum(np.maximum(np.abs(P[...,1]-hd[1]-.016-(P[...,2]-hd[2])*.1)-.017,np.abs(d)-.0075),P[...,2]-hd[2]-.075)
ch=B0['chest'][0]
def pack(P):
    q=(P-j['chest']-ch@A(0,-.05,-.205))@ch;h=A(.125,.20,.065);r=.05;e=np.abs(q)-h+r;d=np.linalg.norm(np.maximum(e,0),axis=-1)+np.minimum(e.max(-1),0)-r;e2=np.abs(q-A(0,-.06,-.075))-A(.09,.10,.03)+.025;d2=np.linalg.norm(np.maximum(e2,0),axis=-1)+np.minimum(e2.max(-1),0)-.025
    return smin(d,d2,.012)-nz(P,42,8)*.003
def straps(P):
    q=(P-j['chest'])@ch;d=torso(P);w=np.abs(np.abs(q[...,0])-.105)-.021;return np.maximum(np.maximum(np.abs(d)-.010,w),np.maximum(-q[...,2]+.0,-q[...,1]-.13))
def mc(f,lo,hi,h):
    g=[np.arange(a,b+h,h) for a,b in zip(lo,hi)];P=np.stack(np.meshgrid(*g,indexing='ij'),-1);F=f(P)
    v,t,_,_=marching_cubes(F,0,spacing=(h,h,h));v=v+np.array(lo);e=.004;n=np.stack([f(v+A(e,0,0))-f(v-A(e,0,0)),f(v+A(0,e,0))-f(v-A(0,e,0)),f(v+A(0,0,e))-f(v-A(0,0,e))],-1);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    return v,t[:,::-1] if np.mean(np.einsum('ij,ij->i',np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]),n[t[:,0]]))<0 else t,n
RED=(196,26,30);DK=(34,38,48);BK=(20,21,24);WH=(228,230,233)
parts=[]
def add(f,lo,hi,h,col,gloss,bones,soft=.05,colf=None):
    v,t,n=mc(f,lo,hi,h);c=np.tile(np.array(col,float),(len(v),1))
    if colf: c=colf(v,c)
    # weights by distance to each bone
    W=np.zeros((len(v),len(names)))
    for b in bones:
        o=B0[b][1];y=B0[b][0][:,1];ln={'pelvis':.12,'belly':.12,'chest':.24,'head':.05,'thigh':.42,'shin':.40,'foot':.02,'arm':.30,'fore':.28,'pole':.1}[b.split('_')[0]]
        a=o-(y*.06 if b in('pelvis','belly','chest') else 0);e=o+y*ln;ab=e-a;tt=np.clip(((v-a)@ab)/(ab@ab),0,1);d=np.linalg.norm(v-a-tt[:,None]*ab,axis=1);W[:,names.index(b)]=np.exp(-(d/soft)**2)+1e-12
    W/=W.sum(1)[:,None];parts.append((v,t,n,c,np.full(len(v),gloss),W));print(f.__name__ if hasattr(f,'__name__') else 'part',len(v))
box=lambda *p,m=.2:(np.min(p,0)-m,np.max(p,0)+m)
def jacket(P):
    d=torso(P);ax=j['belly']-j['pelvis'];ax=ax/np.linalg.norm(ax);hem=-((P-j['pelvis'])@ax)-.075
    d=np.maximum(d,hem)
    for s in 'LR': d=smin(d,arm(P,s),.045)
    return d
def jc(v,c): # dark yoke across the shoulders
    q=(v-j['chest'])@ch;k=np.clip((q[:,1]-.045-.25*np.abs(q[:,0])*0)/.004,0,1)[:,None]*(np.abs(q[:,0])<.30)[:,None];return c*(1-k)+np.array((150,16,22),float)*k
add(jacket,*box(j['hand_L'],j['hand_R'],j['pelvis'],j['neck'],m=.17),.0175,RED,60,['pelvis','belly','chest','arm_L','arm_R','fore_L','fore_R'],.075,jc)
add(legs,*box(j['ankle_L'],j['ankle_R'],j['pelvis'],j['knee_L'],m=.19),.020,DK,30,['pelvis','thigh_L','thigh_R','shin_L','shin_R'],.07)
for s in 'LR':
    add(lambda P,s=s:boot(P,s),*box(j['ankle_'+s],m=.27),.017,(58,62,70),120,['foot_'+s]);add(lambda P,s=s:glove(P,s),*box(j['hand_'+s],m=.13),.016,BK,40,['fore_'+s])
add(helmet,hd-.18,hd+.18,.0125,WH,190,['head']);add(face,hd-A(.13,.24,.17),hd+A(.13,.13,  .16),.017,(38,42,54),20,['head','chest'],.06);add(goggle,hd-A(.13,.08,.0),hd+A(.13,.09,.16),.0105,(214,120,40),255,['head']);add(strap,hd-.17,hd+.17,.0095,BK,30,['head'])
add(pack,*box(j['chest']+ch@A(0,-.05,-.22),m=.30),.019,(40,46,60),30,['chest']);add(straps,*box(j['chest'],m=.30),.013,(30,34,44),30,['chest','belly'],.08)
# --- skis and poles, made directly ---
def rigid(V,T,col,gloss,bone):
    V=np.array(V,float);T=np.array(T);P=V[T];n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;W=np.zeros((len(T)*3,len(names)));W[:,names.index(bone)]=1
    parts.append((P.reshape(-1,3),np.arange(len(T)*3).reshape(-1,3),np.repeat(n,3,0),np.repeat(np.array(col,float).reshape(-1,3) if np.ndim(col)>1 else np.tile(np.array(col,float),(len(T),1)),3,0),np.full(len(T)*3,gloss),W))
for s in 'LR':
    a=j['ankle_'+s];n=34;V=[];T=[];C=[];zs=np.linspace(-.80,1.0,n)
    for z in zs:
        w=.043+.020*((z-.05)/.9)**2;up=0
        if z>.72:up=.62*(z-.72)**1.6
        if z<-.70:up=.5*(-.70-z)**1.5
        if z>.86: w*=np.sqrt(max(1-((z-.86)/.142)**2,.02))
        if z<-.74:w*=np.sqrt(max(1-((-.74-z)/.075)**2,.1))
        for x,y in((-w,0),(w,0),(w,.013),(-w,.013)):V.append(a+A(x,y-.170+up,z))
    for i in range(n-1):
        for k in range(4):
            q=[i*4+k,i*4+(k+1)%4,i*4+4+(k+1)%4,i*4+4+k];T+= [(q[0],q[2],q[1]),(q[0],q[3],q[2])];z=zs[i];top=k==2;c=(196,26,30) if top and (z>.42 or z<-.42) else (238,240,243) if top else (28,30,34);C+=[c,c]
    rigid(V,T,C,150,'foot_'+s)
    V=[];T=[];b0=a+A(0,-.150,0)
    for (z0,z1) in((-.16,-.05),(.13,.20)):
        o=len(V)
        for x in(-.035,.035):
            for y in(-.01,.035):
                for z in(z0,z1):V.append(b0+A(x,y,z))
        for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):T+=[(o+q[0],o+q[1],o+q[2]),(o+q[0],o+q[2],o+q[3])]
    rigid(V,T,(30,32,36),90,'foot_'+s)
    h,t=j['hand_'+s],j['tip_'+s];F=B0['pole_'+s][0];ln=np.linalg.norm(t-h);V=[];T=[]
    def tube(prof,m=8):
        o=len(V)
        for y,r in prof:
            for k in range(m):an=k/m*2*np.pi;V.append(h+F@A(r*np.cos(an),y,r*np.sin(an)))
        for i in range(len(prof)-1):
            for k in range(m):q=[o+i*m+k,o+i*m+(k+1)%m,o+(i+1)*m+(k+1)%m,o+(i+1)*m+k];T.extend([(q[0],q[1],q[2]),(q[0],q[2],q[3])])
    tube([(-.09,.001),(-.088,.019),(.05,.017),(.055,.009),(ln-.02,.0065),(ln,.002)]);g=len(T);tube([(ln-.075,.004),(ln-.070,.045),(ln-.062,.045),(ln-.058,.004)],10)
    P=np.array(V)[np.array(T)];c=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ax=(t-h)/ln;mid=P.mean(1)-h;rad=mid-np.outer(mid@ax,ax)
    if np.mean(np.einsum('ij,ij->i',c,rad))<0:T=[(q[0],q[2],q[1]) for q in T]
    rigid(V,T,(70,74,82),160,'pole_'+s)
V=np.concatenate([p[0] for p in parts]);N=np.concatenate([p[2] for p in parts]);C=np.concatenate([p[3] for p in parts]);Gl=np.concatenate([p[4] for p in parts]);W=np.concatenate([p[5] for p in parts]);o=np.cumsum([0]+[len(p[0]) for p in parts]);T=np.concatenate([p[1]+o[i] for i,p in enumerate(parts)])
# occlusion from the body itself
def body(P): return np.minimum(np.minimum(jacket(P),legs(P)),np.minimum(helmet(P),pack(P)))
ao=np.ones(len(V))
for d in(.03,.07,.14,.24): ao-=np.clip(d-body(V+N*d),0,d)/d*.24
ao=np.clip(ao,.15,1)
out=[]
for p in poses:
    f=frames(p);v=0;n=0
    for i,b in enumerate(names):
        R=f[b][0]@B0[b][0].T;w=W[:,i:i+1];v=v+w*((V-B0[b][1])@R.T+f[b][1]);n=n+w*(N@R.T)
    out.append((v,n/(np.linalg.norm(n,axis=1)[:,None]+1e-9)))
lo=min(v.min() for v,_ in out);hi=max(v.max() for v,_ in out)
raw=b'';pq=0;pn=0
for v,n in out: # each pose is stored as its difference from the one before
    q=np.round((v-lo)/(hi-lo)*4095).astype(int);d=(q-pq).astype('<i2');raw+=np.frombuffer(d.tobytes(),'u1').reshape(-1,3,2).transpose(2,1,0).tobytes();m=(np.round(n*31)*4).astype(int);raw+=((m-pn)%256).astype('u1').T.tobytes();pq=q;pn=m
raw+=np.c_[C,ao*255].round().clip(0,255).astype('u1').tobytes()+Gl.astype('u1').tobytes()+T.astype('<u2').tobytes()
gz=gzip.compress(raw,9);open('out/skier.bin','wb').write(gz);json.dump(dict(v=len(V),t=len(T),poses=len(out),lo=float(lo),hi=float(hi)),open('out/skier.json','w'));print(len(V),len(T),len(gz)//1024,'KB')
np.savez('skier.npz',T=T,C=C,ao=ao,**{f'v{i}':v for i,(v,n) in enumerate(out)},**{f'n{i}':n for i,(v,n) in enumerate(out)})
