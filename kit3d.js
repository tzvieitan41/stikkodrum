'use strict';
// ---------------- the angled view ----------------
// A wood-and-chrome kit drawn in code from real 3D positions, seen from behind and above the drummer, so
// every stick visibly rises and falls; under it, a lane of the coming hits in each drum's color.
// Units are centimetres: x = the drummer's right, y = away from the drummer, z = up from the floor.
var K3 = (function(){
var D2R = Math.PI/180;
function add(a,b){ return [a[0]+b[0], a[1]+b[1], a[2]+b[2]]; }
function sub(a,b){ return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function mul(a,s){ return [a[0]*s, a[1]*s, a[2]*s]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
function unit(a){ var l=Math.hypot(a[0],a[1],a[2])||1; return [a[0]/l, a[1]/l, a[2]/l]; }
function rot(v, ax, ang){ // Rodrigues: v turned by ang around unit axis ax
  var c=Math.cos(ang), s=Math.sin(ang), k=dot(ax,v), x=cross(ax,v);
  return [v[0]*c+x[0]*s+ax[0]*k*(1-c), v[1]*c+x[1]*s+ax[1]*k*(1-c), v[2]*c+x[2]*s+ax[2]*k*(1-c)];
}
function clamp(x,a,b){ return x<a?a:x>b?b:x; }

// ---------- the kit (a 5-piece kit, drawn larger than life for fingers: toms about 12/14", hi-hat 16", kick 25", snare 24") ----------
// Set up wider than a real kit (positions spread 1.3x across from the kick), so on a wide screen the kick shows
// between the snare and the floor tom and the kit fills the width at the same scale.
// n = the direction the head faces; toms lean toward the drummer and slightly inward
function facing(towardMe, inward){ return unit([Math.sin(inward*D2R), -Math.sin(towardMe*D2R), Math.cos(towardMe*D2R)]); }
var KIT = {
  kick: {kind:'kick', c:[4,38,32.5], r:32, depth:44, n:[0,-1,0]},
  // the snare and the ride are drawn larger than life (about 24" and 26"), so their zones - and the stroke
  // that was played on them - are easy to see and to tap on a phone
  snare:{kind:'drum', c:[-28.5,-1,63], r:30.5, depth:18, n:facing(9,2), metal:1, lugs:10},
  t1:   {kind:'drum', c:[-18.1,50,80], r:15, depth:20, n:facing(22,9), lugs:6},
  t2:   {kind:'drum', c:[23.5,52,80],  r:17.5, depth:23, n:facing(22,-9), lugs:6},
  ft:   {kind:'drum', c:[58.6,12,58],  r:20.3, depth:40, n:facing(2,-2), lugs:8, legs:1},
  hh:   {kind:'hh',   c:[-76.6,20,82], r:23, n:facing(4,0)},
  c1:   {kind:'cym',  c:[-53.2,64,112],r:22.9, n:facing(16,14)},
  ride: {kind:'cym',  c:[84.6,44,90],  r:33,   n:facing(14,-8)},
  c2:   {kind:'cym',  c:[102.8,90,114], r:22.9, n:facing(16,-16)}
};
var IDS = ['kick','snare','t1','t2','ft','hh','c1','ride','c2'];
// each drum's color, shared by its glow in the kit and its notes in the lane
var ACC = {kick:'#ff4f7a', snare:'#4fa8ff', hh:'#f4c542', t1:'#3fdc8f', t2:'#22c7c9', ft:'#a37bff', ride:'#ff9a3c', c1:'#fff0b5', c2:'#ffd0a0'};
var KICK_PEDAL = {heel:[4,-2,2], toe:[4,26,10], pivot:[4,35,10], beat:[4,37.2,35.5]};
var HH_PEDAL = {heel:[-79.2,-6,2], toe:[-79.2,20,10]};
// where each hand strikes each drum, in the head's own plane (x across, y away from the drummer), cm
var STRIKE = {
  L:{1:[-5,-3], 2:[9,-15], 3:[9,-15], 4:[-2,-2], 5:[-3,-3], 6:[-4,-4], 7:[-8,-15], 8:[2,-18], 9:[-5,-18]},
  R:{1:[5,0],   2:[8,-12], 3:[8,-12], 4:[3,-2],  5:[3,-3],  6:[4,-3],  7:[-6,-14], 8:[3,-19], 9:[-4,-18]}
};
// the hands work out to the sides (elbows out), so each stick comes in at an angle, not straight from the camera
var SHOULDER = {L:[-58.1,-34,100], R:[47.7,-36,100]};
var EL3 = ['kick','snare','hh','hh','t1','t2','ft','ride','c1','c2'];

// head basis: a = across (to the right), b = in the head's plane away from the drummer (up, for the kick)
function headBasis(o){ var ref=Math.abs(o.n[2])>0.5?[0,1,0]:[0,0,1];
  o.a = Math.abs(o.n[2])>0.5 ? unit(cross(ref,o.n)) : unit(cross(o.n,ref));
  if(o.a[0]<0) o.a=mul(o.a,-1);
  o.b = unit(cross(o.n,o.a)); if(Math.abs(o.n[2])>0.5 && o.b[1]<0) o.b=mul(o.b,-1); if(Math.abs(o.n[2])<=0.5 && o.b[2]<0) o.b=mul(o.b,-1);
}
IDS.forEach(function(id){ headBasis(KIT[id]); });
function onHead(id, x, y, up){ var o=KIT[id]; return add(add(add(o.c, mul(o.a,x)), mul(o.b,y)), mul(o.n, up||0)); }
function hitPoint(k, d, a){
  var id=EL3[d], s=STRIKE[k][d]||[0,0], up=0.6;
  if(id==='hh') return add(onHead('hh', s[0], s[1], 0), [0,0,1.2]);
  if(a && (d===1 || d===7)){ var r=KIT[id].r, sg=k==='L'?-1:1;   // where that stroke lands (see ZONES)
    if(a==='rim') s=[sg*0.4*r, -0.86*r];          // rimshot: on the rim nearest the drummer
    else if(a==='side') s=[-0.25*r, -0.62*r];     // cross-stick: the stick lies over the near rim
    else if(a==='edge' && d===7) s=[-0.5*r, -0.82*r]; }
  return onHead(id, s[0], s[1], up);
}
function restPoint(k){ return k==='L' ? add(hitPoint('L',1),[2,-4,9]) : add(hitPoint('R',2),[4,-3,9]); }
var POSE3 = {hit:hitPoint, rest:restPoint};

// ---------- double bass (heavy rock): two kick drums, the left foot takes every other stroke of a fast run ----------
var KICK_PEDAL2=null;
function pedalAt(x){ return {heel:[x,-2,2], toe:[x,26,10], pivot:[x,35,10], beat:[x,37.2,35.5]}; }
function arrange(two){
  var k=KIT.kick, P=pedalAt(32);
  if(two){ k.c=[36,46,31.5]; k.r=31; Object.keys(P).forEach(function(q){ KICK_PEDAL[q]=P[q]; }); }   // otherwise: where useGeom() put them
  var i=IDS.indexOf('kick2'); if(i>=0) IDS.splice(i,1);
  if(two){ KIT.kick2={kind:'kick', c:[-58,46,31.5], r:31, depth:k.depth, n:k.n, a:k.a, b:k.b}; IDS.unshift('kick2'); KICK_PEDAL2=pedalAt(-52); }
  else { delete KIT.kick2; KICK_PEDAL2=null; }
}
// runs of three or more kicks closer than FAST seconds are played with both feet, right first
var FAST=0.19, FEET={src:null, n:-1, R:[], L:[]};
function feet(){
  var K=S.kicks||[]; if(FEET.src===K && FEET.n===K.length) return FEET;
  var R=[], L=[];
  for(var i=0;i<K.length;){ var j=i+1; while(j<K.length && K[j].t-K[j-1].t<=FAST) j++;
    for(var q=i;q<j;q++) ((j-i>=3 && (q-i)%2) ? L : R).push(K[q]);
    i=j; }
  return (FEET={src:K, n:K.length, R:R, L:L});
}
function footPress(key, arr, v){
  var i=adv(key,arr,v), p=0;
  if(i<arr.length){ var dt=arr[i].t-v; if(dt<0.07) p=Math.max(p,pedalIn(1-dt/0.07)); }
  if(i>0){ var da=v-arr[i-1].t; if(da<0.13) p=Math.max(p,ease(1-da/0.13)); }
  return p;
}
var TAP_KICK='kick', tapKickAt=-9;
function leftOnKick(v){ // is the left foot on its kick pedal now? (during a fast run, or just tapped there)
  if(!KICK_PEDAL2) return false;
  if(TAP_KICK==='kick2' && performance.now()/1000-tapKickAt<0.5) return true;
  var L=feet().L, i=adv('footL',L,v);
  return (i<L.length && L[i].t-v<0.3) || (i>0 && v-L[i-1].t<0.4);
}

// ---------- camera ----------
var CAM = {pos:[2,-128,176], at:[4,40,54]};
var fw, rt, upv, VW={s:1, ox:0, oy:0};
function aim(){ fw=unit(sub(CAM.at,CAM.pos)); rt=unit(cross(fw,[0,0,1])); upv=cross(rt,fw); }
aim();

// ---------- a real photo instead of the drawing ----------
// A kit listed in ANGLE_PHOTOS is shown as a photo: kits/angle/<kit>.jpg (without the cymbals) and <kit>-cym.jpg (the
// cymbals, drawn over it so they still swing). Both are made by tools/angle_photo.py. The sticks, the glow, the zones and
// the taps are the same code as in the drawing: PHOTO holds the camera and the place of every drum in space, measured
// from the photo, so they land on the drums in the picture. Until the photo is in, or if it can't be loaded, the kit is drawn.
var ANGLE_PHOTOS={acoustic:1, jazz:1, rock:1, eighties:1, e808:1, d909:1, lofi:1};
// (in the photo's pixels) k2: what is seen of a second bass drum. hex: the outlines of pads that are not round
var PHOTO_K2={ rock:[[534,378],[563,364],[670,387],[735,384],[806,368],[858,388],[889,434],[902,514],[931,541],[800,578],[751,608],[700,664],[668,740],[662,790],[615,735],[650,670],[676,600],[672,535],[653,485],[623,454],[583,432],[485,417]] };
var PHOTO_HEX={ eighties:{ snare:[[762,604],[974,562],[1142,690],[1078,902],[830,962],[666,802]], t1:[[994,260],[1150,244],[1240,362],[1178,488],[1018,500],[926,384]], t2:[[1438,244],[1600,260],[1674,398],[1582,514],[1418,496],[1342,360]],
  ft:[[1680,598],[1878,662],[1942,862],[1770,984],[1552,896],[1520,694]], kick:[[1190,626],[1398,626],[1500,758],[1390,872],[1190,872],[1086,758]] } };
var PHOTO={w:2576, h:1191, f:1087.17, cx:1312.83, cy:861.57, pos:[4.14,-58.9,157.62], at:[3.37,21.29,30.86],
  kick:{heel:[-0.44,-6.72,2], toe:[-0.15,27.89,9], pivot:[1,18,28], beat:[1,32,30]}, hat:{heel:[-74.62,-13.32,2], toe:[-89.76,9.71,9]},
  kit:{ kick:{c:[2.13,33.03,29.88], r:28, depth:36, n:[0,-1,0]}, snare:{c:[-36.61,10.19,72.07], r:23.28, depth:22, n:[0.0991,-0.1251,0.9872]},
    t1:{c:[-18.8,40.14,93.35], r:15, depth:18, n:[0.1156,-0.3282,0.9375]}, t2:{c:[22.53,39.85,92.94], r:16, depth:20, n:[0.007,-0.3439,0.939]},
    ft:{c:[43.71,6.66,72.05], r:21, depth:42, n:[-0.0966,-0.1171,0.9884]}, hh:{c:[-81.84,22.25,81.77], r:20, n:[0.0696,-0.1522,0.9859]},
    c1:{c:[-56.69,53.81,100.76], r:23, n:[0.0858,-0.1838,0.9792]}, ride:{c:[89.46,26.59,75.53], r:26, n:[-0.1023,-0.2038,0.9737]},
    c2:{c:[59.7,53.89,100.73], r:23, n:[-0.0688,-0.194,0.9786]} },
  // the kick pedal: the footboard turns on its hinge (y), the beater swings on the axle. Outlines in the photo's pixels
  hinge:1090, axle:[1304.5,853], board:[1275,874,1281,874,1282,880,1294,880,1296,874,1302,874,1304,890,1310,905,1319,922,1323,945,1322,975,1317,1010,1311,1040,1311,1062,1317,1084,1318,1096,
    1304,1096,1304,1085,1272,1085,1272,1096,1257,1096,1257,1084,1264,1065,1267,1040,1261,1005,1254,975,1252,945,1255,920,1265,900,1271,888],
  beater:[1284,838,1287,828,1296,825,1313,825,1322,830,1325,840,1325,862,1322,869,1310,872,1296,872,1287,868,1284,860],
  // the hi-hat's pedal: the outline of its board, the middle of its hinge and of its other end, and where the foot is
  hhinge:[763,1158], htoe:[669,971], hfoot:[708,1050], hboard:[655,976,682,963,688,974,694,985,706,992,720,1003,732,1018,741,1036,748,1056,753,1080,759,1100,768,1118,780,1134,787,1140,795,1154,783,1160,746,1172,731,1164,727,1150,721,1130,711,1113,697,1100,684,1085,673,1063,665,1040,661,1015,661,998,657,985],
  cut:{ board:[1248,870,78,230,990,0], beater:[1280,820,50,56,990,240], hh:[218,412,462,346,0,0], c1:[456,48,502,346,480,0], ride:[1862,398,558,436,0,362], c2:[1640,52,500,350,576,362] }};   // x, y, w, h in the photo; x, y in -cym.jpg
var DRAWN={pos:CAM.pos, at:CAM.at, kick:{heel:KICK_PEDAL.heel, toe:KICK_PEDAL.toe, pivot:KICK_PEDAL.pivot, beat:KICK_PEDAL.beat}, hat:{heel:HH_PEDAL.heel, toe:HH_PEDAL.toe}, kit:{}};
IDS.forEach(function(id){ var o=KIT[id]; DRAWN.kit[id]={c:o.c, r:o.r, depth:o.depth, n:o.n}; });
var PHO=null, PICS={}, LOOK='acoustic', PCYM={}, PK2=null;   // PHO: the photo on show now (null: the drawn kit)
function useGeom(g){
  CAM.pos=g.pos; CAM.at=g.at; aim();
  Object.keys(g.kick).forEach(function(q){ KICK_PEDAL[q]=g.kick[q]; }); HH_PEDAL.heel=g.hat.heel; HH_PEDAL.toe=g.hat.toe;
  Object.keys(g.kit).forEach(function(id){ var o=KIT[id], q=g.kit[id]; o.c=q.c; o.r=q.r; o.depth=q.depth; o.n=q.n; headBasis(o); });
}
function pics(id){
  if(!ANGLE_PHOTOS[id]) return null; if(PICS[id]) return PICS[id];
  var p=PICS[id]={id:id, back:new Image(), cym:new Image(), left:2, wait:true};
  function done(){ if(--p.left) return; p.ok=true; if(LOOK===id) dress(); }
  function bad(){ if(PICS[id]===p) delete PICS[id]; p.wait=false; p.bad=true; if(LOOK===id) dress(true); }   // tried again the next time this kit is chosen
  p.back.onload=p.cym.onload=done; p.back.onerror=p.cym.onerror=bad;
  p.back.src='kits/angle/'+id+'.jpg'; p.cym.src='kits/angle/'+id+'-cym.jpg';
  setTimeout(function(){ if(!p.ok && !p.bad){ p.wait=false; if(LOOK===id) dress(); } }, 2500);   // a slow network: draw the kit meanwhile
  return p;
}
function dress(drawn){ // put on the look of the chosen kit
  var p=drawn ? null : pics(LOOK);
  if(!(p && !p.ok && p.wait && PHO && PHO.ok)) PHO = p && (p.ok || p.wait) ? p : null;   // (from one photo to another: the old one stays until the new one is in)
  useGeom(PHO ? PHOTO : DRAWN); arrange(!!TH.double && !PHO); PK2 = PHO && PHOTO_K2[PHO.id] || null; ready=false;
}
function photoPts(P, dy){ var k=VW.s/PHOTO.f; return P.map(function(q){ return [VW.ox+k*(q[0]-PHOTO.cx), VW.oy+k*(q[1]+(dy||0)-PHOTO.cy)]; }); }
function photoAt(c, img, x, y, w, h, sx, sy){ var k=VW.s/PHOTO.f; c.drawImage(img, sx, sy, w, h, VW.ox+k*(x-PHOTO.cx), VW.oy+k*(y-PHOTO.cy), k*w, k*h); }
function proj(p){ var d=sub(p,CAM.pos), zc=dot(d,fw); return [VW.ox+VW.s*dot(d,rt)/zc, VW.oy-VW.s*dot(d,upv)/zc, zc]; }
function ring(c, a, b, r, n, a0, a1){ var out=[]; a0=a0||0; a1=a1===undefined?2*Math.PI:a1;
  for(var i=0;i<=n;i++){ var f=a0+(a1-a0)*i/n; out.push(proj(add(c, add(mul(a,r*Math.cos(f)), mul(b,r*Math.sin(f)))))); } return out; }
function poly(c, pts, close){ c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); for(var i=1;i<pts.length;i++) c.lineTo(pts[i][0],pts[i][1]); if(close) c.closePath(); }
function hull(P){ // monotone chain
  P=P.slice().sort(function(p,q){ return p[0]-q[0]||p[1]-q[1]; });
  function cr(o,a,b){ return (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); }
  var lo=[],up=[],i;
  for(i=0;i<P.length;i++){ while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],P[i])<=0) lo.pop(); lo.push(P[i]); }
  for(i=P.length-1;i>=0;i--){ while(up.length>=2&&cr(up[up.length-2],up[up.length-1],P[i])<=0) up.pop(); up.push(P[i]); }
  up.pop(); lo.pop(); return lo.concat(up);
}
// affine map of the unit circle onto a disc (for gradients drawn in the disc's own plane)
function discT(c, a, b, r){ var p0=proj(c), pa=proj(add(c,mul(a,r))), pb=proj(add(c,mul(b,r)));
  return [pa[0]-p0[0], pa[1]-p0[1], pb[0]-p0[0], pb[1]-p0[1], p0[0], p0[1]]; }
function pxPerCm(p){ return VW.s/dot(sub(p,CAM.pos),fw); }

// ---------- materials ----------
var WOOD = [[0,'#22120a'],[0.12,'#4f2a12'],[0.3,'#94521f'],[0.4,'#c8783a'],[0.45,'#f2c28a'],[0.5,'#c27434'],[0.66,'#8a4a1c'],[0.86,'#4a2610'],[1,'#1e0f06']];
var CHROME = [[0,'#50565e'],[0.16,'#e7ebef'],[0.3,'#8f979f'],[0.46,'#fbfcfd'],[0.62,'#7a828b'],[0.8,'#d0d5db'],[1,'#454a51']];
var STEEL = [[0,'#3e434a'],[0.2,'#cfd5dc'],[0.38,'#7d858e'],[0.5,'#f4f6f8'],[0.6,'#949ca5'],[0.82,'#c3c9cf'],[1,'#33373d']];
// ---------- looks: one per sound kit (the same drums, in the same places) ----------
function stops(cols, at){ return cols.map(function(col,i){ return [at ? at[i] : i/(cols.length-1), col]; }); }
var GOLD = {under:'#4a3512', disc:['#f6dc8e','#d7a948','#ebc66c','#c99a3e','#a97c2c','#7a581d'], shine:'255,246,214', dark:'70,45,10', light:'255,240,200', edge:'rgba(60,40,10,.75)', bell:['#fff0bd','#dcb055','#9c7428']};
var THEMES = {
  acoustic:{shell:WOOD, grain:1, gloss:'255,236,210', snare:STEEL, head:['#fbfaf6','#ebe6dc','#c9c2b4'], headRing:'rgba(110,98,80,.22)', hoop:CHROME, kickHoop:'#3a1f0e', kickHi:'rgba(255,210,160,.25)',
    cym:GOLD, bg:['#07080b','#101218','#0b0c10'], spot:'255,214,160', floor:'rug', rug:['#2b1b17','#1d1311','#120c0b']},
  rock:{shell:stops(['#040405','#17171b','#3d3d46','#9a9aa6','#2b2b32','#0f0f12','#030304'],[0,0.2,0.4,0.45,0.52,0.8,1]), art:'flames', double:true, gloss:'255,255,255', snare:stops(['#08090b','#3a3d44','#14161a','#a9b0ba','#22252b','#07080a'],[0,0.2,0.4,0.5,0.7,1]),
    head:['#55565e','#2a2b31','#101114'], headRing:'rgba(255,255,255,.14)', dark:1, hoop:CHROME, kickHoop:'#9c0f16', kickHi:'rgba(255,120,120,.45)', big:1.04,
    cym:{under:'#1d160d', disc:['#c9b68f','#84704d','#a3906a','#71603f','#4d3f29','#2a2215'], shine:'255,232,196', dark:'20,12,4', light:'255,228,180', edge:'rgba(12,8,2,.85)', bell:['#ddcca4','#8f7850','#463722']},
    bg:['#0c0303','#22070a','#080304'], spot:'255,36,30', floor:'stage', rug:['#2a0a0c','#140607','#090405'], stick:'#e9e4da'},
  eighties:{shell:stops(['#6d707c','#d9dbe4','#ffffff','#c4c7d4','#595c68'],[0,0.3,0.45,0.7,1]), shape:'hex', flat:0.6, noLugs:1, snare:stops(['#7a0d24','#e8274b','#ff8098','#c5163a','#520816'],[0,0.3,0.45,0.7,1]),
    head:['#30323d','#181a22','#0b0c11'], headRing:'rgba(255,255,255,.12)', dark:1, neon:1, hoop:CHROME, kickHoop:'#15161d', kickHi:'rgba(80,230,255,.7)',
    cym:{under:'#3a4154', disc:['#ffffff','#aeb9d0','#e4eaf8','#98a4bd','#77829b','#4c556b'], shine:'255,190,240', dark:'40,50,90', light:'255,255,255', edge:'rgba(30,36,60,.85)', bell:['#ffffff','#bfc8de','#68728a']},
    bg:['#12041f','#300a45','#0c0314'], spot:'255,60,200', floor:'grid', grid:'255,60,200', grid2:'60,220,255', hw:['#05060a','#2a2d38','rgba(120,230,255,.55)'], stick:'#f4f5fa'},
  e808:{shell:stops(['#08080a','#202127','#3a3c44','#1b1c21','#070708'],[0,0.3,0.45,0.7,1]), flat:0.42, noLugs:1, mesh:1, band:['#e8462b','#f5902c','#f6d23a','#f4f1e8'],
    head:['#7a7d86','#50535b','#2f3137'], headRing:'rgba(255,255,255,.18)', dark:1, hoop:stops(['#08080a','#4a4d55','#16171b','#6a6e78','#0a0a0c']), kickHoop:'#f5902c', kickHi:'rgba(255,230,170,.6)',
    cym:{under:'#050506', disc:['#45474f','#26272d','#2f3138','#1f2026','#17181c','#0e0f12'], shine:'255,190,120', dark:'0,0,0', light:'130,135,150', edge:'#f5902c', bell:['#5a5d66','#2c2e34','#111216'], rim:1},
    bg:['#0d0805','#1c1108','#090604'], spot:'255,140,40', floor:'grid', grid:'255,140,40', grid2:'255,140,40', hw:['#050506','#2c2e34','rgba(255,255,255,.35)'], stick:null},
  d909:{shell:stops(['#777b85','#cfd2d9','#f2f4f7','#b2b6c0','#62666f'],[0,0.3,0.45,0.7,1]), flat:0.42, noLugs:1, mesh:1, band:['#ff7a1a'],
    head:['#e3e6ec','#bfc3cc','#9298a3'], headRing:'rgba(40,44,60,.28)', hoop:stops(['#50545e','#e6e8ee','#8a8e98','#f4f5f8','#444851']), kickHoop:'#ff7a1a', kickHi:'rgba(255,240,220,.7)',
    cym:{under:'#0b0c10', disc:['#8b909c','#5a5f6b','#6b707d','#4a4f5a','#3a3e48','#262a32'], shine:'150,180,255', dark:'10,12,20', light:'200,210,240', edge:'#ff7a1a', bell:['#b9bfcc','#666c78','#2c303a'], rim:1},
    bg:['#04050e','#0d1030','#030409'], spot:'90,120,255', floor:'club', rug:['#141a3c','#0a0d22','#05060f'], hw:['#1a1c22','#9aa0ab','rgba(255,255,255,.75)']},
  lofi:{shell:stops(['#56462d','#bda877','#efe3bf','#a9915f','#3d3120'],[0,0.3,0.45,0.66,1]), art:'pearl', gloss:'255,246,220', snare:stops(['#4a3b28','#c9b183','#8a744f','#e8d7ad','#6b5737','#33281a'],[0,0.2,0.4,0.5,0.8,1]),
    head:['#f1e4c0','#d9c596','#b49b6c'], headRing:'rgba(90,60,30,.3)', hoop:stops(['#4d453a','#cfc6b0','#80765f','#e6dec9','#5e5646','#b8ae97','#3b342a']), kickHoop:'#6e4526', kickHi:'rgba(255,220,170,.3)',
    cym:{under:'#3a2d14', disc:['#cdb57c','#8d7a49','#a78f5d','#7b693e','#665432','#453921'], shine:'255,226,170', dark:'45,34,10', light:'230,214,160', edge:'rgba(40,30,8,.8)', bell:['#e2cd96','#a08a55','#5c4c28']},
    bg:['#130d07','#2a1c10','#100a06'], spot:'255,184,96', floor:'planks', hw:['#2c271f','#a29a86','rgba(255,248,228,.6)']},
  jazz:{shell:stops(['#03120c','#0c3a27','#1c6a48','#7fc9a0','#15543a','#0a2c1e','#020c08'],[0,0.2,0.4,0.45,0.52,0.8,1]), gloss:'225,255,235', snare:stops(['#4a3510','#c99a3e','#f3d98c','#a97c2c','#e0b860','#5b421a'],[0,0.2,0.4,0.5,0.8,1]),
    head:['#f7f4ea','#e6e0d0','#c2baa4'], headRing:'rgba(110,98,80,.28)', hoop:stops(['#4a3510','#e6c46c','#8d6b2a','#fbeab0','#7a581d','#d7a948','#3a290c']), kickHoop:'#0f3d29', kickHi:'rgba(240,210,130,.6)', big:0.95,
    cym:{under:'#2a1e0c', disc:['#d9b56a','#94713a','#b58f4e','#80602f','#614823','#3c2c14'], shine:'255,226,160', dark:'35,22,6', light:'255,226,170', edge:'rgba(28,18,4,.85)', bell:['#ecd08c','#a88444','#54401e']},
    bg:['#070817','#171a3a','#05060f'], spot:'255,186,104', floor:'rug', rug:['#3a1220','#260b16','#13060c'], hw:['#3a2c10','#c9a552','rgba(255,240,190,.75)'], brush:1}
};
var TH = THEMES.acoustic;
function rad(f){ // a hexagonal pad: the radius at angle f (corners left and right, flat toward the drummer)
  if(TH.shape!=='hex') return 1; var s=Math.PI/3, m=((f%s)+s)%s - s/2; return 1.08*Math.cos(Math.PI/6)/Math.cos(m); }
function dring(c, a, b, r, n){ var out=[]; if(TH.shape==='hex') n=60;
  for(var i=0;i<=n;i++){ var f=2*Math.PI*i/n, q=r*rad(f); out.push(proj(add(c, add(mul(a,q*Math.cos(f)), mul(b,q*Math.sin(f)))))); } return out; }
function lin(c, x0,y0,x1,y1, stops){ var g=c.createLinearGradient(x0,y0,x1,y1); stops.forEach(function(s){ g.addColorStop(s[0],s[1]); }); return g; }
function across(c, pts, axis, stops){ // gradient across a shape, perpendicular to its (screen) axis
  var nx=-axis[1], ny=axis[0], l=Math.hypot(nx,ny)||1; nx/=l; ny/=l;
  var mn=1e9, mx=-1e9, cx=0, cy=0; pts.forEach(function(p){ var s=p[0]*nx+p[1]*ny; if(s<mn) mn=s; if(s>mx) mx=s; cx+=p[0]; cy+=p[1]; });
  cx/=pts.length; cy/=pts.length; var s0=cx*nx+cy*ny;
  return lin(c, cx+nx*(mn-s0), cy+ny*(mn-s0), cx+nx*(mx-s0), cy+ny*(mx-s0), stops);
}
function tube(c, a, b, w, dark){ // a chrome tube between two projected points
  c.lineCap='round';
  var hw=TH.hw||['#2a2e34','#9aa3ad','rgba(255,255,255,.75)'];
  c.strokeStyle=dark||hw[0]; c.lineWidth=w+1.2; c.beginPath(); c.moveTo(a[0],a[1]); c.lineTo(b[0],b[1]); c.stroke();
  c.strokeStyle=hw[1]; c.lineWidth=w; c.stroke();
  c.strokeStyle=hw[2]; c.lineWidth=Math.max(0.6,w*0.32); c.beginPath(); c.moveTo(a[0]-w*0.18,a[1]); c.lineTo(b[0]-w*0.18,b[1]); c.stroke();
}
function tube3(c, A, B, cm){ var pa=proj(A), pb=proj(B); tube(c, pa, pb, Math.max(1.2, cm*pxPerCm(add(mul(add(A,B),0.5),[0,0,0])))); }

// ---------- canvases ----------
var cv, ctx, lane, lctx, W=0, H=0, LW=0, LH=0, SH=0, DPR=1, BG=null, SPR={}, ready=false;
function makeCanvas(w,h){ var c=document.createElement('canvas'); c.width=Math.max(1,Math.round(w*DPR)); c.height=Math.max(1,Math.round(h*DPR)); var x=c.getContext('2d'); x.setTransform(DPR,0,0,DPR,0,0); return {c:c, x:x}; }

function fit(){
  if(PHO){ // the whole kit in the photo (x 228-2414, y 56-1191), centered; the photo's edges fade into the background
    var k=Math.min(W/2250, H/1165), cx=1321, spare=H-k*PHOTO.h;
    if(k*PHOTO.w>W) cx=Math.min(cx, PHOTO.w-W/2/k);
    VW={s:k*PHOTO.f, ox:W/2+k*(PHOTO.cx-cx), oy:spare*(spare>0?0.62:0.5)+k*PHOTO.cy}; return; }
  // project with a unit scale, then scale and center the kit in the canvas (room at the top for the name)
  VW={s:1, ox:0, oy:0};
  var pts=[];
  IDS.forEach(function(id){ var o=KIT[id];
    pts=pts.concat(ring(o.c,o.a,o.b,o.r,16));
    if(o.depth) pts=pts.concat(ring(sub(o.c,mul(o.n,o.depth)),o.a,o.b,o.r,16));
    if(o.kind!=='kick') pts.push(proj([o.c[0],o.c[1],0]));
  });
  pts.push(proj(KICK_PEDAL.heel), proj(HH_PEDAL.heel));
  var x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; pts.forEach(function(p){ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); });
  var top=Math.min(40, H*0.14), bot=6, side=8;
  var s=Math.min((W-2*side)/(x1-x0), (H-top-bot)/(y1-y0));
  VW={s:s, ox:W/2-s*(x0+x1)/2, oy:top+(H-top-bot)/2-s*(y0+y1)/2};
}

// ---------- background: floor, rug, contact shadows and all the stands ----------
function drawFloor(c){
  function line(x0,y0,x1,y1){ var p=proj([x0,y0,0]), q=proj([x1,y1,0]); c.beginPath(); c.moveTo(p[0],p[1]); c.lineTo(q[0],q[1]); c.stroke(); }
  if(TH.floor==='grid'){ // a neon grid to the horizon
    [[5,0.16],[1.3,0.6]].forEach(function(w){ c.lineWidth=w[0];
      c.strokeStyle='rgba('+TH.grid+','+w[1]+')'; for(var y=-30;y<=270;y+=25) line(-260,y,270,y);
      c.strokeStyle='rgba('+TH.grid2+','+w[1]+')'; for(var x=-260;x<=270;x+=28) line(x,-30,x,270); });
    var h=proj([6,270,0]), g=c.createLinearGradient(0,0,0,h[1]+30); g.addColorStop(0,TH.bg[0]); g.addColorStop(1,'rgba('+TH.grid+',.14)'); c.fillStyle=g; c.fillRect(0,0,W,h[1]+2);
    return; }
  if(TH.floor==='planks'){ // warm wooden boards
    for(var x=-200;x<212;x+=20){ var pl=[[x,-30,0],[x+19.4,-30,0],[x+19.4,220,0],[x,220,0]].map(proj); poly(c,pl,true);
      c.fillStyle=['#3a2414','#432a17','#341f11','#48301b'][Math.abs((x/20|0)*7)%4]; c.fill();
      c.strokeStyle='rgba(0,0,0,.5)'; c.lineWidth=1; var j=((x*13)%90+90)%90; line(x,20+j,x+19.4,20+j); }
    var p=proj([6,30,0]), v=c.createRadialGradient(p[0],p[1],10,p[0],p[1],W*0.85); v.addColorStop(0,'rgba(255,190,110,.10)'); v.addColorStop(1,'rgba(0,0,0,.75)'); c.fillStyle=v; c.fillRect(0,0,W,H);
    return; }
  if(TH.floor==='stage' || TH.floor==='club'){ // a stage with colored beams from behind
    var cols = TH.floor==='stage' ? ['255,30,20','255,120,20','255,30,20'] : ['90,110,255','200,60,255','40,220,255'];
    cols.forEach(function(col,i){ var x=W*(0.14+0.36*i), top=-10, bx=x+(i-1)*W*0.22, g=c.createLinearGradient(x,top,bx,H*0.7);
      g.addColorStop(0,'rgba('+col+',.55)'); g.addColorStop(1,'rgba('+col+',0)'); c.fillStyle=g;
      c.beginPath(); c.moveTo(x-6,top); c.lineTo(x+6,top); c.lineTo(bx+W*0.14,H*0.75); c.lineTo(bx-W*0.14,H*0.75); c.fill(); });
  }
  var rp=[]; for(var i=0;i<=72;i++){ var f=i/72*2*Math.PI; rp.push(proj([6+112*Math.cos(f), 30+86*Math.sin(f), 0])); }
  poly(c, rp, true); var rc=proj([6,30,0]);
  var rg=c.createRadialGradient(rc[0],rc[1],5,rc[0],rc[1],W*0.6); rg.addColorStop(0,TH.rug[0]); rg.addColorStop(0.7,TH.rug[1]); rg.addColorStop(1,TH.rug[2]);
  c.fillStyle=rg; c.fill(); c.strokeStyle= TH.floor==='stage' ? 'rgba(255,50,40,.55)' : TH.floor==='club' ? 'rgba(120,150,255,.55)' : 'rgba(120,80,60,.25)'; c.lineWidth= TH.floor==='rug'?1:2; c.stroke();
}
function drawBG(){
  var b=makeCanvas(W,H), c=b.x;
  if(PHO){ c.fillStyle='#08090c'; c.fillRect(0,0,W,H); c.imageSmoothingQuality='high'; if(PHO.ok) photoAt(c, PHO.back, 0, 0, PHOTO.w, PHOTO.h, 0, 0); PCYM={}; BG=b.c; return; }
  var g=c.createLinearGradient(0,0,0,H); g.addColorStop(0,TH.bg[0]); g.addColorStop(0.35,TH.bg[1]); g.addColorStop(1,TH.bg[2]); c.fillStyle=g; c.fillRect(0,0,W,H);
  // a soft spotlight on the kit
  var cc=proj([6,40,0]); var sg=c.createRadialGradient(cc[0],cc[1]-H*0.15,10,cc[0],cc[1]-H*0.1,Math.max(W,H)*0.75);
  sg.addColorStop(0,'rgba('+TH.spot+','+(TH===THEMES.acoustic?'.10':'.22')+')'); sg.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=sg; c.fillRect(0,0,W,H);
  drawFloor(c);
  // contact shadows
  function shadow(x,y,rx,ry,a){ var sp=[]; for(var i=0;i<=36;i++){ var f=i/36*2*Math.PI; sp.push(proj([x+rx*Math.cos(f), y+ry*Math.sin(f), 0])); }
    var p=proj([x,y,0]), rr=Math.max(rx,ry)*pxPerCm([x,y,0]); var gg=c.createRadialGradient(p[0],p[1],0,p[0],p[1],rr); gg.addColorStop(0,'rgba(0,0,0,'+a+')'); gg.addColorStop(1,'rgba(0,0,0,0)');
    poly(c, sp, true); c.fillStyle=gg; c.fill(); }
  shadow(KIT.kick.c[0],60,34,30,0.75); if(KIT.kick2) shadow(KIT.kick2.c[0],60,34,30,0.7); shadow(KIT.snare.c[0],KIT.snare.c[1],28,28,0.55); shadow(46,12,28,26,0.65); shadow(-50,18,24,22,0.5); shadow(-40,68,26,22,0.4); shadow(KIT.ride.c[0],KIT.ride.c[1]+4,26,22,0.4); shadow(80,94,24,20,0.35);
  // stands: tripods and poles (the drums and cymbals are drawn over them)
  function tripod(x,y,top,spread){ var hub=[x,y,14]; [0,120,240].forEach(function(a){ var f=(a+30)*D2R; tube3(c,[x+spread*Math.cos(f), y+spread*Math.sin(f), 0], hub, 1.6); }); tube3(c,[x,y,0],[x,y,top],2.2); }
  tripod(-40,70,104,26); tripod(KIT.ride.c[0],KIT.ride.c[1]+6,KIT.ride.c[2]-8,28); tripod(80,96,106,26);
  tripod(-50,22,0.1,24); tube3(c,[-50,22,0],[-50,22,77],2.4);         // hi-hat stand up to the bottom cymbal
  var SX=KIT.snare.c[0], SY=KIT.snare.c[1]+2;
  tripod(SX,SY,0.1,20); tube3(c,[SX,SY,4],[SX,SY,40],2.2);          // snare stand
  [[-14,-4],[14,4],[-2,14]].forEach(function(q,i){ var o=KIT.snare, f=(i*120+60)*D2R; tube3(c,[SX,SY,40], add(sub(o.c,mul(o.n,o.depth+1)),[o.r*0.8*Math.cos(f),o.r*0.8*Math.sin(f),0]),1.4); });
  // floor tom legs
  [40,160,280].forEach(function(a){ var o=KIT.ft, f=a*D2R, top=add(sub(o.c,mul(o.n,o.depth*0.35)),[ (o.r+1.5)*Math.cos(f), (o.r+1.5)*Math.sin(f), 0]);
    tube3(c, [top[0]+5*Math.cos(f), top[1]+5*Math.sin(f), 0], top, 1.8); });
  // kick spurs
  [KIT.kick, KIT.kick2].forEach(function(k){ if(k) [-1,1].forEach(function(sg){ tube3(c,[k.c[0]+sg*36, k.c[1]+6, 0],[k.c[0]+sg*26, k.c[1]+12, 18],1.8); }); });
  // pedal bases
  pedalBase(c, KICK_PEDAL); if(KICK_PEDAL2) pedalBase(c, KICK_PEDAL2); pedalBase(c, HH_PEDAL);
  BG=b.c;
}
function pedalBase(c, P){
  var w=5, a=add(P.heel,[-w,0,-1.5]), b=add(P.heel,[w,0,-1.5]), d=[P.toe[0]-w,P.toe[1]+6,0.5], e=[P.toe[0]+w,P.toe[1]+6,0.5];
  poly(c,[proj(a),proj(b),proj(e),proj(d)],true); c.fillStyle='#16181c'; c.fill(); c.strokeStyle='#3b4048'; c.lineWidth=1; c.stroke();
}

// ---------- drums: drawn once into their own little images ----------
function drumSprite(id){
  var o=KIT[id], N=56, top=o.c, kind=o.kind==='kick';
  if(PHO){ // the drum is in the photo: only the outlines, for its glow (for the kick, also the drums that hide part of it)
    var hx=PHOTO_HEX[PHO.id] && photoPts(PHOTO_HEX[PHO.id][id]);
    SPR[id]={img:null, head:hx||ring(o.c,o.a,o.b,o.r-1.2,N), hoop:hx||ring(o.c,o.a,o.b,o.r,N), tr:discT(o.c,o.a,o.b,o.r),
      over: kind ? ['snare','t1','t2','ft'].map(function(q){ var d=KIT[q], hq=PHOTO_HEX[PHO.id]; if(hq) return hull(photoPts(hq[q]).concat(photoPts(hq[q],45))); return hull(ring(d.c,d.a,d.b,d.r+0.6,40).concat(ring(sub(d.c,mul(d.n,d.depth)),d.a,d.b,d.r+0.6,40))); }) : null};
    return; }
  if(TH.flat || TH.big){ var k=TH.big||1; o={kind:o.kind, c:o.c, a:o.a, b:o.b, n:o.n, r:o.r*k, depth:o.depth*(kind?0.8:(TH.flat||1)), lugs:o.lugs, metal:o.metal}; }
  var bot=sub(o.c,mul(o.n,o.depth));
  var T=dring(top,o.a,o.b,o.r+0.6,N), B=dring(bot,o.a,o.b,o.r+0.6,N), Hd=dring(top,o.a,o.b,o.r-0.4,N);
  var all=T.concat(B), x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; all.forEach(function(p){ x0=Math.min(x0,p[0]); y0=Math.min(y0,p[1]); x1=Math.max(x1,p[0]); y1=Math.max(y1,p[1]); });
  var pad=14; x0=Math.floor(x0-pad); y0=Math.floor(y0-pad); x1=Math.ceil(x1+pad); y1=Math.ceil(y1+pad);
  var sp=makeCanvas(x1-x0,y1-y0), c=sp.x; c.translate(-x0,-y0);
  var ppc=pxPerCm(top), pt=proj(top), pb=proj(bot), axis=[pt[0]-pb[0], pt[1]-pb[1]];
  var shell=hull(all), kick=o.kind==='kick';
  // shell
  poly(c, shell, true); c.fillStyle=across(c, shell, axis, o.metal?(TH.snare||TH.shell):TH.shell); c.fill();
  c.save(); poly(c, shell, true); c.clip();
  if(TH.grain && !o.metal){ // grain: faint lines along the shell
    for(var gI=0; gI<26; gI++){ var f=Math.PI*(gI/26)+Math.PI*0.02, out=add(mul(o.a,Math.cos(f+Math.PI)),mul(o.b,Math.sin(f+Math.PI)));
      var p1=proj(add(top,mul(out,o.r))), p2=proj(add(bot,mul(out,o.r)));
      c.strokeStyle='rgba(30,12,2,'+(0.08+0.12*((gI*37)%7)/7)+')'; c.lineWidth=0.7; c.beginPath(); c.moveTo(p1[0],p1[1]); c.lineTo(p2[0],p2[1]); c.stroke(); }
  }
  if(TH.art==='flames') flames(c, o, top, ppc);
  if(TH.art==='pearl') for(var q=0;q<90;q++){ var px=x0+((q*7919)%1000)/1000*(x1-x0), py=y0+((q*3571)%997)/997*(y1-y0);
    c.fillStyle=['rgba(255,255,255,.22)','rgba(120,90,50,.20)','rgba(200,230,215,.16)'][q%3]; c.beginPath(); c.ellipse(px,py,(2+q%5)*ppc*0.9,(1+q%3)*ppc*0.6,q,0,2*Math.PI); c.fill(); }
  if(TH.band) TH.band.forEach(function(col,i){ var at=TH.band.length>1 ? 0.3+0.17*i : 0.55, mr=dring(sub(top,mul(o.n,o.depth*at)),o.a,o.b,o.r+0.75,N);
    c.strokeStyle=col; c.lineWidth=Math.max(1.2,(TH.band.length>1?0.13:0.24)*o.depth*ppc); poly(c,mr,false); c.stroke(); });
  if(TH.gloss){ // lacquer gloss streak
    var gl=across(c, shell, axis, [[0,'rgba('+TH.gloss+',0)'],[0.36,'rgba('+TH.gloss+',0)'],[0.41,'rgba('+TH.gloss+',.3)'],[0.44,'rgba('+TH.gloss+',0)'],[1,'rgba('+TH.gloss+',0)']]);
    c.fillStyle=gl; c.fillRect(x0,y0,x1-x0,y1-y0);
  }
  if(o.metal && !TH.noLugs){ // a metal snare: a soft darker band around the middle
    var mb=dring(sub(top,mul(o.n,o.depth*0.5)),o.a,o.b,o.r+0.7,N); c.strokeStyle='rgba(20,24,30,.28)'; c.lineWidth=o.depth*0.25*ppc; poly(c,mb,false); c.stroke();
  }
  c.restore();
  var cam=CAM.pos;
  function visible(f, at){ var out=add(mul(o.a,Math.cos(f)),mul(o.b,Math.sin(f))), p=add(at,mul(out,o.r)); return dot(out, sub(cam,p))>0; }
  // bottom hoop: only the half facing us
  if(kick){ c.strokeStyle=TH.kickHoop; c.lineWidth=2.6*ppc; } else { c.strokeStyle=across(c,shell,axis,TH.hoop); c.lineWidth=1.1*ppc; }
  drawVisibleArc(c, o, bot, B, visible);
  // lugs and tension rods
  var nl=TH.noLugs ? 0 : (o.lugs||(kick?10:8));
  for(var L=0; L<nl; L++){ var f=(L+0.5)/nl*2*Math.PI; if(!visible(f,top)) continue;
    var out=add(mul(o.a,Math.cos(f)),mul(o.b,Math.sin(f)));
    if(kick){ // claws on the batter hoop
      var q1=proj(add(top,mul(out,o.r+1.8))), q2=proj(add(sub(top,mul(o.n,4)),mul(out,o.r+1.4)));
      tube(c,q1,q2,Math.max(1.4,1.1*ppc));
      var q3=proj(add(sub(bot,mul(o.n,-1)),mul(out,o.r+0.5))), q4=proj(add(sub(bot,mul(o.n,-5)),mul(out,o.r+1.3))); tube(c,q3,q4,Math.max(1.2,1*ppc));
      continue; }
    var l0=o.metal?0.12:0.28, l1=o.metal?0.88:0.6;
    var a1=proj(add(sub(top,mul(o.n,o.depth*l0)),mul(out,o.r+0.9))), a2=proj(add(sub(top,mul(o.n,o.depth*l1)),mul(out,o.r+0.9)));
    tube(c,a1,a2,Math.max(1.6,(o.metal?1.1:1.6)*ppc));
    var r1=proj(add(top,mul(out,o.r+0.9))), r2=proj(add(sub(top,mul(o.n,o.depth*l0)),mul(out,o.r+0.9))); tube(c,r1,r2,Math.max(0.9,0.5*ppc));
  }
  if(o.metal && !TH.noLugs){ // strainer on the side facing us
    var sf=-0.5*Math.PI+0.5, so=add(mul(o.a,Math.cos(sf)),mul(o.b,Math.sin(sf))), s1=proj(add(sub(top,mul(o.n,o.depth*0.3)),mul(so,o.r+1.6))), s2=proj(add(sub(top,mul(o.n,o.depth*0.7)),mul(so,o.r+1.6)));
    tube(c,s1,s2,Math.max(3,2.6*ppc),'#1c1f24');
  }
  if(kick){ // tom holder on top of the kick (with two kicks, one tom on each)
    var base=[KIT[id].c[0],KIT[id].c[1]+18,KIT[id].c[2]+KIT[id].r+1], mine = !KIT.kick2 ? ['t1','t2'] : id==='kick2' ? ['t1'] : ['t2'];
    tube3(c, sub(base,[0,0,2]), add(base,[0,0,14]), 2.6);
    mine.forEach(function(tid){ var tt=KIT[tid], att=add(sub(tt.c,mul(tt.n,tt.depth*0.55)), mul(tt.a, tid==='t1'?tt.r*0.7:-tt.r*0.7)); tube3(c, add(base,[0,0,14]), att, 1.8); });
  }
  // head: coated white, lit from the upper left
  var hc=proj(top), hr=o.r*ppc;
  poly(c, Hd, true);
  var hg=c.createRadialGradient(hc[0]-hr*0.35,hc[1]-hr*0.45,hr*0.05,hc[0],hc[1],hr*1.25);
  hg.addColorStop(0,TH.head[0]); hg.addColorStop(0.55,TH.head[1]); hg.addColorStop(1,TH.head[2]); c.fillStyle=hg; c.fill();
  if(TH.mesh){ c.save(); poly(c,Hd,true); c.clip(); var step=Math.max(3,1.6*ppc); c.strokeStyle=TH.dark?'rgba(255,255,255,.10)':'rgba(30,34,50,.14)'; c.lineWidth=0.7;
    for(var mx=x0-(y1-y0); mx<x1; mx+=step){ c.beginPath(); c.moveTo(mx,y0); c.lineTo(mx+(y1-y0),y1); c.stroke(); c.beginPath(); c.moveTo(mx+(y1-y0),y0); c.lineTo(mx,y1); c.stroke(); } c.restore(); }
  if(kick){ var pc=ring(add(top,mul(o.b,-4)),o.a,o.b,5,24); poly(c,pc,true); c.fillStyle='rgba(120,110,95,.25)'; c.fill(); }
  var col=dring(top,o.a,o.b,o.r-1.6,N); poly(c,col,true); c.strokeStyle=TH.headRing; c.lineWidth=Math.max(0.8,0.5*ppc); c.stroke();
  // top hoop
  poly(c, T, true);
  if(kick){ c.strokeStyle=TH.kickHoop; c.lineWidth=3.2*ppc; c.stroke(); c.strokeStyle=TH.kickHi; c.lineWidth=0.8*ppc; c.stroke(); }
  else { c.strokeStyle=across(c,shell,axis,TH.hoop); c.lineWidth=Math.max(1.6,1.35*ppc); c.stroke(); c.strokeStyle='rgba(255,255,255,.35)'; c.lineWidth=0.6; c.stroke(); }
  if(TH.neon){ c.save(); var ni=dring(top,o.a,o.b,o.r*0.86,N); poly(c,ni,true); c.shadowColor=ACC[id]; c.shadowBlur=8*DPR; c.strokeStyle=ACC[id]; c.lineWidth=Math.max(1.4,0.8*ppc); c.stroke(); c.stroke(); c.restore(); }
  SPR[id]={img:sp.c, x:x0, y:y0, w:x1-x0, h:y1-y0, head:Hd, hoop:T, tr:discT(top,o.a,o.b,o.r)};
}
// flames licking up the shells of the heavy rock kit, on the side that faces the camera
function flames(c, o, top, ppc){
  var n=Math.max(10, Math.round(o.r*0.75));
  for(var i=0;i<n;i++){ var f=Math.PI+Math.PI*(i+0.5)/n, f0=f-Math.PI/n*0.9, f1=f+Math.PI/n*0.9, h=o.depth*(0.45+0.5*((i*37)%5)/5);
    function at(ang, z){ return proj(add(sub(top,mul(o.n,z)), add(mul(o.a,(o.r+0.7)*Math.cos(ang)), mul(o.b,(o.r+0.7)*Math.sin(ang))))); }
    var a=at(f0,o.depth), b=at(f1,o.depth), tip=at(f+0.09, o.depth-h), m0=at(f0+0.02, o.depth-h*0.45), m1=at(f1-0.06, o.depth-h*0.55);
    var g=c.createLinearGradient((a[0]+b[0])/2,(a[1]+b[1])/2,tip[0],tip[1]); g.addColorStop(0,'#ffd23a'); g.addColorStop(0.35,'#ff6a12'); g.addColorStop(1,'#a8070c');
    c.fillStyle=g; c.beginPath(); c.moveTo(a[0],a[1]); c.quadraticCurveTo(m0[0],m0[1],tip[0],tip[1]); c.quadraticCurveTo(m1[0],m1[1],b[0],b[1]); c.fill(); }
}
function drawVisibleArc(c, o, at, pts, visible){
  var N=pts.length-1, start=-1, i;
  for(i=0;i<N;i++) if(!visible(i/N*2*Math.PI,at)){ start=i; break; }
  if(start<0){ poly(c,pts,true); c.stroke(); return; }
  var run=[]; for(var k=1;k<=N;k++){ var j=(start+k)%N; if(visible(j/N*2*Math.PI,at)) run.push(pts[j]); else if(run.length){ if(run.length>1){ poly(c,run,false); c.stroke(); } run=[]; } }
  if(run.length>1){ poly(c,run,false); c.stroke(); }
}

// ---------- cymbals (drawn every frame: they swing when hit) ----------
var CONIC = !!(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype.createConicGradient);
function cymBasis(n){ var a=unit(cross([0,1,0],n)); if(a[0]<0) a=mul(a,-1); var b=unit(cross(n,a)); if(b[1]<0) b=mul(b,-1); return [a,b]; }
function photoCym(c, id, cen, n, glow){ // a cymbal cut out of the photo, moved from its place at rest to where it swings now
  var o=KIT[id], p=PCYM[id], b0=cymBasis(o.n), q=PHOTO.cut[id];
  if(!p){ var e=ring(o.c,b0[0],b0[1],o.r,72), k=VW.s/PHOTO.f, x=Math.floor(VW.ox+k*(q[0]-PHOTO.cx))-1, y=Math.floor(VW.oy+k*(q[1]-PHOTO.cy))-1, w=Math.ceil(k*q[2])+3, h=Math.ceil(k*q[3])+3, s=makeCanvas(w,h);
    s.x.translate(-x,-y); s.x.imageSmoothingQuality='high'; poly(s.x,e,true); s.x.clip(); photoAt(s.x, PHO.cym, q[0], q[1], q[2], q[3], q[4], q[5]);
    p=PCYM[id]={img:s.c, x:x, y:y, w:w, h:h, inv:new DOMMatrix(discT(o.c,b0[0],b0[1],o.r)).inverse()}; }
  c.save();
  if(cen!==o.c || n!==o.n){ var b=cymBasis(n), M=new DOMMatrix(discT(cen,b[0],b[1],o.r)).multiply(p.inv); c.transform(M.a,M.b,M.c,M.d,M.e,M.f); }
  c.drawImage(p.img,p.x,p.y,p.w,p.h); c.restore();
  if(glow>0.02) cymGlow(c, cen, n, o.r, glow, ACC[id]);
}
function hatBelow(c, open){ // open, the lower cymbal is seen under the upper one: the same cut-out where it was, a little lower and in the shade
  var o=KIT.hh, b=cymBasis(o.n), low=add(o.c,[0,0,-1.6*open]); photoCym(c, 'hh', low, o.n, 0);
  // the shade of the upper one falls on it, and its edge catches the light: so the gap is read at a glance, on a phone too
  c.save(); poly(c, ring(low,b[0],b[1],o.r,48), true); c.save(); c.clip(); poly(c, ring(add(o.c,[0,0,4.5*open]),b[0],b[1],o.r*1.01,48), true); c.fillStyle='rgba(4,5,8,.62)'; c.fill(); c.restore();
  poly(c, ring(low,b[0],b[1],o.r*0.99,48), true); c.strokeStyle='rgba(255,226,160,'+(0.75*Math.min(1,open*1.6)).toFixed(3)+')'; c.lineWidth=1.3; c.stroke(); c.restore();
}
function drawHatSign(c, s){ // hatSign in app.js: a ring while it is open, a plus when the foot closes it
  if(!s) return; var o=KIT.hh, P=proj(o.c), b=cymBasis(o.n), rx=0, ry=0; ring(o.c,b[0],b[1],o.r,24).forEach(function(q){ rx=Math.max(rx,Math.abs(q[0]-P[0])); ry=Math.max(ry,Math.abs(q[1]-P[1])); });
  var x=Math.max(14,P[0]-0.66*rx), y=P[1]+0.80*ry+15;   // under its left side: above it the buttons are in the way on a small phone
  c.save(); c.globalAlpha=s.a; c.translate(x,y); c.scale(s.k,s.k); c.beginPath(); c.arc(0,0,s.open?11.5:10.5,0,2*Math.PI); c.fillStyle=s.open?'rgba(11,13,17,.72)':ACC.hh; c.fill();
  if(s.open){ c.beginPath(); c.arc(0,0,8,0,2*Math.PI); c.strokeStyle=ACC.hh; c.lineWidth=3; c.stroke(); }
  else { c.beginPath(); c.moveTo(-5.4,0); c.lineTo(5.4,0); c.moveTo(0,-5.4); c.lineTo(0,5.4); c.strokeStyle='#14161b'; c.lineWidth=2.8; c.lineCap='round'; c.stroke(); }
  c.restore();
}
function photoPart(c, id, m){ // a part of the pedal, cut along its outline and moved by m (a matrix in the photo's pixels)
  var q=PHOTO.cut[id], P=PHOTO[id];
  c.save(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]); c.beginPath(); for(var i=0;i<P.length;i+=2) c.lineTo(P[i],P[i+1]); c.closePath(); c.clip();
  c.drawImage(PHO.cym, q[4],q[5],q[2],q[3], q[0],q[1],q[2],q[3]); c.restore();
}
function photoPedal(c, press, glow){
  var k=VW.s/PHOTO.f, A=PHOTO.axle, b=1-0.15*press, x=1288;
  c.save(); c.translate(VW.ox-k*PHOTO.cx, VW.oy-k*PHOTO.cy); c.scale(k,k); c.imageSmoothingQuality='high';
  // pressed: the toe end goes down, so from above the board looks shorter
  photoPart(c, 'board', [1-0.03*press,0,0,b, x*0.03*press, PHOTO.hinge*(1-b)]);
  if(glow>0.02){ var Q=PHOTO.board, m=[1-0.03*press,0,0,b, x*0.03*press, PHOTO.hinge*(1-b)]; c.save(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]); c.beginPath(); for(var i=0;i<Q.length;i+=2) c.lineTo(Q[i],Q[i+1]); c.closePath();
    c.lineJoin='round'; c.shadowColor=ACC.kick; c.shadowBlur=16*glow; c.strokeStyle=hexA(ACC.kick,0.95*glow); c.lineWidth=9; c.stroke(); c.fillStyle=hexA(ACC.kick,0.26*glow); c.fill(); c.restore(); }
  // the beater leans 32 degrees back, straight at the camera, and swings upright, onto the head
  var th=(32-30*press)*D2R, up=160*(0.534*Math.cos(th)-0.845*Math.sin(th)), y=A[1]-up;
  if(up>4){ var g=c.createLinearGradient(A[0]-4,0,A[0]+4,0); g.addColorStop(0,'#3c4046'); g.addColorStop(0.4,'#f2f4f7'); g.addColorStop(1,'#4a4e55');
    c.strokeStyle='rgba(0,0,0,.45)'; c.lineWidth=11; c.beginPath(); c.moveTo(A[0],A[1]); c.lineTo(A[0],y); c.stroke();
    c.strokeStyle=g; c.lineWidth=7; c.beginPath(); c.moveTo(A[0],A[1]); c.lineTo(A[0]+0.01,y); c.stroke(); }
  photoPart(c, 'beater', [1,0,0,1,0,-up]);
  c.restore();
}
// The hi-hat's pedal in the photo (as HBOARD in app.js): the board is cut out of the picture and turns on its hinge, and the foot goes with it.
// heel: how far the heel is up, keeping time (null: the foot is on the second kick)
function photoHat(c, press, glow, heel){
  var k=VW.s/PHOTO.f, Q=PHOTO.hboard, m=hatBoardM(press, PHOTO.hhinge, PHOTO.htoe, 0.82, 1.13), i, X=Infinity, Y=Infinity, X1=0, Y1=0;
  function path(){ c.beginPath(); for(i=0;i<Q.length;i+=2) c.lineTo(Q[i],Q[i+1]); c.closePath(); }
  for(i=0;i<Q.length;i+=2){ X=Math.min(X,Q[i]); X1=Math.max(X1,Q[i]); Y=Math.min(Y,Q[i+1]); Y1=Math.max(Y1,Q[i+1]); }
  c.save(); c.translate(VW.ox-k*PHOTO.cx, VW.oy-k*PHOTO.cy); c.scale(k,k); c.imageSmoothingQuality='high'; c.lineJoin='round';
  path(); c.fillStyle=c.strokeStyle='#050506'; c.lineWidth=7; c.fill(); c.stroke();                     // the dark under it
  c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  c.save(); path(); c.clip(); c.drawImage(PHO.back, X,Y,X1-X,Y1-Y, X,Y,X1-X,Y1-Y);
  c.globalCompositeOperation='lighter'; c.globalAlpha*=0.85-0.45*press; c.drawImage(PHO.back, X,Y,X1-X,Y1-Y, X,Y,X1-X,Y1-Y); c.restore();   // the photo is dark there: more light on it, most when it comes up
  if(glow>0.02){ c.save(); path(); c.shadowColor=ACC.hh; c.shadowBlur=16*glow; c.strokeStyle=hexA(ACC.hh,0.95*glow); c.lineWidth=9; c.stroke(); c.fillStyle=hexA(ACC.hh,0.22*glow); c.fill(); c.restore(); }
  var at=null;
  if(heel!==null){ // the shoe: its toes stay on the board, and the heel comes up
    var a=Math.atan2(PHOTO.htoe[1]-PHOTO.hhinge[1], PHOTO.htoe[0]-PHOTO.hhinge[0]), L=58*(1-0.16*heel), cx=PHOTO.hfoot[0]+Math.cos(a)*(58-L), cy=PHOTO.hfoot[1]+Math.sin(a)*(58-L);
    c.save(); c.translate(cx,cy); c.rotate(a); c.beginPath(); c.ellipse(-5*heel,3,L+3,28,0,0,2*Math.PI); c.fillStyle='rgba(0,0,0,.5)'; c.fill();
    c.beginPath(); c.ellipse(0,0,L,25,0,0,2*Math.PI); var sg=c.createRadialGradient(L*0.2,-9,3,0,0,L); sg.addColorStop(0,'#474d59'); sg.addColorStop(1,'#101216'); c.fillStyle=sg; c.fill(); c.lineWidth=2.4; c.strokeStyle='rgba(175,185,200,.5)'; c.stroke();
    if(glow>0.02){ c.shadowColor=ACC.hh; c.shadowBlur=22*glow; c.strokeStyle=hexA(ACC.hh,glow); c.lineWidth=7; c.stroke(); c.fillStyle=hexA(ACC.hh,0.35*glow); c.fill(); } c.restore();
    at=[m[0]*cx+m[2]*cy+m[4], m[1]*cx+m[3]*cy+m[5]]; }
  c.restore();
  if(at) badge(c, [VW.ox+k*(at[0]-PHOTO.cx), VW.oy+k*(at[1]-PHOTO.cy)], 'LF', 6.3, true, null, glow);
}
function cymbal(c, cen, n, r, glow, accent){
  var ab=cymBasis(n), a=ab[0], b=ab[1];
  var ppc=pxPerCm(cen);
  // edge thickness / underside
  var K=TH.cym, rim=ring(sub(cen,mul(n,0.7)),a,b,r,48); poly(c,rim,true); c.fillStyle=K.under; c.fill();
  // the disc, slightly cone-shaped: the edge sits lower than the bell
  var edge=ring(sub(cen,mul(n,1.2)),a,b,r,48); poly(c,edge,true);
  var m=discT(cen,a,b,r);
  c.save(); c.clip(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  var g=c.createRadialGradient(-0.18,-0.25,0.02,0,0,1.05);
  [0,0.16,0.2,0.5,0.85,1].forEach(function(at,i){ g.addColorStop(at,K.disc[i]); });
  c.fillStyle=g; c.fillRect(-1.2,-1.2,2.4,2.4);
  if(CONIC){ var cg=c.createConicGradient(-0.6,0,0);
    [[0,0],[0.08,0.42],[0.17,0],[0.5,0],[0.58,0.32],[0.67,0],[1,0]].map(function(q){ return [q[0],'rgba('+K.shine+','+q[1]+')']; }).forEach(function(s){ cg.addColorStop(s[0],s[1]); });
    c.fillStyle=cg; c.fillRect(-1.2,-1.2,2.4,2.4); }
  // lathe grooves
  c.lineWidth=0.006; for(var q=0.24;q<1;q+=0.055){ c.beginPath(); c.arc(0,0,q,0,2*Math.PI); c.strokeStyle=(q*100|0)%2?'rgba('+K.dark+',.20)':'rgba('+K.light+',.14)'; c.stroke(); }
  c.restore();
  poly(c,edge,true); c.strokeStyle=K.edge; c.lineWidth=Math.max(0.7,(K.rim?1.3:0.35)*ppc); c.stroke();
  // bell
  var bm=discT(add(cen,mul(n,0.6)),a,b,r*0.2);
  c.save(); c.transform(bm[0],bm[1],bm[2],bm[3],bm[4],bm[5]); c.beginPath(); c.arc(0,0,1,0,2*Math.PI);
  var bg=c.createRadialGradient(-0.3,-0.35,0.05,0,0,1); bg.addColorStop(0,K.bell[0]); bg.addColorStop(0.6,K.bell[1]); bg.addColorStop(1,K.bell[2]); c.fillStyle=bg; c.fill(); c.restore();
  // felt and wing nut
  var nut=proj(add(cen,mul(n,2.4))), nb=proj(add(cen,mul(n,0.8))); tube(c,nb,nut,Math.max(1.2,0.9*ppc),'#111');
  c.fillStyle='#1b1b1d'; c.beginPath(); c.arc(nut[0],nut[1],Math.max(1.2,0.9*ppc),0,2*Math.PI); c.fill();
  if(glow>0.02) cymGlow(c, cen, n, r, glow, accent);
}
function cymGlow(c, cen, n, r, glow, accent){ // the flash of a hit, drawn over the cymbal
  var ab=cymBasis(n), edge=ring(sub(cen,mul(n,1.2)),ab[0],ab[1],r,40), m=discT(cen,ab[0],ab[1],r);
  c.save(); poly(c,edge,true); c.clip(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  var hg=c.createRadialGradient(0,0.25,0,0,0.1,1.1); hg.addColorStop(0,'rgba(255,250,230,'+(0.85*glow)+')'); hg.addColorStop(0.6,hexA(accent,0.35*glow)); hg.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=hg; c.fillRect(-1.2,-1.2,2.4,2.4); c.restore();
  glowRing(c, edge, accent, glow);
}
// a cymbal at rest looks the same every frame: keep it as a little image and only draw the flash over it
var CYM={};
function cymCached(c, key, cen, n, r, glow, accent){
  var s=CYM[key];
  if(!s){ var ab=cymBasis(n), pts=ring(cen,ab[0],ab[1],r+2,24).concat([proj(add(cen,mul(n,3.5))), proj(sub(cen,mul(n,3)))]), x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    pts.forEach(function(p){ x0=Math.min(x0,p[0]); y0=Math.min(y0,p[1]); x1=Math.max(x1,p[0]); y1=Math.max(y1,p[1]); });
    x0=Math.floor(x0-4); y0=Math.floor(y0-4); x1=Math.ceil(x1+4); y1=Math.ceil(y1+4);
    var sp=makeCanvas(x1-x0,y1-y0); sp.x.translate(-x0,-y0); cymbal(sp.x, cen, n, r, 0, accent);
    s=CYM[key]={img:sp.c, x:x0, y:y0, w:x1-x0, h:y1-y0}; }
  c.drawImage(s.img,s.x,s.y,s.w,s.h);
  if(glow>0.02) cymGlow(c, cen, n, r, glow, accent);
}
function glowRing(c, pts, col, g){
  poly(c,pts,true); c.lineJoin='round';
  c.strokeStyle=hexA(col,0.16*g); c.lineWidth=9; c.stroke();
  c.strokeStyle=hexA(col,0.3*g); c.lineWidth=5; c.stroke();
  c.strokeStyle=hexA(col,0.95*g); c.lineWidth=2; c.stroke();
}
function hexA(hex, a){ var n=parseInt(hex.slice(1),16); return 'rgba('+(n>>16&255)+','+(n>>8&255)+','+(n&255)+','+a.toFixed(3)+')'; }

// ---------- pedals and feet ----------
function shoe(c, P, press, label, glow, col){   // col: the colour it lights up in (the hi-hat's, or the kick's)
  col=col||ACC.hh;
  var heel=P.heel, toe=add(P.toe,[0,0,-6.5*press]), dir=unit(sub(toe,heel)), side=[1,0,0], up=unit(cross(side,dir));
  // footboard
  var fb=[add(heel,[-4,0,0]),add(heel,[4,0,0]),add(toe,[4,0,0]),add(toe,[-4,0,0])].map(proj);
  if(!PHO){ poly(c,fb,true); c.fillStyle=lin(c,fb[0][0],0,fb[1][0],0,CHROME); c.fill(); c.strokeStyle='#30343a'; c.lineWidth=0.8; c.stroke(); }
  if(glow>0.02){ var gp=[add(heel,[-7,-3,0]),add(heel,[7,-3,0]),add(toe,[7,4,0]),add(toe,[-7,4,0])].map(proj);   // the pedal lights up as the foot closes the hi-hat
    if(!PHO || col===ACC.hh){ c.save(); c.shadowColor=col; c.shadowBlur=14*glow; poly(c,gp,true); c.strokeStyle=hexA(col,0.9*glow); c.lineWidth=2.2; c.stroke(); c.fillStyle=hexA(col,0.16*glow); c.fill(); c.restore(); } }
  // shoe: a dark sole and upper resting on the board
  var mid=add(mul(add(heel,toe),0.5),mul(up,3.5)), m=discT(mid,side,dir,1);
  c.save(); c.transform(m[0]*5.2,m[1]*5.2,m[2]*15,m[3]*15,m[4],m[5]); c.beginPath(); c.arc(0,0,1,0,2*Math.PI);
  var sg=c.createRadialGradient(-0.3,-0.2,0.1,0,0,1); sg.addColorStop(0,'#3a3f49'); sg.addColorStop(1,'#0d0f13'); c.fillStyle=sg; c.fill();
  c.lineWidth=0.08; c.strokeStyle='rgba(160,170,185,.35)'; c.stroke(); c.restore();
  var lp=proj(add(mid,mul(up,4))); badge(c, lp, label, 7.5, true, null, glow, col);
}
function kickPedal(c, press, P){
  var ang=(1-press)*38*D2R, ax=[1,0,0], rest=sub(P.beat,P.pivot), ball=add(P.pivot, rot(rest, ax, -ang));
  // frame posts and the beater
  tube3(c, add(P.pivot,[-6,0,-10]), add(P.pivot,[-6,0,2]), 1.6); tube3(c, add(P.pivot,[6,0,-10]), add(P.pivot,[6,0,2]), 1.6);
  tube3(c, add(P.pivot,[-6,0,2]), add(P.pivot,[6,0,2]), 1.4);
  var pp=proj(P.pivot), pbp=proj(ball); tube(c,pp,pbp,Math.max(1.4,0.8*pxPerCm(ball)));
  var br=3*pxPerCm(ball); var bg=c.createRadialGradient(pbp[0]-br*0.3,pbp[1]-br*0.3,br*0.1,pbp[0],pbp[1],br);
  bg.addColorStop(0,'#f2efe8'); bg.addColorStop(1,'#9b968b'); c.fillStyle=bg; c.beginPath(); c.arc(pbp[0],pbp[1],br,0,2*Math.PI); c.fill();
}
function badge(c, p, txt, r, dark, fill, lit, col){   // lit: how much of the hi-hat's colour is on it (the left foot, pressing)
  c.beginPath(); c.arc(p[0],p[1],r,0,2*Math.PI); c.fillStyle=fill||(dark?'rgba(20,22,27,.88)':'rgba(255,255,255,.92)'); c.fill(); c.strokeStyle=dark?'rgba(255,255,255,.55)':'rgba(0,0,0,.45)'; c.lineWidth=1; c.stroke();
  if(lit>0.02){ c.fillStyle=hexA(col||ACC.hh,lit); c.fill(); if(lit>0.45) dark=false; }
  c.fillStyle=dark?'#f1f2f5':'#14161b'; c.font='700 '+(r*(txt.length>1?0.9:1.15)).toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(txt,p[0],p[1]+0.5);
}

// ---------- sticks ----------
function stick(c, k, pose){
  var P=pose.pos, h=pose.h, sh=SHOULDER[k];
  var dH=[sh[0]-P[0], sh[1]-P[1], 0], l=Math.hypot(dH[0],dH[1])||1; dH=[dH[0]/l, dH[1]/l, 0];
  // forearms angle inward, so the right stick's butt sits further right and the left one's further left
  var yw=(k==='R'?20:-20)*D2R, cy=Math.cos(yw), sy=Math.sin(yw); dH=[dH[0]*cy-dH[1]*sy, dH[0]*sy+dH[1]*cy, 0];
  var th0=13*D2R, Lt=27, Lb=13;
  var G=add(add(P, add(mul(dH,Lt*Math.cos(th0)), [0,0,Lt*Math.sin(th0)])), [dH[0]*2*h, dH[1]*2*h, 5*h]);
  var th=th0-h*66*D2R, sd=[-dH[0]*Math.cos(th), -dH[1]*Math.cos(th), -Math.sin(th)];
  var tip=add(G,mul(sd,Lt)), butt=add(G,mul(sd,-Lb));
  var pt=proj(tip), pb=proj(butt), pg=proj(G);
  var dx=pt[0]-pb[0], dy=pt[1]-pb[1], dist=Math.hypot(dx,dy)||1, ux=dx/dist, uy=dy/dist, n=[-uy,ux];
  var kt=pxPerCm(tip), kb=pxPerCm(butt), wb=Math.max(3,1.45*kb), wn=Math.max(1.6,0.85*kt);
  // shadow on the surface under the stick: light from above, fades toward the hand
  var zs=P[2]-0.6, st=proj([tip[0]+0.8,tip[1]+1.6,zs]), sb=proj([butt[0]+0.8,butt[1]+1.6,zs]);
  var sn=[-(st[1]-sb[1]), st[0]-sb[0]], sl=Math.hypot(sn[0],sn[1])||1; sn=[sn[0]/sl,sn[1]/sl];
  var shg=c.createLinearGradient(st[0],st[1],sb[0],sb[1]); shg.addColorStop(0,'rgba(0,0,0,'+(0.45*(1-0.7*Math.min(1,h)))+')'); shg.addColorStop(0.55,'rgba(0,0,0,0)');
  c.fillStyle=shg; c.beginPath(); c.moveTo(st[0]+sn[0]*wn*0.6,st[1]+sn[1]*wn*0.6); c.lineTo(sb[0]+sn[0]*wb*0.6,sb[1]+sn[1]*wb*0.6); c.lineTo(sb[0]-sn[0]*wb*0.6,sb[1]-sn[1]*wb*0.6); c.lineTo(st[0]-sn[0]*wn*0.6,st[1]-sn[1]*wn*0.6); c.fill();
  if(TH.brush){ // a brush: a rubber handle and a fan of steel wires, which opens when it meets the head
    var fan=(3.1+1.5*(1-Math.min(1,h*2.2)))*kt, wr=brushWires(pb, pt, n, wb*0.3, fan, 0.5), wp=new Path2D(wr);
    c.lineCap='round'; c.strokeStyle='rgba(12,14,20,.5)'; c.lineWidth=Math.max(1.3,0.34*kt); c.stroke(wp);
    c.strokeStyle='#eef2f7'; c.lineWidth=Math.max(0.6,0.15*kt); c.stroke(wp);
    var hd=new Path2D(stickPoly(pb, pt, n, wb*1.05, wb*0.9, 0, 0.54)); c.fillStyle='#22252c'; c.strokeStyle='#07080a'; c.lineWidth=0.8; c.fill(hd); c.stroke(hd);
    var sd2=(n[0]*-0.6+n[1]*-0.8)>0?1:-1; c.fillStyle='rgba(190,200,215,.6)'; c.fill(new Path2D(stickPoly(pb, pt, n, wb, wb*0.86, 0.03, 0.5, sd2>0?0.35:-0.8, sd2>0?0.8:-0.35)));
    c.fillStyle='#d7a948'; c.fill(new Path2D(stickPoly(pb, pt, n, wb*1.1, wb*0.95, 0.5, 0.55)));
  } else if(STICK_PIC.ok){ // a real stick, from a photo (STICK_PIC in app.js); a little thicker than life, so that a phone shows the wood
    var wm=woodAt(pt, pb, n, Math.max(4,1.75*kb)); c.save(); c.transform(wm[0],wm[1],wm[2],wm[3],wm[4],wm[5]); c.imageSmoothingQuality='high'; c.drawImage(STICK_PIC.img,0,0,1200,48); c.restore();
  } else {
  // the hickory stick (same outline as in the top view)
  c.fillStyle=TH.stick||'#dcb27a'; c.strokeStyle=TH.stick?'#3a3d46':'#5a3a1c'; c.lineWidth=0.8; c.lineJoin='round';   // light hickory, so it stands out against the wood shells
  var path=new Path2D(stickPoly(pb, pt, n, wb, wn, 0, 1)); c.fill(path); c.stroke(path);
  c.fillStyle=TH.stick?'rgba(70,74,90,.55)':'rgba(138,90,46,.55)'; c.fill(new Path2D(stickPoly(pb, pt, n, wb*0.98, wn, 0, 0.3)));
  var side=(n[0]*-0.6+n[1]*-0.8)>0?1:-1;
  c.fillStyle=TH.stick?'rgba(255,255,255,.85)':'rgba(247,224,180,.85)'; c.fill(new Path2D(stickPoly(pb, pt, n, wb, wn, 0.03, 0.93, side>0?0.2:-0.8, side>0?0.8:-0.2)));
  var bR=Math.max(1.8,0.75*kt);
  var bgd=c.createRadialGradient(pt[0]-bR*0.3,pt[1]-bR*0.3,bR*0.1,pt[0],pt[1],bR); bgd.addColorStop(0,'#fff8e8'); bgd.addColorStop(0.55,'#e9cf9f'); bgd.addColorStop(1,'#a77a45');
  c.save(); c.translate(pt[0],pt[1]); c.rotate(Math.atan2(uy,ux)); c.beginPath(); c.ellipse(0,0,bR*1.15,bR,0,0,2*Math.PI); c.fillStyle=bgd; c.fill(); c.strokeStyle='#7a5228'; c.lineWidth=0.5; c.stroke(); c.restore();
  }
  // a small burst where the stick lands
  var a=pose.age; if(a>=0 && a<0.14 && pose.d>=0){ var u=a/0.14, hp=proj(P), rr=(6+10*u)*(0.5+0.5*(pose.vel||0.7));
    var sg=c.createRadialGradient(hp[0],hp[1],0,hp[0],hp[1],rr); sg.addColorStop(0,'rgba(255,255,255,'+(0.9*(1-u))+')'); sg.addColorStop(1,'rgba(255,230,170,0)');
    c.fillStyle=sg; c.beginPath(); c.arc(hp[0],hp[1],rr,0,2*Math.PI); c.fill(); }
  return {grip:[pg[0]*0.65+pb[0]*0.35, pg[1]*0.65+pb[1]*0.35]};
}

// ---------- layout ----------
var ORDER3=null;
function layout(){
  if(!cv) return;
  var r=cv.getBoundingClientRect(); W=r.width; H=r.height;
  if(W<20||H<20){ ready=false; return; }
  DPR=Math.min(2, window.devicePixelRatio||1);
  cv.width=Math.round(W*DPR); cv.height=Math.round(H*DPR); ctx.setTransform(DPR,0,0,DPR,0,0);
  fit(); drawBG(); SPR={}; CYM={};
  ['kick','kick2','snare','t1','t2','ft'].forEach(function(id){ if(KIT[id]) drumSprite(id); });
  // paint far to near (by the camera depth of each object's center)
  ORDER3=IDS.concat(KICK_PEDAL2 ? ['kpedal','kpedal2'] : ['kpedal']).map(function(id){ var p = id==='kpedal' ? KICK_PEDAL.pivot : id==='kpedal2' ? KICK_PEDAL2.pivot : KIT[id].c; return {id:id, z:dot(sub(p,CAM.pos),fw)}; })
    .sort(function(a,b){ return b.z-a.z; }).map(function(o){ return o.id; });
  HIT=null; ready=true;
}
function layoutLane(){
  if(!lane) return; var r=lane.getBoundingClientRect(); LW=r.width; LH=r.height; if(LW<10||LH<10) return;
  SH=0; try{ SH=parseFloat(getComputedStyle(lane).getPropertyValue('--stickH'))||0; }catch(e){}   // the strip of R/L letters
  lane.width=Math.round(LW*DPR); lane.height=Math.round(LH*DPR); lctx.setTransform(DPR,0,0,DPR,0,0);
}

// ---------- per-frame drawing ----------
function lastHit(id, v){
  var two=!!(KICK_PEDAL2||PK2) && (id==='kick'||id==='kick2'), g=GEOM[two?'kick':id];
  var arr = two ? (id==='kick' ? feet().R : feet().L) : (S.byEl[id]||[]), i=adv('e'+id,arr,v), last=i>0?arr[i-1]:null, age=last?v-last.t:99;
  var tapAge=g&&g.tapT&&!(two && TAP_KICK!==id) ? performance.now()/1000-g.tapT : 99;
  if(tapAge<age || !(age>=0)){ age=tapAge; last=tapAge<99?{v:g.tapV, a:g.tapA}:null; }
  return {age:age, v:last?(last.v||0.8):0, a:last?last.a:null};
}
function drumFlash(c, id, lh){
  var s=SPR[id], dur=0.45; if(!s || !(lh.age>=0) || lh.age>dur) return;
  if(s.over){ c.save(); s.over.forEach(function(P){ poly(c,P,true); c.rect(0,0,W,H); c.clip('evenodd'); }); }
  var a=lh.age/dur, vel=lh.v, m=s.tr, col=ACC[id==='kick2'?'kick':id];
  if(id==='snare' && (lh.a==='rim' || lh.a==='side')){ zoneFlash(c, 'snare', lh, m, s); return; }
  c.save(); poly(c,s.head,true); c.clip(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  var al=Math.min(1,0.75*vel*Math.exp(-lh.age/0.09)+0.0);
  var g=c.createRadialGradient(0,0,0,0,0,1); g.addColorStop(0,'rgba(255,255,255,'+al+')'); g.addColorStop(0.5,hexA(col,0.55*al)); g.addColorStop(1,hexA(col,0.15*al)); c.fillStyle=g; c.fillRect(-1.2,-1.2,2.4,2.4);
  c.beginPath(); c.arc(0,0,0.2+0.85*a,0,2*Math.PI); c.lineWidth=0.05*(1-a); c.strokeStyle=hexA(col,0.9*(1-a)*Math.min(1,vel+0.2)); c.stroke();
  c.restore();
  var gl=Math.max(0,1-lh.age/0.3)*Math.min(1,vel+0.25);
  if(gl>0.02) glowRing(c, s.hoop, col, gl);
  if(s.over) c.restore();
}
function k2Flash(c, lh){ // the second bass drum of a photo: what is seen of it lights up
  if(!(lh.age>=0) || lh.age>0.4) return; var P=photoPts(PK2), g=Math.exp(-lh.age/0.1)*Math.min(1,lh.v+0.3);
  c.save(); poly(c,P,true); c.globalCompositeOperation='lighter'; c.fillStyle=hexA(ACC.kick,0.5*g); c.fill(); c.globalCompositeOperation='source-over'; c.clip(); P.push(P[0]); glowRing(c,P,ACC.kick,Math.max(0,1-lh.age/0.3)); c.restore();
}
function swing(id, lh, strength){ // cymbal swing after a hit: the edge nearest the drummer dips, then it rocks
  var o=KIT[id]; if(!(lh.age>=0) || lh.age>3) return null;
  var amp=strength*lh.v*Math.exp(-lh.age*2.6), ang=amp*Math.cos(lh.age*2*Math.PI*1.9);
  if(amp<0.12) return null;
  var n2=rot(o.n,[1,0,0],ang*D2R);
  return rot(n2,[0,1,0],0.35*amp*Math.sin(lh.age*2*Math.PI*1.7)*D2R);
}
// iPhone: while something covers the app (the Music library, another app), iOS may throw away the pictures
// kept for drawing (floor, drums, cymbals). Look at one pixel of the floor now and then, and when coming back,
// and draw them all again if it is gone.
// (iOS only: elsewhere reading pixels back can slow a canvas down, and nothing is thrown away)
var lastCheck=0, IOS=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
function cachesLost(){
  try{ return !!BG && BG.getContext('2d').getImageData(1,1,1,1).data[3]===0; }catch(e){ return false; }
}
function recheck(){ lastCheck=0; }
document.addEventListener('visibilitychange', function(){ if(!document.hidden) recheck(); });
window.addEventListener('focus', recheck); window.addEventListener('pageshow', recheck);
function render(v){
  if(!ready) layout(); if(!ready) return;
  var nowMs=performance.now();
  if(IOS && nowMs-lastCheck>2000){ lastCheck=nowMs; if(cachesLost()){ console.warn('kit pictures lost: drawing them again'); layout(); if(!ready) return; } }
  var c=ctx; c.setTransform(DPR,0,0,DPR,0,0); c.drawImage(BG,0,0,W,H);
  if(PHO && !PHO.ok){ renderLane(v); return; }   // the photo is still loading
  var hatRing=Math.max(1-hatClosed(v), hatTapOpen()), hatOpen=Math.max(hatRing, footLift(v), tapLift()), two=!!(KICK_PEDAL2||PK2), kp=two ? footPress('footR',feet().R,v) : kickPress(v);
  var onKick=leftOnKick(v), kp2=two ? footPress('footL2',feet().L,v) : 0;
  var tapAgo=performance.now()/1000-tapKickAt;   // a tap on the kick moves its pedal too
  if(tapAgo<0.16){ if(two && TAP_KICK==='kick2') kp2=Math.max(kp2,1-tapAgo/0.16); else kp=Math.max(kp,1-tapAgo/0.16); }
  var kg=kickGlow(v, two?feet().R:S.kicks, two?'kg3R':'kg3', two && TAP_KICK==='kick2' ? 99 : tapAgo);
  var lhs={}; IDS.forEach(function(id){ lhs[id]=lastHit(id,v); });
  var footAge=hatFootAge(v); if(footAge<lhs.hh.age) lhs.hh={age:footAge, v:0.45, a:null};   // the foot closed the hi-hat: a soft "chick"
  ORDER3.forEach(function(id){
    if(id==='kpedal'){ if(PHO) photoPedal(c,kp,kg); else kickPedal(c,kp,KICK_PEDAL); return; }
    if(id==='kpedal2'){ kickPedal(c,kp2,KICK_PEDAL2); return; }
    var o=KIT[id], lh=lhs[id];
    if(SPR[id]){ var s=SPR[id]; if(s.img) c.drawImage(s.img,s.x,s.y,s.w,s.h); if(PK2 && id==='kick') k2Flash(c,lastHit('kick2',v)); drumFlash(c,id,lh); if(id==='snare') zones(c,'snare',s.tr,lh); return; }
    var glow = lh.age>=0 && lh.age<0.7 ? Math.max(0,1-lh.age/0.7)*Math.min(1,lh.v+0.2) : 0;
    if(PHO){ // cymbals from the photo
      var sp = id==='hh' ? (hatOpen>0.05 ? swing('hh',lh,3*hatOpen) : null) : swing(id,lh,id==='ride'?2.2:6);
      if(id==='hh' && hatOpen>=0.01) hatBelow(c, hatOpen);
      photoCym(c, id, id==='hh' && hatOpen>=0.01 ? add(o.c,[0,0,9*hatOpen]) : o.c, sp||o.n, id==='ride'?0:glow);
      if(id==='ride'){ var rp=cymBasis(sp||o.n); zones(c, 'ride', discT(o.c, rp[0], rp[1], o.r), lh, glow); }
      return; }
    if(id==='hh'){ // closed, the two cymbals are clamped together; open, the top one rings and rocks
      var bot=[o.c[0],o.c[1],o.c[2]-1.4], top=add(o.c,[0,0,0.2+9*hatOpen]);   // the gap is a little wider than real, so it reads on a phone
      cymCached(c, 'hhBot', bot, o.n, o.r, 0, ACC.hh);
      var pr=proj(add(bot,[0,0,0.6])), pt2=proj(add(top,[0,0,3])); tube(c,pr,pt2,Math.max(1,0.6*pxPerCm(top)));
      var sw = hatOpen>0.05 ? swing('hh',lh,3*hatOpen) : null;
      if(hatOpen<0.01 && !sw) cymCached(c, 'hhTop', top, o.n, o.r, glow, ACC.hh);
      else cymbal(c, top, sw||o.n, o.r, glow, ACC.hh);
      return;
    }
    var swn=swing(id,lh,id==='ride'?2.2:6);
    if(id==='ride'){ // the ride shows where it was struck: its own glow per zone instead of the whole-cymbal flash
      if(swn) cymbal(c, o.c, swn, o.r, 0, ACC[id]); else cymCached(c, id, o.c, o.n, o.r, 0, ACC[id]);
      var rb=cymBasis(swn||o.n); zones(c, 'ride', discT(o.c, rb[0], rb[1], o.r), lh, glow); return; }
    if(swn) cymbal(c, o.c, swn, o.r, glow, ACC[id]); else cymCached(c, id, o.c, o.n, o.r, glow, ACC[id]);
  });
  // feet on the pedals: right on the kick, left on the hi-hat (down = closed)
  shoe(c, KICK_PEDAL, kp, 'RF', kg, ACC.kick);
  var lit=footGlow(v, onKick ? 0 : 1-hatOpen);
  if(PHO) photoHat(c, 1-hatOpen, lit, onKick ? null : heelUp(v)*(1-hatOpen));
  if(onKick) shoe(c, KICK_PEDAL2, kp2, 'LF', kickGlow(v, feet().L, 'kg3L', TAP_KICK==='kick2'?tapAgo:99), ACC.kick); else if(!PHO) shoe(c, HH_PEDAL, 1-hatOpen, 'LF', lit);
  var up=['L','R'].map(function(k){ var p=handNow(k,v,POSE3); if(!p) return null; c.globalAlpha=p.alpha; var g=stick(c,k,p); c.globalAlpha=1; return p.free ? null : [g.grip,k,p.alpha]; });
  up.forEach(function(b){ if(b){ c.globalAlpha=b[2]; badge(c,b[0],b[1],7.5,false,HAND_COL[b[1]]); c.globalAlpha=1; } });
  drawHatSign(c, hatSign(v,hatRing));
  renderLane(v);
}

// ---------- zones on the snare and the ride ----------
// Each zone is labelled, and lights up when it is struck (a hit in the song, or a tap). In the disc's own
// coordinates: x across, y away from the drummer (negative = the side nearest the drummer), 1 = the edge.
var ZONES = {
  snare:[{k:'center', at:[0,0.06]}, {k:'edge', at:[0,0.76], pho:[0,-0.73]}, {k:'rim', at:[0.8,-0.6], out:1}, {k:'side', at:[0,-1.2], out:1}],
  ride: [{k:'bow', at:[-0.56,0.05]}, {k:'edge', at:[0.42,-0.86]}]
};
var ZFONT=null;   // (pho in ZONES: the word's place in the photo, clear of the logo on the head)
function zoneKey(id, a){ if(id==='snare') return a==='rim'||a==='side'||a==='edge' ? a : 'center'; return a==='edge' ? 'edge' : 'bow'; }
function tx(m, x, y){ return [m[0]*x+m[2]*y+m[4], m[1]*x+m[3]*y+m[5]]; }
function zoneFlash(c, id, lh, m, s){ // rimshot and cross-stick on the snare: the rim lights up, the head only a little
  var age=lh.age, g=Math.max(0,1-age/0.4)*Math.min(1,lh.v+0.3), col=ACC.snare;
  c.save(); poly(c,s.head,true); c.clip(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  var hg=c.createRadialGradient(0,0,0,0,0,1); hg.addColorStop(0,'rgba(255,255,255,'+(0.25*g)+')'); hg.addColorStop(1,hexA(col,0.1*g)); c.fillStyle=hg; c.fillRect(-1.2,-1.2,2.4,2.4);
  c.restore();
  if(lh.a==='rim') glowRing(c, s.hoop, '#ffd36b', g*1.2);
  else { c.save(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]); c.beginPath(); c.arc(0,0,1.0,1.25*Math.PI,1.75*Math.PI);
    c.lineCap='round'; c.strokeStyle=hexA('#ffd36b',0.35*g); c.lineWidth=0.16; c.stroke(); c.strokeStyle=hexA('#ffd36b',0.95*g); c.lineWidth=0.06; c.stroke(); c.restore(); }
}
function zones(c, id, m, lh, glow){
  var hot = lh.age>=0 && lh.age<0.8 ? Math.max(0,1-lh.age/0.8)*Math.min(1,lh.v+0.3) : 0, zk = hot>0 ? zoneKey(id, lh.a) : null, acc=ACC[id];
  c.save(); c.transform(m[0],m[1],m[2],m[3],m[4],m[5]);
  if(id==='ride' && hot>0.02){ // the struck zone glows
    var h=hot*(glow!==undefined?1:1), g;
    if(zk==='edge'){ c.beginPath(); c.arc(0,0,0.92,0,2*Math.PI); c.arc(0,0,1.0,0,2*Math.PI,true);
      c.fillStyle=hexA(acc,0.55*h); c.fill('evenodd'); }
    else { g=c.createRadialGradient(0,0,0,0,0,0.82); g.addColorStop(0,'rgba(255,250,230,'+(0.45*h)+')'); g.addColorStop(0.45,'rgba(255,250,230,'+(0.55*h)+')'); g.addColorStop(1,hexA(acc,0.12*h));
      c.fillStyle=g; c.beginPath(); c.arc(0,0,0.8,0,2*Math.PI); c.fill(); }
  }
  // zone borders: dashed lines in the disc's plane
  var ppx=Math.hypot(m[0],m[1]); c.lineWidth=1.1/ppx; c.setLineDash([4/ppx,4/ppx]);
  c.strokeStyle = id==='snare' ? (TH.dark?'rgba(225,230,240,.35)':'rgba(70,78,92,.45)') : 'rgba('+TH.cym.dark+',.55)';
  (id==='snare' ? [0.55] : [0.8]).forEach(function(r){ c.beginPath(); c.arc(0,0,r,0,2*Math.PI); c.stroke(); });
  c.setLineDash([]);
  if(id==='snare'){ // the part of the rim nearest the drummer is the cross-stick
    c.beginPath(); c.arc(0,0,1.0,1.25*Math.PI,1.75*Math.PI); c.lineCap='round'; c.lineWidth=2.6/ppx; c.strokeStyle='rgba(245,165,36,.55)'; c.stroke(); }
  c.restore();
  // labels, upright on the screen
  if(!ZFONT){ try{ ZFONT=getComputedStyle(document.body).fontFamily; }catch(e){ ZFONT='sans-serif'; } }
  c.save(); c.textAlign='center'; c.textBaseline='middle';
  ZONES[id].forEach(function(z){
    var q = PHO && z.pho || z.at, p=tx(m, q[0], q[1]), on = zk===z.k, txt=zoneWord(id, z.k);
    c.font=(on?'700 ':'600 ')+(on?12:10.5)+'px '+ZFONT;
    if(z.out || id==='ride'){ // on the dark floor or on the gold: a small dark pill under the word
      var w=c.measureText(txt).width+8; c.fillStyle= on ? 'rgba(12,14,19,.85)' : 'rgba(12,14,19,.5)';
      c.beginPath(); if(c.roundRect) c.roundRect(p[0]-w/2,p[1]-8,w,16,8); else c.rect(p[0]-w/2,p[1]-8,w,16); c.fill();
      c.fillStyle= on ? '#ffd36b' : 'rgba(235,238,245,.82)';
    } else c.fillStyle= TH.dark ? (on ? '#8cc8ff' : 'rgba(235,238,245,.78)') : (on ? '#1d6fd1' : 'rgba(70,78,92,.7)');
    c.fillText(txt, p[0], p[1]+0.5);
  });
  c.restore();
}

// ---------- the lane of coming hits ----------
// The lane's rows: one per instrument the song uses, like a drum tab (a song with hi-hat, snare and kick gets three
// tall rows). When they don't fit, the toms share a row, and then the crash and the ride. Without a song: the full set.
var LANE_ALL=[{k:'crash',ds:[8,9],c:'c1'},{k:'ride',ds:[7],c:'ride'},{k:'hh',ds:[2,3],c:'hh'},{k:'t1',ds:[4],c:'t1'},{k:'t2',ds:[5],c:'t2'},{k:'ft',ds:[6],c:'ft'},{k:'snare',ds:[1],c:'snare'},{k:'kick',ds:[0],c:'kick'}];
var LANE_FULL=[{k:'cym',ds:[7,8,9],c:'ride'},{k:'hh',ds:[2,3],c:'hh'},{k:'toms',ds:[4,5,6],c:'t1'},{k:'snare',ds:[1],c:'snare'},{k:'kick',ds:[0],c:'kick'}];
var ROWS=LANE_FULL, ROW_OF=[4,3,1,1,2,2,2,0,0,0], TOM_OFF={4:-0.28,5:0,6:0.28}, USED=null, rowsKey='';
function laneRows(maxRows){
  var key=(USED?USED.join(''):'-')+'|'+maxRows; if(key===rowsKey) return; rowsKey=key;
  var rows=LANE_FULL;
  if(USED){
    rows=LANE_ALL.filter(function(r){ return r.ds.some(function(d){ return USED[d]; }); });
    var merge=function(keys, into){ var at=-1, n=0; rows=rows.filter(function(r,i){ if(keys.indexOf(r.k)<0) return true; n++; if(at<0) at=i; return false; });
      if(n) rows.splice(at, 0, into); };
    var toms=rows.filter(function(r){ return r.k==='t1'||r.k==='t2'||r.k==='ft'; }).length;
    if(rows.length>maxRows && toms>=2) merge(['t1','t2','ft'], LANE_FULL[2]);
    if(rows.length>maxRows) merge(['crash','ride'], LANE_FULL[0]);
    if(rows.length>maxRows) merge(['t1','t2','ft'], LANE_FULL[2]);
  }
  ROWS=rows; ROW_OF=[]; for(var d=0;d<10;d++){ ROW_OF[d]=0; rows.forEach(function(r,i){ if(r.ds.indexOf(d)>=0) ROW_OF[d]=i; }); }
  var shared=rows.some(function(r){ return r.k==='toms'; }); TOM_OFF = shared ? {4:-0.28,5:0,6:0.28} : {};
}
function prepUsed(){
  var hits=S.hits||[]; USED=null;
  if(S.mode==='buffer' && hits.length){ USED=[0,0,0,0,0,0,0,0,0,0]; hits.forEach(function(h){ USED[h.d]=1; }); }
  rowsKey='';
}
var NOTE_COL=[ACC.kick,ACC.snare,ACC.hh,ACC.hh,ACC.t1,ACC.t2,ACC.ft,ACC.ride,ACC.c1,ACC.c2];
var DOWN=0, PERIOD=0.5;
function prep(){ prepBars(); prepUsed(); if(window.NOTA){ NOTA.prep(S.beats, scoreHits(S.hits), DOWN, PERIOD, leftOut(S.hits)); showScore(); } }
function prepBars(){
  // the beat period, and which beat starts the bar: kicks on 1 (and 3), snare on 2 and 4, crashes on 1
  var B=S.beats||[], hits=S.hits||[];
  if(B.length>2){ var d=[]; for(var i=1;i<B.length;i++) d.push(B[i]-B[i-1]); d.sort(function(a,b){return a-b;}); PERIOD=d[d.length>>1]; }
  else PERIOD = S.bpm>0 ? 60/S.bpm : 0.5;
  DOWN=0; if(B.length<8) return; if(S.down>=0){ DOWN=S.down; return; }   // found with the beats (trackBars)
  var sc=[0,0,0,0], j=0;
  for(var k=0;k<B.length;k++){ var t=B[k];
    while(j<hits.length && hits[j].t<t-0.06) j++;
    for(var q=j;q<hits.length && hits[q].t<=t+0.06;q++){ var h=hits[q], w=h.v||0.7;
      for(var ph=0;ph<4;ph++){ var pos=((k-ph)%4+4)%4;
        if(h.d===0) sc[ph]+= pos===0?1.2*w : pos===2?0.4*w : -0.2*w;
        else if(h.d===1) sc[ph]+= (pos===1||pos===3)?1*w : -0.5*w;
        else if(h.d===8||h.d===9) sc[ph]+= pos===0?1.5*w : -0.3*w; } } }
  var best=0; for(var p=1;p<4;p++) if(sc[p]>sc[best]) best=p; DOWN=best;
}
function firstAfter(arr, t, key){ var l=0,h=arr.length; while(l<h){ var m=(l+h)>>1; if((key?arr[m][key]:arr[m])<t) l=m+1; else h=m; } return l; }
function glyph(c, d, x, y, r, al, vel){
  var col=NOTE_COL[d]; c.globalAlpha=al;
  if(d===2||d===3||d===7||d===8||d===9){ // cymbals as crosses (open hi-hat with a ring, crash as a star)
    c.strokeStyle=col; c.lineWidth=Math.max(1.6,r*0.42); c.lineCap='round'; var q=r*0.85;
    c.beginPath(); c.moveTo(x-q,y-q); c.lineTo(x+q,y+q); c.moveTo(x+q,y-q); c.lineTo(x-q,y+q);
    if(d>=8){ c.moveTo(x,y-q*1.25); c.lineTo(x,y+q*1.25); }
    c.stroke();
    if(d===3){ c.lineWidth=1.3; c.beginPath(); c.arc(x,y,r*1.35,0,2*Math.PI); c.stroke(); }
    if(d===7){ c.fillStyle=col; c.beginPath(); c.arc(x,y,r*0.38,0,2*Math.PI); c.fill(); }
  } else {
    var ghost=d===1 && vel<0.38;
    c.beginPath(); c.arc(x,y,ghost?r*0.7:r,0,2*Math.PI);
    if(ghost){ c.strokeStyle=col; c.lineWidth=1.4; c.stroke(); }
    else { var g=c.createRadialGradient(x-r*0.35,y-r*0.4,r*0.1,x,y,r); g.addColorStop(0,'#fff'); g.addColorStop(0.35,col); g.addColorStop(1,hexA(col,0.75)); c.fillStyle=g; c.fill(); }
  }
  c.globalAlpha=1;
}
function renderLane(v){
  if(!lane) return; if(LW<10){ layoutLane(); if(LW<10) return; }
  var c=lctx; c.setTransform(DPR,0,0,DPR,0,0);
  // drum notation instead of the lane, when chosen (and the song has beats to write it on)
  var sh=(S.showHands && SH>0 && SH<LH*0.4) ? SH : 0, LT=LH-sh;
  if(api.notes && window.NOTA && NOTA.render(c, LW, LH, v, NOTE_COL, (ED && ED.sel && !$('editSheet').hidden) ? ED.sel : null, sh)) return;
  var bg=c.createLinearGradient(0,0,0,LH); bg.addColorStop(0,'#0d1017'); bg.addColorStop(1,'#090b10'); c.fillStyle=bg; c.fillRect(0,0,LW,LH);
  var big=LW>=640, head=Math.min(big?22:14,LT*0.17), nowX=Math.round(LW*0.2), P=PERIOD||0.5;   // big: an iPad's wide, tall lane
  laneRows(Math.max(5, Math.floor((LT-head-3)/12)));
  var NR=ROWS.length, rowH=(LT-head-3)/NR;
  var pps=(LW-nowX)/(5.5*P), t0=v-nowX/pps, t1=v+(LW-nowX)/pps;
  function X(t){ return nowX+(t-v)*pps; }
  function Y(row){ return head+rowH*(row+0.5); }
  // rows
  for(var rI=0;rI<NR;rI++){ c.fillStyle=rI%2?'rgba(255,255,255,.018)':'rgba(255,255,255,0)'; c.fillRect(0,head+rowH*rI,LW,rowH);
    c.strokeStyle='rgba(255,255,255,.05)'; c.lineWidth=1; c.beginPath(); c.moveTo(0,Math.round(Y(rI))+0.5); c.lineTo(LW,Math.round(Y(rI))+0.5); c.stroke(); }
  // beats and bars
  var B=S.beats||[];
  if(B.length){ c.font='600 '+Math.max(8,Math.min(big?15:10.5,head*0.72)).toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif'; c.textAlign='center'; c.textBaseline='middle';
    for(var k=Math.max(0,firstAfter(B,t0)-1); k<B.length && B[k]<=t1+P; k++){ var x=X(B[k]); if(x<-20||x>LW+20) continue;
      var pos=((k-DOWN)%4+4)%4;
      c.strokeStyle= pos===0?'rgba(255,255,255,.22)':'rgba(255,255,255,.07)'; c.lineWidth=pos===0?1.2:1;
      c.beginPath(); c.moveTo(Math.round(x)+0.5,head); c.lineTo(Math.round(x)+0.5,LH); c.stroke();
      c.fillStyle= pos===0?'rgba(255,205,120,.95)':'rgba(220,225,235,.42)';
      c.fillText(String(pos+1), x, head*0.55); } }
  // notes
  var hits=S.hits||[], r=Math.max(3,Math.min(big ? (NR<5?13:10.5) : (NR<5?7.5:6.2),rowH*0.36));
  for(var i=Math.max(0,firstAfter(hits,t0-0.05,'t')); i<hits.length && hits[i].t<=t1+0.05; i++){ var h=hits[i], x2=X(h.t), dt=h.t-v;
    var row=ROW_OF[h.d], y=Y(row)+(TOM_OFF[h.d]||0)*rowH, al = dt<0 ? Math.max(0.18, 1+dt/(1.6*P)) : 1;
    var near=Math.abs(dt)<0.07;
    if(near){ var gr=c.createRadialGradient(x2,y,0,x2,y,r*3); gr.addColorStop(0,hexA(NOTE_COL[h.d],0.55)); gr.addColorStop(1,hexA(NOTE_COL[h.d],0)); c.fillStyle=gr; c.beginPath(); c.arc(x2,y,r*3,0,2*Math.PI); c.fill(); }
    glyph(c, h.d, x2, y, r*(0.75+0.35*Math.min(1,h.v||0.8))*(near?1.18:1), al, h.v||0.8);
  }
  // which hand: R/L under the rows
  if(sh && window.NOTA){ NOTA.handStrip(c, LW, LT, sh);
    for(var i2=Math.max(0,firstAfter(hits,t0-0.05,'t')); i2<hits.length && hits[i2].t<=t1+0.05; i2++){ var hh=hits[i2]; if(!hh.hand || hh.hand==='F') continue;
      var dt2=hh.t-v; NOTA.handLetter(c, hh.hand, X(hh.t), LT, sh, dt2<0 ? Math.max(0.18, 1+dt2/(1.6*P)) : 1, Math.abs(dt2)<0.07); } }
  // while correcting, the selected hit is marked
  if(ED && ED.sel && !$('editSheet').hidden){ var xs=X(ED.sel.t); c.fillStyle='rgba(245,165,36,.22)'; c.fillRect(xs-7,head,14,LH-head); c.fillStyle='rgba(245,165,36,.95)'; c.fillRect(xs-1,head,2,LH-head); }
  // the past fades out behind the row names
  var fg=c.createLinearGradient(0,0,nowX,0); fg.addColorStop(0,'rgba(9,11,16,.82)'); fg.addColorStop(1,'rgba(9,11,16,0)'); c.fillStyle=fg; c.fillRect(0,head,nowX,LH-head);
  var names=t('laneNames'); c.font='600 '+Math.max(8,Math.min(big?15:10.5,rowH*0.62)).toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif'; c.textAlign='left'; c.textBaseline='middle';
  for(var q=0;q<NR;q++){ c.fillStyle=hexA(ACC[ROWS[q].c],0.85); c.fillText(names[ROWS[q].k], 5, Y(q)+0.5); }
  // now line
  c.fillStyle='rgba(255,255,255,.07)'; c.fillRect(nowX-6,head,12,LH-head);
  c.fillStyle='rgba(255,255,255,.9)'; c.fillRect(nowX-0.75,head-2,1.5,LH-head+2);
}

// ---------- taps: which drum is under the finger ----------
function ray(clientX, clientY){ var r=cv.getBoundingClientRect(), sx=clientX-r.left, sy=clientY-r.top;
  return unit(add(fw, add(mul(rt,(sx-VW.ox)/VW.s), mul(upv,-(sy-VW.oy)/VW.s)))); }
// ---------- tapping with a finger: what you see is what you play ----------
// Each piece's outline on the screen (a drum's head and shell, a cymbal's disc, the pedals with the feet on them),
// in paint order. A tap plays the piece drawn on top under the finger; a tap just outside every outline plays the
// nearest piece within a fingertip (FINGER px, about 6-7 mm), so a slightly-off finger - or the second finger of
// a fast two-finger hi-hat - still plays what it aimed at.
var HIT=null, FINGER=40;
function pedalPoly(P){ var w=8, h=[P.heel[0],P.heel[1]-4,P.heel[2]], t=P.toe;
  return hull([proj([h[0]-w,h[1],h[2]]), proj([h[0]+w,h[1],h[2]]), proj([t[0]-w,t[1],t[2]+6]), proj([t[0]+w,t[1],t[2]+6])]); }
function buildHit(){
  HIT=[];
  ORDER3.forEach(function(id){
    if(id==='kpedal'||id==='kpedal2') return;
    var o=KIT[id], P, hx=PHO && PHOTO_HEX[PHO.id];
    if(hx && hx[id] && id!=='kick') P=hull(photoPts(hx[id]).concat(photoPts(hx[id],45)));
    else if(o.depth) P=hull(ring(o.c,o.a,o.b,o.r,24).concat(ring(sub(o.c,mul(o.n,o.depth)),o.a,o.b,o.r,24)));
    else if(id==='hh') P=hull(ring(add(o.c,[0,0,0.2]),o.a,o.b,o.r,24).concat(ring([o.c[0],o.c[1],o.c[2]-1.4],o.a,o.b,o.r,24)));
    else P=ring(o.c,o.a,o.b,o.r,32);
    HIT.push({id:id, poly:P});
  });
  if(PK2) HIT.unshift({id:'kick2', poly:photoPts(PK2)});   // behind everything
  HIT.push({id:'kick', poly:pedalPoly(KICK_PEDAL)}, {id:'hhp', poly:pedalPoly(HH_PEDAL)});
  if(KICK_PEDAL2) HIT.push({id:'kick2', poly:pedalPoly(KICK_PEDAL2)});   // the feet are drawn last
}
function inPoly(x, y, P){ var inside=false;
  for(var i=0, j=P.length-1; i<P.length; j=i++){ var a=P[i], b=P[j];
    if((a[1]>y)!==(b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside; }
  return inside; }
function polyDist(x, y, P){ var best=1e9;
  for(var i=0, j=P.length-1; i<P.length; j=i++){ var a=P[j], b=P[i], dx=b[0]-a[0], dy=b[1]-a[1], l=dx*dx+dy*dy||1,
      f=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l)); best=Math.min(best, Math.hypot(x-a[0]-f*dx, y-a[1]-f*dy)); }
  return best; }
function pick(clientX, clientY){
  if(!ready) return null;
  if(!HIT) buildHit();
  var r=cv.getBoundingClientRect(), x=clientX-r.left, y=clientY-r.top, id=null, i;
  for(i=HIT.length-1; i>=0; i--) if(inPoly(x,y,HIT[i].poly)){ id=HIT[i].id; break; }
  if(!id){ var bd=FINGER; HIT.forEach(function(h){ var d=polyDist(x,y,h.poly); if(d<bd){ bd=d; id=h.id; } }); }
  if(!id) return null;
  if(id==='kick'||id==='kick2'){ TAP_KICK=id; tapKickAt=performance.now()/1000; id='kick'; }
  if(id==='hhp') return {id:id};
  // where on the head it landed (for the snare, ride and hi-hat zones): the ray through the finger meets the head's plane
  var d=ray(clientX,clientY), o=KIT[id], den=dot(d,o.n);
  if(Math.abs(den)<1e-4) return {id:id};
  var tt=dot(sub(o.c,CAM.pos),o.n)/den, q=sub(add(CAM.pos,mul(d,tt)),o.c), u=dot(q,o.a)/o.r, w=dot(q,o.b)/o.r;
  return {id:id, t:tt, u:u, w:w, r:Math.hypot(u,w)};
}
function floorAt(d, z){ var tt=(z-CAM.pos[2])/d[2]; return tt>0 ? add(CAM.pos,mul(d,tt)) : null; }
function snareZone(hit){ // same zones as the big snare: center, edge, rim, and the rim nearest you = cross-stick
  var dx=hit.u, dy=-hit.w, r=Math.hypot(dx,dy), ang=Math.atan2(dy,dx)*180/Math.PI;
  if(r>=0.9) return (ang>45&&ang<135) ? {art:'side',vel:0.75} : {art:'rim',vel:0.8};
  if(r<0.55) return {art:'center', vel:0.92-0.25*r/0.55};
  return {art:'edge', vel:0.6-0.45*(r-0.55)/0.35};
}

// ---------- switching views ----------
var api={on:false, notes:false, recheck:recheck, _bgCanvas:function(){ return BG; }, render:render, prep:prep, layout:layout, pick:pick, hitShapes:function(){ if(!HIT) buildHit(); return HIT; }, KIT:KIT, HH_PEDAL:HH_PEDAL, proj:function(p){ return proj(p); }, hitPoint:hitPoint};
// the lane or drum notation under the kit (remembered)
function setNotes(on, silent){
  api.notes=!!on; var st=$('stage'); st.classList.toggle('notes', api.notes);
  var b=$('notesBtn'); if(b) b.setAttribute('aria-pressed', api.notes?'true':'false');
  try{ if(!silent) localStorage.setItem('laneMode', api.notes?'notes':'lane'); }catch(e){}
  LW=0;
}
api.setNotes=setNotes;
function setView(angle, silent){
  api.on=!!angle; var st=$('stage'); st.classList.toggle('angle', api.on);
  var b=$('viewBtn'); if(b){ b.querySelector('span').textContent=t(api.on?'viewAngle':'viewTop'); b.setAttribute('aria-pressed', api.on?'true':'false'); }   // the view that is shown now
  try{ if(!silent) localStorage.setItem('kitView', api.on?'angle':'top'); }catch(e){}
  resetPointers(); ready=false; LW=0;
  if(api.on){ requestAnimationFrame(function(){ layout(); layoutLane(); }); }
}
api.setView=setView;
api.setTheme=function(id){ TH=THEMES[id]||THEMES.acoustic; LOOK=id; dress(); };
api.photo=function(){ return PHO ? (PHO.ok?'shown':'loading') : null; };
// the kit at rest, as wide as w (c: any canvas), for a picture to send on; false when there is no photo of it
api.picture=function(c, w, h){
  if(!(PHO && PHO.ok)) return false; var k=Math.max(w/PHOTO.w, h/PHOTO.h), was=[VW.s,VW.ox,VW.oy], x0=(w-k*PHOTO.w)/2, y0=(h-k*PHOTO.h)/2;
  VW.s=k*PHOTO.f; VW.ox=x0+k*PHOTO.cx; VW.oy=y0+k*PHOTO.cy; c.save(); c.beginPath(); c.rect(0,0,w,h); c.clip(); c.drawImage(PHO.back,x0,y0,k*PHOTO.w,k*PHOTO.h);
  ['c1','c2','hh','ride'].forEach(function(id){ var o=KIT[id], b=cymBasis(o.n), q=PHOTO.cut[id]; c.save(); poly(c,ring(o.c,b[0],b[1],o.r,72),true); c.clip(); photoAt(c, PHO.cym, q[0], q[1], q[2], q[3], q[4], q[5]); c.restore(); });
  c.restore(); VW.s=was[0]; VW.ox=was[1]; VW.oy=was[2]; return true;
};
api.feet=api._feet=feet; api.two=function(){ return !!(KICK_PEDAL2||PK2); };
api._lane=function(v){ renderLane(v); }; api._bg=function(){ ctx.drawImage(BG,0,0,W,H); }; api._cym=function(){ ['c1','ride','c2'].forEach(function(id){ var o=KIT[id]; cymbal(ctx,o.c,o.n,o.r,0,ACC[id]); }); };
function init(){
  cv=$('kit3'); lane=$('lane'); if(!cv) return;
  ctx=cv.getContext('2d'); lctx=lane.getContext('2d');
  if(window.ResizeObserver){ new ResizeObserver(function(){ if(api.on){ ready=false; LW=0; } }).observe(cv); new ResizeObserver(function(){ LW=0; }).observe(lane); }
  window.addEventListener('resize', function(){ ready=false; LW=0; });
  cv.addEventListener('pointerdown', function(e){
    var hit=pick(e.clientX,e.clientY); if(!hit) return; e.preventDefault();
    FREE.at = hit.u!==undefined && hit.r<=1 ? {k3:onHead(hit.id, hit.u*KIT[hit.id].r, hit.w*KIT[hit.id].r, 0.6)} : null;
    var editing=!$('editSheet').hidden && ED.sel;
    if(S.fix && S.playing){ if(hit.id!=='hhp') fixPad(e, hit.id, hit.id==='hh' ? (hatZone(hit.u!==undefined ? Math.hypot(hit.u, 0.5*hit.w) : hit.r, 0.82)==='open'?3:2) : norm(PAD_D[hit.id])); return; }
    if(!editing) playAlong(e, hit.id);
    if(hit.id==='hhp'){ if(!editing) playHat('pedal'); return; }
    // the open rim is judged mostly across: seen at this angle the hi-hat is a thin oval (about a fingertip wide on a
    // small phone), and a finger that lands a little high or low should still play it closed
    if(hit.id==='hh'){ var hz=hatZone(hit.u!==undefined ? Math.hypot(hit.u, 0.5*hit.w) : hit.r, 0.82); if(editing) toggleDrum(hz==='open'?3:2); else playHat(hz); return; }
    if(editing){ toggleDrum(norm(PAD_D[hit.id])); return; }
    if(hit.id==='snare' && hit.u!==undefined){ var z=snareZone(hit); playSnare(z.art, z.vel); armLongPress(e); return; }
    if(hit.id==='ride' && hit.r!==undefined){ var rz=rideZone(hit.r); playRide(rz.art, rz.vel); armLongPress(e, openBigRide); return; }
    hitPad(hit.id);
  });
  $('viewBtn').addEventListener('click', function(){ setView(!api.on); });
  var nb=$('notesBtn'); if(nb) nb.addEventListener('click', function(){ setNotes(!api.notes); });
  $('scoreBtn').addEventListener('click', function(){ setScore(!SCORE.full); setMsg(t(SCORE.full?'scoreFullMsg':'scoreBasicMsg')); });
  var nm='lane'; try{ nm=localStorage.getItem('laneMode')||'lane'; }catch(e){}
  setNotes(nm==='notes', true);
  api.setTheme(S.kit);
  var pref='angle'; try{ pref=localStorage.getItem('kitView')||'angle'; }catch(e){}
  setView(pref==='angle', true);
  var prevLang=window.onLangChange;
  window.onLangChange=function(){ if(prevLang) prevLang(); setView(api.on, true); };
  prep();
}
init();
return api;
})();
