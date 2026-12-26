import numpy as np, json, sys
from relfeat import rel
NAMES=['kick','snare','hhC','hhO','tomH','tomM','tomL','ride','crash']
beta={0:1,1:1,2:1,3:0.6,4:0.5,5:0.5,6:0.5,7:0.8,8:0.6}
def fwd(M,X):
    a=(X-np.array(M['mean']))/np.where(np.array(M['scale'])==0,1,np.array(M['scale']))
    for l,(W,b) in enumerate(zip(M['W'],M['b'])):
        a=a@np.array(W)+np.array(b); a=np.maximum(0,a) if l<len(M['W'])-1 else 1/(1+np.exp(-np.clip(a,-30,30)))
    return a
def feats(d,mode): return rel(d["sid"],d["X"],d["P"],kick=(mode=="rel")) if mode.startswith("rel") else d["X"]
def tune(Pv,Y):
    th=[]
    for c in range(9):
        y=Y[:,c]==1; best=(0,0.5)
        for t in np.arange(0.15,0.96,0.025):
            p=Pv[:,c]>t; tp=(p&y).sum(); P=tp/max(1,p.sum()); R=tp/max(1,y.sum()); b2=beta[c]**2
            fb=(1+b2)*P*R/max(1e-9,b2*P+R)
            if fb>best[0]: best=(fb,t)
        th.append(round(float(best[1]),3))
    return np.array(th)
def decide(P,th):
    D=P>th; r=P[:,4:7]/th[4:7]; tb=r.argmax(1)+4; tom=(r>=1).any(1)
    D[:,4:7]=False; D[np.arange(len(D))[tom],tb[tom]]=True; return D
def runrule(D,P,th,sid,T,W=1.0,a=0.5):
    D=D.copy(); rt=(P[:,4:7]/th[4:7]).max(1); tb=np.argmax(P[:,4:7]/th[4:7],1)+4; strong=rt>=1
    for s in np.unique(sid):
        idx=np.where(sid==s)[0]; st=idx[strong[idx]]
        if len(st)==0: continue
        for i in idx:
            if strong[i] or rt[i]<a: continue
            if np.abs(T[st]-T[i]).min()<=W:
                D[i,tb[i]]=True
                if P[i,1]/th[1] < rt[i]/a: D[i,1]=D[i,1] and P[i,1]>0.85
    return D
def score(D,Y,label):
    out=[]
    for c in range(9):
        y=Y[:,c]==1; p=D[:,c]; tp=(p&y).sum(); Pp=tp/max(1,p.sum()); R=tp/max(1,y.sum()); out.append(f'{NAMES[c]} {200*Pp*R/max(1e-9,Pp+R):4.1f}')
    tomy=Y[:,4:7].any(1); tomp=D[:,4:7].any(1); tp=(tomy&tomp).sum()
    out.append(f'anyTom {200*tp/max(1,tomy.sum()+tomp.sum()):4.1f} ({100*tp/max(1,tomp.sum()):.0f}/{100*tp/max(1,tomy.sum()):.0f})')
    sn=(Y[:,4:7].any(1))&(Y[:,1]==0); out.append(f'tom->snare {100*(D[sn,1]&~D[sn,4:7].any(1)).mean():.1f}%')
    print(label.ljust(16),' | '.join(out))
if __name__=='__main__':
    tv=np.load('s3val.npz'); te=np.load('s4val.npz')
    for spec in sys.argv[1:]:
        path,mode=spec.split(':'); M=json.load(open(path))
        th=tune(fwd(M,feats(tv,mode)),tv['Y']); P=fwd(M,feats(te,mode))
        D=decide(P,th); score(D,te['Y'],path.split('/')[-1])
        score(runrule(D,P,th,te['sid'],te['T']),te['Y'],' +run')
        print('   th',th)
def tune_sets(Ps, Ys):
    """thresholds that do best on average over the validation sets (each set counts the same, however many hits it
    has): a set full of one drum (the produced songs' open hi-hats) does not set that drum's threshold alone"""
    th=[]
    for c in range(9):
        best=(-1,0.5)
        for t in np.arange(0.15,0.96,0.025):
            fs=[]
            for P,Y in zip(Ps,Ys):
                y=Y[:,c]==1
                if y.sum()<20: continue
                p=P[:,c]>t; tp=(p&y).sum(); Pr=tp/max(1,p.sum()); R=tp/max(1,y.sum()); b2=beta[c]**2
                fs.append((1+b2)*Pr*R/max(1e-9,b2*Pr+R))
            f=np.mean(fs) if fs else 0
            if f>best[0]: best=(f,t)
        th.append(round(float(best[1]),3))
    return np.array(th)
