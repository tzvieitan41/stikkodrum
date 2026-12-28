// ---------- the playing ----------
var MAN=D.man, KP=D.kit.kp, HP=D.kit.hp;
var T={1:[.27,.47,.705], 2:[.49,.54,.877], 3:[.46,.56,.887], 4:[.165,.10,.945], 5:[-.165,.10,.955], 6:[-.47,.48,.675], 7:[-.66,.32,1.045], 8:[-.36,.10,1.305], 9:[.48,.13,1.27]}, CYM={2:1,3:1,7:1,8:1,9:1};
var MOUNT={hhT:[.60,.47,.88], crashL:[.56,-.02,1.28], crashR:[-.40,-.06,1.32], ride:[-.80,.20,1.03]};
var H={R:[],L:[]}, BY={}, BEATS=[];
// drums: 0 kick, 1 snare, 2 closed hi-hat, 3 open hi-hat, 4 5 6 toms, 7 ride, 8 9 crashes. hits: [seconds, drum, strength]
function setHits(hits, beats){
  H={R:[],L:[]}; BY={}; BEATS=beats||[]; var ALL=hits.map(function(h){ return {t:h[0],d:h[1],v:h[2]||.7}; }).sort(function(a,b){ return a.t-b.t; }), last={R:-9,L:-9}, i=0;
  while(i<ALL.length){ var g=[ALL[i]], j=i+1; while(j<ALL.length && ALL[j].t-ALL[i].t<.03) g.push(ALL[j++]);
    g.forEach(function(h){ (BY[h.d]=BY[h.d]||[]).push(h); }); var s=g.filter(function(h){ return h.d>0; }), cy=s.filter(function(h){ return CYM[h.d]; }), dr=s.filter(function(h){ return !CYM[h.d]; }), t=g[0].t, put=function(k,h){ H[k].push(h); last[k]=t; };
    if(cy.length){ cy.sort(function(a,b){ return b.d-a.d; }); put(cy[0].d===9?'L':'R',cy[0]); if(dr.length) put(cy[0].d===9?'R':'L',dr[0]); else if(cy[1]) put(cy[0].d===9?'R':'L',cy[1]); }
    else if(dr.length>1){ dr.sort(function(a,b){ return T[a.d][0]-T[b.d][0]; }); put('R',dr[0]); put('L',dr[1]); }
    else if(dr.length){ var nR=9, nL=9; for(var q=j;q<ALL.length && ALL[q].t-t<.5;q++) if(CYM[ALL[q].d]){ if(ALL[q].d===9) nL=Math.min(nL,ALL[q].t-t); else nR=Math.min(nR,ALL[q].t-t); }      // a hand that is needed on a cymbal in a moment stays free
      var gR=Math.min(t-last.R,nR), gL=Math.min(t-last.L,nL), right=dr[0].d>1 ? last.L>last.R : gL<.24 && last.L>last.R; if(right && gR<.16 && gL>gR) right=false; else if(!right && gL<.16 && gR>gL) right=true; put(right?'R':'L',dr[0]); }
    i=j; } }
function idx(a,t){ var l=0,h=a.length; while(l<h){ var m=(l+h)>>1; if(a[m].t<=t) l=m+1; else h=m; } return l-1; }
function idxB(t){ var l=0,h=BEATS.length; while(l<h){ var m=(l+h)>>1; if(BEATS[m]<=t) l=m+1; else h=m; } return Math.max(0,l-1); }
function since(d,t){ var a=BY[d]; if(!a) return null; var i=idx(a,t); return i<0?null:{age:t-a[i].t,v:a[i].v,t:a[i].t}; }
var REST={R:T[3], L:T[1]};
// where a stick's tip is: on its way from one drum to the next, up, and down on time
function hand(k,t){ var a=H[k], i=idx(a,t), p=a[i], n=a[i+1], P0=p?T[p.d]:REST[k], P1=n?T[n.d]:REST[k], t0=p?p.t:t-1, t1=n?n.t:t0+1.6, gap=Math.max(.04,t1-t0);
  var far=len(sub(P1,P0)), tr=clamp((t-t0-.03)/Math.max(.06,Math.min(gap*.72,.42)),0,1), to=mix(P0,P1,ease(tr)); if(!n) to=mix(P0,REST[k],ease(Math.min(1,(t-t0)/.8)));
  var v=n?n.v:.4, top=(.05+.36*v*v)*Math.min(1,gap/.34)+far*.10; if(n && n.d>=8) top+=.12; if(n && gap>.45 && n.v>.55) top+=.10*Math.min(1,(gap-.45)/.4); top*=.88; if(!n) top=.07; if(n && gap>.80) top=.07+(top-.07)*ease(clamp((t-(t1-.62))/.42,0,1));      // in a long wait the hand stays low and comes up just before
  var fall=Math.min(.11,gap*.45), up=t1-t, h, age=t-t0; if(up<fall && n) h=top*Math.pow(up/fall,1.7); else { var r=age/Math.max(.05,Math.min(gap-fall,.30)); h=top*Math.sin(Math.min(1,r)*Math.PI/2); }
  if(p && gap>.16 && age<.13) h=Math.max(h,(.030+.050*p.v)*Math.sin(age/.13*Math.PI)*(CYM[p.d]?.7:1));      // the stick jumps off the head by itself
  return {tip:add(to,[0,0,h]), h:h, at:to}; }
var ST=.292, BUTT=.113, RIG={}, NB=MAN.bones.length, BONES=new Float32Array(NB*16), BI={}; MAN.bones.forEach(function(n,i){ BI[n]=i; BONES.set(ID,i*16); });
function setBone(n,M){ BONES.set(M,BI[n]*16); }
['R','L'].forEach(function(k){ var a=MAN.arms[k], u=unit(sub(a.E,a.S)), f=unit(sub(a.W,a.E)), d=unit(a.stick); RIG[k]={u:u,f:f,hu:flat(a.hinge,u),hf:flat(a.hinge,f),d:d,b:flat(a.back,d),A:len(sub(a.E,a.S)),B:len(sub(a.W,a.E)),bf:flat(a.back,f)}; });
function arm(k,t,BM){
  var m=MAN.arms[k], r=RIG[k], sd=k==='R'?-1:1, s=hand(k,t), lift=Math.min(1.12,s.h/.36), base=s.at, bx=[sd*.215+base[0]*.10, .79], fl=unit([base[0]-bx[0],base[1]-bx[1],0]);
  var a0=-.24+.50*clamp((base[2]-1.02)/.24,0,1), g0=add(add(base,mul(fl,-ST*Math.cos(a0))),[0,0,-ST*Math.sin(a0)]), a1=a0+lift*1.58, G=add(g0,[-fl[0]*.07*lift,-fl[1]*.07*lift,.155*lift]);
  // the collar bone rises a little with a high hand
  var reach=clamp(((G[0]-at(BM,m.S)[0])*-sd-.10)/.35,0,1), C=mm(BM,mm(rotAbout(m.clav,[0,0,1],-sd*.26*reach),rotAbout(m.clav,[0,1,0],-sd*.30*clamp((G[2]-.92)/.45,0,1)))), S=at(C,m.S);
  // the hand: the stick turns in the fingers, the wrist takes a part of the way; tried twice, so the wrist never bends back more than a wrist can
  var ah=a0+(a1-a0)*.62, across=[-fl[1],fl[0],0], roll=.42, Dr=unit(add(add(mul(fl,Math.cos(a1)),[0,0,Math.sin(a1)]),mul(across,-sd*.10*lift))), G0=G, Hd,W,d,L,E,n,x,h; if(lift<.12) Dr=unit(mix(unit(sub(s.tip,G)),Dr,lift/.12)); var D0=Dr;
  for(var go=0;go<2;go++){ G=G0; Dr=D0; var dh=add(mul(fl,Math.cos(ah)),[0,0,Math.sin(ah)]), up=add(mul(fl,-Math.sin(ah)),[0,0,Math.cos(ah)]), U=unit(add(mul(up,Math.cos(roll)),mul(across,sd*Math.sin(roll)))); Hd=map3(r.d,r.b,dh,U); W=sub(G,r3(Hd,sub(m.grip,m.W))); d=sub(W,S); L=len(d); var mx=r.A+r.B-.006;
    if(L>mx){ var sh=mul(d,mx/L-1); W=add(W,sh); G=add(G,sh); Dr=unit(sub(s.tip,G)); d=sub(W,S); L=mx; }
    else if(L<.37){ var tight=(.37-L)*(.37-L)/.16, s2=mul(unit(add(mul(d,1/L),[0,-.7,.1])),tight); W=add(W,s2); G=add(G,s2); d=sub(W,S); L=len(d); }      // a hand never folds up against its own shoulder
    x=(r.A*r.A-r.B*r.B+L*L)/(2*L); h=Math.sqrt(Math.max(0,r.A*r.A-x*x)); n=mul(d,1/L); var cx=clamp(((W[0]-S[0])*-sd-.10)/.28,0,1), q=flat([sd*(.62+.30*cx),.30-1.05*cx,-.85+.30*cx],n); E=add(add(S,mul(n,x)),mul(q,h));
    if(!go){ var over=ah-Math.asin(clamp((W[2]-E[2])/r.B,-1,1))-.80; if(over<=0) break; ah-=over*.85; } }
  var u=unit(sub(E,S)), f=unit(sub(W,E)), hg=unit(cross(u,f)), hu=flat(hg,u), C3=mat3(C), Ru=map3(r.u,r.hu,u,hu), Sw=r33(swing(r3(C3,r.u),u),C3), tw=ang(r3(Sw,r.hu),hu,u), Rh=r33(turn(u,tw*.45),Sw);
  var Rf=map3(r.f,r.hf,f,flat(hg,f)), hb=flat(r3(Hd,r.bf),f), ta=ang(r3(Rf,r.bf),hb,f);
  setBone('clav'+k,C); setBone('up1'+k,hang(Rh,m.S,S)); setBone('up2'+k,hang(Ru,m.S,S)); setBone('fo1'+k,hang(r33(turn(f,ta*.25),Rf),m.E,E)); setBone('fo2'+k,hang(r33(turn(f,ta*.72),Rf),m.W,W)); setBone('hand'+k,hang(Hd,m.W,W));
  return {S:S,E:E,G:G,D:Dr,W:W,hit:s,tw:tw,ta:ta,lift:lift}; }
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
