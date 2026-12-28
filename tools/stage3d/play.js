// ---------- the playing ----------
var MAN=D.man, KP=D.kit.kp, HP=D.kit.hp;
var T=D.kit.at, CY=D.kit.cyms, CYM={2:1,3:1,7:1,8:1,9:1};
var MOUNT={}; Object.keys(CY).forEach(function(n){ MOUNT[n]=add(CY[n].c,[0,0,.012]); });
var H={R:[],L:[]}, BY={}, BEATS=[];
// drums: 0 kick, 1 snare, 2 closed hi-hat, 3 open hi-hat, 4 5 6 toms, 7 ride, 8 9 crashes. hits: [seconds, drum, strength]
function setHits(hits, beats){
  H={R:[],L:[]}; BY={}; BEATS=beats||[]; var ALL=hits.map(function(h){ return {t:h[0],d:h[1],v:h[2]||.7}; }).sort(function(a,b){ return a.t-b.t; }), last={R:-9,L:-9}, i=0;
  while(i<ALL.length){ var g=[ALL[i]], j=i+1; while(j<ALL.length && ALL[j].t-ALL[i].t<.03) g.push(ALL[j++]);
    g.forEach(function(h){ (BY[h.d]=BY[h.d]||[]).push(h); }); var s=g.filter(function(h){ return h.d>0; }), cy=s.filter(function(h){ return CYM[h.d]; }), dr=s.filter(function(h){ return !CYM[h.d]; }), t=g[0].t, put=function(k,h){ H[k].push(h); last[k]=t; };
    if(cy.length){ cy.sort(function(a,b){ return b.d-a.d; }); put(cy[0].d===9?'L':'R',cy[0]); if(dr.length) put(cy[0].d===9?'R':'L',dr[0]); else if(cy[1]&&!(cy[0].d===8&&cy[1].d===7)) put(cy[0].d===9?'R':'L',cy[1]); }
    else if(dr.length>1){ dr.sort(function(a,b){ return T[a.d][0]-T[b.d][0]; }); put('R',dr[0]); put('L',dr[1]); }
    else if(dr.length){ var nR=9, nL=9; for(var q=j;q<ALL.length && ALL[q].t-t<.5;q++) if(CYM[ALL[q].d]){ if(ALL[q].d===9) nL=Math.min(nL,ALL[q].t-t); else nR=Math.min(nR,ALL[q].t-t); }      // a hand that is needed on a cymbal in a moment stays free
      var gR=Math.min(t-last.R,nR), gL=Math.min(t-last.L,nL), right=dr[0].d>1 ? last.L>last.R : gL<.24 && last.L>last.R; if(right && gR<.16 && gL>gR) right=false; else if(!right && gL<.16 && gR>gL) right=true; put(right?'R':'L',dr[0]); }
    i=j; } }
function idx(a,t){ var l=0,h=a.length; while(l<h){ var m=(l+h)>>1; if(a[m].t<=t) l=m+1; else h=m; } return l-1; }
function idxB(t){ var l=0,h=BEATS.length; while(l<h){ var m=(l+h)>>1; if(BEATS[m]<=t) l=m+1; else h=m; } return Math.max(0,l-1); }
function since(d,t){ var a=BY[d]; if(!a) return null; var i=idx(a,t); return i<0?null:{age:t-a[i].t,v:a[i].v,t:a[i].t}; }
var REST={R:3, L:1};
// where a hand is: between the drum it left and the drum it goes to (m: 0..1), and how high the tip of its stick is (h)
function hand(k,t){ var a=H[k], i=idx(a,t), p=a[i], n=a[i+1], d0=p?p.d:REST[k], d1=n?n.d:REST[k], P0=T[d0], P1=T[d1], t0=p?p.t:t-1, t1=n?n.t:t0+1.6, gap=Math.max(.04,t1-t0);
  var far=len(sub(P1,P0)), m=ease(clamp((t-t0-.03)/Math.max(.06,Math.min(gap*.72,.42)),0,1)); if(!n) m=ease(Math.min(1,(t-t0)/.8));
  var v=n?n.v:.4, top=(.05+.36*v*v)*Math.min(1,gap/.34)+far*.10; if(n && n.d>=8) top+=.10; if(n && gap>.45 && n.v>.55) top+=.10*Math.min(1,(gap-.45)/.4); top*=.88; if(!n) top=.05; if(n && gap>.80) top=.06+(top-.06)*ease(clamp((t-(t1-.62))/.42,0,1));      // in a long wait the hand stays low and comes up just before
  var fall=Math.min(.11,gap*.45), up=t1-t, h, age=t-t0; if(up<fall && n) h=top*Math.pow(up/fall,1.7); else { var r=age/Math.max(.05,Math.min(gap-fall,.30)); h=top*Math.sin(Math.min(1,r)*Math.PI/2); }
  if(p && gap>.16 && age<.13) h=Math.max(h,(.030+.050*p.v)*Math.sin(age/.13*Math.PI)*(CYM[p.d]?.7:1));      // the stick jumps off the head by itself
  return {h:h, at:mix(P0,P1,m), d0:d0, d1:d1, m:m}; }
var ST=.292, BUTT=.113, RIG={}, NB=MAN.bones.length, BONES=new Float32Array(NB*16), BI={}; MAN.bones.forEach(function(n,i){ BI[n]=i; BONES.set(ID,i*16); });
function setBone(n,M){ BONES.set(M,BI[n]*16); }
['R','L'].forEach(function(k){ var a=MAN.arms[k], u=unit(sub(a.E,a.S)), f=unit(sub(a.W,a.E)), d=unit(a.stick); var ex=unit(cross(a.along,a.back)); RIG[k]={al:unit(a.along),bk:unit(a.back),ex:ex,ra:mul(ex,dot(ex,a.stick)<0?-1:1),pv:unit(cross(unit(a.stick),flat(a.back,unit(a.stick)))),u:u,f:f,hu:flat(a.hinge,u),hf:flat(a.hinge,f),d:d,b:flat(a.back,d),A:len(sub(a.E,a.S)),B:len(sub(a.W,a.E)),bf:flat(a.back,f)}; });
// two hands on one drum do not land on the same point: a few centimetres apart, each on its own side
var OFF={1:{R:-.046,L:.010},4:{R:-.034,L:.034},5:{R:-.034,L:.034},6:{R:-.030,L:.045}};
function spot(k,d){ var p=T[d], o=OFF[d]; if(!o) return p; var n=D.kit.tilts[[1,4,5,6].indexOf(+d)], x=o[k]; return [p[0]+x,p[1],p[2]-x*n[0]/n[2]]; }
// where a hand is on the average, a little before and after now: the body is slower than the hands
function about(k,t){ var o=[0,0,0], w=[1,2,3,3,2,1]; for(var i=0;i<6;i++) o=add(o,mul(hand(k,t+(i-2.2)*.12).at,w[i]/12)); return o; }
// the chest turns to where he plays and leans to what is far
function torso(R,L,dip){ var hip=MAN.hip, x=(R[0]+L[0])/2, far=Math.max(0,.44-Math.min(R[1],L[1])); return mm(mm(rotAbout(hip,[0,0,1],clamp((x-.10)*.50,-.28,.22)),rotAbout(hip,[0,1,0],(x-.30)*.09)),rotAbout(hip,[1,0,0],dip+far*.62)); }
// shoulder, elbow and wrist for a hand that is in its place: W the wrist, Hd the turn of the hand, psi how far the elbow swings out
var BREATH=0;
function limb(k,BM,W,Hd,psi){ var m=MAN.arms[k], r=RIG[k], sd=k==='R'?-1:1, S0=at(BM,m.S), rch=clamp(((W[0]-S0[0])*-sd)/.40,0,1), C=mm(BM,mm(rotAbout(m.clav,[0,0,1],-sd*.20*rch),rotAbout(m.clav,[0,1,0],-sd*(.24*clamp((W[2]-.95)/.45,0,1)+.016*BREATH)))), S=at(C,m.S), d=sub(W,S), L=len(d), mx=r.A+r.B-.004, far=L>mx?L-mx:0;
  if(far){ W=add(S,mul(d,mx/L)); d=sub(W,S); L=mx; } var x=(r.A*r.A-r.B*r.B+L*L)/(2*L), h=Math.sqrt(Math.max(0,r.A*r.A-x*x)), n=mul(d,1/L), q0=flat([0,0,-1],n), q1=mul(cross(n,q0),k==='R'?1:-1), E=add(add(S,mul(n,x)),mul(add(mul(q0,Math.cos(psi)),mul(q1,Math.sin(psi))),h)), u=unit(sub(E,S)), f=unit(sub(W,E));
  var v=[dot(f,r3(Hd,r.al)),dot(f,r3(Hd,r.bk)),dot(f,r3(Hd,r.ra))]; return {C:C,S:S,E:E,W:W,u:u,f:f,far:far,ext:-Math.atan2(v[1],v[0])+.045,ul:Math.atan2(v[2],v[0])+.08}; }      // ext: the hand bent back, ul: bent to the little finger's side
function qmix(a,b,k){ var s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1, o=a.map(function(x,i){ return x*(1-k)+b[i]*s*k; }), l=Math.hypot(o[0],o[1],o[2],o[3]); return o.map(function(x){ return x/l; }); }
function qmat(q){ var x=q[0],y=q[1],z=q[2],w=q[3]; return [[1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w)],[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)],[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)]]; }
// with the right hand crossed over to the hi-hat, the left lifts its stick only as far as there is room under it
function under(k,s,t){ if(k!=='L') return s.h; var r=hand('R',t), w=ease(clamp((r.at[0]-.16)/.20,0,1))*ease(clamp((s.at[1]-.22)/.16,0,1)), cap=.150+.55*r.h+(1-w)*.9, k0=cap*.62; return s.h<k0?s.h:k0+(cap-k0)*(1-Math.exp(-(s.h-k0)/(cap-k0))); }
// two hands that pass each other: the right goes over, the left under, and only while both sticks are in the air
function pass2(k,t){ var a=pose0('R',t), b=pose0('L',t), dx=a.W[0]-b.W[0], dy=a.W[1]-b.W[1], n=clamp(1-(dx*dx+dy*dy)/.0225,0,1), need=clamp(.115-(a.W[2]-b.W[2]),0,.14), air=ease(clamp(a.h/.05,0,1))*ease(clamp(b.h/.05,0,1)); return (k==='R'?.62:-.38)*need*n*n*(3-2*n)*air; }
function pose0(k,t){ var s=hand(k,t), a=MAN.poses[k][s.d0], b=MAN.poses[k][s.d1], W=mix(a.W,b.W,s.m); W[2]+=.30*s.h; return {W:W,h:s.h}; }
function arm(k,t,BM){
  var m=MAN.arms[k], r=RIG[k], s=hand(k,t), a=MAN.poses[k][s.d0], b=MAN.poses[k][s.d1], W=mix(a.W,b.W,s.m), Hd=qmat(qmix(a.q,b.q,s.m)), psi=a.psi+(b.psi-a.psi)*s.m, p=a.p+(b.p-a.p)*s.m;
  s.h=under(k,s,t);
  // a stroke: the forearm rises a little, the wrist does most, the fingers let the stick go the rest of the way
  var rise=.30*s.h, a0=Math.asin(clamp((s.h-rise)/.40,0,.92)), wr=a0*.74, fi=a0*.26; W=add(W,[0,.10*rise,rise]); Hd=r33(Hd,turn(r.ex,wr)); W[2]+=pass2(k,t);
  var l=limb(k,BM,W,Hd,psi+.35*rise); W=l.W; var G=add(W,r3(Hd,sub(m.grip,m.W))), Dr=r3(Hd,r3(turn(r.pv,p+fi),r.d)), u=l.u, f=l.f, C3=mat3(l.C), hu=flat(unit(cross(u,f)),u), hg=flat(hu,f);
  var Ru=map3(r.u,r.hu,u,hu), Sw=r33(swing(r3(C3,r.u),u),C3), tw=ang(r3(Sw,r.hu),hu,u), Rh=r33(turn(u,tw*.45),Sw), Rf=map3(r.f,r.hf,f,hg), ta=ang(r3(Rf,r.bf),flat(r3(Hd,r.bf),f),f);
  setBone('clav'+k,l.C); setBone('up1'+k,hang(Rh,m.S,l.S)); setBone('up2'+k,hang(Ru,m.S,l.S)); setBone('fo1'+k,hang(r33(turn(f,ta*.25),Rf),m.E,l.E)); setBone('fo2'+k,hang(r33(turn(f,ta*.72),Rf),m.W,W)); setBone('hand'+k,hang(Hd,m.W,W));
  return {S:l.S,E:l.E,G:G,D:Dr,W:W,hit:s,tw:tw,ta:ta,ext:l.ext,ul:l.ul,far:l.far}; }
function bone(a,dir,sx,off){ var x=unit(dir), y=unit(cross([0,0,1],x)), w=cross(x,y); return mm(frameOf(mul(x,sx),y,w,a),frameOf([1,0,0],[0,1,0],[0,0,1],[off||0,0,0])); }
// a foot on its pedal: the board turns at the heel, the heel may be off it, and the knee follows
var LEG={R:{hinge:[KP.x,KP.hinge[0],KP.hinge[1]],d:unit([.03,-1,0]),low:KP.low,high:KP.high}, L:{hinge:HP.hinge,d:HP.dir,low:HP.low,high:HP.high}};
function leg(k,p,heel){
  var q=LEG[k], m=MAN.legs[k], ax=cross(q.d,[0,0,1]), a=(1-p)*(q.high-q.low)*Math.PI/180, F=rotAbout(q.hinge,ax,a), toe=at(F,add(q.hinge,add(mul(q.d,.185),[0,0,.03]))); if(heel) F=mm(rotAbout(toe,ax,-heel),F);
  var A=at(F,m.A), l1=len(sub(m.K,m.H)), l2=len(sub(m.A,m.K)), v=sub(A,m.H), L=Math.min(len(v),l1+l2-.003), n=unit(v), x=(l1*l1-l2*l2+L*L)/(2*L), y=Math.sqrt(Math.max(0,l1*l1-x*x)), n0=unit(sub(m.A,m.H)), o=flat(sub(m.K,m.H),n), K=add(add(m.H,mul(n,x)),mul(o,y)), s0=unit(cross(sub(m.K,m.H),n0)), s1=unit(cross(sub(K,m.H),n));
  setBone('foot'+k,F); setBone('thigh'+k,hang(map3(unit(sub(m.K,m.H)),s0,unit(sub(K,m.H)),s1),m.H,m.H)); setBone('shin'+k,hang(map3(unit(sub(m.A,m.K)),s0,unit(sub(A,K)),s1),m.K,K));
  // the board under it
  var B=mm(frameOf(unit(cross(mul(q.d,-1),[0,0,1])),mul(q.d,-1),[0,0,1],q.hinge),rotAbout([0,0,0],[1,0,0],-(q.low*Math.PI/180+a))); return B; }
function kickFoot(t){ var a=BY[0]; if(!a) return {p:.15,heel:0}; var i=idx(a,t), pr=a[i], nx=a[i+1], age=pr?t-pr.t:9, up=nx?nx.t-t:9, gap=pr&&nx?nx.t-pr.t:9, p=.15, heel=0;
  if(age<.20) p=1-.95*ease(Math.min(1,age/Math.min(.20,gap*.5))); else p=.05+.10*Math.min(1,(age-.20)/.5);
  if(up<.085) p=Math.max(p,Math.pow(1-up/.085,1.6)); if(up<.30) heel=.20*ease(clamp((.30-up)/.18,0,1))*(up<.085?.45+.55*up/.085:1); if(age<.35) heel=Math.max(heel,.09*(1-age/.35)); return {p:p,heel:heel}; }
