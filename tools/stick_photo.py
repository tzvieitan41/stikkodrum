# The drumstick of both views, kits/stick.webp: cut out of a photo of two hickory sticks on a snare (the picture Zvi sent on
# 30 December 2026, 2576 x 1449; it is not in the project), straightened, and given the outline of a real 5A.
#   python3 tools/stick_photo.py PHOTO.jpg OUT.webp        needs opencv, numpy, scipy, Pillow
import sys, cv2, numpy as np
from scipy.interpolate import PchipInterpolator as PI
from PIL import Image
im=cv2.imread(sys.argv[1])
# the front stick, turned to lie flat: its tip on the left
a,b=np.array([150.,195.]),np.array([2215.,1240.]); d=b-a; L=np.hypot(*d); u=d/L; n=np.array([-u[1],u[0]]); W,Hh=int(L)+80,260
M=np.array([[u[0],n[0],a[0]-40*u[0]-n[0]*Hh/2],[u[1],n[1],a[1]-40*u[1]-n[1]*Hh/2]])
r=cv2.warpAffine(im,M,(W,Hh),flags=cv2.INTER_CUBIC|cv2.WARP_INVERSE_MAP)
lab=cv2.cvtColor(cv2.GaussianBlur(r,(5,5),0),cv2.COLOR_BGR2LAB).astype(int); B=lab[:,:,2]-128
def edge(x,dr):
    y=136
    while 0<y<259 and B[y,x]>13: y+=dr
    return y
X=[160,200,250,300,350,400,450,500,600,700,850,1000,1200,1400,1600,1800,2000,2150,2250,2290]
med=lambda x,d: float(np.median([edge(k,d) for k in range(x-9,x+10,2)]))
T=[med(x,-1)+1 for x in X]; O=[med(x,1) for x in X]; T[:13]=[107,104.5,101,97,93,89.5,86.5,84.5,82,81,80,78.5,75.5]
tp=[(36,137),(39,122),(46,111),(58,103),(74,99),(92,99),(108,102),(118,106),(126,108.5)]; bp=[(36,137),(39,150),(46,160),(58,168),(74,172),(92,172),(108,168),(118,164.5),(126,162)]
et=[(2306,59.5),(2318,65),(2328,75),(2338,88),(2346,104),(2350,122)]; eb=[(2306,186),(2318,183),(2328,174),(2338,163),(2346,146),(2350,123)]
ft=PI(*zip(*(tp+list(zip(X,T))+et))); fb=PI(*zip(*(bp+list(zip(X,O))+eb)))
# the stamp goes: the wood beside it takes its place
s=r.copy(); hole=np.zeros(r.shape[:2],np.uint8); g=cv2.cvtColor(r,cv2.COLOR_BGR2GRAY); reg=g[66:120,1765:1895]; bg=cv2.GaussianBlur(reg,(0,0),9); hole[66:120,1765:1895]=((bg.astype(int)-reg)>9)*255; hole=cv2.dilate(hole,np.ones((5,5))); s=cv2.inpaint(s,hole,4,cv2.INPAINT_TELEA)
# straightened: a real 5A's outline (406 x 14.4 mm, and an oval tip), 1200 x 48 with a little air
LEN,HT,AIR=1200,48,3; full=HT-2*AIR
def half(q):   # q: 0 at the tip, 1 at the butt; part of the full width
    P=PI([0,.004,.012,.024,.034,.042,.05,.12,.20,.28,1],[.0,.22,.34,.40,.38,.30,.275,.36,.45,.5,.5]); 
    e=1.0; 
    if q>.982: e=np.sqrt(max(0,1-((q-.982)/.018)**2))*.75+.25*(q<1)
    return float(P(q))*e
out=np.zeros((HT,LEN,4),np.float32); mx=np.zeros((HT*3,LEN),np.float32); my=mx.copy(); al=mx.copy()
srcx=lambda q: 36+(2350-36)*q
for i in range(LEN):
    q=(i+.5)/LEN; x=srcx(q); t,b=float(ft(x)),float(fb(x)); c=(t+b)/2; h=half(q)*full
    for k in range(HT*3):
        y=(k+.5)/3-HT/2; mx[k,i]=x; my[k,i]=c+(y/max(h,.5))*((b-t)/2-1.5); al[k,i]=np.clip((h-abs(y))*1.2+.5,0,1)
col=cv2.remap(s,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
# round: a little darker at both edges, light from above
Y=np.abs((np.arange(HT*3)+.5)/3-HT/2)[:,None]; Hq=np.array([max(half((i+.5)/LEN)*full,.5) for i in range(LEN)])[None]; z=np.clip(Y/Hq,0,1); col*=(1-.34*z**4)[:,:,None]; col=np.clip(255*np.power(np.clip(col/255,0,1),.86)*np.array([.97,1.04,1.10])[None,None],0,255)
A=al.reshape(HT,3,LEN).mean(1); C=(col*al[:,:,None]).reshape(HT,3,LEN,3).mean(1)/np.maximum(A,1e-3)[:,:,None]
# a thin dark line around it, so that it stands out on wood and on brass
edge_=cv2.GaussianBlur(cv2.dilate(A,np.ones((3,3))),(0,0),.8); Ao=np.maximum(A,edge_*.75); C=C*(A/np.maximum(Ao,1e-3))[:,:,None]+np.array([14,26,44])[None,None]*(1-A/np.maximum(Ao,1e-3))[:,:,None]
im=Image.fromarray(np.dstack([np.clip(C[:,:,::-1],0,255),np.clip(Ao*255,0,255)]).astype(np.uint8),'RGBA'); im.save(sys.argv[2],quality=90,method=6)

