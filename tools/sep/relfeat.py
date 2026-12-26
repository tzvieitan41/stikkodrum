import numpy as np
def song_bounds(sid):
    n=len(sid); b=np.flatnonzero(np.diff(sid))+1; return np.r_[0,b], np.r_[b,n]
def templates(sid, X, P, kick=True, tk_tom=0.15):
    """per-song medians of the attacks pass 1 is sure about: snare alone, kick alone"""
    n=len(X); TS=np.zeros_like(X); TK=np.zeros_like(X); fS=np.zeros(n,np.float32); fK=np.zeros(n,np.float32)
    tom=P[:,4:7].max(1)
    cs=(P[:,1]>0.7)&(tom<0.15)&(P[:,0]<0.55)
    ck=(P[:,0]>0.7)&(P[:,1]<0.3)&(tom<tk_tom)   # tk_tom 0.5: a clean sine kick reads a little as a tom
    for a,b in zip(*song_bounds(sid)):
        m=cs[a:b]
        if m.sum()>=4: TS[a:b]=np.median(X[a:b][m],0); fS[a:b]=1
        m=ck[a:b]
        if m.sum()>=4: TK[a:b]=np.median(X[a:b][m],0); fK[a:b]=1
    return TS,TK,fS,fK
def rel(sid,X,P,kick=True,drop=0.0,seed=0,tk_tom=0.15):
    TS,TK,fS,fK=templates(sid,X,P,tk_tom=tk_tom)
    if drop>0:
        rng=np.random.default_rng(seed)
        for a,b in zip(*song_bounds(sid)):
            if rng.random()<drop: fS[a:b]=0; fK[a:b]=0
    parts=[X,(X-TS)*fS[:,None]]+([(X-TK)*fK[:,None]] if kick else [])+[fS[:,None]]+([fK[:,None]] if kick else [])
    return np.concatenate(parts,1).astype(np.float32)
