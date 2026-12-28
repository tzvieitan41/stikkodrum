# The drum kit of the stage view, built from measurements, with soft shadows baked on its points.
# env/bin/python kit.py  ->  kit.bin + kit.json. Units: metres; x = the drummer's left, y = towards him, z = up.
import bpy, json, sys, math, numpy as np
from mathutils import Matrix, Vector, Euler
from math import sin, cos, pi, radians as rad
MATS=['chrome','shell','head','bhead','rubber','wood','white','skin','shirt','pants','hair','felt','bronze','throne','eye','dark','steel','lamp','clear']
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=int(sys.argv[1]) if len(sys.argv)>1 else 48
w=bpy.data.worlds.new('w'); S.world=w; w.light_settings.distance=.45
G={}; CUR='kit'; I4=np.eye(4)
def unit(v): v=np.asarray(v,float); return v/(np.linalg.norm(v)+1e-12)
def T(x,y,z): m=np.eye(4); m[:3,3]=(x,y,z); return m
def R(ax,a): return np.array(Matrix.Rotation(a,4,ax))
def E(rot,c): m=np.array(Euler(rot,'XYZ').to_matrix().to_4x4()); m[:3,3]=c; return m
def along(a,b):      # a frame at a whose z runs to b
    a=np.asarray(a,float); d=unit(np.asarray(b,float)-a); u=unit(np.cross([0,0,1] if abs(d[2])<.95 else [0,1,0],d)); m=np.eye(4); m[:3,0]=u; m[:3,1]=np.cross(d,u); m[:3,2]=d; m[:3,3]=a; return m
def put(V,F,mat,M=I4,ang=38,grp=None):
    V=np.asarray(V,float); v0=V-V.mean(0); vol=sum(np.cross(v0[f[1]]-v0[f[0]],v0[f[2]]-v0[f[0]])@(v0[list(f)].mean(0)) for f in F if len(set(f))>2 and f[0]!=f[1] and f[1]!=f[2])
    if vol<0: F=[tuple(f)[::-1] for f in F]
    V=V@M[:3,:3].T+M[:3,3]; F=[list(dict.fromkeys(int(i) for i in f)) for f in F]; F=[f for f in F if len(f)>2]
    if np.linalg.det(M[:3,:3])<0: F=[f[::-1] for f in F]
    G.setdefault(grp or CUR,[]).append((V,F,mat,ang))
def rings(X,close=False,capa=True,capb=True):   # rows of points round -> faces
    n,K=len(X),len(X[0]); V=np.concatenate(X); F=[]
    for i in range(n if close else n-1):
        j=(i+1)%n
        for k in range(K): F.append((i*K+k,i*K+(k+1)%K,j*K+(k+1)%K,j*K+k))
    if not close:
        if capa: F.append(tuple(range(K-1,-1,-1)))
        if capb: F.append(tuple((n-1)*K+k for k in range(K)))
    return V,F
def lathe(prof,mat,M=I4,K=24,close=False,ang=38,grp=None,caps=True):
    t=np.arange(K)*2*pi/K; V,F=rings([np.stack([r*np.cos(t),r*np.sin(t),np.full(K,z)],1) for r,z in prof],close,caps,caps); put(V,F,mat,M,ang,grp)
def bent(P,r,mat,K=10,grp=None):      # a round bar through points, corners softened
    P=[np.asarray(p,float) for p in P]; Q=[P[0]]
    for i in range(1,len(P)-1):
        a,b,c=P[i-1],P[i],P[i+1]; s=min(np.linalg.norm(b-a),np.linalg.norm(c-b))*.35; p0,p1=b-unit(b-a)*s,b+unit(c-b)*s
        for t in (0,.25,.5,.75,1): Q.append((1-t)**2*p0+2*t*(1-t)*b+t*t*p1)
    Q.append(P[-1]); t=np.arange(K)*2*pi/K; X=[]; u=None
    for i,q in enumerate(Q):
        d=unit(Q[min(i+1,len(Q)-1)]-Q[max(i-1,0)]); u=unit(np.cross([.3,.2,.9],d)) if u is None else unit(u-d*(u@d)); v=np.cross(d,u); X.append(q+r*(np.cos(t)[:,None]*u+np.sin(t)[:,None]*v))
    V,F=rings(X); put(V,F,mat,I4,50,grp)
def rod(a,b,r,mat,K=10,grp=None): L=float(np.linalg.norm(np.asarray(b,float)-np.asarray(a,float))); c=min(r*.35,.002); lathe([(r-c,0),(r,c),(r,L-c),(r-c,L)] if r>.0055 else [(r,0),(r,L)],mat,along(a,b),K if r>.0045 else min(K,7),grp=grp)
def blob(sx,sy,sz,mat,M=I4,e=.42,K=12,n=6,grp=None):      # a block with round corners
    if max(sx,sy,sz)<.035 and K==12: K,n=8,4
    f=lambda c,p: np.sign(c)*np.abs(c)**p; t=np.arange(K)*2*pi/K+pi/K; X=[]
    for i in range(n+1): a=-pi/2+pi*(i*.94+.03*n)/n; X.append(np.stack([sx*f(np.cos(a),e)*f(np.cos(t),e),sy*f(np.cos(a),e)*f(np.sin(t),e),np.full(K,sz*f(np.sin(a),e))],1))
    V,F=rings(X); put(V,F,mat,M,60,grp)
def slab(O,h,mat,M=I4,b=.0015,grp=None):      # a plate from an outline, edges eased
    O=np.asarray(O,float); c=O.mean(0); n=len(O); d=np.roll(O,-1,0)-np.roll(O,1,0); nn=np.stack([d[:,1],-d[:,0]],1); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; nn*=np.sign((nn*(O-c)).sum())
    X=[np.column_stack([O-nn*q,np.full(n,z)]) for q,z in ((b,0),(0,b),(0,h-b),(b,h))]; V,F=rings(X); put(V,F,mat,M,30,grp)
def rrect(w,l,r,k=4,taper=1.):      # round-cornered outline, centred
    o=[]
    for cx,cy,a0 in ((w/2-r,l/2-r,0),(-w/2+r,l/2-r,pi/2),(-w/2+r,-l/2+r,pi),(w/2-r,-l/2+r,1.5*pi)):
        for i in range(k+1): a=a0+pi/2*i/k; o.append((cx+r*cos(a),cy+r*sin(a)))
    o=np.array(o); o[:,0]*=np.where(o[:,1]<0,taper,1); return o
def wing(M,s=1.,mat='chrome',grp=None):      # a wing nut
    lathe([(.0055*s,0),(.0058*s,.002*s),(.0045*s,.010*s),(.003*s,.011*s)],mat,M,10,grp=grp)
    t=np.arange(8)*2*pi/8
    for q in (-1,1): slab(np.stack([.0095*np.cos(t),.0068*np.sin(t)],1)*s,.0026*s,mat,M@T(q*.0125*s,.0013*s,.0095*s)@R('X',pi/2)@R('Z',q*.45),.0006*s,grp)
def screw(M,L=.02,mat='chrome'): rod(*(np.array([[0,0,0,1],[0,0,L,1]])@M.T)[:,:3],.003,mat,8); wing(M@T(0,0,L-.004),.95,mat)
# ---------- where everything stands (stage3d.js uses the same numbers) ----------
SN=((.27,.44,.62),.178,.14,(rad(-4),rad(3),0)); T1=((.165,.095,.835),.135,.19,(rad(-13),rad(4),0)); T2=((-.165,.095,.835),.152,.21,(rad(-13),rad(-4),0)); FT=((-.50,.44,.47),.203,.38,(rad(-3),rad(-2),0))
HH=((.60,.47,.86),.178); CL=((.55,.050,1.26),.205,(rad(-14),rad(7),0)); CR=((-.40,.015,1.29),.228,(rad(-14),rad(-6),0)); RD=((-.79,.245,1.01),.255,(rad(-14),rad(-10),0))
KP=dict(x=-.092,axle=(.215,.205),hinge=(.505,.030),toe=.240,low=5.,high=17.); HP=dict(dir=unit([.64,-.77,0]),L=.262,low=4.,high=13.)
# ---------- a drum ----------
def hoop(r,z,s,M,K=60): lathe([(r+.0040,z+s*.0095),(r+.0100,z+s*.0122),(r+.0118,z+s*.0113),(r+.0072,z+s*.0080),(r+.0070,z-s*.0040),(r+.0195,z-s*.0062),(r+.0202,z-s*.0082),(r+.0042,z-s*.0085)],'chrome',M,K,True,28)
def skin(r,z,s,M,mat,K=60): lathe([(.0006,z+s*.0016),(r*.3,z+s*.0016),(r*.6,z+s*.0016),(r*.82,z+s*.0016),(r*.92,z+s*.0015),(r*.97,z+s*.0009),(r+.0035,z-s*.0030)],mat,M,K,ang=60,caps=False)
def lug(M,h,kind):       # z: along the shell, x: outwards
    if kind=='tube':
        for q in (-1,1): blob(.0085,.0085,.0095,'chrome',M@T(.0085,0,q*h*.36),.7)
        rod(*[(M@np.array([.0150,0,q*h*.45,1]))[:3] for q in (-1,1)],.0052,'chrome',10)
    else: blob(.0062,.0115,.031,'chrome',M@T(.0035,0,0),.55); blob(.0085,.0070,.0215,'chrome',M@T(.0105,0,0),.75); 
def drum(D,lugs,kind='lug',shell='shell',bead=False):
    c,r,h,rot=D; M=E(rot,c); z=h/2; K=60
    p=[(r,-z+.004),(r,z-.004)] if not bead else [(r,-z+.004),(r,-.016),(r+.004,-.010),(r+.0045,0),(r+.004,.010),(r,.016),(r,z-.004)]; lathe(p,shell,M,K,caps=False)
    skin(r,z,1,M,'head'); skin(r,-z,-1,M,'clear'); hoop(r,z,1,M); hoop(r,-z,-1,M)
    for k in range(lugs):
        A=M@R('Z',2*pi*(k+.5)/lugs)@T(r,0,0); both=h>.17
        for q in ((1,-1) if both else (0,)): lug(A@T(0,0,q*(z-.055)),h if not both else .06,kind)
        for q in (1,-1):
            zt=q*(z+.001); a=(A@np.array([.0145,0,zt,1]))[:3]; b=(A@np.array([.0145,0,q*(z-.075) if both else q*h*.3,1]))[:3]; rod(a,b,.0026,'chrome',8); B=along(a,a+(a-b)); lathe([(.0068,-.0012),(.0066,.0008),(.0044,.0014),(.0042,.0068)],'chrome',B,8); blob(.0030,.0030,.0052,'chrome',B@T(0,0,.0105),.3,4,3)
    lathe([(.0002,.0032),(.0125,.0030),(.0140,.0016),(.0142,.0)],'chrome',M@R('Z',-pi/2+(pi/lugs if lugs%4==0 else 0))@T(r,0,0)@R('Y',pi/2),20); return M
M=drum(SN,10,'tube','steel',True)
# the snare's strainer and its wires
A=M@R('Z',rad(-126))@T(.178,0,0); slab(rrect(.026,.062,.006),.012,'chrome',A@T(.0,0,-.012)@R('Y',pi/2)@R('Z',pi/2)); bent([(A@np.array([x,0,z_,1]))[:3] for x,z_ in ((.012,.0),(.024,.012),(.026,.046))],.0034,'chrome',8); lathe([(.006,0),(.0075,.003),(.0075,.010),(.006,.013)],'dark',A@T(.012,0,-.048)@R('Y',pi/2),14)
for k in range(12): y=(k-5.5)*.0036; Mw=M@R('Z',rad(-126)); rod((Mw@np.array([-.150,y,-.0745,1]))[:3],(Mw@np.array([.150,y,-.0745,1]))[:3],.0008,'chrome',5)
M1=drum(T1,6); M2=drum(T2,6); M=drum(FT,8)
for k in range(3):       # the floor tom's legs
    A=M@R('Z',-pi/2+2*pi*k/3+pi/8*0+.39)@T(.203,0,0); blob(.011,.019,.026,'chrome',A@T(.009,0,-.055),.4); B=A@T(.024,0,0); P=[(B@np.array([x,0,z,1]))[:3] for x,z in ((0,.04),(0,-.30),(.022,-.36))]; g=P[-1].copy(); g[2]=.022; g[:2]+=(P[-1]-P[0])[:2]*.10; bent(P+[g],.0056,'chrome',10); lathe([(.012,0),(.0135,.004),(.0125,.020),(.0075,.030)],'rubber',T(g[0],g[1],0),14); screw(A@T(.020,0,-.055)@R('Y',pi/2),.018)
# ---------- the bass drum ----------
KC=E((pi/2,0,0),(0,-.08,.29)); r=.28; lathe([(r,-.190),(r,.190)],'shell',KC,96,caps=False)
for s in (1,-1):
    lathe([(r+.0010,s*.176),(r+.0010,s*.222),(r+.0035,s*.2245),(r+.0120,s*.2245),(r+.0145,s*.2220),(r+.0145,s*.180),(r+.0120,s*.1765)],'shell',KC,96,True,30); lathe([(r+.0152,s*.206),(r+.0152,s*.194)],'steel',KC,96,caps=False,ang=60)
    lathe([(.0006,s*.2125),(r*.4,s*.2125),(r*.7,s*.2125),(r*.9,s*.2125),(r*.965,s*.2105),(r+.0012,s*.205)],'bhead' if s>0 else 'head',KC,96,ang=60,caps=False)
    for k in range(10):
        A=KC@R('Z',2*pi*(k+.5)/10)@T(r,0,0); blob(.0105,.0100,.0050,'chrome',A@T(.0125,0,s*.2265),.45); blob(.0032,.0092,.0200,'chrome',A@T(.0190,0,s*.2105),.4); rod((A@np.array([.0245,0,s*.232,1]))[:3],(A@np.array([.0245,0,s*.118,1]))[:3],.0029,'chrome',8); rod((A@np.array([.0245,-.016,s*.234,1]))[:3],(A@np.array([.0245,.016,s*.234,1]))[:3],.0033,'chrome',8); blob(.0065,.0125,.034,'chrome',A@T(.0045,0,s*.100),.55); blob(.0110,.0078,.0230,'chrome',A@T(.0150,0,s*.100),.75)
bpy.ops.object.text_add(); t=bpy.context.object; t.data.body='StikkoDrum'; t.data.align_x='CENTER'; t.data.align_y='CENTER'; t.data.size=.086; t.data.extrude=.0002; t.data.resolution_u=5
import os
for f in ('/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf','/usr/share/fonts/truetype/google-fonts/Montserrat-Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'):
    if os.path.exists(f): t.data.font=bpy.data.fonts.load(f); break
me=bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get())); put([v.co[:] for v in me.vertices],[p.vertices[:] for p in me.polygons],'white',KC@T(0,0,.2133),20); bpy.data.objects.remove(t)
for s in (-1,1):       # spurs
    blob(.030,.016,.022,'chrome',T(s*.262,-.205,.205)@R('Y',s*.6),.4); a=np.array([s*.262,-.200,.215]); b=np.array([s*.415,-.345,.020]); rod(a,b,.0062,'chrome',12); rod(b,b+unit(b-a)*.016,.0032,'steel',8); lathe([(.0095,0),(.0110,.003),(.0100,.024),(.0066,.030)],'rubber',along(b+unit(b-a)*.008,a),14)
# the tom holder
slab(rrect(.085,.070,.012),.008,'chrome',T(0,.03,.566)); rod((0,.03,.40),(0,.03,.800),.0127,'chrome',18); lathe([(.0185,0),(.0205,.003),(.0205,.030),(.0185,.033)],'chrome',T(0,.03,.574),20); screw(T(0,.050,.590)@R('X',-pi/2),.022); lathe([(.0165,0),(.018,.002),(.018,.016),(.0165,.018)],'chrome',T(0,.03,.665),18); blob(.030,.020,.022,'chrome',T(0,.03,.803),.4)
for s,D,Md in ((1,T1,M1),(-1,T2,M2)):
    q=unit(np.array([0,.03,.80])-np.array(D[0])); inv=np.linalg.inv(Md); l=(inv@np.array([0,.03,.80,1]))[:3]; a=math.atan2(l[1],l[0]); A=Md@R('Z',a)@T(D[1],0,-.010); blob(.009,.021,.028,'chrome',A@T(.007,0,0),.4); e=(A@np.array([.020,0,0,1]))[:3]; bent([(s*.012,.03,.806),((s*.030+e[0])/2+s*.005,.03,.822),e+np.array([0,0,.018]),e-np.array([0,0,.050])],.0060,'chrome',10); screw(A@T(.016,.012,0)@R('X',-pi/2),.016)
# ---------- stands ----------
def collar(x,y,z,ro,a,h=.040): lathe([(ro,0),(ro+.0035,.003),(ro+.0038,h-.008),(ro+.001,h),(ro*.72,h+.004)],'chrome',T(x,y,z),18); screw(T(x,y,z+h*.5)@R('Z',a)@T(ro,0,0)@R('Y',pi/2),.018)
def tripod(x,y,hub,spread,a0,low=.13):
    lathe([(.0165,0),(.0195,.003),(.0195,.034),(.0165,.037)],'chrome',T(x,y,hub-.018),18); lathe([(.0165,0),(.0185,.003),(.0185,.024),(.0165,.027)],'chrome',T(x,y,low-.013),18)
    for k in range(3):
        a=a0+2*pi*k/3; d=np.array([cos(a),sin(a),0]); n=np.array([-sin(a),cos(a),0]); top=np.array([x,y,hub])+d*.021; foot=np.array([x,y,.016])+d*spread; mid=top+(foot-top)*.56
        for q in (-1,1): rod(top+n*q*.0085,foot+n*q*.0085,.0036,'chrome',8); rod(np.array([x,y,low])+d*.020+n*q*.0045,mid+n*q*.0045,.0030,'chrome',7)
        rod(mid-n*.0125,mid+n*.0125,.0030,'steel',7); L=along(foot-d*.012,foot+d*.034+np.array([0,0,-.010])); blob(.0125,.0155,.026,'rubber',L@T(0,0,.012),.6,12,6)
def stand(x,y,top,spread,a0,a1,z1=None): z1=z1 or top*.56; tripod(x,y,.40,spread,a0); rod((x,y,.055),(x,y,z1),.0143,'chrome',18); collar(x,y,z1-.012,.0150,a1); rod((x,y,z1),(x,y,top),.0110,'chrome',16)
def tilter(p,a): blob(.0165,.0125,.0165,'chrome',T(*p)@R('Z',a),.55); lathe([(.0150,-.017),(.0165,-.015),(.0165,.015),(.0150,.017)],'steel',T(*p)@R('Z',a)@R('X',pi/2),20); screw(T(*p)@R('Z',a)@R('X',-pi/2)@T(0,0,.014),.016)
def seat(c,n,L=.05,top=True):       # what holds a cymbal: rod, cup, felts, wing nut
    c=np.asarray(c,float); F=along(c,c+n); rod(c-n*L,c+n*.052,.0039,'steel',10); lathe([(.0070,-.026),(.0155,-.018),(.0160,-.0155),(.006,-.0150)],'chrome',F,18); lathe([(.0060,-.0145),(.0165,-.0140),(.0170,-.0040),(.0060,-.0035)],'felt',F,18)
    if top: b=.0165; lathe([(.0060,b),(.0165,b+.0005),(.0168,b+.0110),(.0060,b+.0115)],'felt',F,18); wing(F@T(0,0,b+.0125),1.15)
def cymn(C): return (E(C[2],(0,0,0))@np.array([0,0,1,0]))[:3]
for C,x,y,a0,a1,sp in ((CL,CL[0][0]+.030,CL[0][1]+.05,.5,2.4,.27),(RD,RD[0][0]-.05,RD[0][1]+.085,1.4,.8,.26)):
    n=cymn(C); p=np.array(C[0])-n*.058; tilter(p,.3); q=np.array([x,y,p[2]-.075]); stand(x,y,q[2],sp,a0,a1); bent([q,(x,y,p[2]-.045),p],.0085,'chrome',12); collar(x,y,q[2]-.035,.0112,a1+.6,.030); seat(C[0],n)
n=cymn(CR); p=np.array(CR[0])-n*.058; x,y=CR[0][0]-.13,CR[0][1]+.13; j=np.array([x,y,1.115]); d=unit(p-j); stand(x,y,1.09,.27,.2,2.0); rod(j-d*.17,p,.0062,'chrome',12); lathe([(.0115,0),(.0135,.003),(.0135,.052),(.0115,.055)],'steel',along(j-d*.185,j),18); tilter(j,math.atan2(d[1],d[0])); tilter(p,.4); seat(CR[0],n); collar(x,y,1.055,.0112,2.6,.030)
# the snare's basket
x,y,z0=SN[0][0],SN[0][1],SN[0][2]-SN[2]/2-.012; Ms=E(SN[3],(x,y,z0)); tripod(x,y,.30,.23,-.5,.10); rod((x,y,.045),(x,y,.40),.0143,'chrome',18); collar(x,y,.385,.0150,2.2); rod((x,y,.39),(x,y,.485),.0108,'chrome',16); blob(.022,.018,.024,'chrome',T(x,y,.488),.45)
for k in range(3): a=.4+2*pi*k/3; A=Ms@R('Z',a); P=[(x,y,.492),(A@np.array([.07,0,-.018,1]))[:3],(A@np.array([.178,0,-.012,1]))[:3],(A@np.array([.189,0,.016,1]))[:3]]; bent(P,.0055,'chrome',10); lathe([(.0075,0),(.0085,.002),(.0085,.030),(.006,.033)],'rubber',along(P[2]+(P[3]-P[2])*.1,P[3]+(P[3]-P[2])*.3),12)
# the hi-hat's stand
x,y,z=HH[0]; tripod(x,y,.36,.25,1.15,.115); rod((x,y,.05),(x,y,.60),.0143,'chrome',18); collar(x,y,.588,.0150,.4); rod((x,y,.60),(x,y,z-.045),.0108,'chrome',16); lathe([(.0110,0),(.0200,.006),(.0225,.012),(.0225,.016),(.012,.017)],'chrome',T(x,y,z-.050),20); lathe([(.006,0),(.0185,.0005),(.0185,.008),(.006,.009)],'felt',T(x,y,z-.033),18); rod((x,y,z-.05),(x,y,z+.21),.0031,'steel',9)
# ---------- pedals: frames stay, boards and beater move ----------
X=KP['x']; ay,az=KP['axle']; hy,hz=KP['hinge']
slab(rrect(.105,.115,.012)+np.array([0,.0]),.006,'dark',T(X,hy+.020,.002)); slab(rrect(.092,.075,.010),.018,'steel',T(X,hy+.040,.008)); 
for q in (-1,1): bent([(X+q*.034,hy,.009),(X+q*.040,.30,.007),(X+q*.058,ay+.01,.007)],.0045,'steel',8); blob(.0085,.015,.105,'dark',T(X+q*.060,ay,.108),.4); lathe([(.010,-.011),(.0125,-.009),(.0125,.009),(.010,.011)],'chrome',T(X+q*.060,ay,az)@R('Y',pi/2),18)
rod((X-.058,ay,az),(X+.058,ay,az),.0055,'steel',12); slab(rrect(.120,.060,.010),.006,'dark',T(X,ay-.02,.002)); blob(.022,.030,.007,'chrome',T(X,.158,.026),.4); screw(T(X+.03,.17,.030),.014)
P=[]                                                 # the spring at the side
for i in range(48): a=i*1.05; P.append((X+.074+.0065*cos(a),ay+.012+.0065*sin(a),.085+i*.0021))
X_=[]
for i,p in enumerate(P): t=np.arange(4)*pi/2; o=unit(np.array(p)-np.array([X+.074,ay+.012,p[2]])); X_.append(np.array(p)+.0012*(np.cos(t)[:,None]*o+np.sin(t)[:,None]*np.array([0,0,1.])))
V_,F_=rings(X_); put(V_,F_,'chrome',I4,80); rod((X+.074,ay+.012,.18),(X+.074,ay+.012,.205),.0022,'chrome',6); rod((X+.074,ay+.012,.045),(X+.074,ay+.012,.088),.0022,'chrome',6)
def board(L,grp,w=.088):       # the plate: from its hinge (0,0,0) along -y, L long
    slab(rrect(w,L,.016,5,.90),.006,'steel',T(0,-L/2,0),.0015,grp)
    for k in range(7): slab(rrect(w*.62,.0075,.0035,3),.0016,'dark',T(0,-.045-k*(L-.10)/6.2,.0055),.0005,grp)
    lathe([(.0045,-w/2),(.0050,-w/2+.002),(.0050,w/2-.002),(.0045,w/2)],'chrome',R('Y',pi/2),10,grp=grp); slab(rrect(w*.72,.012,.004,3),.0100,'dark',T(0,-L+.010,.0055),.001,grp)
L=hy-KP['toe']; board(L,'kpB')
CUR='kpH'       # the beater, its shaft and the wheel, turning about the axle (0,0,0); drawn as it meets the head
lathe([(.0235,-.0105),(.0250,-.0095),(.0225,-.006),(.0225,.006),(.0250,.0095),(.0235,.0105)],'chrome',T(-.006,0,0)@R('Y',pi/2),24); blob(.0125,.011,.017,'chrome',T(.012,-.002,.010),.45); by,bz=.1605-ay,.345-az
rod((.012,.004,-.018),(.012,by+.004,bz+.030),.0033,'steel',9); Bm=along((.012,by-.0225,bz),(.012,by+.030,bz)); lathe([(.0170,0),(.0215,.0015),(.0225,.006),(.0225,.040),(.0205,.0445),(.012,.045)],'felt',Bm,24)
CUR='kit'
x,y,z=HH[0]; d=HP['dir']; tip=np.array([x,y,0])-d*.030; hin=tip-d*HP['L']; Mh=np.eye(4); Mh[:3,1]=-d; Mh[:3,0]=np.cross(-d,[0,0,1]); Mh[:3,3]=(hin[0],hin[1],0)
slab(rrect(.092,.070,.010),.018,'steel',Mh@T(0,.028,.004)); 
for q in (-1,1): bent([(Mh@np.array(v+[1]))[:3] for v in ([q*.036,.02,.008],[q*.040,-.20,.007],[q*.016,-HP['L']-.020,.040])],.0040,'steel',8)
board(HP['L'],'hpB'); rod((x,y,.045),(x,y,.12),.004,'steel',8)
HP.update(hinge=[float(hin[0]),float(hin[1]),.026])
# ---------- cymbals ----------
def cymbal(n_,c,r,rot,bell,bh,bow,flip=False):
    t=np.concatenate([np.linspace(.03,bell*.72,5),np.linspace(bell*.80,bell*1.12,7),np.linspace(bell*1.35,.93,10),[.965,.985,1.]]); K=80
    z=lambda t: bow*r*(1-t**2.1)+bh*r*np.clip(1-(t/(bell*1.06))**2.6,0,1)**.62
    def sm(t): return np.mean([z(np.clip(t+q*bell*.07,0,1)) for q in (-1,-.5,0,.5,1)],0)
    th=lambda t: .0010+.0010*(1-t); top=[(r*a,sm(a)+th(a)/2) for a in t]; bot=[(r*a,sm(a)-th(a)/2) for a in t[::-1]]; M=E(rot,c)@(R('X',pi) if flip else I4); lathe(top+bot,'bronze',M,K,True,50,grp=n_)
cymbal('hhB',(HH[0][0],HH[0][1],HH[0][2]-.016),HH[1],(0,0,0),.235,.075,.050,True); cymbal('hhT',HH[0],HH[1],(0,0,0),.235,.080,.052)
for n_,C,b,bh in (('crashL',CL,.200,.075),('crashR',CR,.200,.075),('ride',RD,.235,.082)): cymbal(n_,C[0],C[1],C[2],b,bh,.062)
x,y,z=HH[0]; zt=z+.0235       # the clutch goes with the top hi-hat
lathe([(.0055,0),(.0155,.0005),(.0158,.0085),(.0055,.009)],'felt',T(x,y,zt-.001),18,grp='hhT'); lathe([(.0075,0),(.0110,.001),(.0110,.007),(.0085,.008),(.0085,.036),(.0070,.038)],'chrome',T(x,y,zt+.009),18,grp='hhT'); CUR='hhT'; screw(T(x,y,zt+.034)@R('Z',1.2)@T(.007,0,0)@R('Y',pi/2),.013); CUR='kit'
# ---------- a stick, lying along x from its butt ----------
def stick():
    prof=[(.0001,0),(.0045,.0008),(.0068,.0035),(.0073,.009)]+[(.00735,.05*k) for k in range(1,6)]+[(.0073,.285),(.0066,.320),(.0054,.350),(.0040,.374),(.0033,.386),(.0034,.390),(.0048,.394),(.0056,.399),(.0053,.404),(.0036,.4075),(.0001,.409)]; lathe(prof,'wood',R('Y',pi/2),14,ang=60,grp='stick')
stick(); rod((0,0,0),(1,0,0),.0030,'steel',6,grp='link')      # one metre of chain, for the page to stretch from the wheel to the board
# ---------- the lamps over the stage ----------
CUR='rig'; ty,tz=3.35,3.62
for dy,dz in ((-.13,-.13),(.13,-.13),(-.13,.13),(.13,.13)): rod((-4.2,ty+dy,tz+dz),(4.2,ty+dy,tz+dz),.024,'dark',8)
for k in range(28):
    x0=-4.2+k*.3; e=1 if k%2 else -1
    for a,b in (((0,-.13,-.13*e),(.3,-.13,.13*e)),((0,.13,-.13*e),(.3,.13,.13*e)),((0,-.13*e,-.13),(.3,.13*e,-.13))): rod(np.array([x0,ty,tz])+np.array(a),np.array([x0,ty,tz])+np.array(b),.010,'dark',5)
LAMPS=[]
for x0,aim in ((-2.0,(.7,0,0)),(-.95,(.35,.3,0)),(0,(0,.4,0)),(.95,(-.35,.3,0)),(2.0,(-.7,0,0))):
    p=np.array([x0,ty-.05,tz-.36]); M=along(p,aim); lathe([(.050,-.13),(.075,-.11),(.088,-.02),(.092,.10),(.095,.105),(.095,.115),(.083,.115),(.080,.075)],'dark',M,22,ang=30,caps=False); lathe([(.0006,.078),(.079,.078)],'lamp',M,22,caps=False); bent([p+np.array([.105,0,.0]),p+np.array([.105,0,.20]),p+np.array([-.105,0,.20]),p+np.array([-.105,0,0])],.008,'dark',6); rod(p+np.array([0,0,.20]),(x0,ty-.05,tz-.13),.010,'dark',6); LAMPS.append((p+unit(np.array(aim)-p)*.11).round(3).tolist())
# ---------- to the page ----------
O={}; tot=0
for n_,L in G.items():
    V=[];F=[];mi=[];n0=0;sh=[]; ob=[]
    for v,f,m,ang in L:
        me=bpy.data.meshes.new('m'); me.from_pydata(v.tolist(),[],f); me.validate(); me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m)); o=bpy.data.objects.new('m',me); S.collection.objects.link(o)
        for p in me.polygons: p.use_smooth=True
        ed=np.zeros(len(me.edges)*2,int); me.edges.foreach_get('vertices',ed)
        import bmesh; bm=bmesh.new(); bm.from_mesh(me)
        for e in bm.edges: e.smooth = len(e.link_faces)==2 and e.calc_face_angle(0)<rad(ang)
        bm.to_mesh(me); bm.free(); ob.append(o)
    bpy.ops.object.select_all(action='DESELECT'); 
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active=ob[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=n_; O[n_]=o
fl=bpy.data.meshes.new('fl'); fl.from_pydata([(-6,-6,0),(6,-6,0),(6,6,0),(-6,6,0)],[],[(0,1,2,3)]); fo=bpy.data.objects.new('fl',fl); S.collection.objects.link(fo)
B=bytearray(); H={}
for n_,o in O.items():
    solo=n_ in ('stick','link','kpB','kpH','hpB','rig')
    for m,q in O.items(): q.hide_render = (m!=n_) if solo else m in ('stick','link','kpB','kpH','hpB','rig')
    fo.hide_render=solo; me=o.data; me.color_attributes.new('ao','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=me.color_attributes['ao']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    me.calc_loop_triangles(); L=np.array([t.loops for t in me.loop_triangles]).ravel(); vi=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); co=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nr=np.zeros(len(me.loops)*3); me.corner_normals.foreach_get('vector',nr); nr=nr.reshape(-1,3); ca=np.zeros(len(me.loops)*4); me.color_attributes['ao'].data.foreach_get('color',ca); ca=ca.reshape(-1,4)[:,0]
    mi=np.array([t.material_index for t in me.loop_triangles]).repeat(3); nm=np.array([MATS.index(m.name) for m in me.materials]); P=co[vi[L]]; lo,hi=P.min(0),P.max(0)
    # one shadow value for all the corners of a point with nearly the same normal
    rec=np.zeros(len(P),dtype=[('p','<u2',3),('m','u1'),('a','u1'),('n','i1',3),('z','i1')]); rec['p']=np.round((P-lo)/np.maximum(hi-lo,1e-6)*65535); rec['m']=nm[mi]; rec['n']=np.clip(np.round(nr[L]*127),-127,127)
    u,inv=np.unique(rec,return_inverse=True); inv=inv.ravel(); a=np.bincount(inv,ca[L])/np.bincount(inv); a=np.maximum(a,.12); u['a']=np.clip(np.round(a*255),0,255); wide=len(u)>65535
    while len(B)%4: B.append(0)
    p=len(B); B+=u.tobytes()
    while len(B)%4: B.append(0)
    q=len(B); B+=inv.astype('<u4' if wide else '<u2').tobytes(); H[n_]=dict(v=p,nv=len(u),i=q,ni=len(inv),wide=wide,lo=lo.round(5).tolist(),hi=hi.round(5).tolist()); tot+=len(inv)//3; print(n_,'tris',len(inv)//3,'points',len(u),'ao %.2f'%a.mean())
# where a stick lands: the middle of a snare, a little towards him on the toms, on the bow or the edge of a cymbal; the bead of the stick rests on the surface
AT={}; HEADS=[]; HN=[]
def spot(d,D,x,y): c,r,h,rot=D; M=E(rot,c); n=M[:3,2]; p=np.array(c)+n*(h/2+.0016); HEADS.append((p).round(4).tolist()+[r]); HN.append(n.round(5).tolist()); z=p[2]-((x-p[0])*n[0]+(y-p[1])*n[1])/n[2]; AT[d]=(np.array([x,y,z])+n*.0060).round(4).tolist()
spot(1,SN,.275,.465); spot(4,T1,.160,.135); spot(5,T2,-.160,.135); spot(6,FT,-.475,.480)
def bow(d,C,x,y,bell,bh,bw):
    c,r=C[0],C[1]; M=E(C[2] if len(C)>2 else (0,0,0),c); g=np.linspace(-1,1,161)*r; X,Y=np.meshgrid(g,g); t=np.hypot(X,Y)/r; k=t<=1; z=bw*r*(1-t**2.1)+bh*r*np.clip(1-(t/(bell*1.06))**2.6,0,1)**.62+.0008; P=(M@np.stack([X[k],Y[k],z[k],0*z[k]+1]))[:3].T; i=np.hypot(P[:,0]-x,P[:,1]-y).argmin(); AT[d]=(P[i]+M[:3,2]*.0060).round(4).tolist()
bow(2,HH,.500,.555,.235,.080,.052); bow(3,HH,.468,.575,.235,.080,.052); bow(7,RD,-.665,.365,.235,.082,.062); bow(8,CR,-.345,.190,.200,.075,.062); bow(9,CL,.490,.190,.200,.075,.062)
CYMS={n_:dict(c=list(C[0]),r=C[1],n=(cymn(C) if len(C)>2 else np.array([0,0,1.])).round(4).tolist()) for n_,C in (('hhT',HH),('crashL',CL),('crashR',CR),('ride',RD))}
open('kit.bin','wb').write(bytes(B)); json.dump(dict(at=AT,heads=HEADS,tilts=HN,cyms=CYMS,mats=MATS,parts=H,kp=KP,hp=dict(hinge=HP['hinge'],dir=HP['dir'].round(4).tolist(),L=HP['L'],low=HP['low'],high=HP['high']),lamps=LAMPS),open('kit.json','w')); print('all',tot,'tris',len(B),'bytes')
