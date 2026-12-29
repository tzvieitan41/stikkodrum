# One hand, one cymbal (N.one in index.html's secondLook): how often the time goes over from the hi-hat to the ride and back, and
# whether the strokes are on the right one.
#   python3 onecym.py SONGS.pkl [SONGS.pkl...]     lists of {T: attack times, Q: the second look's answers [n,9], beats, down, L: [[t,d]..] played}
# December 2026, C=3 g=1 bar=0.5, changes a minute (played 0.9 / 0.8) and strokes on the right cymbal:
#   3,004 songs, the apps 2.2 -> 0.4, 95.8% -> 96.0%; 533 harder ones 3.8 -> 0.5, 91.9% -> 91.9%; the site 1.4 -> 0.3 and 3.4 -> 0.4, 96.4% -> 96.5%, 92.6% -> 92.6%.
#   Six filmed shows, 1,059 strokes of the right hand: 728 -> 729 on the right cymbal, 137 -> 39 changes. A whole song of Zvi's: 151 -> 40.
# Tried and left out: hi-hat and ride at one moment decided as well (no gain: the ride found less).
import pickle,sys,numpy as np
TH=np.array([.4,.4,.6,.4,.45,.5,.58,.35,.7])   # models/htd/hits.json, second.th
def match(a,b,tol=.05):
    i=j=m=0
    while i<len(a) and j<len(b):
        if abs(a[i]-b[j])<=tol: m+=1;i+=1;j+=1
        elif a[i]<b[j]: i+=1
        else: j+=1
    return m
def base(o,th=TH):
    R=o['Q']/th; H=np.zeros(R.shape,bool)
    for d in(0,1): H[:,d]=R[:,d]>1
    for g in([4,5,6],[2,3],[7,8]):
        s=R[:,g]; j=s.argmax(1); on=s.max(1)>1; H[np.nonzero(on)[0],np.array(g)[j[on]]]=True
    return H
def beatpos(o):
    b=np.array(o['beats'],float); T=o['T']; i=np.clip(np.searchsorted(b,T,side='right')-1,0,len(b)-2); return i+(T-b[i])/(b[i+1]-b[i])
# written hat / ride strokes -> which cymbal, decided together. cost of moving to the other cymbal: C (log odds) times how short the way is
def decide(o,H,C=3.0,g0=1.0,barfree=.5,lam=1.0,src='Q'):
    Q=o[src]; hat=H[:,[2,3]].any(1); ride=H[:,7]; one=np.nonzero(hat^ride)[0]
    if len(one)<3: return H
    ph=np.maximum(Q[one,2],Q[one,3]); pr=Q[one,7]; e=lam*(np.log((ph+.02)/(pr+.02)))   # >0: hat
    u=o['u'][one]; dn=o.get('down',0) or 0
    n=len(one); V=np.zeros((n,2)); bk=np.zeros((n,2),int); V[0]=(e[0]/2,-e[0]/2)
    for i in range(1,n):
        gap=u[i]-u[i-1]; c=C/(1+(gap/g0)**2) if gap>0 else C
        bar=abs(((u[i]-dn)/4)-round((u[i]-dn)/4))*4<.15 or np.floor((u[i]-dn)/4+1e-6)!=np.floor((u[i-1]-dn)/4+1e-6)
        if bar: c*=barfree
        for s in (0,1):
            a=V[i-1,s]; b=V[i-1,1-s]-c; bk[i,s]=s if a>=b else 1-s; V[i,s]=max(a,b)+(e[i]/2 if s==0 else -e[i]/2)
    s=int(V[-1].argmax()); S=np.zeros(n,int)
    for i in range(n-1,-1,-1): S[i]=s; s=bk[i,s]
    H=H.copy()
    for k,i in enumerate(one):
        if S[k]==1 and hat[i]: H[i,[2,3]]=False; H[i,7]=True
        elif S[k]==0 and ride[i]: H[i,7]=False; H[i,2 if Q[i,2]>=Q[i,3]*TH[2]/TH[3] else 3]=True
    return H
def flips(T,c,w=1.0): # c: 0 hat 1 ride
    return sum(1 for a,b,x,y in zip(T,T[1:],c,c[1:]) if x!=y and b-a<w)
def ev(O,rule,sets=None):
    S=np.zeros(3); R=np.zeros(3); f=ft=0; dur=0; conf=np.zeros((2,2))
    for o in O:
        if o is None: continue
        if sets and not any(s in o['name'] for s in sets): continue
        if 'u' not in o: o['u']=beatpos(o)
        H=rule(o); T=o['T']; h=H[:,[2,3]].any(1); r=H[:,7]
        lh=np.array(sorted(l[0] for l in o['L'] if l[1] in(2,3))); lr=np.array(sorted(l[0] for l in o['L'] if l[1]==7))
        S+=(match(T[h],lh),h.sum(),len(lh)); R+=(match(T[r],lr),r.sum(),len(lr))
        x=[(t,0) for t in T[h&~r]]+[(t,1) for t in T[r&~h]]; x.sort(); f+=flips([a for a,_ in x],[b for _,b in x])
        y=[(t,0) for t in lh if not len(lr) or np.abs(lr-t).min()>.03]+[(t,1) for t in lr if not len(lh) or np.abs(lh-t).min()>.03]; y.sort(); ft+=flips([a for a,_ in y],[b for _,b in y]); dur+=T[-1]-T[0]
        for t,c in x:
            nh=len(lh) and np.abs(lh-t).min()<.05; nr=len(lr) and np.abs(lr-t).min()<.05
            if nh and not nr: conf[c,0]+=1
            if nr and not nh: conf[c,1]+=1
    F=lambda s:200*s[0]/max(1,s[1]+s[2]); g=lambda s:'%.1f/%.1f F%.1f'%(100*s[0]/max(1,s[1]),100*s[0]/max(1,s[2]),F(s))
    return 'hat %s | ride %s | right cymbal %.1f%% (hat as ride %d, ride as hat %d) | flips a minute %.1f (true %.1f)'%(g(S),g(R),100*np.trace(conf)/conf.sum(),conf[1,0],conf[0,1],60*f/dur,60*ft/dur)
def rule(C,g0,bf):
    def r(o):
        H=base(o); c=H[:,8].copy(); K=H.copy(); K[c]=False; D=decide(o,K,C,g0,bf); D[c]=H[c]; return D
    return r
if __name__=='__main__':
    for f in sys.argv[1:]:
        O=pickle.load(open(f,'rb'))
        for n,r in (('before',base),('C2',rule(2,1,.5)),('C3',rule(3,1,.5)),('C3 g2',rule(3,2,.5))): print(f,n.ljust(8),ev(O,r),flush=True)
