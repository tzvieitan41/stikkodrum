"""The jazz kit in the view from above, kits/jazz.jpg: kit.jpg in other colors (every drum stays exactly in its place).

  python3 tools/top_jazz.py

Emerald lacquer in the light and the grain of the wood, gold hoops and lugs, a brass snare, darker cymbals and a burgundy
rug, like the kit's photo in the angled view. Then run tools/top_pedals.py. Needs opencv-python and numpy."""
import os
import cv2, numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
im=cv2.imread(os.path.join(ROOT,'kit.jpg')); H,W=im.shape[:2]; f=im.astype(np.float32)/255
G={'c1':(544,194,195,152),'hh':(396,538,160,122),'t1':(843,352,126,121),'t2':(1122,344,125,120),'ride':(1403,298,199,187),'c2':(1736,330,197,153),'snare':(735,655,192,144),'kick':(1042,668,163,115),'ft':(1389,698,181,147)}
def el(k,s=1,dy=0,add=0): 
    m=np.zeros((H,W),np.uint8); x,y,a,b=G[k]; cv2.ellipse(m,(x,int(y+dy)),(int(a*s+add),int(b*s+add)),0,0,360,255,-1); return m
cym=np.zeros((H,W),np.uint8)
for k in ('c1','hh','ride','c2'): cym|=el(k,1,0,5)
cym|=el('hh',1,12,4)
hsv=cv2.cvtColor(im,cv2.COLOR_BGR2HSV).astype(np.float32); h,s,v=hsv[...,0],hsv[...,1],hsv[...,2]
smooth=lambda x,a,b:np.clip((x-a)/(b-a),0,1)
wood=((h>3)&(h<25)).astype(np.float32)*smooth(s,85,130)*(cym==0)
heads=np.zeros((H,W),np.uint8); flat=((v>118)&(s<48)).astype(np.uint8)
for k in ('t1','t2','snare','ft'):   # the white head: what is bright and flat around the middle of the drum
    c=cv2.erode(flat*(el(k,1.0,0,4)>0),np.ones((7,7) if k!='ft' else (9,9),np.uint8)); n,l=cv2.connectedComponents(c); x,y,_,_=G[k]; q=(l==l[y,x-20 if k=='t2' else x]).astype(np.uint8)*255
    cs,_=cv2.findContours(q,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); q[:]=0; cv2.fillConvexPoly(q,cv2.convexHull(max(cs,key=cv2.contourArea)),255); q=cv2.dilate(q,np.ones((9,9) if k!='ft' else (11,11),np.uint8)); heads|=q
hull=np.zeros((H,W),np.uint8)
for k,d in (('t1',95),('t2',95),('ft',165),('snare',92)):
    for q in range(0,d+1,6): hull|=el(k,1,q,14)
cv2.fillPoly(hull,[np.array([(920,180),(1060,180),(1070,300),(1215,520),(1215,780),(880,800),(870,540),(905,300)])],255)
wood*=(heads==0)*(cv2.dilate(hull,np.ones((9,9),np.uint8))>0); wood=cv2.GaussianBlur(wood,(0,0),1.1)
lum=f[...,2]*.35+f[...,1]*.55+f[...,0]*.1
# emerald lacquer: the wood's own light and grain, in green
L=np.clip(lum*1.0,0,1); hi=(smooth(lum,.62,1.0)*.8)[...,None]
D=L**1.12; green=np.stack([D*.40,D*.76,D*.09],-1); green=green*(1-hi)+hi*np.array([.80,.95,.78])
o=f*(1-wood[...,None])+green*wood[...,None]
ped=np.zeros((H,W),np.uint8); cv2.fillPoly(ped,[np.array([(935,728),(1062,728),(1062,1020),(930,1020)])],255)
khead=el('kick',1.0,-2); c=((s<100)&(v>55)&(v<165)).astype(np.uint8); c[:, :860]=0; c=cv2.erode(c,np.ones((9,9),np.uint8)); n,l=cv2.connectedComponents(c); kh=(l==l[660,1060]).astype(np.uint8)   # the bass drum's gray head stays
kh=cv2.dilate(cv2.morphologyEx(kh,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8)),np.ones((11,11),np.uint8))
gold=(hull>0)*(cym==0)*(heads==0)*(ped==0)*(kh==0)*(1-smooth(s,70,120))*smooth(v,14,40)*(1-wood)
gold=cv2.GaussianBlur(gold.astype(np.float32),(0,0),.9); C=np.clip(lum*1.08,0,1); h2=smooth(lum,.8,1.0)[...,None]
gc=np.stack([C*.42,C*.76,C*.98],-1); gc=gc*(1-h2)+h2*np.array([.72,.93,1.0]); o=o*(1-gold[...,None])+gc*gold[...,None]
# cymbals: darker, dry bronze with a brown patina
cm=cv2.GaussianBlur((cym>0).astype(np.float32)*smooth(s,35,80),(0,0),1)[...,None]; o=o*(1-cm)+np.clip(o*np.array([.70,.80,.88]),0,1)*cm
# a burgundy rug under the kit, on the dark floor
Y,X=np.mgrid[0:H,0:W].astype(np.float32); r=np.sqrt(((X-1010)/760)**2+((Y-800)/520)**2); rug=1-smooth(r,.985,.99); rim=smooth(r,.955,.965); fade=1-.75*smooth(r,.35,1.0)
hp=np.zeros((H,W),np.uint8); cv2.fillPoly(hp,[np.array([(500,865),(560,865),(585,900),(660,1055),(615,1090),(585,1062),(490,910)])],255); cv2.fillPoly(hp,[np.array([(938,735),(1060,735),(1045,850),(1018,1012),(965,1012),(940,840)])],255)
floor=(1-smooth(lum,.17,.25))*(cym==0)*(hull==0)*(hp==0); floor=np.maximum(floor,(hull>0)*(cym==0)*(heads==0)*(kh==0)*(hp==0)*(1-smooth(lum,.045,.10))*(1-wood)*.55)
floor=cv2.GaussianBlur(floor.astype(np.float32),(0,0),1.2)
rng=np.random.RandomState(4); tex=1+.22*cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),1.1)
sh=np.zeros((H,W),np.float32)
for k,d in (('snare',150),('ft',215),('kick',150),('hh',330)): sh=np.maximum(sh,cv2.GaussianBlur(el(k,1.0,d*.75).astype(np.float32)/255,(0,0),40))
R=np.stack([tex*.070,tex*.028,tex*.255],-1)*(fade*(1-.75*sh))[...,None]; w=(floor*rug)[...,None]; o=o*(1-w)+(o*.35+R*(1-.7*rim[...,None])*(.55+3.2*lum[...,None]))*w
cv2.imwrite(os.path.join(ROOT,'kits','jazz.jpg'),np.clip(o*255+.5,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88])
