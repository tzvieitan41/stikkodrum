// node poses.js -> poses.json: how each arm looks at the moment its stick lands on each drum. Searched here once, with what a wrist, an elbow and a body can do;
// the page only moves between these (play.js).
const fs=require('fs'); process.chdir(__dirname);
const man=JSON.parse(fs.readFileSync('man_model.json')), kit=JSON.parse(fs.readFileSync('kit.json')); man.poses={R:{},L:{}};
const src=fs.readFileSync('head.js','utf8').replace('/*PLAY*/',()=>fs.readFileSync('play.js','utf8')).replace('/*DRAW*/','return {T,spot,CYM,RIG,MAN,ST,torso,limb,turn,r3,r33,map3,flat,unit,add,sub,mul,cross,dot,len,at,mix,ang,rotAbout,mat3};');
const M=new Function(src+'\nreturn Stage3D;')()(null,{man,kit}); const {T,CYM,RIG,ST,torso,limb,turn,r3,r33,map3,flat,unit,add,sub,mul,cross,dot,len,ang,clamp}=M;
const cl=(x,a,b)=>x<a?a:x>b?b:x, over=(x,a,b)=>x<a?a-x:x>b?x-b:0, rad=Math.PI/180;
let seed=7; const R=()=>(seed=seed*16807%2147483647)/2147483647;
const DR={}; [1,4,5,6].forEach((d,i)=>{ const h=kit.heads[i]; DR[d]=[h.slice(0,3),h[3],...{1:[-4,3],4:[-13,4],5:[-13,-4],6:[-3,-2]}[d]]; });      // head: middle, radius, tilt
function axis(a,b){ return [Math.sin(b*rad),-Math.sin(a*rad)*Math.cos(b*rad),Math.cos(a*rad)*Math.cos(b*rad)]; }
const PITCH={1:[-13,-7,-9],4:[-14,-2,-7],5:[-14,-2,-7],6:[-13,-6,-9],2:[-12,2,-4],3:[-12,2,-4],7:[-12,3,-5],8:[-6,24,6],9:[-6,24,6]};
function pose(k,d,x){ // x: heading, pitch, roll, elbow swing, fingers
  const m=man.arms[k], r=RIG[k], Dr=[Math.sin(x[0])*Math.cos(x[1]),-Math.cos(x[0])*Math.cos(x[1]),Math.sin(x[1])], G=sub(M.spot(k,d),mul(Dr,ST)), up=flat([0,0,1],Dr), ac=mul(cross(Dr,up),k==='R'?1:-1), U=add(mul(up,Math.cos(x[2])),mul(ac,Math.sin(x[2])));
  const dp=r3(turn(r.pv,x[4]),r.d), Hd=map3(dp,flat(r.bk,dp),Dr,U), W=sub(G,r3(Hd,sub(m.grip,m.W))); return {Dr,G,Hd,W,U}; }
function cost(k,d,x,info){ const sd=k==='R'?-1:1, p=pose(k,d,x), a=k==='R'?T[d]:T[d===1?3:d>3&&d<7?d:3], b=k==='L'?T[d]:T[d>3&&d<7?d:1], BM=torso(a,b,0), l=limb(k,BM,p.W,p.Hd,x[3]), r=RIG[k]; let c=0, t={};
  const put=(n,v)=>{ t[n]=v; c+=v; };
  put('far',l.far*l.far*4e5); const pt=PITCH[d]; put('pitch',60*over(x[1]/rad,pt[0],pt[1])**2/25+.15*((x[1]/rad-pt[2])/5)**2);
  put('ext',(over(l.ext/rad,-3,32)/6)**2*4+.5*((l.ext/rad-13)/20)**2); put('ul',(over(l.ul/rad,-6,24)/6)**2*4+.5*((l.ul/rad-10)/14)**2);
  // palm down, a little to the inside
  const pd=Math.acos(cl(r3(p.Hd,r.bk)[2],-1,1))/rad; put('palm',(over(pd,0,48)/8)**2+.3*(pd/40)**2);
  put('fing',(over(x[4]/rad,0,12)/4)**2*4+.2*(x[4]/rad/8)**2);
  // the elbow: beside or before the ribs, under the shoulder, not lifted like a wing
  const E=l.E, S=l.S, yc=1.07-(E[2]-.63)*.16-.02, el=(E[0]/.235)**2+((E[1]-yc)/.170)**2; put('ribs',el<1?(1-el)*60:0); const mid=mul(add(l.E,l.W),.5), yc2=1.07-(mid[2]-.63)*.16-.02, el2=(mid[0]/.215)**2+((mid[1]-yc2)/.165)**2; put('ribs2',el2<1?(1-el2)*60:0); const el3=(l.W[0]/.21)**2+((l.W[1]-1.0)/.18)**2; put('ribs3',el3<1?(1-el3)*60:0);
  const wing=Math.acos(cl(-l.u[2],-1,1))/rad, side=Math.asin(cl(l.u[0]*sd,-1,1))/rad; const hi=Math.max(0,(T[d][2]-.95)/.35); put('wing',(over(side,-22,26+10*hi)/10)**2*2+(over(wing,0,48+34*hi)/10)**2*1.2+.25*((side-10)/20)**2); put('back',Math.max(0,E[1]-S[1]-.10)**2*400);
  const ben=Math.acos(cl(dot(l.u,l.f),-1,1))/rad; put('bend',(over(ben,38,108)/10)**2);
  // the thighs and the rim
  put('low',Math.max(0,.755-l.W[2])**2*4000+Math.max(0,.72-E[2])**2*2000);
  if(DR[d]){ const [c0,rr,ta,tb]=DR[d], n=axis(ta,tb); let mn=9; for(let q=.02;q<ST-.02;q+=.012){ const v=sub(add(M.spot(k,d),mul(p.Dr,-q)),c0), w=dot(v,n), rh=len(sub(v,mul(n,w))); if(rh>rr-.012&&rh<rr+.026) mn=Math.min(mn,w); if(rh>rr-.012&&rh<rr+.05){ } } if(mn<9) put('rim',(Math.max(0,.0235-mn)/.004)**2); const v=sub(p.G,c0), w=dot(v,n), rh=len(sub(v,mul(n,w))); put('hand on rim',(Math.max(0,rr+.045-rh)/.02)**2+(w<.05&&rh<rr+.09?((.05-w)/.015)**2:0)); }
  // how far the skin of the forearm is twisted
  const C3=M.mat3(l.C), hu=flat(unit(cross(l.u,l.f)),l.u), Rf=map3(r.f,r.hf,l.f,flat(hu,l.f)), taw=ang(r3(Rf,r.bf),flat(r3(p.Hd,r.bf),l.f),l.f)/rad; put('twist',(over(taw,-80,80)/12)**2); 
  if(d===2||d===3) if(k==='R') put('over',(Math.max(0,.93-l.W[2])/.02)**2);
  if(info) return {c,t,l,p,ta:taw,ben,wing,side,pd}; return c; }
const out={R:{},L:{}};
for(const k of ['R','L']) for(const d of [1,2,3,4,5,6,7,8,9]){ const sd=k==='R'?-1:1; let best=null,bc=1e9;
  for(let s=0;s<60;s++){ const T0=T[d], hx=-sd; let x=[(R()*2-1)*1.5,(PITCH[d][2]+(R()-.5)*10)*rad,(R()-.3)*1.2,(R()-.2)*1.8,R()*.15], st=[.4,.08,.4,.5,.06], c=cost(k,d,x); for(let i=0;i<2600;i++){ const y=x.map((v,q)=>v+(R()+R()+R()-1.5)*st[q]*(R()<.5?1:0)), cy=cost(k,d,y); if(cy<c){ x=y; c=cy; } if(i%260===259) st=st.map(v=>v*.62); } if(c<bc){ bc=c; best=x; } }
  const I=cost(k,d,best,true), Hd=I.p.Hd, q=quat(Hd); out[k][d]={W:I.p.W.map(v=>+v.toFixed(4)),q:q.map(v=>+v.toFixed(5)),psi:+best[3].toFixed(3),p:+best[4].toFixed(3)};
  console.log(k,d,'cost',bc.toFixed(2),'head',(best[0]/rad).toFixed(0),'pitch',(best[1]/rad).toFixed(0),'ext',(I.l.ext/rad).toFixed(0),'ul',(I.l.ul/rad).toFixed(0),'palm',I.pd.toFixed(0),'twist',I.ta.toFixed(0),'elbow',I.ben.toFixed(0),'wing',I.wing.toFixed(0),'side',I.side.toFixed(0),'fing',(best[4]/rad).toFixed(0),'W',I.p.W.map(v=>v.toFixed(2)).join(','),'E',I.l.E.map(v=>v.toFixed(2)).join(','),'S',I.l.S.map(v=>v.toFixed(2)).join(','),'|',Object.entries(I.t).filter(e=>e[1]>.4).map(e=>e[0]+' '+e[1].toFixed(1)).join(' ')); }
function quat(C){ const m=(r,c)=>C[c][r], t=m(0,0)+m(1,1)+m(2,2); let x,y,z,w; if(t>0){ const s=Math.sqrt(t+1)*2; w=s/4; x=(m(2,1)-m(1,2))/s; y=(m(0,2)-m(2,0))/s; z=(m(1,0)-m(0,1))/s; } else if(m(0,0)>m(1,1)&&m(0,0)>m(2,2)){ const s=Math.sqrt(1+m(0,0)-m(1,1)-m(2,2))*2; w=(m(2,1)-m(1,2))/s; x=s/4; y=(m(0,1)+m(1,0))/s; z=(m(0,2)+m(2,0))/s; } else if(m(1,1)>m(2,2)){ const s=Math.sqrt(1+m(1,1)-m(0,0)-m(2,2))*2; w=(m(0,2)-m(2,0))/s; x=(m(0,1)+m(1,0))/s; y=s/4; z=(m(1,2)+m(2,1))/s; } else { const s=Math.sqrt(1+m(2,2)-m(0,0)-m(1,1))*2; w=(m(1,0)-m(0,1))/s; x=(m(0,2)+m(2,0))/s; y=(m(1,2)+m(2,1))/s; z=s/4; } return [x,y,z,w]; }
fs.writeFileSync('poses.json',JSON.stringify(out));
