# The steady hand (steadyHand in app.js): what it adds, and how much of that was really played.
#   python3 steady.py SONGS.json [SONGS.json...]     each a list of {hits:[[t,d]..], beats:[t..], labels:[[t,d]..]}: what the app
#   wrote after its second look, its beats, and what the drummer played (drums 0-8, crash 8).
# December 2026, 532 test songs: hi-hat and ride together, right / found: iPhone 92.5/61.8 -> 91.4/67.6, Android and site alike;
# six filmed shows, 1,059 strokes of the right hand: no cymbal written for 203 -> 82 (app), 298 -> 199 (site), none added in the rests.
# Tried and left out: longer holes (almost no gain), no proof from other bars (two of five were wrong), sixteenths without all four neighbours.
import sys,json,numpy as np
STEADY=[(1,dict(n=(2,.25),s=(2,.25),k=(3,.5))),(.5,dict(n=(2,.25),s=(2,.25),k=(3,.5))),(.25,dict(n=(4,.25),s=(4,.5),k=(4,.5)))]
def steady(H,b):
    b=np.array(b,float); H=[(t,8 if d==9 else d) for t,d in H]; added=[]
    for step,need in STEADY*2:
        n=int(round((len(b)-1)/step)); bar=int(round(4/step)); g={k:np.zeros(n+1,bool) for k in 'hrosk'}; new=[]
        for t,d in H:
            j=int(np.clip(np.searchsorted(b,t,side='right')-1,0,len(b)-2)); u=(j+(t-b[j])/(b[j+1]-b[j]))/step; i=int(np.floor(u+.5))
            if 0<=i<=n and abs(u-i)*step*(b[j+1]-b[j])<.055: g[{0:'k',1:'s',2:'h',3:'h',7:'r'}.get(d,'o')][i]=True
        for f,z,c in (('h','r',2),('r','h',7)):
            y=g[f]
            for i in range(1,n):
                if y[i] or g[z][i] or g['o'][i] or not(y[i-1] and y[i+1]): continue
                near,part=need['s' if g['s'][i] else 'k' if g['k'][i] else 'n']; m=[y[i+j] for j in(-2*bar,-bar,bar,2*bar) if 0<=i+j<=n]
                if 2+sum(y[i+j] for j in(-2,2) if 0<=i+j<=n)>=near and m and sum(m)>=part*len(m): k=min(len(b)-2,int(i*step)); new.append((b[k]+(i*step-k)*(b[k+1]-b[k]),c))
        H+=new; added+=new
    return H,added
def match(a,b,tol=.05):
    i=j=m=0
    while i<len(a) and j<len(b):
        if abs(a[i]-b[j])<=tol: m+=1;i+=1;j+=1
        elif a[i]<b[j]: i+=1
        else: j+=1
    return m
if __name__=='__main__':
    for f in sys.argv[1:]:
        S=[[0,0,0],[0,0,0]]; A=G=0
        for o in json.load(open(f)):
            H,ad=steady([tuple(h[:2]) for h in o['hits']],o['beats']); L=sorted(l[0] for l in o['labels'] if l[1] in(2,3,7))
            for s,h in zip(S,(o['hits'],H)): c=sorted(x[0] for x in h if x[1] in(2,3,7)); s[0]+=match(c,L); s[1]+=len(c); s[2]+=len(L)
            for t,d in ad: l=np.array([x[0] for x in o['labels'] if x[1] in((2,3) if d==2 else (7,))]); A+=1; G+=len(l)>0 and np.abs(l-t).min()<.05
        print(f,'added',A,'right %.0f%%'%(100*G/max(1,A)),*['| %s right %.1f found %.1f'%(n,100*s[0]/max(1,s[1]),100*s[0]/max(1,s[2])) for n,s in zip(('before','after'),S)])
