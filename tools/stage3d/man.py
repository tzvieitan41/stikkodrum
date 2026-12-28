# The drummer: a real body (MakeHuman, CC0) sitting at the kit, dressed from the base mesh's own "tights", ready for the page to move.
# python man.py -> man.npz (parts: verts, tris, material, tint, uv, 4 bones + weights) and man.json (joints and grips)
import sys; sys.path.insert(0,'.'); from mhlib import *
from math import radians as rad, sin, cos, pi
rng=np.random.default_rng(3)
V,UV,F,FU,G=base(); T=R+'targets/'
for p,k in (('macrodetails/caucasian-male-young',1),('macrodetails/universal-male-young-averagemuscle-averageweight',.72),('macrodetails/universal-male-young-maxmuscle-averageweight',.28),('head/head-oval',.35),('chin/chin-prominent-incr',.25),('nose/nose-curve-concave',.0),('chin/chin-jaw-drop-decr',.0)):
    if k: target(V,T+p+'.target',k)
P=conv(V); names,W=weights(len(V)); ix={n:i for i,n in enumerate(names)}
bodyv=np.unique(F[G=='body'])
def near(A,B):   # nearest row of B for every row of A
    o=np.zeros(len(A),int)
    for i in range(0,len(A),512): o[i:i+512]=((A[i:i+512,None]-B[None])**2).sum(2).argmin(1)
    return o
bad=np.nonzero(W.sum(1)<.5)[0]; W[bad]=W[bodyv[near(P[bad],P[bodyv])]]; W/=W.sum(1,keepdims=True)
rg=rig(); B=rg['bones']; J=rg['joints']; hd={b:P[J[B[b]['head']]].mean(0) for b in B}; tl={b:P[J[B[b]['tail']]].mean(0) for b in B}
unit=lambda v:np.asarray(v,float)/(np.linalg.norm(v)+1e-12)
def rot(ax,a):
    x,y,z=unit(ax); c,s,t=cos(a),sin(a),1-cos(a); return np.array([[t*x*x+c,t*x*y-s*z,t*x*z+s*y],[t*x*y+s*z,t*y*y+c,t*y*z-s*x],[t*x*z-s*y,t*y*z+s*x,t*z*z+c]])
def swing(a,b):
    a,b=unit(a),unit(b); c=np.cross(a,b); s=np.linalg.norm(c); return np.eye(3) if s<1e-7 else rot(c,np.arctan2(s,a@b))
def M4(Rm,h): M=np.eye(4); M[:3,:3]=Rm; M[:3,3]=h-Rm@h; return M
ap=lambda M,p:(M[:3,:3]@np.asarray(p).T).T+M[:3,3]
order=[]; 
def visit(b):
    if b in order: return
    if B[b]['parent']: visit(B[b]['parent'])
    order.append(b)
for b in B: visit(b)
# ---------- 1. fingers closed round a stick (in the rest pose, arms along the body) ----------
GL={b:np.eye(4) for b in B}
def fk(rules,root=np.eye(4)):
    o={}
    for b in order:
        p=o[B[b]['parent']] if B[b]['parent'] else root; o[b]=p
        if b in rules: h=ap(p,hd[b]); o[b]=M4(rules[b](p,h),h)@p
    return o
hand={}
rules={}
# the stick lies across the palm, from the first finger to the heel of the hand; every finger is bent until its pad rests on it and nothing goes through it
def seg(p,q,a,d):      # least distance between a bone p-q and the stick's axis
    t=np.linspace(0,1,9)[:,None]; x=p+(q-p)*t-a; return np.linalg.norm(x-(x@d)[:,None]*d,axis=1)
def search(f,x,st,n=2500):
    r_=np.random.default_rng(4); x=np.array(x,float); st=np.array(st,float); c=f(x)
    for k in range(n):
        y=x+r_.normal(size=len(x))*st*(r_.random(len(x))<.6); cy=f(y)
        if cy<c: x,c=y,cy
        if k%400==399: st=st*.6
    return x,c
for s in 'RL':
    wr=hd['wrist.'+s]; along=unit(hd['finger3-1.'+s]-wr); kn=unit(hd['finger5-1.'+s]-hd['finger2-1.'+s]); d3=unit(tl['finger3-3.'+s]-hd['finger3-3.'+s]); d1=unit(tl['finger3-1.'+s]-hd['finger3-1.'+s]); ax=kn*np.sign(kn@np.cross(d1,d3)); back=unit(np.cross(along,ax)); back=-back if back@d3>0 else back; side=-kn; rad_=unit(side-along*(side@along)-back*(side@back)); pt=lambda x,y,z: wr+along*x+back*y+rad_*z
    A,Bq=pt(.035,-.0325,-.040),pt(.114,-.0345,.040); d=unit(Bq-A); hand[s]=dict(flex=ax,back=back,along=along,front=Bq,dir=d); RS=.0070
    for f,pref in ((2,(30,58,34)),(3,(46,82,40)),(4,(50,84,42)),(5,(58,84,46))):
        J_=[hd[f'finger{f}-{k}.{s}'] for k in (1,2,3)]+[tl[f'finger{f}-3.{s}']]
        def chain(a):
            o=[J_[0]]; R_=np.eye(3)
            for k in range(3): R_=rot(ax,rad(a[k]))@R_; o.append(o[-1]+R_@(J_[k+1]-J_[k]))
            return o
        def cost(a):
            o=chain(a); pad=o[2]*.35+o[3]*.65; v=pad-A; v=v-d*(v@d); D=np.linalg.norm(v); c=((D-RS-.0066-(f==5)*.006)/(.0008 if f<5 else .006))**2+(30 if f<4 else 6 if f==4 else .5)*max(0,(.55 if f<4 else .1)+(v/D)@back)**2
            for k,rr in ((0,.0090),(1,.0078),(2,.0068)): c+=(np.maximum(0,RS+rr-.0008-seg(o[k],o[k+1],A,d))**2).sum()/.0012**2
            return c+sum(((a[k]-pref[k])/22)**2 for k in range(3))*.5+max(0,a[0]-85)**2+max(0,a[1]-108)**2+max(0,a[2]-68)**2+max(0,8-a[2])**2+max(0,10-a[0])**2
        a,c=search(cost,pref,(12,14,10)); print('finger',s,f,a.round(0),'cost',round(c,2))
        for k in range(3): rules[f'finger{f}-{k+1}.{s}']=(lambda p,h,ax=ax,a=a[k]: rot(ax,rad(a)))
    # the thumb lies along the stick, on the other side of it from the first finger
    J_=[hd[f'finger1-{k}.{s}'] for k in (1,2,3)]+[tl[f'finger1-3.{s}']]; per=unit(np.cross(d,back)); per=per*np.sign(per@rad_); goal=A+d*((pt(.104,-.034,.031)-A)@d)+per*(RS+.0062)+back*.0015
    def tchain(x):
        o=[J_[0]]; R_=np.eye(3); Rs=[]
        for k in range(3): v=x[3*k:3*k+3]; n_=np.linalg.norm(v); R_=(rot(v,n_) if n_>1e-6 else np.eye(3))@R_; Rs.append(R_); o.append(o[-1]+R_@(J_[k+1]-J_[k]))
        return o,Rs
    def tcost(x):
        o,_=tchain(x); pad=o[2]*.35+o[3]*.65; t_=unit(o[3]-o[2]); c=(np.linalg.norm(pad-goal)/.0015)**2+12*(1-abs(t_@d))**2
        for k,rr in ((1,.0095),(2,.0080)): c+=(np.maximum(0,RS+rr-.0018-seg(o[k],o[k+1],A,d))**2).sum()/.0012**2
        return c+(x[:3]@x[:3])*5+(x[3:6]@x[3:6])*1.6+(x[6:]@x[6:])*1.6
    x,c=search(tcost,np.zeros(9),np.full(9,.18),6000); print('thumb',s,np.degrees(x).round(0),'cost',round(c,2)); _,Rs=tchain(x)
    for k in range(3): rules[f'finger1-{k+1}.{s}']=(lambda p,h,Q=Rs[k],p0=(Rs[k-1] if k else np.eye(3)): Q@p0.T)
fing=fk(rules); 
def skin(Pt,Wt,mats): 
    A=np.stack([mats[n] for n in names]); M=np.tensordot(Wt,A,1); return np.einsum('nij,nj->ni',M[:,:3,:3],Pt)+M[:,:3,3]
P0=P.copy(); P=skin(P,W,fing).astype(float)
# ---------- 2. cloth from the tights, still standing ----------
def sub(F,ATT):    # every quad into four
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]),1); u,inv=np.unique(e,axis=0,return_inverse=True); inv=inv.ravel(); n=len(ATT[0]); m=len(F); E=[n+inv[i*m:(i+1)*m] for i in range(4)]; c=n+len(u)+np.arange(m)
    NF=np.concatenate([np.stack([F[:,0],E[0],c,E[3]],1),np.stack([F[:,1],E[1],c,E[0]],1),np.stack([F[:,2],E[2],c,E[1]],1),np.stack([F[:,3],E[3],c,E[2]],1)]); return NF,[np.concatenate([a,a[u].mean(1),a[F].mean(1)]) for a in ATT]
def compact(F,ATT): u,i=np.unique(F,return_inverse=True); return i.reshape(F.shape),[a[u] for a in ATT]
def edges(F): e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); e=e[e[:,0]!=e[:,1]]; s=np.sort(e,1); u,c=np.unique(s,axis=0,return_counts=True); return u,u[c==1]
def smooth(X,F,k,lam=.5,hold=None,rim=True):
    u,b=edges(F); n=len(X); isb=np.zeros(n,bool); isb[b.ravel()]=True; e=u[~(isb[u].all(1))] if rim else u; X=X.copy()
    dg=np.zeros(n); src=np.concatenate([e[:,0],e[:,1]]); dst=np.concatenate([e[:,1],e[:,0]]); keep=~isb[dst]; src,dst=src[keep],dst[keep]; bs=np.concatenate([b[:,0],b[:,1]]); bd=np.concatenate([b[:,1],b[:,0]]); src=np.concatenate([src,bs]); dst=np.concatenate([dst,bd]); np.add.at(dg,dst,1); dg[dg==0]=1
    for _ in range(k):
        S=np.zeros_like(X); np.add.at(S,dst,X[src]); D=(S/dg.reshape(-1,*[1]*(X.ndim-1))-X)*lam; 
        if hold is not None: D*=hold[:,None]
        X+=D
    return X
def normals(X,F):
    n=np.cross(X[F[:,2]]-X[F[:,0]],X[F[:,3]]-X[F[:,1]]); N=np.zeros_like(X); 
    for k in range(4): np.add.at(N,F[:,k],n)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
tf=F[G=='helper-tights']; tf,(TX,TW)=compact(tf,[P,W]); c=TX[tf].mean(1)
S=hd['upperarm01.L']; E=hd['lowerarm01.L']; WR=hd['wrist.L']; axs=np.where(c[:,:1]>0,1,-1); cm=c*np.concatenate([axs,np.ones((len(c),2))],1); arm=((cm-S)@unit(E-S))/np.linalg.norm(E-S); isarm=TW[tf].mean(1)[:,[ix[n] for n in ix if 'arm0' in n or 'wrist' in n]].sum(1)>.35
NECK=lambda x,y:.692+.50*(y+.02)      # the neck line: lower in front
ti=np.nonzero(G=='helper-tights')[0]
shirtf=tf[((isarm&(arm<1.05))|(~isarm&(c[:,2]>.02)))&(c[:,2]<NECK(c[:,0],c[:,1])+.03)]
def trim(f,x,w,val):     # cut the cloth where val turns negative, with a straight edge: points just outside move onto the line
    v=val(x); u,_=edges(f); inn=v>=0; keepf=inn[f].any(1); f=f[keepf]; used=np.zeros(len(x),bool); used[f.ravel()]=True; mv=used&~inn; nb=np.zeros((len(x),3)); nv=np.zeros(len(x)); ct=np.zeros(len(x))
    for a_,b_ in ((0,1),(1,0)): k=mv[u[:,a_]]&inn[u[:,b_]]; np.add.at(nb,u[k,a_],x[u[k,b_]]); np.add.at(nv,u[k,a_],v[u[k,b_]]); np.add.at(ct,u[k,a_],1)
    k=mv&(ct>0); m=nb[k]/ct[k,None]; mvv=nv[k]/ct[k]; t=(mvv/(mvv-v[k]))[:,None]; x=x.copy(); x[k]=m+(x[k]-m)*t; lone=mv&(ct==0); f=f[~lone[f].any(1)]; return compact(f,[x,w])
def armof(x): sx_=np.where(x[:,:1]>0,1,-1); return ((x*np.concatenate([sx_,np.ones((len(x),2))],1)-S)@unit(E-S))/np.linalg.norm(E-S)
legs=[ix[n] for n in ix if 'leg' in n or 'foot' in n or 'toe' in n]
pantf=tf[(c[:,2]<.16)&(c[:,2]>-.735)&~isarm]; shoef=tf[(c[:,2]<=-.715)&~isarm]
def cloth(f,off,it,up=1,it2=4,k0=None):
    f,(x,w)=compact(f,[TX,TW]); x=smooth(x,f,3); 
    for _ in range(up): f,(x,w)=sub(f,[x,w])
    N=normals(x,f); o=off(x) if callable(off) else off; x=x+N*(o[:,None] if np.ndim(o) else o); x=smooth(x,f,it); return f,x,w
def noise(X,sc,seed=0):
    r=np.random.default_rng(seed); o=np.zeros(len(X))
    for k in range(10): d=unit(r.normal(size=3)); o+=np.sin((X@d)*2*pi/sc*r.uniform(.7,1.4)+r.uniform(0,7))
    return o/3.2
sf,sx,sw=cloth(shirtf,lambda x:.014+.013*np.clip((.45-x[:,2])/.4,0,1)+.012*np.clip((np.abs(x[:,0])-.22)/.12,0,1),14)
inarm=lambda x,w: w[:,[ix[n] for n in ix if 'arm0' in n]].sum(1)
sf,(sx,sw)=trim(sf,sx,sw,lambda x:np.where(np.abs(x[:,0])>.20,(.70-armof(x))*.25,x[:,2]-.070-.045*np.clip((.02-x[:,1])/.08,0,1))); sf,(sx,sw)=trim(sf,sx,sw,lambda x:NECK(x[:,0],x[:,1])-x[:,2])
_,b_=edges(sf); rim=np.unique(b_); sl=rim[(np.abs(sx[rim,0])>.20)&(armof(sx[rim])>.35)]; sg=np.where(sx[sl,:1]>0,1,-1); ex_=unit(E-S)*np.concatenate([sg,np.ones((len(sl),2))],1); sx[sl]+=ex_*((.70-armof(sx[sl]))*np.linalg.norm(E-S))[:,None]
pf,px,pw=cloth(pantf,lambda x:.013+.008*np.clip((-.35-x[:,2])/.35,0,1),8)
hf,hx,hw=cloth(shoef,.011,10)
# ---------- 3. skin: head, neck and arms ----------
bf=F[G=='body']; bu=FU[G=='body']; c=P[bf].mean(1); w=W[bf].mean(1); axs=np.where(c[:,:1]>0,1,-1); cm=c*np.concatenate([axs,np.ones((len(c),2))],1); arm=((cm-S)@unit(E-S))/np.linalg.norm(E-S); isarm=w[:,[ix[n] for n in ix if 'arm0' in n or 'wrist' in n or 'metac' in n or 'finger' in n]].sum(1)>.35
keep=(isarm&(arm>.56))|((c[:,2]>NECK(c[:,0],c[:,1])-.055)&(np.abs(c[:,0])<.135)&~isarm)
bid=np.nonzero(keep)[0]; skf=bf[bid]; sku=bu[bid]
NB=normals(P,bf); aa=armof(P); PS=P-NB*(.007*np.clip((.76-aa)/.10,0,1)*(np.abs(P[:,0])>.22))[:,None]      # under the sleeve the arm is a little thinner, so it never shows through
# ---------- 4. hair: a cap over the scalp, thin at the hair line ----------
gi=np.nonzero(G=='body')[0]; allf=np.arange(len(F)); sc=np.array(layer('scalp_solid')); sc=sc[sc<len(F)]
HL=lambda x: x[:,1]-np.interp(x[:,2]+.10*np.maximum(0,np.abs(x[:,0])-.035)*0,[.79,.80,.835,.868,.884,.897],[-.060,-.074,-.083,-.092,-.120,-.200])      # behind this line there is hair
hrf,(hrx,hrw)=compact(F[sc],[P,W]); 
for _ in range(2): hrf,(hrx,hrw)=sub(hrf,[hrx,hrw]); hrx=smooth(hrx,hrf,1,.4)
hrf,(hrx,hrw)=trim(hrf,hrx,hrw,HL); hrx=smooth(hrx,hrf,2,.5); u,b=edges(hrf); isb=np.zeros(len(hrx)); isb[np.unique(b)]=1; dist=np.full(len(hrx),9.); dist[isb>0]=0
for _ in range(60):
    for a_,b_ in ((0,1),(1,0)): L_=np.linalg.norm(hrx[u[:,0]]-hrx[u[:,1]],axis=1); np.minimum.at(dist,u[:,a_],dist[u[:,b_]]+L_)
N=normals(smooth(hrx,hrf,8),hrf); top=np.clip((hrx[:,2]-.855)/.06,0,1); frontal=np.clip((-.02-hrx[:,1])/.10,0,1)*top
th=(.0008+(.0055+.013*top+.007*frontal)*np.clip(dist/.040,0,1)**.8); lock=noise(hrx*np.array([1.,.30,.45]),.011,5)*.6+noise(hrx*np.array([1.,.4,.6]),.022,6)*.5; hrx=hrx+N*(th*(1+.20*lock*np.clip(dist/.015,0,1)))[:,None]; hrt=.75+.45*np.clip(.5+.5*noise(hrx*np.array([1.,.22,.35]),.006,8),0,1)
eyes=[]
for s in 'lr':
    q=P[np.unique(F[G==f'helper-{s}-eye'])]; ce=(q.max(0)+q.min(0))/2; r=(q.max(0)-q.min(0))[2]/2; eyes.append((ce,r)); print('eye',s,ce.round(4),round(r,4))
# ---------- 5. sit down ----------
KJ=json.load(open('kit.json')); hipmid=(hd['upperleg01.R']+hd['upperleg01.L'])/2; SIT=np.array([0,1.070,.630]); root=np.eye(4); root[:3,3]=SIT-hipmid
# the soles lie on the pedal boards, pressed down
kp,hp=KJ['kp'],KJ['hp']; HG={'R':np.array([kp['x'],kp['hinge'][0],kp['hinge'][1]]),'L':np.array(hp['hinge'])}; FD={'R':np.array([.03,-1,0]),'L':np.array(hp['dir'])}; LOW={'R':rad(kp['low']),'L':rad(hp['low'])}
hf_=np.unique(hf); rz=hx[:,2].min(); SOLE={s:hd['foot.'+s][2]-rz for s in 'RL'}; TO={};AN={}
for s in 'RL': d=unit(FD[s]); TO[s]=d*cos(LOW[s])+np.array([0,0,sin(LOW[s])]); nn_=np.array([0,0,cos(LOW[s])])-d*sin(LOW[s]); AN[s]=HG[s]+TO[s]*.050+nn_*(SOLE[s]+.0070)
X=np.array([1.,0,0]); rl={'root':lambda p,h:rot(X,rad(-6))}
for b,a in (('spine05',4),('spine04',3),('spine03',2),('spine02',2),('spine01',2),('neck01',4),('neck02',2),('neck03',0),('head',-2)): rl[b]=(lambda p,h,a=a:rot(X,rad(a)))
reach={}
for s in 'RL':
    def thigh(p,h,s=s):      # hip to ankle with the knee up and a little out
        l1=np.linalg.norm(hd['lowerleg01.'+s]-hd['upperleg01.'+s]); l2=np.linalg.norm(hd['foot.'+s]-hd['lowerleg01.'+s]); v=AN[s]-h; L=min(np.linalg.norm(v),l1+l2-.004); n=unit(v); x=(l1*l1-l2*l2+L*L)/(2*L); y=np.sqrt(max(0,l1*l1-x*x)); o=np.array([-.22 if s=='R' else .22,-.25,1.]); o=unit(o-n*(o@n)); K_=h+n*x+o*y; reach[s]=K_; print('leg',s,'knee',K_.round(3),'bend',round(float(np.degrees(np.arccos((l1*l1+l2*l2-L*L)/(2*l1*l2))))),'stretch',round(float(np.linalg.norm(v)/(l1+l2)),2)); return swing(p[:3,:3]@(hd['lowerleg01.'+s]-hd['upperleg01.'+s]),K_-h)
    rl['upperleg01.'+s]=thigh
    rl['lowerleg01.'+s]=lambda p,h,s=s: swing(p[:3,:3]@(hd['foot.'+s]-hd['lowerleg01.'+s]),AN[s]-h)
    rl['foot.'+s]=lambda p,h,s=s: swing(p[:3,:3]@unit((hd['toe3-1.'+s]-hd['foot.'+s])*np.array([1,1,0])),TO[s])
g=fk(rl,root)
for s in 'RL':
    a=ap(g['lowerleg01.'+s],hd['foot.'+s]); print(s,'hip',ap(g['upperleg01.'+s],hd['upperleg01.'+s]).round(3),'knee',ap(g['upperleg01.'+s],hd['lowerleg01.'+s]).round(3),'ankle',a.round(3),'shoulder',ap(g['upperarm01.'+s],hd['upperarm01.'+s]).round(3))
print('head',ap(g['head'],hd['head']).round(3),'crown',ap(g['head'],tl['head']).round(3))
# ---------- 6. fewer bones for the page ----------
BN=['still','chest','neck','head']+[b+s for s in 'RL' for b in ('clav','up1','up2','fo1','fo2','hand')]+['footR','footL','thighR','shinR','thighL','shinL','eyeR','eyeL','lid']
def group(w):
    o=np.zeros((len(w),len(BN))); a=lambda n,k,v: o.__setitem__((slice(None),BN.index(n)),o[:,BN.index(n)]+k*v)
    for n in names:
        v=w[:,ix[n]]
        if not v.any(): continue
        s=n[-1] if n[-2:-1]=='.' else ''; b=n[:-2] if s else n
        if b in ('root','pelvis') or b=='spine05': a('still',1,v)
        elif b in ('upperleg01','upperleg02'): a('thigh'+s,1,v)
        elif b in ('lowerleg01','lowerleg02'): a('shin'+s,1,v)
        elif b=='orbicularis03': a('lid',1,v)
        elif b=='eye': a('eye'+s,1,v)
        elif b=='spine04': a('still',.6,v); a('chest',.4,v)
        elif b=='spine03': a('still',.2,v); a('chest',.8,v)
        elif b in ('spine02','spine01','breast'): a('chest',1,v)
        elif b in ('neck01',): a('chest',.6,v); a('neck',.4,v)
        elif b in ('neck02','neck03'): a('neck',1,v)
        elif b in ('clavicle','shoulder01'): a('clav'+s,1,v)
        elif b=='upperarm01': a('up1'+s,1,v)
        elif b=='upperarm02': a('up2'+s,1,v)
        elif b=='lowerarm01': a('fo1'+s,1,v)
        elif b=='lowerarm02': a('fo2'+s,1,v)
        elif b=='wrist' or 'finger' in b or 'metacarpal' in b: a('hand'+s,1,v)
        elif b=='foot' or b.startswith('toe'): a('foot'+s,1,v)
        else: a('head',1,v)
    i=np.argsort(-o,1)[:,:4]; q=np.take_along_axis(o,i,1); q/=q.sum(1,keepdims=True); return i,q
def seat(x,w): return skin(x,w,g)
def fix(w,k):     # the shirt's hem follows the hips more than the thighs
    w=w.copy(); L=w[:,legs].sum(1); w[:,legs]*=k; w[:,ix['root']]+=L*(1-k); return w
parts={}
def part(n,x,f,w,mat,tint=None,uv=None):
    i,q=group(w); parts[n]=dict(x=x,f=f,bi=i,bw=q,mat=mat,tint=np.ones(len(x)) if tint is None else tint,uv=np.zeros((len(x),2)) if uv is None else uv)
SX=seat(sx,fix(sw,.30)); SX=smooth(SX,sf,10); N=normals(SX,sf); SX=SX+N*(.008*np.clip((.80-SX[:,2])/.08,0,1))[:,None]; low=np.clip((.98-SX[:,2])/.30,0,1); rid=lambda v: 1-2*np.abs(np.clip(v,-1,1)); fold=rid(noise(SX*np.array([.55,.6,1.]),.13,1))*.6+noise(SX,.17,2)*.4; ua=np.clip((np.abs(SX[:,0])-.17)/.05,0,1); SX=SX+N*(fold*(.0030+.0075*low+.0020*ua))[:,None]; SX=smooth(SX,sf,1); part('shirt',SX,sf,fix(sw,.30),'shirt',uv=np.stack([np.clip((sx[:,0]+.6*sx[:,1])/1.4+.5,0,1),np.clip((sx[:,2]-0)/1.0,0,1)],1))
PX=seat(px-normals(px,pf)*(.012*np.clip((px[:,2]-.03)/.05,0,1))[:,None],pw); PX=smooth(PX,pf,8); N=normals(PX,pf); kn_=np.minimum(np.linalg.norm(PX-reach['R'],axis=1),np.linalg.norm(PX-reach['L'],axis=1)); an_=np.clip((.34-PX[:,2])/.12,0,1); PX=PX+N*(rid(noise(PX,.10,4))*(.0030+.003*an_)+rid(noise(PX*np.array([1,1,1.6]),.06,6))*.0025*np.maximum(an_,np.exp(-(kn_/.12)**2)))[:,None]; part('pants',PX,pf,pw,'pants',uv=np.stack([np.clip((px[:,0]+.6*px[:,1])/1.4+.5,0,1),np.clip((px[:,2]+.9)/1.2,0,1)],1))
z_=hx[:,2]-rz; sole=np.clip(1-(z_-.014)/.010,0,1); Nh=normals(hx,hf); hz_=np.stack([Nh[:,0],Nh[:,1],0*z_],1); hz_/=np.linalg.norm(hz_,axis=1,keepdims=True)+1e-6; hx=hx+hz_*(.0045*sole)[:,None]; hx[:,2]=np.where(z_<.010,rz,hx[:,2]); HX=seat(hx,hw)
for s in (-1,1):
    m=(HX[:,0]>.13) if s>0 else (HX[:,0]<=.13); print('shoe',s,HX[m].min(0).round(3),HX[m].max(0).round(3))
part('shoes',HX,hf,hw,'shoe',uv=np.stack([np.clip((.030-z_)/.012,0,1),0*z_],1))
# skin with its uv: a point for every uv corner
key=np.stack([skf.ravel(),sku.ravel()],1); u,inv=np.unique(key,axis=0,return_inverse=True); f=inv.reshape(skf.shape); part('skin',seat(PS[u[:,0]],W[u[:,0]]),f,W[u[:,0]],'skin',uv=UV[u[:,1]]); parts['skin']['rest']=P[u[:,0]]
hs=parts.pop('skin'); hm_=(hs['rest'][:,2]>.60)&(np.abs(hs['rest'][:,0])<.16)
for n_,sel in (('face',hm_),):
    f_=hs['f'][sel[hs['f']].all(1)]; u_,i_=np.unique(f_,return_inverse=True); parts[n_]={k:(v[u_] if isinstance(v,np.ndarray) and len(v)==len(hs['x']) and k!='f' else v) for k,v in hs.items()}; parts[n_]['f']=i_.reshape(f_.shape)
# one arm, finer and shaped: muscle under the elbow, a flat wrist with its bone, the point of the elbow, the row of knuckles; the other arm is its mirror
R_=~hm_ & (hs['rest'][:,0]<0); af=np.nonzero(R_[hs['f']].all(1))[0]; AF,(AX,AW,AP0)=compact(skf[af],[PS,W,P0]); AU,(AUV,)=compact(sku[af],[UV]); AF,(AX,AW,AP0)=sub(AF,[AX,AW,AP0]); AU,(AUV,)=sub(AU,[AUV])
AX=smooth(AX,AF,1,.55); AX=smooth(AX,AF,1,-.56)
def shape(X):
    Sx,Ex,Wx=hd['upperarm01.R'],hd['lowerarm01.R'],hd['wrist.R']; f_=unit(Wx-Ex); L_=np.linalg.norm(Wx-Ex); t=(X-Ex)@f_/L_; bk=hand['R']['back']; al=hand['R']['along']; u=unit(bk-f_*(bk@f_)); v=np.cross(f_,u); v=v*np.sign(v@unit(hd['finger2-1.R']-hd['finger5-1.R'])); N=normals(X,AF); fa=np.clip((t+.08)/.12,0,1)*np.clip((1.06-t)/.10,0,1)*(np.linalg.norm(X-Ex-np.outer(t*L_,f_),axis=1)<.07)
    b=lambda a,w: np.exp(-((t-a)/w)**2); du,dv=N@u,N@v; h=fa*(b(.24,.20)*(.0030+.0050*np.clip(dv,0,1)+.0040*np.clip(du,0,1)+.0030*np.clip(-du,0,1))+b(.95,.10)*(.0016*np.abs(dv)-.0008*np.abs(du))-b(.72,.14)*.0008)
    bump_=lambda c,r,a: a*np.exp(-(((X-c)**2).sum(1))/r**2)
    out=-unit(unit(Wx-Ex)+unit(Sx-Ex)); k=np.argmax((X-Ex)@out*(np.abs((X-Ex)@unit(np.cross(out,f_)))<.012)*(np.linalg.norm(X-Ex,axis=1)<.06)); h=h+bump_(X[k],.017,.0065); us=Wx-f_*.010-v*.026+u*.012; k=np.argmin(((X-us)**2).sum(1)); h=h+bump_(X[k],.0095,.0034)
    for q_ in (2,3,4,5): c=hd[f'finger{q_}-1.R']+bk*.012; h=h+bump_(c,.0085,.0026)*(N@bk>.1); c=ap(fing[f'finger{q_}-1.R'],hd[f'finger{q_}-2.R']); h=h+bump_(c,.0095,.0009)
    return X+N*h[:,None]
AX=shape(AX); AX=smooth(AX,AF,1,.3)
key=np.stack([AF.ravel(),AU.ravel()],1); u,inv=np.unique(key,axis=0,return_inverse=True); af_=inv.reshape(AF.shape); mir=[ix[n[:-1]+{'R':'L','L':'R'}[n[-1]]] if n[-2:] in('.R','.L') else ix[n] for n in names]; xr=AX[u[:,0]]; wr_=AW[u[:,0]]; xl=xr*[-1,1,1]; wl=wr_[:,mir]; n_a=len(xr); HP0=AP0[u[:,0]]; HUV=AUV[u[:,1]]
part('arms',np.concatenate([seat(xr,wr_),seat(xl,wl)]),np.concatenate([af_,af_[:,::-1]+n_a]),np.concatenate([wr_,wl]),'hand')
part('hair',seat(hrx,hrw),hrf,hrw,'hair',hrt,np.stack([np.clip(dist/.03,0,1),np.clip((hrx[:,0]+hrx[:,2]-.85+.9*hrx[:,1]+.35)/.7,0,1)],1))
ex=[];ef=[];et=[]
hm=g['head']
for ce,r in eyes:
    ca=ap(hm,ce); a_=np.concatenate([np.linspace(0,.62,9),np.linspace(.75,1.9,7)]); n0=sum(map(len,ex)); fw=unit(hm[:3,:3]@np.array([0,-1,-.16])); X1=unit(np.cross(fw,[0,0,1])); Y1=np.cross(X1,fw); K=20
    for a1 in a_:
        t=np.arange(K)*2*pi/K; ex.append(ca+r*1.0*(cos(a1)*fw+sin(a1)*(np.cos(t)[:,None]*X1+np.sin(t)[:,None]*Y1))); et.append(np.full(K,.02 if a1<.20 else .22 if a1<.45 else .12 if a1<.53 else 1.))
    for i in range(len(a_)-1): t=np.arange(K); ef.append(n0+np.stack([i*K+t,(i+1)*K+t,(i+1)*K+(t+1)%K,i*K+(t+1)%K],1))
ew=np.zeros((sum(map(len,ex)),len(names))); ne=len(ew)//2; ew[:ne,ix['eye.L']]=1; ew[ne:,ix['eye.R']]=1; part('eyes',np.concatenate(ex),np.concatenate(ef),ew,'eye',np.concatenate(et))
def lathe(prof,K,c):
    t=np.arange(K)*2*pi/K; x=np.concatenate([np.stack([c[0]+r*np.cos(t),c[1]+r*np.sin(t),np.full(K,z_)],1) for r,z_ in prof]); a=np.arange(K); f=np.concatenate([np.stack([i*K+a,i*K+(a+1)%K,(i+1)*K+(a+1)%K,(i+1)*K+a],1) for i in range(len(prof)-1)]); return x,f
def tube(a,b,r,K=10):
    a,b=np.array(a,float),np.array(b,float); d=unit(b-a); u_=unit(np.cross(d,[.3,.2,.9])); v_=np.cross(d,u_); t=np.arange(K)*2*pi/K; ring=np.cos(t)[:,None]*u_+np.sin(t)[:,None]*v_; x=np.concatenate([a+ring*r,b+ring*r,[a],[b]]); k=np.arange(K); return x,np.concatenate([np.stack([k,(k+1)%K,K+(k+1)%K,K+k],1),np.stack([k,np.full(K,2*K),np.full(K,2*K),(k+1)%K],1),np.stack([K+k,K+(k+1)%K,np.full(K,2*K+1),np.full(K,2*K+1)],1)])
def join(L_): n0=0; X_=[];F_=[]
def join(L_):
    n0=0; X_=[]; F_=[]
    for x,f in L_: X_.append(x); F_.append(f+n0); n0+=len(x)
    return np.concatenate(X_),np.concatenate(F_)
tw=lambda n: np.eye(len(names))[np.full(n,ix['root'])]; ty,tz=float(SIT[1])+.015,float(SIT[2])-.105
x,f=lathe([(.001,tz-.075),(.13,tz-.075),(.155,tz-.068),(.165,tz-.050),(.168,tz-.028),(.160,tz-.010),(.135,tz-.001),(.07,tz-.004),(.001,tz-.006)],40,(0,ty)); part('seat',x,f,tw(len(x)),'throne')
x,f=join([tube((0,ty,.10),(0,ty,tz-.07),.016,14),tube((0,ty,.26),(0,ty,.34),.024,14)]+[tube((0,ty,.30),(.24*cos(a_),ty+.24*sin(a_),.012),.009) for a_ in (.6,.6+2*pi/3,.6+4*pi/3)]); part('stool',x,f,tw(len(x)),'chrome')
x,f=join([lathe([(.001,.0),(.016,.002),(.018,.012),(.012,.026),(.001,.028)],10,(.24*cos(a_),ty+.24*sin(a_))) for a_ in (.6,.6+2*pi/3,.6+4*pi/3)]); part('feet',x,f,tw(len(x)),'rubber')
for n,p in parts.items(): print(n,len(p['x']),'points',len(p['f'])*2,'triangles')
j=lambda b,m: ap(g[m],hd[b]).round(4).tolist()
EY=[ap(hm,ce).round(4).tolist() for ce,r in eyes]; print('eyes',EY)
info=dict(bones=BN,gaze=unit(hm[:3,:3]@np.array([0,-1,-.16])).round(4).tolist(),eye=dict(L=EY[0],R=EY[1]),legs={s:dict(H=ap(g['upperleg01.'+s],hd['upperleg01.'+s]).round(4).tolist(),K=ap(g['lowerleg01.'+s],hd['lowerleg01.'+s]).round(4).tolist(),A=ap(g['foot.'+s],hd['foot.'+s]).round(4).tolist()) for s in 'RL'},neck=j('neck02','neck01'),headp=j('head','neck03'),hip=[0,float(SIT[1]),float(SIT[2])],arms={})
for s in 'RL':
    q=g['shoulder01.'+s]; v=lambda d: (q[:3,:3]@d).round(4).tolist(); up=hd['lowerarm01.'+s]-hd['upperarm01.'+s]; fo=hd['wrist.'+s]-hd['lowerarm01.'+s]
    info['arms'][s]=dict(clav=j('clavicle.'+s,'spine01'),S=ap(q,hd['upperarm01.'+s]).round(4).tolist(),E=ap(q,hd['lowerarm01.'+s]).round(4).tolist(),W=ap(q,hd['wrist.'+s]).round(4).tolist(),hinge=v(unit(np.cross(up,fo))),back=v(hand[s]['back']),along=v(hand[s]['along']),stick=v(hand[s]['dir']),grip=ap(q,hand[s]['front']).round(4).tolist(),foot=ap(g['foot.'+s],hd['foot.'+s]).round(4).tolist())
json.dump(info,open('man.json','w')); print(json.dumps(info['arms']['R']))
# ---------- 7. the face, painted where its uv lies ----------
def paint(size=1024):
    hf_=np.nonzero(G=='body')[0]; ce=P[F[hf_]].mean(1); hf_=hf_[(ce[:,2]>.64)&(np.abs(ce[:,0])<.12)]; U=UV[FU[hf_]]; lo=U.reshape(-1,2).min(0); hi=U.reshape(-1,2).max(0); print('face uv',lo,hi)
    Nn=normals(P,F[G=='body']); lip=np.zeros(len(P)); lf=np.array(layer('lips_solid')); lip[np.unique(F[lf[lf<len(F)]])]=1; oth=np.setdiff1d(np.nonzero(G=='body')[0],lf); lip[np.unique(F[oth])]*=.0
    pos=np.zeros((size,size,3)); hit=np.zeros((size,size),bool); lipm=np.zeros((size,size)); e=(hi-lo).max(); k=(size-9)/e
    for f,fu in zip(F[hf_],FU[hf_]):
        for t in ((0,1,2),(0,2,3)):
            a=(UV[fu[list(t)]]-lo)*k+4; x0,y0=np.floor(a.min(0)).astype(int)-1; x1,y1=np.ceil(a.max(0)).astype(int)+2; x0=max(0,x0); y0=max(0,y0); X_,Y_=np.meshgrid(np.arange(x0,min(size,x1)),np.arange(y0,min(size,y1))); d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
            if abs(d)<1e-9: continue
            l0=((a[1,1]-a[2,1])*(X_-a[2,0])+(a[2,0]-a[1,0])*(Y_-a[2,1]))/d; l1=((a[2,1]-a[0,1])*(X_-a[2,0])+(a[0,0]-a[2,0])*(Y_-a[2,1]))/d; l2=1-l0-l1; tol=-1.5/max(3,np.sqrt(abs(d))); m=(l0>=tol)&(l1>=tol)&(l2>=tol)&((np.minimum(np.minimum(l0,l1),l2)>=0)|~hit[Y_,X_])
            if not m.any(): continue
            pp=P[f[list(t)]]; pos[Y_[m],X_[m]]=l0[m][:,None]*pp[0]+l1[m][:,None]*pp[1]+l2[m][:,None]*pp[2]; q_=lip[f[list(t)]]; lipm[Y_[m],X_[m]]=l0[m]*q_[0]+l1[m]*q_[1]+l2[m]*q_[2]; hit[Y_[m],X_[m]]=True
    X_=pos[hit]; x,y,z=np.abs(X_[:,0]),X_[:,1],X_[:,2]; C=np.ones((len(X_),3)); sm=lambda a,b,v: (lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); n1=np.random.default_rng(1).random(len(X_)); no=lambda sc,sd: np.clip(.5+.5*noise(X_,sc,sd),0,1)
    # three soft masks: red channel = stubble and hair roots, green = where the blood shows, blue = brows, lashes and shade; the fine grain is made in the shader
    C[:]=0; mx=lambda ch,v: C.__setitem__((slice(None),ch),1-(1-C[:,ch])*(1-np.clip(v,0,1)))
    front_=sm(-.06,-.10,y); ey,ez=eyes[0][0][0],eyes[0][0][2]
    mx(1,.42*front_*np.exp(-(((x-.040)/.020)**2+((z-(ez-.034))/.018)**2))); mx(1,.42*np.exp(-((x/.016)**2+((z-(ez-.036))/.014)**2))*front_)
    mx(2,.20*front_*np.exp(-(((x-ey)/.022)**2+((z-(ez-.012))/.007)**2)))      # under the eyes
    bx=np.array([.011,.020,.032,.043,.053]); bz=ez+np.array([.0165,.0190,.0215,.0205,.0145]); bw=np.array([.0050,.0050,.0044,.0034,.0018]); bzz=np.interp(x,bx,bz); bww=np.interp(x,bx,bw); br=np.exp(-(((z-bzz)/bww)**2)**1.5)*sm(.008,.013,x)*sm(.057,.050,x)*front_; mx(2,br*.86)
    my=np.interp(y,[-.17,-.10,-.06],[ez-.046,ez-.040,ez-.010]); jaw=sm(.004,-.024,z-my)*sm(-.040,-.070,y)*sm(ez-.150,ez-.095,z); mx(0,jaw*(1-sm(.3,.8,lipm[hit]))*.80)
    mx(1,sm(.15,.8,lipm[hit])*.85)
    hl=HL(X_); mx(0,sm(-.012,.004,hl)*(z>.795)*sm(-.03,-.05,y))
    lash=P[np.unique(F[np.array(['eyelash' in q_ for q_ in G])])]; lash=lash[lash[:,0]>0]; dd=np.full(len(X_),9.); near_=np.nonzero((np.abs(z-ez)<.02)&(np.abs(x-ey)<.03)&(y<-.09))[0]
    if len(near_): A_=np.stack([x,y,z],1)[near_]; dd[near_]=np.sqrt(((A_[:,None]-lash[None])**2).sum(2)).min(1)
    mx(2,np.exp(-(dd/.0022)**2)*.70)
    img=np.zeros((size,size,3)); img[hit]=C
    # let the colours run over the seams
    h=hit.copy()
    for _ in range(10):
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): r_=np.roll(h,(dy,dx),(0,1))&~h; img[r_]=np.roll(img,(dy,dx),(0,1))[r_]; h|=r_
    return img,lo,k,size
img,lo_,k_,size_=paint(); 
pr=parts['face']['rest']; uvv=(parts['face']['uv']-lo_)*k_+4; ok_=(pr[:,2]>=.655)&(np.abs(pr[:,0])<=.115); e_,_=edges(parts['face']['f'])
for _ in range(60):      # skin outside the picture takes the place of its neighbour in it, so no triangle runs across the picture
    if ok_.all(): break
    for a_,b_ in ((0,1),(1,0)): k=ok_[e_[:,a_]]&~ok_[e_[:,b_]]; uvv[e_[k,b_]]=uvv[e_[k,a_]]; ok_[e_[k,b_]]=True
uvv[~ok_]=1; parts['face']['uv']=np.clip(uvv/size_,0,1)
img[:3,:3]=0
# ---------- 8. the hand and the arm: creases, tendons, veins, nails and a few hairs, painted into the empty half of the same picture ----------
def paintarm():
    size=size_; tri=np.concatenate([af_[:,[0,1,2]],af_[:,[0,2,3]]]); hnd=HUV[:,0]>.3; px=np.zeros((len(HUV),2))
    for m,box in ((hnd,(190,12,440)),(~hnd,(190,470,440))): lo=HUV[m].min(0); w=(HUV[m].max(0)-lo)[0]; px[m]=(HUV[m]-lo)/w*box[2]+[box[0],box[1]]
    pos=np.zeros((size,size,3)); hit=np.zeros((size,size),bool)
    for f in tri:
        a=px[f]; x0,y0=np.floor(a.min(0)).astype(int)-1; x1,y1=np.ceil(a.max(0)).astype(int)+2; X_,Y_=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1)); d=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(d)<1e-9: continue
        l0=((a[1,1]-a[2,1])*(X_-a[2,0])+(a[2,0]-a[1,0])*(Y_-a[2,1]))/d; l1=((a[2,1]-a[0,1])*(X_-a[2,0])+(a[0,0]-a[2,0])*(Y_-a[2,1]))/d; l2=1-l0-l1; m=(np.minimum(np.minimum(l0,l1),l2)>=-.35)&((np.minimum(np.minimum(l0,l1),l2)>=0)|~hit[Y_,X_])
        if m.any(): p=HP0[f]; pos[Y_[m],X_[m]]=l0[m][:,None]*p[0]+l1[m][:,None]*p[1]+l2[m][:,None]*p[2]; hit[Y_[m],X_[m]]=True
    X=pos[hit]; sm=lambda a,b,v: (lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); hair=np.zeros(len(X)); red=np.zeros(len(X)); H=np.zeros(len(X)); nail=np.zeros(len(X)); g=lambda x,w: np.exp(-(x/w)**2)
    back=hand['R']['back']; W_=hd['wrist.R']; E_=hd['lowerarm01.R']; al=hand['R']['along']; wob=noise(X,.006,3)*.0004
    for k in (1,2,3,4,5):
        J_=[hd[f'finger{k}-{j}.R'] for j in (1,2,3)]+[tl[f'finger{k}-3.R']]; bk=back if k>1 else unit(back*.35+unit(hd['finger2-1.R']-hd['finger5-1.R'])*-.0+np.cross(al,back)*0+unit(J_[1]-hd['metacarpal2.R'])*.9)
        near_=np.min([np.linalg.norm(X-(p+(q_-p)*np.clip(((X-p)@(q_-p))/((q_-p)@(q_-p)),0,1)[:,None]),axis=1) for p,q_ in ((J_[1] if k>1 else J_[1],J_[2]),(J_[2],J_[3]))]+[np.linalg.norm(X-(J_[0]+(J_[1]-J_[0])*np.clip(((X-J_[0])@(J_[1]-J_[0]))/((J_[1]-J_[0])@(J_[1]-J_[0])),.25,1)[:,None]),axis=1)],0)<.0135
        for j,cs,wd in ((1,(-.0062,-.0040,-.0018,.0006,.0030,.0052),.0060),(2,(-.0030,-.0008,.0014),.0052)):
            d=unit(J_[j+1]-J_[j-1]); c=J_[j]; n_=unit(bk-d*(bk@d)); la=np.cross(d,n_); r=X-c; s_=r@d; up=r@n_; l_=r@la; top=sm(.001,.004,up)*near_; bend=.0006*np.sin(l_/.0016)+(l_/.008)**2*.0016
            for i,c0 in enumerate(cs): H-=(.30 if i%2 else .20)*g(s_-c0*(1+.35*(np.abs(l_)/.008)**2)-wob,.00062)*top*sm(wd,wd*.45,np.abs(l_))
            red+=.30*g(np.sqrt(s_**2+l_**2),.0072)*top; bot=sm(-.001,-.004,up)*near_
            for c0 in ((-.0008,.0010) if j==1 else (0.,)): H-=.30*g(s_-c0-wob,.00065)*bot
        r=X-J_[0]; d=unit(J_[1]-J_[0]); H-=.5*g((X-J_[0])@d-.62*np.linalg.norm(J_[1]-J_[0])*.8-wob,.0006)*sm(-.002,-.005,r@bk)*near_
        # the nail
        p,q_=J_[2],J_[3]; d=unit(q_-p); L_=np.linalg.norm(q_-p); n_=unit(bk-d*(bk@d)); la=np.cross(d,n_); r=X-p; s_=(r@d)/L_; l_=r@la; w=.0062 if k==1 else .0046 if k==5 else .0053; e=np.maximum((np.abs(l_)/w)**3,(np.abs(s_-.86)/.36)**3); on=(e<1.35)*sm(.0005,.002,r@n_)*near_; nail=np.maximum(nail,on*sm(1.12,.92,e)); H-=.4*g(e-1.12,.16)*on; H+=.35*on*sm(1.05,.8,e); red+=.30*sm(.55,1.0,s_)*near_*(1-on)
    # over the knuckles
    for k in (2,3,4,5):
        c=hd[f'finger{k}-1.R']; r=X-c; up=sm(0,.006,r@back); red+=.30*np.exp(-(((r-np.outer(r@back,back))**2).sum(1))/.0088**2)*up; a=W_+back*.0+(c-W_)*.06; t=((X-a)@(c-a))/((c-a)@(c-a)); q_=X-a-np.outer(t,c-a); q_=q_-np.outer(q_@back,back); dd=np.linalg.norm(q_,axis=1); H+=.40*g(dd,.0027)*sm(.10,.35,t)*sm(1.02,.80,t)*up
    r=X-W_; t=(X-E_)@unit(W_-E_)/np.linalg.norm(W_-E_); dorsal=sm(-.002,.010,(X-E_-np.outer(t*np.linalg.norm(W_-E_),unit(W_-E_)))@back); side_=unit(hd['finger2-1.R']-hd['finger5-1.R'])
    vein=lambda pts,w: np.min([np.linalg.norm((X-(p+(q_-p)*np.clip(((X-p)@(q_-p))/((q_-p)@(q_-p)),0,1)[:,None]))@(np.eye(3)-np.outer(back,back)),axis=1) for p,q_ in zip(pts,pts[1:])],0); M_=lambda a,b: W_+al*a+side_*b; warp=noise(X,.024,8)*.0016
    vv=np.zeros(len(X))
    for pts,w in (([M_(.094,-.012),M_(.070,-.006),M_(.048,.004),M_(.020,.010),M_(-.03,.016),M_(-.10,.014),M_(-.17,.004)],.0026),([M_(.096,.014),M_(.072,.012),M_(.048,.004)],.0016),([M_(.090,-.032),M_(.062,-.022),M_(.030,-.012),M_(-.02,-.012),M_(-.09,-.020),M_(-.15,-.016)],.0024),([M_(.070,-.006),M_(.062,-.022)],.0014)): vv=np.maximum(vv,g(vein(pts,w)+warp,w))
    H+=.30*vv*dorsal*np.clip(.65+noise(X,.03,21)*.5,.15,1)*sm(1.45,1.35,t)
    for a,b in ((.004,.5),(.010,.35)): H-=b*g((X-W_)@al+a-wob*2,.0007)*(1-dorsal)*(np.linalg.norm(X-W_,axis=1)<.04)      # the wrist's creases
    hair=dorsal*sm(1.02,.86,t)*sm(-.05,.18,t)*.34; red+=.25*np.exp(-((X-E_)**2).sum(1)/.04**2)*(1-dorsal*.4)+.12*sm(1.0,1.15,t)
    C=np.stack([np.where(nail>.02,.5+.5*nail,np.clip(hair,0,.45)),np.clip(red,0,1),np.clip(.5+.42*H,0,1)],1); im=np.zeros((size,size,3)); im[hit]=C; h=hit.copy()
    for _ in range(8):
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): r_=np.roll(h,(dy,dx),(0,1))&~h; im[r_]=np.roll(im,(dy,dx),(0,1))[r_]; h|=r_
    img[h]=im[h]; uv=np.clip(px/size,0,1); parts['arms']['uv']=np.concatenate([uv,uv]); print('arm texels',hit.sum())
paintarm()
if __import__('os').environ.get('LOOK'): pass
bi_=np.clip(img*255,0,255).astype(np.uint8); open('face.ppm','wb').write(b'P6 %d %d 255\n'%(size_,size_)+bi_.tobytes()); os.system('ffmpeg -v error -y -i face.ppm -pix_fmt yuvj444p -q:v 2 face.jpg; ffmpeg -v error -y -i face.ppm face.png')
np.savez('man.npz',**{f'{n}|{k}':v for n,p in parts.items() for k,v in p.items()})
