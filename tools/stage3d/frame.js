// ---------- the camera: around him with a finger ----------
var VIEWS={front:{y:0,p:.17,r:3.75,at:[-.05,.30,.82]}, top:{y:0,p:1.22,r:3.85,at:[-.08,.36,.70]}, side:{y:1.02,p:.24,r:3.75,at:[-.02,.38,.80]}, back:{y:-2.02,p:.25,r:2.75,at:[-.13,.54,.83]}, seat:{y:Math.PI,p:.66,r:1.02,at:[.06,.00,.70]}};
var cam={y:0,p:.17,r:3.75,at:[-.05,.30,.82]}, goal=null, CV=[0,0,0,0,0,0], FY=0, vy=0, vp=0, held=0, view='front', onView=null, pt={}, pd=0;
// a spring without swing: starts softly, stops softly, and can be turned to another place on the way
function ease1(i,x,g,dt,w){ var d=x-g, e=Math.exp(-w*dt), k=(CV[i]+w*d)*dt; CV[i]=(CV[i]-w*k)*e; return g+(d+k)*e; }
function setView(n,now){ view=n; now=now||CALM; if(!goal) CV=[0,0,0,0,0,0]; var g=VIEWS[n], y=g.y; while(y-cam.y>Math.PI) y-=2*Math.PI; while(y-cam.y<-Math.PI) y+=2*Math.PI; goal={y:y,p:g.p,r:g.r,at:g.at}; if(now){ cam={y:y,p:g.p,r:g.r,at:g.at}; goal=null; } vy=vp=0; if(onView) onView(n); }
function free(){ view=''; if(onView) onView(''); }
function clampCam(){ cam.p=clamp(cam.p,.02,1.45); }
function zoom(k){ goal=null; cam.r=clamp(cam.r*k,.9,6); }
V.addEventListener('pointerdown',function(e){ pt[e.pointerId]=[e.clientX,e.clientY]; try{ V.setPointerCapture(e.pointerId); }catch(x){} held=Object.keys(pt).length; pd=0; vy=vp=0; goal=null; });
V.addEventListener('pointermove',function(e){ var o=pt[e.pointerId]; if(!o) return; var k=Object.keys(pt), dx=e.clientX-o[0], dy=e.clientY-o[1]; pt[e.pointerId]=[e.clientX,e.clientY];
  if(k.length>1){ var a=pt[k[0]], b=pt[k[1]], d=Math.hypot(a[0]-b[0],a[1]-b[1]); if(pd) zoom(pd/d); pd=d; return; }
  vy=-dx*.0062; vp=dy*.0050; cam.y+=vy; cam.p+=vp; clampCam(); if(Math.abs(dx)+Math.abs(dy)>2) free(); });
['pointerup','pointercancel'].forEach(function(n){ V.addEventListener(n,function(e){ delete pt[e.pointerId]; held=Object.keys(pt).length; pd=0; }); });
V.addEventListener('wheel',function(e){ e.preventDefault(); zoom(Math.exp(e.deltaY*.001)); },{passive:false});
function key(k){ var d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[k]; if(!d) return; goal=null; cam.y+=d[0]; cam.p+=d[1]; clampCam(); free(); }
// ---------- one picture: t = the moment in the song, ms = the clock, on = the song is playing ----------
var LOOKX=0, GAZE=[0,0,0], CALM=!!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches), lastT=0, slow=0, warm=0, was=9, capped=false, frames=0;
// the lamps: 0 1 = the rim behind him, cool white; 2 3 = weak colour from the sides; 4 = the key, warm and soft, above and in front; 5 = from above. 0 4 5 throw shadows
var LPOS=[[-1.6,2.5,2.75],[1.6,2.5,2.75],[-3.1,.9,1.7],[3.1,.9,1.7],[-1.35,-3.0,3.0],[.25,.10,3.7]], WARM=[1,.62,.30], COOL=[.32,.52,1], RIM=[.80,.91,1], KEY=[1,.89,.74], TOP=[1,.95,.88], LCOL=[RIM,RIM,WARM,COOL,KEY,TOP], CAST=[0,4,5], LOOK=0;
function render(t,ms,on){
  var tt=ms/1000, dt=clamp(tt-lastT||.016,0,.05); lastT=tt; on=on?1:0; frames++;
  // a phone that cannot keep up gets shadows every third picture, then fewer dots, never fewer pictures. If fewer dots do not help, the phone itself holds the pace (battery saving), and the full picture comes back
  if(on && !document.hidden && !api.hold){ warm+=dt; slow=slow*.96+dt*.04; if(!capped && warm>3 && slow>.0235){ if(SHQ>1) SHQ=1; else if(Q>.6){ if(Q<.8 && slow>.031 && slow<.0355 && slow>was*.95){ capped=true; Q=1; SHQ=2; } else { was=slow; Q-=.12; } size(); } warm=1.2; } }
  var k=pulse(since(0,t),.13)*on, s=pulse(since(1,t),.11)*on, cr=Math.max(pulse(since(8,t),.55),pulse(since(9,t),.55))*on, tm=Math.max(pulse(since(4,t),.16),pulse(since(5,t),.16),pulse(since(6,t),.16))*on; if(CALM){ k*=.2; s*=.2; cr*=.15; }
  if(goal){ var turnLeft=clamp(Math.abs(goal.y-cam.y)/Math.PI,0,1), far1=turnLeft*(1.5-.5*turnLeft), w1=5.4; cam.y=ease1(0,cam.y,goal.y,dt,w1); cam.p=ease1(1,cam.p,goal.p+.30*far1*(goal.p<1?1:0),dt,w1); cam.r=ease1(2,cam.r,goal.r+1.5*far1,dt,w1); cam.at=[ease1(3,cam.at[0],goal.at[0],dt,w1),ease1(4,cam.at[1],goal.at[1],dt,w1),ease1(5,cam.at[2],goal.at[2],dt,w1)];      // on a long way round it goes a little higher and further out, over the cymbals
    if(Math.abs(goal.y-cam.y)+Math.abs(goal.p-cam.p)+Math.abs(goal.r-cam.r)<.0015) goal=null; }
  else if(!held){ cam.y+=vy; cam.p+=vp; vy*=Math.exp(-dt*3.2); vp*=Math.exp(-dt*5); clampCam(); if(!api.hold) cam.at=mix(cam.at,view==='seat'?VIEWS.seat.at:[-.03,.34,.80],1-Math.exp(-dt*1.2)); }
  var as=W/HH, sway=CALM||held?0:Math.sin(tt*.22)*.035, y=cam.y+sway, r=cam.r, near1=ease(clamp((2.3-r)/.9,0,1)), wide=as>1?.62:2*Math.atan(Math.tan(.30)/as*.90), want1=view==='seat'?(as<1?1.62:1.12):as<1?wide+(1.35-wide)*near1:wide; if(!FY||api.hold||CALM) FY=want1; var fy=FY+=(want1-FY)*(1-Math.exp(-dt*4.2));
  var eye=add(cam.at,[r*Math.sin(y)*Math.cos(cam.p),-r*Math.cos(y)*Math.cos(cam.p),r*Math.sin(cam.p)]); if(eye[2]<.12) eye[2]=.12; if(cr>.02) eye=add(eye,[Math.sin(tt*70)*.005*cr,0,Math.cos(tt*63)*.005*cr]);
  api.eye=[eye[0],eye[1],eye[2],fy]; if(api.dry==='eye') return;
  var VP=mm(persp(fy,as,.05,30),look(eye,cam.at)), g=[1.75+.30*k+.40*cr,1.75+.30*k+.40*cr,.55+.4*s+.5*cr+.25*tm,.50+.4*s+.5*cr+.25*tm,1.42+.05*s+.08*cr,.80+.06*s+.06*cr], LC=[], LP=[]; LCOL.forEach(function(c,i){ LC.push(c[0]*g[i],c[1]*g[i],c[2]*g[i]); LP.push.apply(LP,LPOS[i]); });
  // ----- the drummer -----
  var bi=idxB(t), bl=(BEATS[bi+1]||BEATS[bi]+.55)-BEATS[bi], ph=BEATS.length?clamp((t-BEATS[bi])/bl,0,1):1, nod=on*Math.pow(1-ph,2), hr=hand('R',t), hl=hand('L',t), dip=(.026*nod+.03*s+.04*cr)*on, hip=MAN.hip, br=Math.sin(tt*1.45+.35*Math.sin(tt*.41)), calm=on?1:1.5, BM=torso(about('R',t),about('L',t),dip+.007*br+.006*Math.sin(tt*.53)*calm);
  // he breathes, and his weight moves a little from side to side; the hands stay where the music needs them
  BM=mm(BM,mm(rotAbout(hip,[0,1,0],(.010*Math.sin(tt*.37)+.006*Math.sin(tt*.83+1.))*calm),rotAbout(hip,[0,0,1],.012*Math.sin(tt*.29+.6)*calm))); BREATH=br;
  var CH=mm(BM,frameOf([1+.004*br,0,0],[0,1+.016*br,0],[0,0,1+.003*br],[0,-.016*br*(hip[1]-.03),-.003*br*hip[2]]));
  // he looks where he plays, a little late, now and then up at the hall, and nods with the beat
  var out=on*ease(clamp(Math.sin(tt*.52)*6-4.6,0,1)), lx=(hr.at[0]+hl.at[0])/2, want=clamp((lx-.05)*1.0,-.60,.60)*(1-out)+.25*Math.sin(tt*.13)*out, up=cr*.5+out*.9; LOOKX+=(want-LOOKX)*(1-Math.exp(-dt*3.2)); if(CALM) LOOKX=0;
  var hz=LOOKX+.07*Math.sin(tt*.31)*on, hx=(.095*nod+.05*s-.22*up)*on+.05, half=function(p,q){ return mm(rotAbout(p,[0,0,1],hz*q),rotAbout(p,[1,0,0],hx*q)); }, NM=mm(BM,half(MAN.neck,.42)), HEAD=mm(NM,half(MAN.headp,.58));
  setBone('still',ID); setBone('chest',CH); setBone('neck',NM); setBone('head',HEAD);
  var aim=mix(add(mul(add(hr.at,hl.at),.35),[0,-.42,.32]),[1.2*Math.sin(tt*.13),-4,1.5],out), eR=at(HEAD,MAN.eye.R), eL=at(HEAD,MAN.eye.L), g0=r3(mat3(HEAD),MAN.gaze), gd=unit(sub(aim,mul(add(eR,eL),.5))); GAZE=frames<2||api.hold?gd:unit(mix(GAZE,gd,1-Math.exp(-dt*14))); var ga=Math.acos(clamp(dot(g0,GAZE),-1,1)), gz=ga>.42?unit(mix(g0,GAZE,.42/ga)):GAZE, SW=swing(g0,gz), down=clamp(g0[2]-gz[2],-.2,.45);
  ['R','L'].forEach(function(q){ var e0=MAN.eye[q], w=at(HEAD,e0); setBone('eye'+q,mm(hang(SW,w,w),HEAD)); });
  var bk=(tt+1.7*Math.sin(tt*.37))%3.7, blink=bk<.16?Math.sin(bk/.16*Math.PI):0; setBone('lid',mm(HEAD,rotAbout(MAN.eye.L,[1,0,0],.10+.62*blink*(1-down)+.55*down)));
  // hands and feet
  var o=since(3,t), c2=since(2,t), open=o&&(!c2||c2.t<o.t)&&o.age<.6?Math.exp(-o.age*2.2)*on:0, hv=Math.max(pulse(o,.12),pulse(c2,.05))*on, kf=on?kickFoot(t):{p:.15,heel:0};
  var BR=leg('R',kf.p,kf.heel), BL=leg('L',1-open,.05*nod*(1-open)), A=['R','L'].map(function(q){ return arm(q,t,BM); }); if(api.hold){ api.arms=A; api.tip=A.map(function(a){ return add(a.G,mul(a.D,ST)); }); api.legs=[kf.p,open]; }
  // ----- everything that is drawn: part, where it is, and for a cymbal its middle, size and axis -----
  var edge=function(d){ var a=since(d,t); return a&&on?(.35+.65*a.v)*Math.exp(-a.age/.095)*(CALM?.4:1):0; };
  var c4=function(n,z){ var c=CY[n].c; return [c[0],c[1],c[2]+z,CY[n].r]; };
  // a cymbal on its stand is a slow damped spring: every stroke pushes the struck side down, as hard as it was played, and the strokes add up
  var spring=function(ds,w,z){ var o=0; ds.forEach(function(d){ var a=BY[d]; if(!a||!on) return; for(var i=idx(a,t),n=0;i>=0&&n<8;i--,n++){ var g=t-a[i].t; if(g>5) break; o+=a[i].v*Math.exp(-g*z)*Math.sin(g*w); } }); return clamp(o,-1.35,1.35); };
  var tilt=function(n,d,A,w,z){ var m=MOUNT[n], r=sub(T[d],m), ax=unit([-r[1],r[0],0]), k=CALM?.4:1, x=spring([d],w,z)*A*k, y=spring([d],w*.79,z*.85)*A*.38*k; return mm(rotAbout(m,ax,x),rotAbout(m,[-ax[1],ax[0],0],y)); };
  var hat=mm(tilt('hhT',3,.050,24,5.5),tilt('hhT',2,.016,40,15)), HT=mm(hat,frameOf([1,0,0],[0,1,0],[0,0,1],[0,0,.026*open]));
  if(api.hold){ api.swing={2:spring([2],40,15)*.016,3:spring([3],24,5.5)*.050,7:spring([7],11.5,1.9)*.030,8:spring([8],7.9,1.15)*.155,9:spring([9],8.6,1.25)*.165}; if(api.dry) return; }
  var kax=[KP.x,KP.axle[0],KP.axle[1]], KH=mm(frameOf([1,0,0],[0,1,0],[0,0,1],kax),rotAbout([0,0,0],[1,0,0],-(1-kf.p)*.80)), lk=at(BR,[0,-(KP.hinge[0]-KP.toe)+.010,.016]), wh=at(KH,[-.006,-.021,-.004]), cd=sub(lk,wh);
  var list=[['kit',ID],['kpB',BR],['hpB',BL],['kpH',KH],['link',mm(bone(wh,cd,1,0),new Float32Array([len(cd),0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]))],['hhB',ID,c4('hhT',-.016),[0,0,1]],['hhT',HT,c4('hhT',0),[0,0,1],Math.max(edge(2),edge(3))],['crashL',tilt('crashL',9,.165,8.6,1.25),c4('crashL',0),CY.crashL.n,edge(9)],['crashR',tilt('crashR',8,.155,7.9,1.15),c4('crashR',0),CY.crashR.n,edge(8)],['ride',tilt('ride',7,.030,11.5,1.9),c4('ride',0),CY.ride.n,edge(7)]];
  ['shirt','pants','arms','shoes','seat','stool','feet','face','hair','eyes'].forEach(function(n){ list.push(['man-'+n,ID]); }); A.forEach(function(a){ list.push(['stick',bone(a.G,a.D,1,-BUTT)]); });
  var hide=len(sub(eye,at(HEAD,mul(add(MAN.eye.R,MAN.eye.L),.5))))<.30, seen=hide?list.filter(function(q){ return ['man-face','man-hair','man-eyes'].indexOf(q[0])<0; }):list;
  // the four heads: how far each is pressed in, and the light on its rim
  var HB=[0,0,0,0], HL=[0,0,0,0]; [1,4,5,6].forEach(function(d,i){ var a=since(d,t); HL[i]=edge(d); if(a&&on&&a.age<.5) HB[i]=-(.0050+.0065*a.v)*[1,1,1,1.25][i]*Math.exp(-a.age/.055)*Math.cos(a.age*62)*(CALM?.4:1); });
  // ----- shadows -----
  var SM=new Float32Array(48); CAST.forEach(function(l,i){ var p=LPOS[l], c=[-.05,.32,.72], d=len(sub(p,c)); SM.set(mm(persp(2*Math.asin(Math.min(.95,1.42/d)),1,Math.max(.3,d-1.7),d+1.9),look(p,c)),i*16); });
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6,3); gl.useProgram(PS.p); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D_ARRAY,null);
  CAST.forEach(function(l,i){ if(SHQ<2 && !api.hold && frames>3 && (frames+i)%3) return; gl.bindFramebuffer(gl.FRAMEBUFFER,SHF[i]); gl.viewport(0,0,SHN,SHN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(PS.u.VP,false,SM.subarray(i*16,i*16+16)); list.forEach(function(q){ draw(PS,q[0],q[1]); }); }); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindTexture(gl.TEXTURE_2D_ARRAY,SHA);
  var lights=function(u){ gl.uniformMatrix4fv(u.VP,false,VP); gl.uniform3fv(u.eye,eye); gl.uniform3fv(u.LP,LP); gl.uniform3fv(u.LC,LC); gl.uniformMatrix4fv(u.SM,false,SM); gl.uniform1f(u.envK,.72+.05*k+.08*cr); gl.uniform1f(u.look,LOOK); };
  var wall=function(mir){ gl.useProgram(PW.p); gl.uniformMatrix4fv(PW.u.VP,false,VP); gl.uniform1f(PW.u.mir,mir); gl.uniform3fv(PW.u.LC,LC); full(); };
  var scene=function(mir){ gl.useProgram(P1.p); var u=P1.u; lights(u); gl.uniform4fv(u.B,FB); gl.uniform2fv(u.K,FK); gl.uniform4fv(u.HD,HDS); gl.uniform1f(u.shOn,mir>0?1:0); gl.uniform1f(u.mir,mir); gl.uniform1f(u.kick,edge(0)); gl.uniform1f(u.lamp,1+.9*k+1.1*cr); gl.uniform4fv(u.HB,HB); gl.uniform4fv(u.HL,HL); seen.forEach(function(q){ var soft=mir>0&&q[0]==='man-hair'; if(soft) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); draw(P1,q[0],q[1],q[2],q[3],q[4]); if(soft) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); }); draw(P1,'rig',ID); };
  // ----- the mirror under the floor, small and blurred -----
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D,null); gl.bindFramebuffer(gl.FRAMEBUFFER,RT.m.f); gl.viewport(0,0,RT.m.w,RT.m.h); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); wall(-1); scene(-1); bindT(RT.m); gl.generateMipmap(gl.TEXTURE_2D);
  // ----- the picture -----
  gl.bindFramebuffer(gl.FRAMEBUFFER,RT.ms.f); gl.viewport(0,0,RT.ms.w,RT.ms.h); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); gl.depthMask(false); wall(1); gl.depthMask(true); scene(1); gl.depthMask(false);
  gl.useProgram(PF.p); lights(PF.u); gl.uniform1f(PF.u.shOn,1); gl.uniform2f(PF.u.res,RT.ms.w,RT.ms.h); gl.uniform4fv(PF.u.RG,RUG); full();
  // light in the haze (it stays behind him and the drums), dust, and small lights in the hall
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthFunc(gl.LEQUAL); gl.useProgram(PB.p); gl.uniformMatrix4fv(PB.u.VP,false,VP); gl.uniform3fv(PB.u.eye,eye); gl.uniform1f(PB.u.t,tt);
  KIT.lamps.forEach(function(p,i){ var c=i===0||i===4?WARM:COOL, to=[[.7,0,0],[.35,.3,0],[0,.4,0],[-.35,.3,0],[-.7,0,0]][i], q=Math.sin(tt*.23+i*1.9)*.10; gl.uniform3fv(PB.u.a,p); gl.uniform3fv(PB.u.b,[to[0]+q,to[1],0]); gl.uniform3fv(PB.u.c,c); gl.uniform1f(PB.u.w,.95); gl.uniform1f(PB.u.g,(c===WARM?.17+.24*k+.34*cr:.13+.22*s+.30*cr)); full(); });
  gl.useProgram(PP.p); gl.uniformMatrix4fv(PP.u.VP,false,VP); gl.uniform1f(PP.u.t,tt); gl.uniform1f(PP.u.s,3.4*DPR); gl.uniform3fv(PP.u.c,[.055+.05*k,.045+.03*k,.032]); gl.bindVertexArray(dust.a); gl.drawArrays(gl.POINTS,0,dust.n);
  gl.useProgram(PC.p); gl.uniformMatrix4fv(PC.u.VP,false,VP); gl.uniform1f(PC.u.s,V.height*.34); gl.uniform1f(PC.u.t,tt); gl.uniform1f(PC.u.g,.055+.05*k+.14*cr); gl.bindVertexArray(crowd.a); gl.drawArrays(gl.POINTS,0,crowd.n); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,RT.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,RT.s.f); gl.blitFramebuffer(0,0,RT.ms.w,RT.ms.h,0,0,RT.s.w,RT.s.h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  // ----- the glow of bright things, then to the screen -----
  gl.useProgram(PD.p); var a=RT.a, b=RT.b, c=RT.c, d=RT.d; pass(a,RT.s,1/RT.s.w,1/RT.s.h,1.45); pass(b,a,1/a.w,0); pass(a,b,0,1/a.h); pass(c,a,2/a.w,0); pass(d,c,1.6/c.w,0); pass(c,d,0,1.6/c.h); pass(d,c,2.6/c.w,0); pass(c,d,0,2.6/c.h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,V.width,V.height); gl.useProgram(PT.p); bindT(RT.s,9); bindT(a,10); bindT(c,11); gl.uniform1f(PT.u.t,api.hold?.5:tt); gl.uniform1f(PT.u.as,as); full(); gl.bindVertexArray(null); }
setup();
var api={render:render, setHits:setHits, setView:setView, key:key, size:size, views:Object.keys(VIEWS), hold:false, hand:hand, arm:arm, T:T, leg:leg, kickFoot:kickFoot, spot:spot, cam:function(c){ if(c){ cam=c; goal=null; vy=vp=0; view=c.v||''; } return cam; }, look:function(n){ if(n!=null) LOOK=n; return LOOK; }, quality:function(){ return {dots:DPR,shadows:SHQ,hdr:HDR,pace:slow?1/slow:0}; }, set onView(f){ onView=f; }};
return api;
