// ---------- drawing ----------
var gl=V.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'}); if(!gl) return null;
var KIT=D.kit, MATS=KIT.mats.concat(['shoe','hand']);
var MAT={chrome:[.93,.94,.96,1,.10,0],steel:[.70,.70,.72,1,.27,0],dark:[.028,.028,.031,0,.42,0],shell:[.45,.18,.05,0,.40,1],head:[.56,.548,.515,0,.62,0],bhead:[.014,.014,.017,0,.33,.6],clear:[.10,.10,.105,0,.20,.7],rubber:[.016,.016,.017,0,.78,0],felt:[.40,.375,.34,0,.96,0],wood:[.62,.42,.23,0,.44,.3],white:[.80,.78,.74,0,.55,0],skin:[.42,.250,.182,0,.47,0],hand:[.42,.250,.182,0,.47,0],shirt:[.024,.024,.027,0,.90,0],pants:[.022,.030,.052,0,.93,0],shoe:[.026,.026,.030,0,.86,0],hair:[.024,.016,.012,0,.5,0],bronze:[.83,.60,.33,1,.26,0],throne:[.020,.020,.021,0,.50,.15],eye:[.47,.45,.43,0,.20,1],lamp:[0,0,0,0,.5,0]};   // colour, metal, roughness, lacquer
var FB=[], FK=[]; MATS.forEach(function(n){ var m=MAT[n]||MAT.rubber; FB.push(m[0],m[1],m[2],m[4]); FK.push(m[3],m[5]); });
var DEF=MATS.map(function(n,i){ return '#define M_'+n.toUpperCase()+' '+i; }).join('\n')+'\n#define NM '+MATS.length+'\n#define NB '+NB+'\n';
var HEAD3='#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DArrayShadow; precision highp sampler3D;\n'+DEF+`
#define ENVMAX 12.
uniform float hdr; vec4 put(vec3 c,float a){ return vec4(hdr>.5?c:sqrt(clamp(c/8.,0.,1.)),a); }
`;
var LIGHT=`uniform vec3 eye,LP[6],LC[6]; uniform mat4 SM[3]; uniform sampler2DArrayShadow sh; uniform samplerCube envT; uniform sampler3D nz; uniform float envK, shOn, look;
vec3 env(vec3 d,float r){ vec3 t=textureLod(envT,d,r*5.).rgb; return t*t*ENVMAX*envK; }
float n3(vec3 p){ return texture(nz,p).r; } float fbm(vec3 p){ return n3(p)*.55+n3(p*2.1+.37)*.29+n3(p*4.3+.71)*.16; }
float shade(int i,vec3 W,vec3 n){ if(shOn<.5) return 1.; vec4 p=SM[i]*vec4(W+n*.009,1.); vec3 q=p.xyz/p.w*.5+.5; if(any(greaterThan(abs(q.xy-.5),vec2(.495)))) return 1.; float z=q.z-.0009, k=(i==1?2.3:1.4)/float(textureSize(sh,0).x), s=0.; s+=texture(sh,vec4(q.xy+vec2(-.5,-1.2)*k,float(i),z)); s+=texture(sh,vec4(q.xy+vec2(1.2,-.5)*k,float(i),z)); s+=texture(sh,vec4(q.xy+vec2(.5,1.2)*k,float(i),z)); s+=texture(sh,vec4(q.xy+vec2(-1.2,.5)*k,float(i),z)); return s*.25; }
`;
var VS=`#version 300 es
`+DEF+`layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 ma; layout(location=4) in float ti; layout(location=5) in vec4 bi; layout(location=6) in vec4 bw; layout(location=7) in vec2 uv;
uniform mat4 M,VP,BN[NB]; uniform vec3 lo,sz; uniform float mir,sk; out vec3 W,N,Q; out float A,I; out vec2 U; flat out int m;
void main(){ Q=lo+p*sz; vec3 L=Q, nn=n; I=1.; U=uv; if(sk>0.){ ivec4 b=ivec4(bi+.5); mat4 S=BN[b.x]*bw.x+BN[b.y]*bw.y+BN[b.z]*bw.z+BN[b.w]*bw.w; L=(S*vec4(L,1.)).xyz; nn=mat3(S)*n; I=ti*1.275; } vec4 w=M*vec4(L,1.); w.z*=mir; W=w.xyz; N=normalize(mat3(M)*nn); N.z*=mir; m=int(ma.x+.5); A=ma.y/255.; gl_Position=VP*w; }`;
var FS=HEAD3+LIGHT+`in vec3 W,N,Q; in float A,I; in vec2 U; flat in int m; out vec4 o;
uniform sampler2D face,HT,CT; uniform float sk,mir,kick,zoneA,lamp; uniform vec4 B[NM]; uniform vec2 K[NM]; uniform vec4 C0,HD[5],zone; uniform vec3 CA;
vec3 bump(vec3 n,float h){ vec3 dx=dFdx(W), dy=dFdy(W), r1=cross(dy,n), r2=cross(n,dx); float dt=dot(dx,r1); return normalize(abs(dt)*n-sign(dt)*(dFdx(h)*r1+dFdy(h)*r2)); }
vec2 brdf(float r,float nv){ vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y; return vec2(-1.04,1.04)*a+c.zw; }
float h11(float x){ return fract(sin(x*91.17)*4375.85); }
vec3 veneer(vec3 q,out float fl){ bool side=q.z<.60&&abs(q.x)<.32&&q.y<.16; float ax=side?q.y:q.z; float an=side?atan(q.x,q.z-.29):atan(q.x-(q.x<-.32?-.5:q.x>.0?.165:-.165),q.y-(q.x<-.32?.44:.095)); float wv=(n3(vec3(an*.05,ax*.35,.2))-.5)*.10; vec3 u=vec3(an*.035,ax*2.6+wv,.3); float g=n3(u)*.45+n3(u*vec3(2.,2.7,1.))*.33+n3(u*vec3(5.,7.,1.))*.22, f=n3(vec3(an*.22,ax*21.,.6)); fl=sin(an*46.+n3(vec3(an*.5,ax*.8,.1))*11.); vec3 c=mix(vec3(.25,.078,.016),vec3(.60,.255,.072),smoothstep(.32,.66,g)); c=mix(c,c*vec3(.60,.50,.42),smoothstep(.50,.75,f)*.65); return c*(1.+.085*fl); }
void main(){
  if(mir<0. && W.z>.004) discard;
  vec3 n=normalize(N), v=normalize(eye-W); if(dot(n,v)<0.) n=-n; vec4 b=B[m]; float alpha=1., met=K[m].x, coat=K[m].y, dist=length(eye-W), so=1., sheen=0.; vec3 em=vec3(0.), tr=vec3(0.), tt=vec3(0.), nc=n, wr=vec3(0.); bool br=(m==M_BRONZE);
  if(m==M_LAMP){ vec3 c=abs(Q.x)>1.5?vec3(1.,.66,.36):vec3(.45,.62,1.); float f=smoothstep(.35,.98,dot(normalize(N),v)); o=put(c*(1.2+16.*f*f)*lamp,1.); return; }
  if(m==M_SHELL){ float fl; b.rgb=veneer(Q,fl); }
  else if(m==M_CHROME){ float s=n3(Q*9.); b.w+=smoothstep(.55,.8,s)*.07; }
  else if(m==M_STEEL){ b.w+=.10*(n3(vec3(Q.xy*6.,Q.z*90.))-.5); }
  else if(m==M_DARK||m==M_RUBBER||m==M_THRONE){ float g=n3(Q*(m==M_THRONE?55.:80.)); n=bump(n,g*(m==M_THRONE?.0010:.0005)*exp(-dist*.35)); }
  else if(m==M_FELT){ n=bump(n,n3(Q*70.)*.0011); b.rgb*=.75+.5*n3(Q*45.); sheen=.10; }
  else if(m==M_HEAD||m==M_BHEAD){ vec2 u=vec2(9.); if(Q.z<.58&&abs(Q.x)<.31&&Q.y<.16) u=vec2(Q.x,.29-Q.z)/.28; else for(int i=0;i<4;i++){ vec2 d=(Q.xy-HD[i].xy)/HD[i].w; if(length(d)<1.1&&abs(Q.z-HD[i].z)<.10) u=d; } float R=length(u);
    if(m==M_HEAD){ vec4 t=texture(HT,vec2(.5-u.x*.47,.5+u.y*.47)); b.rgb*=t.rgb*t.rgb; b.w=mix(.42,b.w,t.a); float g=n3(Q*42.)+.5*n3(Q*95.); n=bump(n,g*.00016*exp(-dist*.5)); wr=vec3(.10); }
    else { float g=n3(vec3(u*1.6,.4)); b.w+=.16*smoothstep(.45,.75,g); b.rgb+=.010*smoothstep(.93,.95,R)*smoothstep(.985,.965,R); }
    so*=mix(1.,.55,smoothstep(.90,1.01,R)); }
  else if(br){ vec3 q=Q-C0.xyz; q-=CA*dot(q,CA); float R=length(q), t=R/C0.w; tr=normalize(q-n*dot(q,n)); tt=cross(n,tr); float an=atan(q.y,q.x), px=fwidth(R)+1e-5;
    float g1=n3(vec3(R*38.,.13,.5))-.5, g2=n3(vec3(R*130.,.61,.2))-.5, f1=exp(-px*300.), f2=exp(-px*1100.); n=normalize(n+tr*(g1*.13*f1+g2*.16*f2));
    float ra=R/.021, ri=floor(ra), cn=floor(6.283*ri*.95+3.), ba=(an/6.2832+.5+h11(ri))*cn, bj=floor(ba), id=ri*57.+bj; vec2 f=vec2(fract(ra),fract(ba))-.5-.22*(vec2(h11(id),h11(id+7.))-.5); float dd=length(f), hm=smoothstep(.46,.10,dd)*smoothstep(.20,.30,t)*smoothstep(.99,.93,t); n=normalize(n+(tr*f.x+tt*f.y)*hm*.24*exp(-px*70.));
    float ty=fbm(vec3(q.xy*2.6+C0.xy,.4)), bell=smoothstep(.245,.225,t); b.rgb=mix(vec3(.88,.655,.385),vec3(.66,.43,.215),smoothstep(.35,.70,ty)*.75); b.rgb*=1.+.22*g1; b.rgb=mix(b.rgb,vec3(.74,.50,.27),bell*.6); b.w=.23+.10*smoothstep(.4,.7,ty)+.05*(1.-f2);
    vec4 l=texture(CT,q.xy/C0.w*vec2(-.5,.5)+.5); float k=l.a*.86*step(.0,n.z*mir); b.rgb*=1.-k; met*=1.-.7*k; }
  else if(m==M_SKIN){ float g=n3(Q*60.)*.6+n3(Q*140.)*.4, big=fbm(Q*7.); n=bump(n,g*.00042*exp(-dist*.55)); vec3 q=texture(face,U).rgb; 
    b.rgb*=I*mix(vec3(1.03,.95,.93),vec3(.98,1.02,1.01),smoothstep(.35,.65,big)); b.rgb*=mix(vec3(1.),vec3(1.02,.74,.70),q.g);
    float dots=smoothstep(.36,.62,n3(Q*vec3(96.,96.,70.))), root=q.r*(.46+.54*dots); b.rgb*=mix(vec3(1.),mix(vec3(.40,.39,.42),vec3(.24,.20,.19),smoothstep(1.345,1.385,Q.z)),root);
    float st=n3(vec3((abs(Q.x)*.8+Q.z*1.5)*70.,Q.x*7.,Q.z*5.)); b.rgb*=mix(vec3(1.),vec3(.16,.12,.11),q.b*(.70+.36*st)); b.w=mix(.42,.58,g); wr=vec3(.46,.20,.12); }
  else if(m==M_EYE){ b.rgb*=I; }
  else if(m==M_HAIR){ b.rgb*=I; float s=U.y*760., a=h11(floor(s)), c1=h11(floor(s+1.)), h=mix(a,c1,smoothstep(0.,1.,fract(s))), h2=n3(vec3(U.y*9.,.3,.7)); alpha=smoothstep(-.10,.16,U.x-h*.42-h2*.16+.10); if(alpha<.06) discard; b.rgb*=.55+.80*h; b.w=.42+.25*h; }
  else if(m==M_HAND){ vec3 q=texture(face,U).rgb; float g=n3(Q*60.)*.6+n3(Q*140.)*.4, big=fbm(Q*7.), nail=smoothstep(.5,.95,q.r), hr=(1.-step(.47,q.r))*q.r;
    n=bump(n,(q.b-.5)*.0042*exp(-dist*.35)+g*.00036*(1.-nail)*exp(-dist*.55)); b.rgb*=I*mix(vec3(1.04,.94,.91),vec3(.95,1.01,1.0),smoothstep(.35,.65,big)); b.rgb*=mix(vec3(1.),vec3(1.0,.70,.62),q.g); b.rgb*=1.+min(0.,q.b-.5)*.9;
    float st=smoothstep(.56,.66,n3(vec3(dot(Q,vec3(30.,12.,26.)),dot(Q,vec3(-20.,60.,44.)),dot(Q,vec3(50.,-34.,40.))))); b.rgb*=mix(vec3(1.),vec3(.52,.45,.42),hr*(.35+.75*st));
    b.rgb=mix(b.rgb,vec3(.56,.36,.30)*I,nail*.75); b.w=mix(mix(.44,.60,g),.24,nail); wr=vec3(.46,.20,.12); }
  else if(m==M_SHIRT||m==M_PANTS||m==M_SHOE){ b.rgb*=I; if(m==M_SHOE){ float k=smoothstep(.42,.58,U.x); b.rgb=mix(b.rgb,vec3(.50,.485,.455)*(.8+.3*n3(Q*20.)),k); n=bump(n,n3(Q*60.)*.0006*(1.-k)); } else { vec2 u=U*vec2(1.4,m==M_SHIRT?1.:1.2); u+=.018*vec2(sin(u.y*31.+u.x*11.),sin(u.x*27.-u.y*9.)); float lo=m==M_SHIRT?smoothstep(.46,.08,u.y)-.28*smoothstep(.50,.60,u.y):.60, s1=sin(u.y*44.+u.x*23.+2.6*sin(u.x*19.+u.y*5.)), s2=sin(u.y*25.-u.x*37.+2.1*sin(u.y*21.+u.x*13.+1.)), k1=smoothstep(-.4,.9,sin(u.x*31.+u.y*17.)), k2=smoothstep(-.3,.9,sin(u.y*23.-u.x*29.+2.)); float h=(k1*.0056/(1.+5.*s1*s1)+k2*.0074/(1.+4.*s2*s2))*(.34+.85*lo)+sin(u.x*70.+3.*sin(u.y*17.))*.0007; h+=n3(Q*vec3(30.,30.,30.))*.0006; n=bump(n,h); }
    float we=exp(-dist*1.1); if(m==M_PANTS){ float tw=sin((Q.z*1.+Q.x+Q.y)*2600.)*.5+.5; b.rgb*=1.-.35*tw*we; float wear=fbm(Q*5.); b.rgb=mix(b.rgb,b.rgb*vec3(1.7,1.65,1.55),smoothstep(.42,.80,wear)*.35); } else b.rgb*=1.-.25*n3(Q*vec3(160.))*we; wr=vec3(.14); sheen=m==M_SHIRT?.16:.12; }
  else if(sk>0.) b.rgb*=I;
  float r=clamp(b.w,.045,1.), nv=max(dot(n,v),.02); vec3 f0=mix(vec3(.04),b.rgb,met), dif=b.rgb*(1.-met), c=vec3(0.);
  float S0=shade(0,W,nc), S1=shade(1,W,nc), S2=shade(2,W,nc);
  for(int i=0;i<6;i++){ vec3 l=LP[i]-W; float d2=dot(l,l); l/=sqrt(d2); float nl=dot(n,l), gn=dot(nc,l), s=i==0?S0:i==4?S1:i==5?S2:mix(.45,1.,A); s*=smoothstep(-.12,.10,gn+(wr.x>.3?.18:0.)); if(s<=.003) continue; vec3 dn=clamp((vec3(nl)+wr)/((1.+wr)*(1.+wr)),0.,1.); nl=max(nl,0.); vec3 h=normalize(l+v); float nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), Dg, al=r*r;
    if(br){ float at=.055+.09*(r-.2), ar=.36; float ht=dot(h,tt)/at, hr=dot(h,tr)/ar, q=ht*ht+hr*hr+nh*nh; Dg=min(1./(3.1416*at*ar*q*q),22.); } else { float a2=max(al*al,.0007), q=nh*nh*(a2-1.)+1.; Dg=min(a2/(3.1416*q*q),60.); }
    float g=.25/mix(max(nl*nv,.03),1.,al); vec3 F=f0+(1.-f0)*pow(1.-vh,5.), e=LC[i]*(6.5/(1.+d2*.55))*s; c+=e*(dif*dn*.55+Dg*g*F*nl*.85); if(sheen>0.) c+=e*sheen*pow(1.-nv,2.5)*nl*.5*(dif*2.+.03);
    if(coat>0.){ float n2=max(dot(nc,h),0.), a2=.0016, q=n2*n2*(a2-1.)+1.; c+=e*coat*min(a2/(3.1416*q*q),50.)*.05*max(dot(nc,l),0.); } }
  float ao=mix(.10,1.,A)*so, sp=clamp(pow(nv+ao,exp2(-14.*r-1.))-1.+ao,0.,1.); vec2 fg=brdf(r,nv); vec3 rd=reflect(-v,n), er;
  if(br){ er=vec3(0.); for(int i=-2;i<=2;i++){ float k=float(i)*.17; er+=env(reflect(-v,normalize(n+tr*k)),r*.62)*(i==0?.30:abs(i)==1?.22:.13); } } else er=env(rd,r);
  er*=smoothstep(-.35,.25,rd.z+.55*W.z-.05)*.45+.55;      // low down, the floor and the rug stand in the way of the hall
  c+=er*(f0*fg.x+fg.y)*sp*(met>.5?1.25:1.); c+=dif*env(n,1.)*1.15*ao;
  if(coat>0.){ float cv=max(dot(nc,v),.02), fc=.04+.96*pow(1.-cv,5.); vec3 cr=reflect(-v,nc); c+=env(cr,.05)*fc*coat*sp*(smoothstep(-.4,.2,cr.z+.5*W.z)*.8+.2); }
  if(m==M_SKIN||m==M_HAND||m==M_SHIRT||m==M_PANTS||m==M_HAIR||m==M_SHOE){ float rim=pow(1.-nv,3.)*smoothstep(-.30,.55,dot(nc,vec3(0.,.82,.57))); c+=(LC[0]*smoothstep(.4,-.4,nc.x)+LC[1]*smoothstep(-.4,.4,nc.x))*rim*(m==M_SKIN||m==M_HAND?.030:.052)*A; }
  if(m==M_BHEAD) c+=vec3(1.,.62,.28)*kick*.16*smoothstep(.28,.0,length(W.xz-vec2(0.,.29))); if(m==M_HEAD && zoneA>0. && Q.z>.58) c+=vec3(1.,.86,.62)*zoneA*.28*smoothstep(zone.w,.0,distance(W,zone.xyz)); if(m==M_WHITE&&sk<.5) c*=1.+kick*.5;
  float fog=clamp((dist-3.)*.045,0.,.30); c=mix(c,vec3(.0030,.0032,.0048),fog); o=put(c,alpha); }`;
var QVS=`#version 300 es
in vec2 q; out vec2 u; void main(){ u=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;
var FVS=`#version 300 es
in vec2 q; uniform mat4 VP; out vec3 W; void main(){ W=vec3(q*7.5,0.); gl_Position=VP*vec4(W,1.); }`;
var FFS=HEAD3+LIGHT+`in vec3 W; out vec4 o; uniform sampler2D mirT,aoT,rug; uniform vec2 res; uniform vec4 RG;
float h11(float x){ return fract(sin(x*91.17)*4375.85); }
void main(){ vec3 v=normalize(eye-W), n=vec3(0.,0.,1.); float R=length(W.xy-vec2(0.,.3)), dist=length(eye-W); vec2 g=(W.xy-RG.xy)/RG.zw; float in_=max(abs(g.x),abs(g.y)), px=fwidth(W.x)+fwidth(W.y);
  float ed=(max(abs(W.x-RG.x)-RG.z,abs(W.y-RG.y)-RG.w)); bool onR=ed<0.&&look>.5; vec3 al; float r, sheen=0.;
  if(onR){ vec4 t=texture(rug,g*.5+.5); al=t.rgb*t.rgb; al=mix(vec3(dot(al,vec3(.35,.5,.15))),al,.72)*vec3(.62,.56,.52); al*=.72+.55*fbm(vec3(W.xy*.55,.9)); float p=n3(vec3(W.xy*36.,.3))+.6*n3(vec3(W.xy*85.,.7)); vec3 dx=vec3(dFdx(p),dFdy(p),0.); al*=.62+.42*p; n=normalize(vec3((n3(vec3(W.xy*30.+.1,.3))-n3(vec3(W.xy*30.-.1,.3)))*.7*exp(-dist*.3),(n3(vec3(W.xy*30.+.2,.8))-n3(vec3(W.xy*30.-.2,.8)))*.7*exp(-dist*.3),1.)); r=.95; sheen=.05; }
  else if(look<.5){ float a=fbm(vec3(W.xy*.85,.3)), g=n3(vec3(W.xy*17.,.6)), f=n3(vec3(W.xy*61.,.2)), wn=smoothstep(.50,.78,fbm(vec3(W.xy*2.3,.9)));      // matt paint, rolled on, worn a little
    al=vec3(.0172,.0166,.0170)*(.70+.42*a+.20*g)+vec3(.0034,.0032,.0030)*wn; r=.46+.30*a+.10*g-.07*wn; float k=exp(-dist*.4); n=normalize(vec3((f-.5)*.10*k+(g-.5)*.035,(n3(vec3(W.xy*61.+.31,.7))-.5)*.10*k,1.)); }
  else { float w=.145, id=floor(W.x/w), fx=fract(W.x/w), y=W.y+h11(id)*2.4, jd=floor(y/2.4), fy=fract(y/2.4)*2.4, gap=smoothstep(.0,.0022+px*.5,min(fx,1.-fx)*w)*smoothstep(.0,.0022+px*.5,min(fy,2.4-fy)); float k=h11(id*7.+jd*3.), gr=n3(vec3(W.x*9.+k,W.y*.55,k)), sc=fbm(vec3(W.xy*1.7,.2));
    al=mix(vec3(.016,.0145,.0135),vec3(.034,.029,.025),gr)*(.75+.5*k); al=mix(al,vec3(.070,.060,.050),smoothstep(.60,.80,sc)*.45); al*=mix(.18,1.,gap); r=.30+.22*gr+.20*smoothstep(.5,.75,sc); n=normalize(vec3((h11(id+3.)-.5)*.016+(gr-.5)*.030,(gr-.5)*.012,1.)); }
  vec2 au=(W.xy-vec2(-.05,.35))/3.2+.5; float inside=step(max(abs(W.x+.05),abs(W.y-.35)),1.56), touch=1.-texture(aoT,au).g*inside*.88, ao=(1.-textureLod(aoT,au,2.4).r*inside*.90)*(1.-.45*textureLod(aoT,au,4.6).r*inside); if(look>.5&&!onR) ao*=mix(.45,1.,smoothstep(0.,.035,ed)); float nv=max(dot(n,v),.03); vec3 c=vec3(0.); float S[3]; S[0]=shade(0,W,vec3(0.)); S[1]=shade(1,W,vec3(0.)); S[2]=shade(2,W,vec3(0.));
  for(int i=0;i<6;i++){ vec3 l=LP[i]-W; float d2=dot(l,l); l/=sqrt(d2); float nl=max(dot(n,l),0.), s=i==0?S[0]:i==4?S[1]:i==5?S[2]:mix(.35,1.,ao); vec3 h=normalize(l+v), e=LC[i]*(6.5/(1.+d2*.55))*s; float nh=max(dot(n,h),0.), a2=max(r*r*r*r,.002), q=nh*nh*(a2-1.)+1.; c+=e*(al*nl*.55+(onR?0.:min(a2/(3.1416*q*q),12.)*.04*.25/max(nl*nv,.10)*nl*.8)+sheen*al*pow(1.-nv,2.)*nl); }
  c+=al*env(n,1.)*1.1*ao; c*=touch; float fr=.04+.96*pow(1.-nv,5.);
  if(!onR){ vec2 u=gl_FragCoord.xy/res+n.xy*vec2(.7,1.1); float lod=1.2+r*4.2; vec3 mr=vec3(0.); float ws=0.; for(int i=-2;i<=2;i++){ float w=i==0?1.:abs(i)==1?.7:.35; vec3 t=textureLod(mirT,u+vec2(0.,float(i)*.014*r*3.),lod).rgb; mr+=(hdr>.5?t:t*t*8.)*w; ws+=w; } c+=mr/ws*(look<.5?min(fr*1.5+.035,.42):min(fr*2.3+.05,.6))*(1.-.45*r)*mix(touch,1.,.35); }
  float fade=smoothstep(6.2,2.2,R); c*=fade; c=mix(vec3(.0030,.0032,.0048),c,fade); o=put(c,1.); }`;
// the curtain behind
var WVS=`#version 300 es
in vec2 q; uniform mat4 VP; uniform float mir; out vec3 W; void main(){ W=vec3(q.x*9.,4.6,(q.y*.5+.5)*5.2); vec4 w=vec4(W.xy,W.z*mir,1.); gl_Position=VP*w; }`;
var WFS=HEAD3+`in vec3 W; out vec4 o; uniform vec3 LC[6]; uniform sampler3D nz; uniform float mir;
void main(){ float x=W.x+.10*sin(W.z*.7+W.x*2.), f=sin(x*9.+2.*sin(x*1.7))*.5+.5+.35*sin(x*23.+W.z*.3); float up=smoothstep(5.2,1.,W.z), lo=smoothstep(-.2,2.2,W.z); vec3 c=vec3(.0040,.0036,.0050); for(int i=-3;i<=3;i++){ float d=(W.x-float(i)*2.1)/(.55+.32*W.z*.6); c+=(abs(i)%2==0?LC[2]:LC[0])*exp(-d*d)*exp(-W.z*.62)*.030; } c*=.25+.95*f*f; o=put(c*lo*(.4+.6*up),1.); }`;
var SVS=`#version 300 es
`+DEF+`layout(location=0) in vec3 p; layout(location=5) in vec4 bi; layout(location=6) in vec4 bw; uniform mat4 M,VP,BN[NB]; uniform vec3 lo,sz; uniform float sk; out float z;
void main(){ vec3 L=lo+p*sz; if(sk>0.){ ivec4 b=ivec4(bi+.5); L=((BN[b.x]*bw.x+BN[b.y]*bw.y+BN[b.z]*bw.z+BN[b.w]*bw.w)*vec4(L,1.)).xyz; } vec4 w=M*vec4(L,1.); z=w.z; gl_Position=VP*w; }`;
var SFS=`#version 300 es
precision highp float; in float z; out vec4 o; void main(){ o=vec4(exp(-max(z,0.)*5.5)*.95,exp(-max(z-.012,0.)*26.),0.,1.); }`;
var BVS=`#version 300 es
in vec2 q; uniform mat4 VP; uniform vec3 a,b,eye; uniform float w; out vec2 U; out vec3 P; void main(){ vec3 x=mix(a,b,q.y*.5+.5); vec3 s=normalize(cross(b-a,eye-x)); U=vec2(q.x,q.y*.5+.5); P=x+s*q.x*w*(.085+.915*U.y); gl_Position=VP*vec4(P,1.); gl_Position.z=gl_Position.w*.9999999; }`;
var BFS=HEAD3+`in vec2 U; in vec3 P; out vec4 o; uniform vec3 c; uniform float g,t; uniform sampler3D nz; void main(){ float e=exp(-U.x*U.x*5.)*smoothstep(1.,.70,abs(U.x)), f=pow(1.-U.y,1.35)*smoothstep(0.,.015,U.y)*(.24+.76*exp(-U.y*4.5)); float sm=texture(nz,P*vec3(.11,.11,.16)+vec3(t*.006,0.,-t*.004)).r*.65+texture(nz,P*.31+vec3(-t*.011,t*.004,0.)).r*.35; f*=.35+1.35*smoothstep(.25,.75,sm); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.2)))*43758.5)-.5; o=put(max(c*(e*f*g+n*e*f*.02),0.),0.); }`;
var PVS=`#version 300 es
in vec3 q; uniform mat4 VP; uniform float t,s; out float k; void main(){ vec3 p=q; p.z=mod(q.z+t*.03,3.4); p.x+=sin(t*.2+q.y*5.)*.1; gl_Position=VP*vec4(p,1.); gl_PointSize=s*(1.+fract(q.x*37.)*1.6)/gl_Position.w; k=.25+.75*abs(sin(t*.6+q.x*40.)); }`;
var PFS=HEAD3+`in float k; uniform vec3 c; out vec4 o; void main(){ float d=length(gl_PointCoord-.5); o=put(c*k*smoothstep(.5,.0,d),0.); }`;
var CVS=`#version 300 es
in vec3 q; uniform mat4 VP; uniform float s,t; out float k,h; void main(){ gl_Position=VP*vec4(q,1.); h=fract(q.x*7.31); gl_PointSize=min(90.,s*(.5+fract(q.z*13.7)*1.1)/gl_Position.w); k=.45+.55*sin(t*(.3+h)+q.x*9.); }`;
var CFS=HEAD3+`in float k,h; uniform float g; out vec4 o; void main(){ float d=length(gl_PointCoord-.5); vec3 c=h<.55?vec3(1.,.50,.18):h<.85?vec3(.20,.34,1.):vec3(1.,.82,.62); o=put(c*g*k*(smoothstep(.5,.44,d)*.45+smoothstep(.5,.40,d)*smoothstep(.34,.48,d)*.30),0.); }`;
// the hall as a mirror sees it, blurred once for every roughness
var EFS=`#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform int f; uniform float r;
float box(vec2 p,vec2 c,vec2 s,float e){ vec2 d=abs(p-c)-s; return smoothstep(e,-e,max(d.x,d.y)); }
vec3 hall(vec3 d){ vec3 c=mix(vec3(.030,.030,.034),vec3(.050,.054,.066),smoothstep(-.1,.9,d.z)); float a=atan(d.x,-d.y), e=asin(clamp(d.z,-1.,1.)), b=a<0.?a+6.2832:a;
  if(d.z<0.) c=mix(c,vec3(.098,.080,.070)*(.65+1.1*pow(.5+.5*sin(a*3.+1.1),3.)+.4*pow(.5+.5*sin(a*7.),4.)),smoothstep(.0,-.35,d.z));
  vec2 k=vec2(a+.44,e-.76); c+=vec3(1.,.87,.70)*3.3*box(k,vec2(0.),vec2(.40,.25),.05)*(.72+.28*smoothstep(-.3,.3,k.y));      // the key: a warm soft box, up in front
  c+=vec3(1.,.90,.78)*1.1*box(vec2(a,e),vec2(.95,.55),vec2(.16,.30),.10);      // the fill, on the other side
  if(d.z>.05){ vec2 p=d.xy/d.z; c+=vec3(1.,.95,.88)*1.15*box(p,vec2(.05,-.20),vec2(.62,.15),.05)+vec3(.90,.95,1.)*1.5*box(p,vec2(.0,.55),vec2(.50,.09),.05); }
  c+=vec3(.80,.90,1.)*4.2*(box(vec2(b,e),vec2(3.1416-.58,.66),vec2(.085,.44),.03)+box(vec2(b,e),vec2(3.1416+.58,.66),vec2(.085,.44),.03));      // the rim: two cool strips behind him
  c+=vec3(1.,.70,.40)*1.5*box(vec2(a,e),vec2(-1.62,.38),vec2(.06,.44),.03)+vec3(.62,.78,1.)*1.5*box(vec2(a,e),vec2(1.62,.38),vec2(.06,.44),.03);
  for(int i=0;i<5;i++){ vec2 q=vec2(b-3.1416-(float(i)-2.)*.33,e-.52); c+=(abs(float(i)-2.)>1.5?vec3(1.,.62,.30):vec3(.62,.76,1.))*8.*exp(-dot(q,q)*420.); }
  c+=vec3(.27,.265,.28)*exp(-pow((e-.10)*2.8,2.))*(.55+.45*sin(a*3.+.6)); return c; }
vec3 dir(vec2 u,int f){ vec2 p=u*2.-1.; return normalize(f==0?vec3(1.,-p.y,-p.x):f==1?vec3(-1.,-p.y,p.x):f==2?vec3(p.x,1.,p.y):f==3?vec3(p.x,-1.,-p.y):f==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.)); }
void main(){ vec3 n=dir(u,f), c=vec3(0.); if(r<.01) c=min(hall(n),vec3(12.)); else { vec3 x=normalize(cross(abs(n.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.),n)), y=cross(n,x); float w=0., a=r*r; for(int i=0;i<160;i++){ uint b=uint(i); b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); float e2=float(b)*2.3283064365386963e-10, ph=6.2832*(float(i)+.5)/160.; float ct=sqrt((1.-e2)/(1.+(a*a-1.)*e2)), st=sqrt(1.-ct*ct); vec3 h=x*(cos(ph)*st)+y*(sin(ph)*st)+n*ct, l=reflect(-n,h); float nl=dot(n,l); if(nl>0.){ c+=min(hall(l),vec3(12.))*nl; w+=nl; } } c/=max(w,1e-3); } o=vec4(sqrt(c/12.),1.); }`;
var DFS=HEAD3+`in vec2 u; out vec4 o; uniform sampler2D s; uniform vec2 d; uniform float th; void main(){ vec3 c=vec3(0.); if(th>0.){ for(int i=0;i<4;i++){ vec2 k=vec2(i<2?-1.:1.,i%2==0?-1.:1.)*d; vec3 t=texture(s,u+k).rgb; if(hdr<.5) t=t*t*8.; float l=max(t.r,max(t.g,t.b)); c+=min(t*max(0.,l-th)/max(l,1e-3),vec3(6.))*.25; } o=put(c,1.); } else { float w[4]=float[4](.227,.316,.070,.0); c=texture(s,u).rgb*.227; c+=(texture(s,u+d*1.385).rgb+texture(s,u-d*1.385).rgb)*.316; c+=(texture(s,u+d*3.231).rgb+texture(s,u-d*3.231).rgb)*.070; o=vec4(c,1.); } }`;
var TFS=HEAD3+`in vec2 u; out vec4 o; uniform sampler2D s,b1,b2; uniform float t,as; vec3 g(sampler2D x,vec2 u){ vec3 c=texture(x,u).rgb; return hdr>.5?c:c*c*8.; }
void main(){ vec3 c=g(s,u)+g(b1,u)*.22+g(b2,u)*.30; vec2 p=(u-.5)*vec2(min(as,1.15),min(1./as,1.15)); c*=1.-.62*smoothstep(.22,.80,length(p)); c*=1.04; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float n=fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.99,78.2)))*43758.5)-.5; o=vec4(c+n*.018*(1.-.6*dot(c,vec3(.33))),1.); }`;
function prog(v,f){ var p=gl.createProgram(); [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(x){ var s=gl.createShader(x[0]); gl.shaderSource(s,x[1]); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p,s); }); gl.bindAttribLocation(p,3,'q'); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  var u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(var i=0;i<n;i++){ var a=gl.getActiveUniform(p,i).name.replace('[0]',''); u[a]=gl.getUniformLocation(p,a); } gl.useProgram(p); [['nz',0],['envT',1],['sh',2],['face',3],['HT',4],['CT',5],['mirT',6],['aoT',7],['rug',8],['s',9],['b1',10],['b2',11]].forEach(function(x){ if(u[x[0]]) gl.uniform1i(u[x[0]],x[1]); }); if(u.hdr) gl.uniform1f(u.hdr,HDR?1:0); return {p:p,u:u}; }
function tex(unit,target,set){ var t=gl.createTexture(); gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(target,t); set&&set(); return t; }
function par(tg,mn,mg,wr){ gl.texParameteri(tg,gl.TEXTURE_MIN_FILTER,mn); gl.texParameteri(tg,gl.TEXTURE_MAG_FILTER,mg); [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].concat(tg===gl.TEXTURE_3D?[gl.TEXTURE_WRAP_R]:[]).forEach(function(w){ gl.texParameteri(tg,w,wr); }); }
var HDR=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')), FMT=HDR?gl.RGBA16F:gl.RGBA8, ANI=gl.getExtension('EXT_texture_filter_anisotropic');
var P1,PF,PW,PS,PA,PB,PP,PC,PE,PD,PT, PART={}, quad, dust, crowd, SHN=1024, SHA, SHF=[], RT={}, W=0, HH=0, DPR=1, Q=1, SHQ=2;
var HDS=[].concat.apply([],D.kit.heads).concat([0,0,0,0]);
// ---------- pictures drawn once: drum heads, the cymbals' stamp, the rug ----------
function canvas(w,h,f){ var c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); return c; }
function rnd(s){ return function(){ s=(s*16807)%2147483647; return s/2147483647; }; }
function headPic(){ return canvas(1024,1024,function(c,w){ var R=rnd(7), i; c.fillStyle='#f4f2ec'; c.fillRect(0,0,w,w); c.translate(w/2,w/2);
  for(i=0;i<260;i++){ var a=R()*6.283, r=Math.pow(R(),.8)*w*.36; c.fillStyle='rgba('+(R()<.5?'120,112,100':'255,255,255')+','+(R()*.030)+')'; c.beginPath(); c.arc(Math.cos(a)*r,Math.sin(a)*r,8+R()*50,0,7); c.fill(); }
  var g=c.createRadialGradient(0,0,0,0,0,w*.24); g.addColorStop(0,'rgba(108,102,94,.26)'); g.addColorStop(.6,'rgba(118,110,100,.13)'); g.addColorStop(1,'rgba(120,112,100,0)'); c.fillStyle=g; c.beginPath(); c.arc(0,0,w*.24,0,7); c.fill();
  c.lineCap='round'; for(i=0;i<420;i++){ var a2=R()*6.283, r2=Math.abs(R()+R()+R()-1.5)*w*.20, l=5+R()*20, b=-1.35+R()*1.1; c.strokeStyle='rgba(66,60,54,'+(.035+R()*.10)+')'; c.lineWidth=1.4+R()*3; c.beginPath(); c.moveTo(Math.cos(a2)*r2,Math.sin(a2)*r2); c.lineTo(Math.cos(a2)*r2+Math.cos(b)*l,Math.sin(a2)*r2+Math.sin(b)*l); c.stroke(); }
  c.strokeStyle='rgba(90,86,80,.35)'; c.lineWidth=5; c.beginPath(); c.arc(0,0,w*.452,0,7); c.stroke(); c.strokeStyle='rgba(60,58,54,.35)'; c.lineWidth=14; c.beginPath(); c.arc(0,0,w*.478,0,7); c.stroke();
  c.fillStyle='rgba(24,24,26,.90)'; c.font='700 50px "Helvetica Neue",Arial,sans-serif'; c.textAlign='center'; c.fillText('StikkoDrum',0,-w*.365); c.font='500 20px "Helvetica Neue",Arial,sans-serif'; c.fillText('COATED',0,-w*.340); }); }
function cymPic(){ return canvas(512,512,function(c,w){ c.clearRect(0,0,w,w); c.translate(w/2,w/2); c.fillStyle='#000'; c.textAlign='center'; c.font='700 40px Georgia,"Times New Roman",serif'; c.save(); c.rotate(.5); c.fillText('Stikko',0,-w*.33); c.font='500 12px "Helvetica Neue",Arial,sans-serif'; c.fillText('HAND HAMMERED',0,-w*.295); c.restore(); c.save(); c.rotate(.5+Math.PI); c.font='700 26px Georgia,"Times New Roman",serif'; c.fillText('Stikko',0,-w*.34); c.restore(); }); }
var RUG=[-.06,.40,1.22,1.12];
function rugPic(){ return canvas(1024,940,function(c,w,h){ var R=rnd(3), i,j, red='#5d1519', deep='#3e0d12', navy='#151b30', cream='#b79c70', gold='#8f6a35', blue='#2c4463';
  function rose(x,y,s,a,b){ c.fillStyle=a; for(var k=0;k<8;k++){ c.beginPath(); c.ellipse(x+Math.cos(k*.785)*s*.62,y+Math.sin(k*.785)*s*.62,s*.40,s*.22,k*.785,0,7); c.fill(); } c.fillStyle=b; c.beginPath(); c.arc(x,y,s*.30,0,7); c.fill(); }
  function dia(x,y,s,a){ c.fillStyle=a; c.beginPath(); c.moveTo(x,y-s); c.lineTo(x+s*.7,y); c.lineTo(x,y+s); c.lineTo(x-s*.7,y); c.fill(); }
  c.fillStyle=cream; c.fillRect(0,0,w,h); c.fillStyle=deep; c.fillRect(12,12,w-24,h-24); c.fillStyle=cream; c.fillRect(34,34,w-68,h-68); c.fillStyle=navy; c.fillRect(38,38,w-76,h-76);
  var B=84, nx=12, ny=11; for(i=0;i<=nx;i++) [B*.98,h-B*.98].forEach(function(y,q){ var x=B+(w-2*B)*i/nx; rose(x,y,i%2?20:26,i%2?blue:red,cream); if(i<nx) dia(x+(w-2*B)/nx/2,y,13,gold); }); for(j=1;j<ny;j++) [B*.98,w-B*.98].forEach(function(x){ var y=B+(h-2*B)*j/ny; rose(x,y,j%2?20:26,j%2?blue:red,cream); }); for(j=0;j<ny;j++) [B*.98,w-B*.98].forEach(function(x){ dia(x,B+(h-2*B)*(j+.5)/ny,13,gold); });
  c.fillStyle=cream; c.fillRect(134,134,w-268,h-268); c.fillStyle=deep; c.fillRect(140,140,w-280,h-280); for(i=0;i<40;i++){ [150,h-150].forEach(function(y){ dia(156+(w-312)*i/39,y,6,cream); }); } for(i=0;i<36;i++){ [150,w-150].forEach(function(x){ dia(x,156+(h-312)*i/35,6,cream); }); }
  c.fillStyle=cream; c.fillRect(160,160,w-320,h-320); c.fillStyle=red; c.fillRect(165,165,w-330,h-330); c.save(); c.beginPath(); c.rect(165,165,w-330,h-330); c.clip();
  // the field: small flowers on thin curling stems, a pointed medallion in the middle and a quarter of one in every corner
  function lobes(x,y,a,b,n,k,col){ c.fillStyle=col; c.beginPath(); for(var q=0;q<=360;q++){ var g=q/360*6.283, z=.90+.10*Math.abs(Math.cos(g*n/2)), e=1+k*(Math.pow(Math.abs(Math.cos(g)),14)+Math.pow(Math.abs(Math.sin(g)),14)); c.lineTo(x+Math.cos(g)*a*z*e,y+Math.sin(g)*b*z*e); } c.fill(); }
  c.lineWidth=2; for(j=0;j<17;j++) for(i=0;i<20;i++){ var x=168+(i+(j%2)*.5)*36, y=172+j*36.5, m=(i*3+j*5)%7; c.strokeStyle='rgba(143,106,53,.55)'; c.beginPath(); c.arc(x+9,y,10,(i%2)*3.14,(i%2)*3.14+3.6); c.stroke(); if(m===0) rose(x,y,11,cream,navy); else if(m<3) rose(x,y,9,blue,cream); else if(m<5) rose(x,y,7,gold,deep); else dia(x,y,5,m===5?cream:navy); }
  var X=w/2, Y=h/2; [[262,214,cream],[258,210,navy]].forEach(function(m){ lobes(X,Y,m[0],m[1],20,.16,m[2]); });
  for(i=0;i<20;i++){ var a=i*.31416+.157; rose(X+Math.cos(a)*214,Y+Math.sin(a)*174,12,i%2?red:gold,cream); c.strokeStyle='rgba(183,156,112,.6)'; c.beginPath(); c.arc(X+Math.cos(a+.157)*205,Y+Math.sin(a+.157)*167,13,a,a+3.4); c.stroke(); }
  lobes(X,Y,186,150,16,.10,gold); lobes(X,Y,182,146,16,.10,deep); for(i=0;i<16;i++){ a=i*.3927+.196; rose(X+Math.cos(a)*142,Y+Math.sin(a)*114,10,i%2?blue:gold,cream); dia(X+Math.cos(a+.196)*150,Y+Math.sin(a+.196)*121,6,cream); }
  lobes(X,Y,112,90,12,.10,cream); lobes(X,Y,108,86,12,.10,navy); for(i=0;i<12;i++){ a=i*.5236; rose(X+Math.cos(a)*76,Y+Math.sin(a)*60,9,i%2?red:gold,cream); } rose(X,Y,38,gold,cream); rose(X,Y,20,red,cream);
  [[165,165],[w-165,165],[165,h-165],[w-165,h-165]].forEach(function(p){ [[196,cream],[192,navy],[136,gold],[132,deep],[70,cream],[66,navy]].forEach(function(m){ lobes(p[0],p[1],m[0],m[0]*.88,20,.10,m[1]); }); for(i=0;i<20;i++){ a=i*.31416+.157; rose(p[0]+Math.cos(a)*158,p[1]+Math.sin(a)*139,10,i%2?red:gold,cream); if(i%2) rose(p[0]+Math.cos(a)*98,p[1]+Math.sin(a)*86,8,blue,cream); } rose(p[0],p[1],34,red,cream); }); c.restore();
  for(i=0;i<h;i+=2){ c.fillStyle='rgba('+(R()<.5?'0,0,0':'255,230,190')+','+(R()*.055)+')'; c.fillRect(0,i,w,1+R()*2); } for(i=0;i<240;i++){ c.fillStyle='rgba('+(R()<.6?'20,8,6':'210,180,140')+','+(R()*.05)+')'; c.beginPath(); c.ellipse(R()*w,R()*h,20+R()*90,14+R()*50,R()*3,0,7); c.fill(); } }); }
function pic(unit,c,ani,wr){ tex(unit,gl.TEXTURE_2D,function(){ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c); gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_2D,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,wr||gl.CLAMP_TO_EDGE); if(ani&&ANI) gl.texParameterf(gl.TEXTURE_2D,ANI.TEXTURE_MAX_ANISOTROPY_EXT,8); }); }
function model(parts,buf,man){ Object.keys(parts).forEach(function(n){ var d=parts[n], a=gl.createVertexArray(), st=man?24:12; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(buf,d.v,d.nv*st),gl.STATIC_DRAW);
  [[0,3,gl.UNSIGNED_SHORT,true,0],[2,2,gl.UNSIGNED_BYTE,false,6],[1,3,gl.BYTE,true,8]].concat(man?[[4,1,gl.UNSIGNED_BYTE,true,11],[5,4,gl.UNSIGNED_BYTE,false,12],[6,4,gl.UNSIGNED_BYTE,true,16],[7,2,gl.UNSIGNED_SHORT,true,20]]:[]).forEach(function(x){ gl.enableVertexAttribArray(x[0]); gl.vertexAttribPointer(x[0],x[1],x[2],x[3],st,x[4]); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(buf,d.i,d.ni*(d.wide?4:2)),gl.STATIC_DRAW); gl.bindVertexArray(null); PART[(man?'man-':'')+n]={a:a,n:d.ni,t:d.wide?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,lo:d.lo,sz:sub(d.hi,d.lo),sk:man?1:0}; }); }
function pts(arr,size){ var a=gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3,size,gl.FLOAT,false,0,0); gl.bindVertexArray(null); return {a:a,n:arr.length/size}; }
function full(){ gl.bindVertexArray(quad.a); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
function setup(){
  P1=prog(VS,FS); PF=prog(FVS,FFS); PW=prog(WVS,WFS); PS=prog(SVS,SFS); PB=prog(BVS,BFS); PP=prog(PVS,PFS); PC=prog(CVS,CFS); PE=prog(QVS,EFS); PD=prog(QVS,DFS); PT=prog(QVS,TFS);
  model(KIT.parts,D.kitBin,false); model(MAN.parts,D.manBin,true); quad=pts([-1,-1,1,-1,-1,1,1,1],2);
  var R=rnd(11), r=[], i; for(i=0;i<110;i++) r.push((R()-.5)*5,(R()-.5)*4+.4,R()*3.4); dust=pts(r,3); r=[]; for(i=0;i<84;i++){ var ca=-Math.PI*(-.06+1.12*R()), cr=8+R()*4; r.push(cr*Math.cos(ca),cr*Math.sin(ca),.15+Math.pow(R(),1.6)*3.3); } crowd=pts(r,3);
  // smooth noise in a cube, 32 a side
  tex(0,gl.TEXTURE_3D,function(){ var n=32, a=new Uint8Array(n*n*n), k; for(k=0;k<a.length;k++) a[k]=R()*255; gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,n,n,n,0,gl.RED,gl.UNSIGNED_BYTE,a); gl.generateMipmap(gl.TEXTURE_3D); par(gl.TEXTURE_3D,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,gl.REPEAT); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); });
  pic(3,D.face); pic(4,headPic(),true); pic(5,cymPic(),true); pic(8,rugPic(),true);
  // the hall
  var fb=gl.createFramebuffer(), E=tex(1,gl.TEXTURE_CUBE_MAP,function(){ gl.texStorage2D(gl.TEXTURE_CUBE_MAP,6,gl.RGBA8,128,128); par(gl.TEXTURE_CUBE_MAP,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); }); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.useProgram(PE.p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  for(var l=0;l<6;l++) for(var f=0;f<6;f++){ gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,E,l); gl.viewport(0,0,128>>l,128>>l); gl.uniform1i(PE.u.f,f); gl.uniform1f(PE.u.r,l/5); full(); }
  // the shadow maps, one layer for each of three lamps
  SHA=tex(2,gl.TEXTURE_2D_ARRAY,function(){ gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,gl.DEPTH_COMPONENT24,SHN,SHN,3); par(gl.TEXTURE_2D_ARRAY,gl.LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL); });
  for(i=0;i<3;i++){ var b=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,b); gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,SHA,0,i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); SHF.push(b); }
  // how dark the floor is under things, from above, once
  var ao=tex(7,gl.TEXTURE_2D,function(){ gl.texStorage2D(gl.TEXTURE_2D,8,gl.RGBA8,512,512); par(gl.TEXTURE_2D,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); }), big=tex(9,gl.TEXTURE_2D,function(){ gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512); par(gl.TEXTURE_2D,gl.LINEAR_MIPMAP_LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); });
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,big,0); gl.viewport(0,0,512,512); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE,gl.ONE); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.VP,false,new Float32Array([2/3.2,0,0,0,0,2/3.2,0,0,0,0,-.3,0,.05*2/3.2,-.35*2/3.2,0,1])); ['kit','kpB','hpB','man-pants','man-shoes','man-stool','man-feet','man-seat'].forEach(function(n){ draw(PS,n,ID); }); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
  gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D,big); gl.useProgram(PD.p); gl.uniform1f(PD.u.th,0); var tmp=tex(10,gl.TEXTURE_2D,function(){ gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,512,512); par(gl.TEXTURE_2D,gl.LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); });
  [[big,tmp,1.1,0],[tmp,ao,0,1.1]].forEach(function(s){ gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D,s[0]); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,s[1],0); gl.uniform2f(PD.u.d,s[2]/512,s[3]/512); full(); }); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D,ao); gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); size(); }
function draw(p,n,M,c0,ca){ var a=PART[n], u=p.u; gl.uniform1f(u.sk,a.sk); if(a.sk) gl.uniformMatrix4fv(u.BN,false,BONES); gl.uniformMatrix4fv(u.M,false,M); gl.uniform3fv(u.lo,a.lo); gl.uniform3fv(u.sz,a.sz); if(u.C0){ gl.uniform4fv(u.C0,c0||[0,0,0,1]); gl.uniform3fv(u.CA,ca||[0,0,1]); } gl.bindVertexArray(a.a); gl.drawElements(gl.TRIANGLES,a.n,a.t,0); }
// the picture is first drawn with real light levels, then the glow is added and it is brought to the screen's range
function target(o,w,h,unit,mips){ if(o.t) gl.deleteTexture(o.t); o.w=w; o.h=h; o.unit=unit; o.t=tex(unit,gl.TEXTURE_2D,function(){ gl.texStorage2D(gl.TEXTURE_2D,mips||1,FMT,w,h); par(gl.TEXTURE_2D,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR,gl.LINEAR,gl.CLAMP_TO_EDGE); }); o.f=o.f||gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0); return o; }
function depth(o,smp){ if(o.d) gl.deleteRenderbuffer(o.d); o.d=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,o.d); if(smp) gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smp,gl.DEPTH_COMPONENT24,o.w,o.h); else gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,o.w,o.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,o.d); }
function size(){ var r=V.getBoundingClientRect(); DPR=Math.min(2,window.devicePixelRatio||1)*Q; W=r.width||1; HH=r.height||1; var w=V.width=Math.max(2,Math.round(W*DPR)), h=V.height=Math.max(2,Math.round(HH*DPR));
  var s=RT.s=RT.s||{}, m=RT.m=RT.m||{}, ms=RT.ms=RT.ms||{}; target(s,w,h,9); var mw=Math.max(2,w>>1), mh=Math.max(2,h>>1); target(m,mw,mh,6,Math.max(1,Math.min(6,Math.floor(Math.log2(Math.max(mw,mh)))+1))); depth(m);
  var sm=gl.getInternalformatParameter(gl.RENDERBUFFER,FMT,gl.SAMPLES), n=sm&&sm.length?Math.min(4,sm[0]):0; ms.w=w; ms.h=h; ms.f=ms.f||gl.createFramebuffer(); if(ms.c) gl.deleteRenderbuffer(ms.c); ms.c=gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f); gl.bindRenderbuffer(gl.RENDERBUFFER,ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,FMT,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ms.c); depth(ms,n);
  ['a','b'].forEach(function(k){ target(RT[k]=RT[k]||{},Math.max(2,w>>2),Math.max(2,h>>2),k==='a'?10:12); }); ['c','d'].forEach(function(k){ target(RT[k]=RT[k]||{},Math.max(2,w>>4),Math.max(2,h>>4),k==='c'?11:13); }); gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
function bindT(o,unit){ gl.activeTexture(gl.TEXTURE0+(unit===undefined?o.unit:unit)); gl.bindTexture(gl.TEXTURE_2D,o.t); }
function pass(to,from,dx,dy,th){ bindT(from,9); gl.bindFramebuffer(gl.FRAMEBUFFER,to.f); gl.viewport(0,0,to.w,to.h); gl.uniform2f(PD.u.d,dx,dy); gl.uniform1f(PD.u.th,th||0); full(); }
