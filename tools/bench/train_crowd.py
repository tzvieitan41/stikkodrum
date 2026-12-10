"""Trains the app's audience detector (CROWD in index.html) on the audience numbers that songs_eval.js --crowd
dumps (branch train-songs3, crowd3.csv.gz): label 1 = only audience (applause, cheering), 0 = music.
Prints how each number differs, a check on 20% of the songs, and writes crowd-model.json.
usage: python3 tools/bench/train_crowd.py crowd3.csv.gz [crowd-model.json]
"""
import gzip, numpy as np, json, sys
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score
rows=[l.rstrip('\n').split(',') for l in gzip.open(sys.argv[1],'rt')]
G=np.array([r[0] for r in rows]); T=np.array([float(r[1]) for r in rows]); X=np.array([[float(v) for v in r[2:10]] for r in rows]); Y=np.array([int(r[10]) for r in rows])
names=['period','cv','perc','low','flat','dens','high','level']
m=Y<2; songs=np.unique(G); rng=np.random.RandomState(0); val=set(rng.choice(songs, len(songs)//5, replace=False))
isv=np.array([g in val for g in G])
tr=m&~isv; va=m&isv
for j,n in enumerate(names): print(f'{n:7s} music {X[(Y==0),j].mean():7.3f}  audience {X[(Y==1),j].mean():7.3f}')
sc=StandardScaler().fit(X[tr]); 
for C in [0.1,1,10]:
    lr=LogisticRegression(C=C, class_weight={0:1,1:3}, max_iter=2000).fit(sc.transform(X[tr]),Y[tr])
    p=lr.predict_proba(sc.transform(X[va]))[:,1]; y=Y[va]
    print('C',C,'AUC',round(roc_auc_score(y,p),4), 'weights', np.round(lr.coef_[0],2), round(lr.intercept_[0],2))
    for th in [0.5,0.7,0.8,0.9,0.95]:
        fp=((p>th)&(y==0)).sum()/(y==0).sum(); rc=((p>th)&(y==1)).sum()/(y==1).sum()
        print(f'   th {th}: music windows called audience {fp*100:.2f}%  audience found {rc*100:.1f}%')

# the model the app uses: strong regularisation (small weights: synthetic audiences are easier than real ones),
# trained on all songs; a stretch is called audience only above 0.9
sc=StandardScaler().fit(X[m]); lr=LogisticRegression(C=0.1, class_weight={0:1,1:3}, max_iter=2000).fit(sc.transform(X[m]),Y[m])
M={'names':names,'mean':[round(v,5) for v in sc.mean_],'std':[round(v,5) for v in sc.scale_],'w':[round(v,4) for v in lr.coef_[0]],'b':round(float(lr.intercept_[0]),4),'th':0.9,
   'trained':'generated concert recordings (tools/bench/crowd.py) and songs, branch train-songs3: %d audience and %d music half-seconds'%((Y==1).sum(),(Y==0).sum())}
json.dump(M,open(sys.argv[2] if len(sys.argv)>2 else 'crowd-model.json','w'),separators=(',',':')); print(json.dumps(M)[:300])
