# The MakeHuman base mesh (CC0) as numpy: vertices in metres, z up, the person faces -y, his left is +x
import json,gzip,re,os,numpy as np
MH=os.environ.get('MH','/home/claude/stage/mh'); R=MH+'/makehuman/makehuman/data/'; M=MH+'/mpfb2/src/mpfb/data/'
def conv(v): return np.stack([v[:,0],-v[:,2],v[:,1]],1)*.1
def base():
    V=[];UV=[];F=[];FU=[];G=[];g=''
    for l in open(R+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): UV.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            q=[x.split('/') for x in l.split()[1:]]; F.append([int(x[0])-1 for x in q]); FU.append([int(x[1])-1 if len(x)>1 and x[1] else 0 for x in q]); G.append(g)
    F=np.array([f if len(f)==4 else f+[f[-1]] for f in F]); FU=np.array([f if len(f)==4 else f+[f[-1]] for f in FU]); return np.array(V),np.array(UV),F,FU,np.array(G)
def target(V,path,k):
    op=gzip.open if path.endswith('.gz') else open
    for l in op(path,'rt'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); i=int(a[0]); V[i]+=k*np.array([float(x) for x in a[1:4]])
def weights(n):
    w=json.load(open(R+'rigs/default_weights.mhw'))['weights']; names=list(w); W=np.zeros((n,len(names)),np.float32)
    for j,k in enumerate(names):
        for i,x in w[k]: W[i,j]=x
    return names,W
def rig(): return json.load(open(R+'rigs/default.mhskel'))
def layer(name):   # faces of an extra uv layer of the base mesh
    return sorted(int(k) for k in json.loads(gzip.open(M+'uv_layers/'+name+'.json.gz').read()))
