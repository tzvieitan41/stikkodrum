# The second look (MODEL.second, secondLook in index.html): a small network that decides every drum again, from what the hit
# model answered around the attack: one beat to four bars away, at the same place of the bar, and in the song's own groove.
#   python3 second.py prep ROWS.csv.gz MODEL.json NAME      the hit model's answers on the training songs (rows and tools/sep: branch sep-scnet)
#   node song_bars.js NAME-hits.json NAME-bars 0 1          their beats and bars, with the app's own trackBars
#   python3 second.py train OUT.json NAME[,NAME...]         OUT.json goes into the hit model as "second" (th: per drum, TH below)
# In two of three training songs the answers are bent the way other recordings bend them (aug), for the songs themselves are
# all clean: without it, a live recording with a tom heard under every kick came out with more toms, not fewer.
import sys,json,glob,os,numpy as np
TH=[.5,.55,.7,.7,.6,.65,.6,.5,.7]
LAGS=[-.25,.25,-.5,.5,-.75,.75,-1,1,-1.5,1.5,-2,2,-3,3,-4,4,-8,8,-12,12,-16,16]; TOL=.09
lg=lambda p:np.log((p+.01)/(1.01-p))
def beatpos(T,beats):
    b=np.array(beats,float); n=len(b); i=np.clip(np.searchsorted(b,T,side='right')-1,0,n-2)
    return i+(T-b[i])/(b[i+1]-b[i])
def feats(T,P,beats,down):
    n=len(T); U=beatpos(np.asarray(T,float),beats); o=np.argsort(U,kind='stable'); u=U[o]; Q=P[o]; F=[lg(Q)]
    for l in LAGS:
        lo=np.searchsorted(u,u+l-TOL); hi=np.searchsorted(u,u+l+TOL); m=np.zeros((n,9),np.float32)
        w=int((hi-lo).max()) if n else 0
        for k in range(w):
            j=lo+k; ok=j<hi; m[ok]=np.maximum(m[ok],Q[j[ok]])
        F.append(m); F.append((hi>lo)[:,None].astype(np.float32))
    q=(u-(down if down is not None else 0))%4; s=np.round(q*4)%16; res=np.abs(q*4-np.round(q*4)); one=np.zeros((n,16),np.float32); one[np.arange(n),s.astype(int)]=1
    F+= [one,res[:,None]]
    # the song's own groove: how each drum sounds on average at this place of the bar, over the whole song (without this attack)
    slot=np.round(q*4).astype(int)%16; bar=np.floor((u-(down or 0))/4+1e-6+.0).astype(int); nb=max(1,bar.max()-bar.min()+1)
    tot=np.zeros((16,9)); np.add.at(tot,slot,Q); cnt=nb; F.append(((tot[slot]-Q)/max(1,cnt-1)).astype(np.float32))
    F.append(np.repeat(Q.mean(0)[None],n,0)); 
    dt=np.diff(u,prepend=u[0]-1); F.append(np.minimum(1,np.stack([dt,np.append(dt[1:],1)],1)))
    X=np.concatenate(F,1).astype(np.float32); R=np.empty_like(X); R[o]=X; return R

def prep():
    import gzip; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','sep')); from relfeat import rel; from evalrel import fwd
    M=json.load(open(sys.argv[3])); S=[];X=[];Y=[];T=[]
    for l in gzip.open(sys.argv[2],'rt'):
        r=l.rstrip().split(','); S.append(r[0]); T.append(float(r[1])); X.append(np.array(r[2:48],np.float32)); Y.append([int(float(v)) for v in r[48:57]])
    n=len(S); sid=np.zeros(n,np.int32)
    for i in range(1,n): sid[i]=sid[i-1]+(S[i]!=S[i-1] or T[i]<T[i-1])
    X=np.array(X); Y=np.array(Y,np.int8); T=np.array(T,np.float32); P0=fwd(M['first'],X) if 'first' in M else fwd(M,np.concatenate([X,np.zeros((n,94),np.float32)],1)); P=fwd(M,rel(sid,X,P0))
    if 'base' in M: P[:,M['base']['use']]=fwd(M['base'],X)[:,M['base']['use']]
    P=np.round(P,2).astype(np.float32)
    th=np.array(M['th']); D=P>th; both=D[:,2]&D[:,3]; D[both&(P[:,2]/th[2]>=P[:,3]/th[3]),3]=False; D[both&(P[:,2]/th[2]<P[:,3]/th[3]),2]=False
    both=D[:,7]&D[:,8]; D[both&(P[:,7]/th[7]>=P[:,8]/th[8]),8]=False; D[both&(P[:,7]/th[7]<P[:,8]/th[8]),7]=False
    H=[[] for _ in range(sid[-1]+1)]
    for i,d in zip(*np.nonzero(D)): H[sid[i]].append([round(float(T[i]),3),int(d)])
    np.savez_compressed(sys.argv[4]+'.npz',P=P,Y=Y,T=T,sid=sid,name=np.array([S[np.searchsorted(sid,k)] for k in range(sid[-1]+1)])); json.dump(H,open(sys.argv[4]+'-hits.json','w')); print(n,'rows',len(H),'songs')
if sys.argv[1]=='prep': prep(); sys.exit()
import torch; torch.set_num_threads(2); torch.manual_seed(0); AUG=0
def aug(P,rg):   # the same playing in another recording: the model is shy, a boomy room puts a tom on every kick, and one cymbal is heard as another
    P=P.copy(); n=len(P); U=lambda lo,hi: rg.uniform(lo,hi)
    if rg.random()<.45:   # kick heard as a tom
        for d in rg.choice([4,5,6],rg.integers(1,3),False): P[:,d]=np.maximum(P[:,d],P[:,0]*np.clip(U(.05,.75)+rg.normal(0,.18,n),0,.95))
    if rg.random()<.25:   # snare or tom heard as each other
        a,b=[(1,4),(1,5),(4,5),(5,6),(4,1)][rg.integers(5)]; f=np.clip(U(.1,.7)+rg.normal(0,.2,n),0,.95); P[:,b]=np.maximum(P[:,b],P[:,a]*f)
    if rg.random()<.60:   # one cymbal heard as another, a different share at every stroke
        for _ in range(rg.integers(1,3)):
            a,b=[(2,7),(2,7),(2,3),(3,2),(3,7),(7,2),(7,3),(3,8),(7,8)][rg.integers(9)]; f=np.clip(U(.1,.85)+rg.normal(0,.28,n),0,1); m=P[:,a]*f; P[:,b]=np.minimum(.99,P[:,b]+m); P[:,a]=P[:,a]-m*U(.6,1)
    if rg.random()<.30: P[:,rg.choice([2,3,7,8])]*=(rg.random(n)>U(.05,.4))   # strokes lost
    SHY=rg.random()<.35; l=np.log((P+.005)/(1.005-P)); a=rg.uniform(.6,1.15,9); b=rg.normal(-.2,.55,9); b[[2,3,7,8]]-=U(.3,2.4) if SHY else 0; q=1/(1+np.exp(-(l*a+b+rg.normal(0,.25,P.shape)))); return np.clip(np.round(q,2),0,1).astype(np.float32)
ARG=np.random.default_rng(5)
def load(tag):
    z=np.load(tag+'.npz'); B={}; sid=z['sid']; ZT,ZP,ZY=z['T'],z['P'],z['Y']
    for f in glob.glob(tag+'-bars-*.json'): B.update(json.load(open(f)))
    st=np.searchsorted(sid,np.arange(sid[-1]+2)); X=None; n=0; Y=[]; g=[]
    for k in range(len(st)-1):
        b=B.get(str(k)); a,e=st[k],st[k+1]
        if not b or e-a<12: continue
        q=ZP[a:e]; q=aug(q,ARG) if AUG and k%10 and ARG.random()<AUG else q; f=feats(ZT[a:e],q,b[0],b[1])
        if X is None: X=np.empty((len(sid),f.shape[1]),np.float16)
        X[n:n+e-a]=f; n+=e-a; Y.append(ZY[a:e].astype(np.uint8)); g.append(np.full(e-a,k,np.int32))
    return X[:n],np.concatenate(Y),np.concatenate(g)
class Net(torch.nn.Module):
    def __init__(s,n,h=int(__import__('os').environ.get('H','96'))):
        super().__init__(); s.a=torch.nn.Linear(n,h); s.b=torch.nn.Linear(h,h//2); s.c=torch.nn.Linear(h//2,9); s.k=torch.nn.Parameter(torch.ones(9)); torch.nn.init.zeros_(s.c.weight); torch.nn.init.zeros_(s.c.bias); s.d=torch.nn.Dropout(.2)
    def forward(s,x,own): return own*s.k+s.c(torch.relu(s.b(s.d(torch.relu(s.a(s.d(x)))))))
if sys.argv[1]=='train':
    tags=sys.argv[3].split(','); AUG=.65; S=[load(t) for t in tags]; off=0; G=[]
    for s in S: G.append(s[2]+off); off+=s[2].max()+1
    X=S[0][0] if len(S)==1 else np.concatenate([s[0] for s in S]); Y=np.concatenate([s[1] for s in S]); G=np.concatenate(G); print(X.shape,flush=True); S=None
    va=G%10==0; tr=np.nonzero(~va)[0]; vi=np.nonzero(va)[0]; q=np.sort(np.random.default_rng(0).choice(tr,min(len(tr),60000),False)); mu=X[q].astype(np.float32).mean(0); sd=X[q].astype(np.float32).std(0)+1e-3
    def B(j): x=X[j].astype(np.float32); return torch.from_numpy((x-mu)/sd),torch.from_numpy(x[:,:9]),torch.from_numpy(Y[j].astype(np.float32))
    m=Net(X.shape[1]); opt=torch.optim.AdamW(m.parameters(),2e-3,weight_decay=.02); EP=10; sch=torch.optim.lr_scheduler.OneCycleLR(opt,4e-3,total_steps=EP*(len(tr)//1024+1)); bce=torch.nn.BCEWithLogitsLoss(); rg=np.random.default_rng(1)
    best=9
    for ep in range(EP):
        m.train(); p=rg.permutation(tr)
        for i in range(0,len(p),1024):
            x,o,t=B(p[i:i+1024]); opt.zero_grad(); l=bce(m(x,o),t); l.backward(); opt.step(); sch.step()
        m.eval(); a=b=c=0
        with torch.no_grad():
            for i in range(0,len(vi),8192): x,o,t=B(vi[i:i+8192]); a+=float(bce(m(x,o),t))*len(t); b+=float(bce(o,t))*len(t); c+=len(t)
        print(ep,'val %.4f (alone %.4f)'%(a/c,b/c),flush=True)
    r=lambda v: np.round(v.detach().numpy().astype(float),4).tolist(); s=m.state_dict()
    json.dump(dict(mu=np.round(mu.astype(float),4).tolist(),sd=np.round(sd.astype(float),4).tolist(),a=r(s['a.weight']),ab=r(s['a.bias']),b=r(s['b.weight']),bb=r(s['b.bias']),c=r(s['c.weight']),cb=r(s['c.bias']),k=r(s['k']),th=TH),open(sys.argv[2],'w'),separators=(',',':'))
