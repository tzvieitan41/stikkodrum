'use strict';
var APP_VERSION='1.20.1';
var $ = function(id){ return document.getElementById(id); };
var NS = 'http://www.w3.org/2000/svg';
var NAMES = t('names');
var EL_OF = ['kick','snare','hh','hh','t1','t2','ft','ride','c1','c2'];
// Everything below is in the photo's own pixel coordinates (512 x 286).
var GEOM = {
  c1:{cx:136,cy:48.5,rx:48.7,ry:38,cym:1},   hh:{cx:99,cy:134.5,rx:40,ry:30.5,cym:1,sc:1.12},
  t1:{cx:210.7,cy:88,rx:31.4,ry:30.2},       t2:{cx:280.4,cy:86.1,rx:31.2,ry:30},
  ride:{cx:350.8,cy:74.5,rx:49.7,ry:46.7,cym:1,sc:1.24}, c2:{cx:434,cy:82.5,rx:49.3,ry:38.2,cym:1},
  snare:{cx:183.7,cy:163.8,rx:47.9,ry:36,sc:1.3},       kick:{cx:260.4,cy:167,rx:40.7,ry:28.8},
  ft:{cx:347.2,cy:174.5,rx:45.3,ry:36.8}
};
var ORDER = ['kick','ft','t1','t2','snare','hh','c1','c2','ride'];     // paint order (cymbals on top, the hi-hat over the big snare as on a real kit; the ride over its neighbours)
var HITPT = {1:[196,160.5],2:[120.5,140],3:[120.5,140],4:[215,95],5:[276.7,92.7],6:[337.7,179.7],7:[336,95.5],8:[146,67.5],9:[419,102.7]};
var X_OF  = {1:184,2:99,3:99,4:211,5:280,6:347,7:351,8:136,9:434};
var PREF  = {1:'L',2:'R',3:'R',4:'L',5:'R',6:'R',7:'R',8:'R',9:'R'};
var PRIO  = {1:0,8:1,9:1,4:2,5:2,6:2,7:3,2:4,3:4};
var HANDS = { L:{sh:[202,296], rest:[192,180]}, R:{sh:[292,296], rest:[124.5,149]} };
var HAND_COL = { R:'#ffb02e', L:'#6cc8ff' };   // the hand letters (R/L) on the sticks and under the notes: amber right, blue left
var STICK = 96;
// each hand strikes its own spot on a drum (left stick on the near-left of the snare, right stick on the
// far-right), so it is easy to see which hand played; cymbals and the hi-hat use the shared point
var HOFF = { L:{2:[-10,8],3:[-10,8],1:[-11,5],4:[-5,3],5:[-5,3],6:[-8,4]}, R:{1:[11,-5],4:[5,-2],5:[5,-2],6:[8,-3]} };
function hitPt(k,d,a){
  if(a && (d===1||d===7)){ var g=GEOM[EL3Z[d]], sc=g.sc||1, z=STROKE_AT[a] && STROKE_AT[a][k];   // where that stroke lands (see ZONE_LABELS)
    if(z && !(d===1 && a==='edge') && !(d===7 && a==='bow')) return [g.cx+z[0]*g.rx*sc, g.cy+z[1]*g.ry*sc]; }
  var p=HITPT[d], o=HOFF[k][d]; return o?[p[0]+o[0],p[1]+o[1]]:p; }
var EL3Z={1:'snare',7:'ride'};
// the stick tip for each stroke, in units of the drum's radius from its center (y down = toward the drummer)
// (a rimshot is not here: its tip lands in the middle like any stroke, while the shaft hits the rim)
var STROKE_AT={ side:{L:[-0.3,0.6],R:[-0.3,0.6]}, edge:{L:[-0.55,0.8],R:[-0.55,0.8]} };
var KPEDAL = {x:247, y:231}, HPEDAL = {x:142.5, y:244, rot:-32};
// Each drum kit's own photo for the view from above (Zvi's, edited from kit.jpg so that every drum stays in its place:
// GEOM fits them all). The acoustic kit is kit.jpg, which also stands in for a kit without a photo.
// k2: what is seen of a second bass drum (double bass). zl: the color of the words on the snare, to read well on that
// kit's drumhead. dk: the snare / ride are dark, so what is drawn on them is light. snare: its outline, when not round.
var KIT_PHOTOS = {
  eighties:{src:'kits/eighties.jpg', dk:['snare'], snare:[[136.5,169.2],[135.5,172.5],[133.8,173.5],[134.6,180.8],[136.2,184.6],[165.4,214.6],[169.2,215.8],[217.9,203.5],[220.4,200.8],[232.5,164.2],[232.4,158.3],[230.8,153.3],[227.7,150.4],[201.7,128.3],[195.8,126.8],[157.5,132.9],[152.5,136.7],[150.4,140.0]]},
  e808:{src:'kits/e808.jpg', dk:['snare','ride']},
  d909:{src:'kits/d909.jpg', dk:['ride']},
  lofi:{src:'kits/lofi.jpg'},
  jazz:{src:'kits/jazz.jpg'},
  rock:{src:'kits/rock.jpg', zl:'#12161d', k2:[[86,99],[96,89],[112,86],[160,87],[171,95],[177,108],[177,121],[165,125],[142,134],[134,113],[116,104],[98,102]]}
};
// The kick pedal of the photo moves: kits/pedals.jpg (tools/top_pedals.py) holds, for each photo here, its place without the
// footboard and the beater, and the two of them cut out. The outlines are in the photo's coordinates, the same in all the photos.
var PEDAL_CELL=['kit.jpg','kits/rock.jpg','kits/eighties.jpg','kits/e808.jpg','kits/d909.jpg','kits/lofi.jpg','kits/jazz.jpg'];
var PEDAL={ok:false, cell:0, hinge:241, axle:[250.8,190.4],
  board:'244.75,191.75 244.75,194.5 244.12,196.9 242.68,199.75 240.5,202.88 239.9,205.12 239.82,210 240.5,215.62 241.75,222 242.45,226.75 242.25,230.75 241.25,234.38 240.75,237.15 240.62,241 243.8,241 243.88,238 251.7,238 251.85,241 254.88,241 254.8,237.15 254.15,234.38 253.2,230.75 253.05,226.75 253.68,222 254.95,215.62 255.82,210 256,205.12 255.6,203 253.68,199.85 252.5,197.7 251.5,195.88 250.75,194.5 250.75,191.75',
  beater:'247.3,186.95 248.1,186.25 250.1,185.93 253.25,186.07 254.55,186.95 254.95,188.95 254.95,191.32 254.32,193.5 252.88,194.93 251.3,195.4 248.9,195.07 247.3,193.88 246.6,192.12 246.6,189.75 247,188.7'};
// The hi-hat's pedal moves too: its board is cut out of the kit's own photo, along this outline (the photo's coordinates), and turns on
// its hinge. up: the foot is off it, and it stands higher, nearer to the eye; down: it looks shorter, and the dark under its end is seen.
var HBOARD={hinge:[152.75,259.5], toe:[127.5,217], pts:'124.25,218.25 130,215.5 132.5,218.75 135.75,220.75 139.5,222.5 142,225.75 145,231.25 147,236.25 149,241.25 151,245.5 153.25,249.25 155.75,252.5 159.25,255.75 156.25,257.5 147.5,262 146.25,263.5 144.25,260 142.75,255.5 140.75,250.75 138,248 134.5,244.5 130.75,240 128,235 126.75,230.5 126.75,226.25 127.25,222.5 125,220'};
function hatBoardM(press, H, T, lo, hi){ // a matrix: longer or shorter along the pedal, a little wider or narrower across it, around the hinge
  var x=T[0]-H[0], y=T[1]-H[1], l=Math.hypot(x,y), u=x/l, w=y/l, s=hi-(hi-lo)*press, r=1.03-0.07*press, a=s*u*u+r*w*w, b=(s-r)*u*w, d=s*w*w+r*u*u;
  return [a, b, b, d, H[0]-a*H[0]-b*H[1], H[1]-b*H[0]-d*H[1]]; }
// The left foot keeps time while the hi-hat stays closed, as most drummers' does: the heel comes up before every beat and is down on it
// (0-1). The pedal stays down, so this is never a stroke.
function footBeat(v){                                  // how much of the beat has passed (0-1), or -1 while the foot rests
  if(!S.playing) return -1; var M=NOTA.model(); if(!M) return -1;
  var A=S.hits, i=adv('all',A,v), p=i>0?A[i-1].t:-9, n=i<A.length?A[i].t:1e9; if(v-p>2 || n-v>2) return -1;   // (a rest in the song: the foot rests too)
  var f=M.fb(v), k=M.period<0.34?2:1; f=((f-M.down)/k)%1; return f<0 ? f+1 : f;
}
// ... and the cymbals go with the foot, as on a real kit: they part as it comes up, and meet on the beat (0-1: how far apart). Wide while the
// right hand is elsewhere; only a little while it plays the closed hi-hat, in the time between two strokes, and never under a stroke.
function footLift(v){
  var f=footBeat(v); if(f<0.4) return 0; var M=NOTA.model(), dt=(1-f)*(M.period<0.34?2:1)*M.period, beat=v+dt;
  if(window.K3 && K3.feet && (K2 || K3.two())){ var L=K3.feet().L, j=adv('liftL',L,v); if((j<L.length && L[j].t-v<0.3) || (j>0 && v-L[j-1].t<0.4)) return 0; }   // the foot is on the second kick
  var A=S.hats, i=adv('lift',A,v), p=i>0?A[i-1].t:-9, n=A[i]; if(n && (n.t<beat-0.03 || (n.d===3 && n.t<beat+0.03))) return 0;
  var free=v-p>0.4 && !(n && n.t<beat+0.4), w=Math.min(free?0.26:0.15, beat-p-0.05); if(w<0.07 || dt>w) return 0;
  var x=1-dt/w; return (free?0.9:0.55)*(x<0.6 ? ease(x/0.6) : 1-Math.pow((x-0.6)/0.4,2));
}
// a tap on the pedal: the cymbals are apart for a moment, and the foot brings them together
function tapLift(){ var a=performance.now()/1000-HAT_TAP.foot; return a>=0 && a<0.17 ? Math.cos(Math.PI/2*a/0.17) : 0; }
function heelUp(v){ var f=footBeat(v); return f<0.5 ? 0 : Math.sin(Math.PI*(f-0.5)/0.5); }
// The pedal lights up in the hi-hat's colour as the foot presses it: fully when it closes the hi-hat (in the song, or a tap on the pedal),
// softly when the heel comes down on the beat. keeps: the foot is there to keep time (not on a second kick, the hi-hat closed)
function footGlow(v, keeps){
  var a=Math.min(hatFootAge(v), performance.now()/1000-HAT_TAP.shut), f=keeps>0 ? footBeat(v) : -1;
  return Math.max(a>=0 && a<0.5 ? 1-Math.pow(a/0.5,1.5) : 0, f>=0 && f<0.45 ? 0.6*keeps*(1-f/0.45) : 0);
}
// The kick's pedal lights up in the kick's colour with every stroke of the foot (tap: seconds since a tap on the kick)
function kickGlow(v, arr, key, tap){ var i=adv(key,arr,v), a=Math.min(i>0 ? v-arr[i-1].t : 99, tap); return a>=0 && a<0.32 ? 1-Math.pow(a/0.32,1.5) : 0; }
function pedalImg(x, y){ return '<image class="pd" data-x="'+x+'" href="kits/pedals.jpg" x="'+x+'" y="'+y+'" width="'+48*PEDAL_CELL.length+'" height="64" preserveAspectRatio="none"/>'; }
function showPedal(){ var on=PEDAL.ok && PEDAL.cell>=0;   // an attribute and not a class: a <use> copies it too
  Array.prototype.forEach.call($('kit').querySelectorAll('.ped'), function(g){ g.setAttribute('display', on?'inline':'none'); }); }
function movePedal(press){ // pressed: the toe end goes down, so from above the board looks shorter, and the beater swings up onto the head
  if(press===PEDAL.at) return; PEDAL.at=press;
  var up=18.5*press, x=PEDAL.axle[0], y=PEDAL.axle[1], d='M'+x+' '+y+'V'+(y-up).toFixed(2);
  $('kBoard').setAttribute('transform','translate(0 '+(PEDAL.hinge*0.15*press).toFixed(2)+') scale(1 '+(1-0.15*press).toFixed(4)+')');
  $('kBeater').setAttribute('transform','translate(0 '+(-up).toFixed(2)+')');
  $('kRod0').setAttribute('d',d); $('kRod1').setAttribute('d',d); $('kRod').setAttribute('opacity', up>0.8?1:0);
}
var K2=null, K2_TAP=false;   // the second bass drum on screen now, and whether the last kick tapped was that one
function setKitPhoto(id){
  var p=KIT_PHOTOS[id]||{src:'kit.jpg'}, im=new Image(), svg=$('kit');
  svg._want=p.src;
  function path(P){ return P ? 'M'+P.map(function(q){ return q.join(' '); }).join('L')+'Z' : ''; }
  function show(q){ if(svg._want!==p.src) return; $('photo').setAttribute('href', q.src); K2=q.k2||null; K2_TAP=false;
    var cell=PEDAL_CELL.indexOf(q.src); PEDAL.cell=cell; showPedal();
    if(cell>=0) Array.prototype.forEach.call(svg.querySelectorAll('.pd'), function(m){ m.setAttribute('x', +m.getAttribute('data-x')-48*cell); });
    if(q.zl) svg.style.setProperty('--zl', q.zl); else svg.style.removeProperty('--zl');
    ['snare','ride'].forEach(function(d){ svg.classList.toggle('dk-'+d, !!q.dk && q.dk.indexOf(d)>=0); });
    $('clip-snare').innerHTML = q.snare ? '<path d="'+path(q.snare)+'"/>' : clipOval(GEOM.snare); svg.classList.toggle('hex', !!q.snare);
    $('k2fl').setAttribute('d', path(K2)); }
  im.onload=function(){ show(p); }; im.onerror=function(){ show({src:'kit.jpg'}); }; im.src=p.src;
}
function clipOval(g){ return '<ellipse cx="'+g.cx+'" cy="'+g.cy+'" rx="'+(g.rx+1.5)+'" ry="'+(g.ry+1.5)+'"/>'; }
function inPoly(P, x, y){ for(var c=false, i=0, j=P.length-1;i<P.length;j=i++) if((P[i][1]>y)!==(P[j][1]>y) && x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0]) c=!c; return c; }

// ---------------- SVG kit built on the photo ----------------
function buildKit(){
  var svg=$('kit'), h=[];
  h.push('<defs>'+
    '<image id="photo" href="kit.jpg" x="0" y="0" width="512" height="286" preserveAspectRatio="none"/>'+
    '<radialGradient id="gFlash"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="gFlashC"><stop offset="0" stop-color="#fff6d8" stop-opacity="1"/><stop offset=".5" stop-color="#ffe7a3" stop-opacity=".55"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="gSkin" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#e7bb98"/><stop offset=".7" stop-color="#c48d68"/><stop offset="1" stop-color="#94603f"/></radialGradient>'+
    '<radialGradient id="gSleeve" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#2a2f39"/><stop offset="1" stop-color="#0c0e12"/></radialGradient>'+
    '<filter id="fStickSh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>'+
    '<radialGradient id="gBead" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff8e8"/><stop offset=".55" stop-color="#e9cf9f"/><stop offset="1" stop-color="#a77a45"/></radialGradient>'+
    '<radialGradient id="gSpark"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".4" stop-color="#fff4d6" stop-opacity=".7"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="gShoe" x1="0" x2="1"><stop offset="0" stop-color="#0b0c0f"/><stop offset=".5" stop-color="#2a2e37"/><stop offset="1" stop-color="#0b0c0f"/></linearGradient>');
  ORDER.forEach(function(id){ var g=GEOM[id];
    h.push('<clipPath id="clip-'+id+'" clipPathUnits="userSpaceOnUse">'+clipOval(g)+'</clipPath>'); });
  h.push('<clipPath id="clip-pb"><rect x="235" y="181" width="25" height="63"/></clipPath><clipPath id="clip-board"><polygon points="'+PEDAL.board+'"/></clipPath><clipPath id="clip-beater"><polygon points="'+PEDAL.beater+'"/></clipPath><clipPath id="clip-hb"><polygon points="'+HBOARD.pts+'"/></clipPath>'+
    '<g id="photoK"><use href="#photo"/><g class="ped" clip-path="url(#clip-pb)">'+pedalImg(233.5,180.5)+'</g></g>');   // the photo without the moving parts of the pedal
  h.push('</defs>');
  h.push('<use href="#photoK"/><path id="k2fl" fill="#ffb48a" opacity="0" style="mix-blend-mode:screen"/>');
  ORDER.forEach(function(id){ var g=GEOM[id], sc=g.sc||1, rx=g.rx*sc, ry=g.ry*sc;
    h.push('<g id="p-'+id+'">'+
      (sc>1 ? '<ellipse cx="'+(g.cx+2)+'" cy="'+(g.cy+5)+'" rx="'+(rx+3)+'" ry="'+(ry+3)+'" fill="#000" opacity=".55" filter="url(#fStickSh)"/>' : '')+
      (id==='hh' ? '<ellipse id="hhGap" cx="'+(g.cx+1)+'" cy="'+(g.cy+2)+'" rx="'+g.rx+'" ry="'+g.ry+'" fill="#000" fill-opacity=".55" stroke="#ffe2a0" stroke-width="1.6" opacity="0"/>' : '')+
      '<use href="#photo'+(id==='kick'?'K':'')+'" class="cp" clip-path="url(#clip-'+id+')"/>'+
      '<ellipse class="fl" cx="'+g.cx+'" cy="'+g.cy+'" rx="'+rx+'" ry="'+ry+'" fill="url(#'+(g.cym?'gFlashC':'gFlash')+')" opacity="0" style="mix-blend-mode:screen"/>'+
      '<ellipse class="ring" cx="'+g.cx+'" cy="'+g.cy+'" rx="'+rx+'" ry="'+ry+'" fill="none" stroke="'+(g.cym?'#ffe9a8':'#ffffff')+'" opacity="0"/>'+
      (id==='snare'||id==='ride' ? zoneSVG(id,g) : '')+
    '</g>'+(id==='kick' ? '<g class="ped"><g id="kBoard"><g clip-path="url(#clip-board)">'+pedalImg(211,191)+'</g><polygon class="kg" points="'+PEDAL.board+'" fill="rgba(255,79,122,.24)" stroke="#ff4f7a" stroke-width="2.2" stroke-linejoin="round" opacity="0"/></g>'+
      '<g id="kRod" fill="none" opacity="0"><path id="kRod0" stroke="#22252b" stroke-width="2.4"/><path id="kRod1" stroke="#dfe4ea" stroke-width="1.3"/></g>'+
      '<g id="kBeater"><g clip-path="url(#clip-beater)">'+pedalImg(217.5,133)+'</g></g></g>' : '')); });
  h.push('<polygon points="'+HBOARD.pts+'" fill="#050506" stroke="#050506" stroke-width="1.6" stroke-linejoin="round"/><g id="hBoard"><g clip-path="url(#clip-hb)"><use href="#photo"/></g><polygon class="hl" points="'+HBOARD.pts+'" fill="#fff" opacity="0"/><polygon class="hg" points="'+HBOARD.pts+'" fill="rgba(244,197,66,.2)" stroke="#f4c542" stroke-width="2.2" stroke-linejoin="round" opacity="0"/></g>');
  h.push(shoeSVG('footR')+shoeSVG('footL')+'<g id="hatSign" opacity="0"><circle r="9.5" fill="#0b0d11" fill-opacity=".72"/><circle class="o" r="7" fill="none" stroke="#ffd257" stroke-width="2.8"/><g class="x"><circle r="9" fill="#ffd257"/><path d="M-4.6 0H4.6M0 -4.6V4.6" stroke="#14161b" stroke-width="2.6" stroke-linecap="round"/></g></g>');
  h.push(handSVG('L')+handSVG('R'));
  svg.innerHTML=h.join('');
  showPedal(); var pj=new Image(); pj.onload=function(){ PEDAL.ok=true; showPedal(); }; pj.src='kits/pedals.jpg';   // until its picture is in, the pedal of the photo itself is seen
  ORDER.forEach(function(id){ var g=GEOM[id], n=$('p-'+id); g.cp=n.querySelector('.cp'); g.fl=n.querySelector('.fl'); g.ring=n.querySelector('.ring');
    g.zn=n.querySelector('.zn'); if(g.zn){ g.zh={}; g.zl={}; Array.prototype.forEach.call(g.zn.querySelectorAll('[data-zh]'), function(el){ g.zh[el.getAttribute('data-zh')]=el; });
      Array.prototype.forEach.call(g.zn.querySelectorAll('[data-zl]'), function(el){ g.zl[el.getAttribute('data-zl')]=el; }); } });
}
// ---- zones drawn inside the snare and the ride, each labelled, each lighting up when it is struck ----
// (positions in units of the drum's radius from its center; y down = the side nearest the drummer)
var ZONE_LABELS={ snare:[['center',0,0.04],['edge',0,-0.74],['rim',0.8,-0.68,1],['side',0,0.9,1]],
                  ride:[['bow',-0.52,-0.06,1],['edge',0.36,0.86,1]] };
// the word on each part of the snare and the ride; with brushes, the snare's edge is the sweep
function zoneWord(id, z){ return t(id==='snare' && z==='edge' && S.kit==='jazz' ? 'zn_snare_sweep' : 'zn_'+id+'_'+z); }
function zoneLabelsText(){ ['snare','ride'].forEach(function(id){ var g=GEOM[id]; if(!g.zl) return;
  ZONE_LABELS[id].forEach(function(z){ var el=g.zl[z[0]], tx=el.querySelector('text'), rc=el.querySelector('rect'), txt=zoneWord(id, z[0]); tx.textContent=txt;
    if(rc){ var fs=+tx.getAttribute('font-size'), w=txt.length*fs*0.58+5; rc.setAttribute('width',w.toFixed(1)); rc.setAttribute('x',(+tx.getAttribute('x')-w/2).toFixed(1)); } }); }); }
function zoneSVG(id, g){
  var cx=g.cx, cy=g.cy, rx=g.rx, ry=g.ry, h=['<g class="zn" transform="'+about(g,g.sc||1)+'">'];
  function el(r,attrs){ return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+(rx*r).toFixed(1)+'" ry="'+(ry*r).toFixed(1)+'" '+attrs+'/>'; }
  function arc(r,a0,a1){ var p=function(a){ a*=Math.PI/180; return (cx+Math.cos(a)*rx*r).toFixed(1)+' '+(cy+Math.sin(a)*ry*r).toFixed(1); };
    return 'M'+p(a0)+' A'+(rx*r).toFixed(1)+' '+(ry*r).toFixed(1)+' 0 0 1 '+p(a1); }
  function ann(r0,r1){ return 'M'+(cx-rx*r1)+' '+cy+' a'+(rx*r1)+' '+(ry*r1)+' 0 1 0 '+(2*rx*r1)+' 0 a'+(rx*r1)+' '+(ry*r1)+' 0 1 0 '+(-2*rx*r1)+' 0Z'+
    'M'+(cx-rx*r0)+' '+cy+' a'+(rx*r0)+' '+(ry*r0)+' 0 1 1 '+(2*rx*r0)+' 0 a'+(rx*r0)+' '+(ry*r0)+' 0 1 1 '+(-2*rx*r0)+' 0Z'; }
  var dash='fill="none" stroke-dasharray="2.4 2.4" stroke-width=".7"';
  if(id==='snare'){
    h.push(el(0.55,dash+' stroke="rgba(60,68,82,.55)"'));
    h.push('<path d="'+arc(0.97,45,135)+'" fill="none" stroke="rgba(245,165,36,.6)" stroke-width="2" stroke-linecap="round"/>');
    h.push(el(0.55,'data-zh="center" fill="url(#gFlash)" opacity="0"'));
    h.push('<path data-zh="edge" d="'+ann(0.55,0.95)+'" fill="#bfe0ff" fill-rule="evenodd" opacity="0"/>');
    h.push(el(0.98,'data-zh="rim" fill="none" stroke="#ffd36b" stroke-width="3.2" opacity="0"'));
    h.push('<path data-zh="side" d="'+arc(0.98,45,135)+'" fill="none" stroke="#ffd36b" stroke-width="4.5" stroke-linecap="round" opacity="0"/>');
  } else {
    h.push(el(0.8,dash+' stroke="rgba(70,45,10,.6)"'));   // the ride has two zones: the bow (all of the middle) and the edge
    h.push(el(0.8,'data-zh="bow" fill="#fff3cf" opacity="0"'));
    h.push('<path data-zh="edge" d="'+ann(0.8,1)+'" fill="#ffd36b" fill-rule="evenodd" opacity="0"/>');
  }
  ZONE_LABELS[id].forEach(function(z){ var x=cx+z[1]*rx, y=cy+z[2]*ry, fs=id==='snare'?8:7.6, txt=zoneWord(id, z[0]), w=txt.length*fs*0.58+5;
    h.push('<g data-zl="'+z[0]+'" class="zl'+(z[3]?' pill':'')+'">'+(z[3]?'<rect x="'+(x-w/2).toFixed(1)+'" y="'+(y-fs*0.72).toFixed(1)+'" width="'+w.toFixed(1)+'" height="'+(fs*1.44).toFixed(1)+'" rx="'+(fs*0.72).toFixed(1)+'"/>':'')+
      '<text x="'+x.toFixed(1)+'" y="'+(y+fs*0.36).toFixed(1)+'" font-size="'+fs+'" text-anchor="middle">'+txt+'</text></g>'); });
  h.push('</g>'); return h.join('');
}
function shoeSVG(id){
  return '<g id="'+id+'"><ellipse class="glow" cx="0" cy="-1" rx="12" ry="23" fill="'+(id==='footR'?'rgba(255,79,122,.3)" stroke="#ff4f7a':'rgba(244,197,66,.3)" stroke="#f4c542')+'" stroke-width="3" opacity="0"/><g class="shoe">'+
    '<ellipse cx="2" cy="3" rx="9" ry="19" fill="rgba(0,0,0,.45)"/>'+
    '<path d="M-7 -13 C-7 -21 7 -21 7 -13 L8 10 C8 19 -8 19 -8 10 Z" fill="url(#gShoe)" stroke="#3c414c" stroke-width=".9"/>'+
    '<path d="M-3.5 -9 h7 M-3.5 -5 h7 M-3.5 -1 h7" stroke="#6b7180" stroke-width=".8" stroke-linecap="round"/>'+
    '<path d="M-6 8 C-6 15 6 15 6 8" fill="none" stroke="#4a505c" stroke-width=".8"/></g></g>';
}
// The stick is a real one, cut out of a photo (tools/stick_photo.py): 1200 x 48, its tip on the left. Until it is in, or if it cannot
// be loaded, the stick is drawn. at: where in the picture the tip meets the drum; w: how thick it is there, without the air around it.
var STICK_PIC={img:new Image(), ok:false, at:22, w:42}; STICK_PIC.img.onload=function(){ STICK_PIC.ok=true; }; STICK_PIC.img.src='kits/stick.webp';
// the picture's place: from the tip (p) to the butt (b), wb thick at the butt, its lit edge to the light (above, on the left)
function woodAt(p, b, n, wb){ var sx=1/(1200-STICK_PIC.at), s=wb/STICK_PIC.w*((n[0]*-0.6+n[1]*-0.8)>0?-1:1), ax=(b[0]-p[0])*sx, ay=(b[1]-p[1])*sx, cx=n[0]*s, cy=n[1]*s;
  return [ax, ay, cx, cy, p[0]-ax*STICK_PIC.at-cx*24, p[1]-ay*STICK_PIC.at-cy*24]; }
function handSVG(k){
  // a hickory drumstick seen from above: blurred shadow on the kit, tapered wooden shaft with a lit edge
  // and a dark edge, a lacquered grip end, and a round bead tip; a small burst at the tip on each hit
  return '<g id="hand'+k+'">'+
    '<path class="shadow" fill="#000" filter="url(#fStickSh)"/>'+
    '<path class="shaft" fill="#c8945a" stroke="#6e4823" stroke-width=".7" stroke-linejoin="round"/>'+
    '<path class="grip" fill="#8a5a2e" opacity=".55"/>'+
    '<path class="lit" fill="#f7e0b4" opacity=".85"/>'+
    '<ellipse class="bead" fill="url(#gBead)" stroke="#7a5228" stroke-width=".5"/>'+
    '<image class="wood" href="kits/stick.webp" width="1200" height="48" preserveAspectRatio="none" style="display:none"/>'+
    '<g class="brush" fill="none" stroke-linecap="round"><path class="w0" stroke="#0c0e14" stroke-opacity=".5" stroke-width="1.7"/><path class="w1" stroke="#f1f5fa" stroke-width=".75"/>'+
    '<path class="b0" fill="#22252c" stroke="#07080a" stroke-width=".7"/><path class="b1" fill="#bec8d7" fill-opacity=".6"/><path class="b2" fill="#d7a948"/></g>'+   // jazz: brushes instead of sticks
    '<circle class="spark" r="1" fill="url(#gSpark)" opacity="0" style="mix-blend-mode:screen"/>'+
    '<g class="tag"><circle r="6.4" fill="'+HAND_COL[k]+'" stroke="rgba(0,0,0,.55)" stroke-width=".8"/>'+
    '<text text-anchor="middle" dy=".36em" font-size="8.6" font-weight="700" fill="#14161b" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif">'+k+'</text></g></g>';
}

// ---------------- state ----------------
var S = {
  ctx:null, buffer:null, src:null, playing:false, startCtx:0, offset:0, duration:0,
  mode:'none', hits:[], bpm:0, syncMs:0, worker:null, mediaNode:null, analyser:null,
  byEl:{}, hands:{L:[],R:[]}, kicks:[], hats:[], ptr:{}, lastHitIdx:-1, seeking:false, fileToken:0,
  clkOff:null, frameMs:16.7, lastTs:0
};
window.__drum = S;

// iOS audio session: "playback" takes over the phone's audio (stops Spotify etc.);
// "ambient" mixes our drums with whatever another app is playing (and follows the silent switch)
S.mixOthers=false; try{ S.mixOthers=localStorage.getItem('mixOthers')==='1'; }catch(e){}
function setSessionType(){ try{ if(navigator.audioSession) navigator.audioSession.type = S.mixOthers ? 'ambient' : 'playback'; }catch(e){} }
function ensureCtx(){
  if(!S.ctx){
    // tell iOS this is media playback, so the ring/silent switch does not mute it (must be set before audio starts)
    setSessionType();
    var AC = window.AudioContext || window.webkitAudioContext;
    try{ S.ctx = new AC({latencyHint:'interactive'}); }catch(e){ S.ctx = new AC(); }
  }
  return S.ctx;
}
// iOS only lets a page start sound from a completed tap (touchend / click), not from touchstart or pointerdown.
// On every such tap: resume the audio context and play one silent sample, which unlocks it for good.
function unlockAudio(){
  if(S.fresh && !S.loading && !REC.on && S.mode!=='live') freshCtx();
  var c=ensureCtx();
  if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  if(!S.unlocked){
    try{ var b=c.createBuffer(1,1,22050), src=c.createBufferSource(); src.buffer=b; src.connect(c.destination); src.start(0); S.unlocked=true; }catch(e){}
  }
  setTimeout(soundHint, 300);
}
function soundHint(){
  var off = S.ctx && S.ctx.state!=='running';
  $('soundHint').hidden = !off;
}
['touchend','click','keydown'].forEach(function(t){ document.addEventListener(t, function(e){ if(e.target && e.target.closest && e.target.closest('#mixRow')) return; unlockAudio(); }, {capture:true, passive:true}); });
var msgT=0;
function setMsg(t){ var m=$('msg'); m.textContent = t||''; m.classList.add('fresh'); clearTimeout(msgT); msgT=setTimeout(function(){ m.classList.remove('fresh'); }, 6000); }   // (on a phone held sideways a message leaves the kit after a while)
function overlay(show, text, p){
  var flip=$('overlay').hidden===!!show; $('overlay').hidden=!show; if(text) $('ovText').textContent=text;
  if(flip) keepAwake();
  $('ovBar').firstChild.style.width = Math.round((p||0)*100)+'%';
  // time left: from how fast the bar has moved since this file started (shown once it is worth waiting for)
  var O=S.ov||(S.ov={}), now=performance.now(), eta='';
  if(!show){ S.ov={}; $('ovEta').textContent=''; $('ovCancel').hidden=true; return; }
  // each stage (loading the AI model, separating, finding hits) runs at its own speed: measure from its start
  if(O.t0==null || (text && text!==O.text)){ O.t0=now; O.p0=p||0; O.text=text||O.text; O.left=null; }
  var dp=(p||0)-O.p0, el=(now-O.t0)/1000;
  if(dp>0.04 && el>3){ var left=el*(1-(p||0))/dp; O.left = O.left==null ? left : 0.7*O.left+0.3*left;
    if(O.left>8){ var m=Math.round(O.left/60); eta = O.left<55 ? t('etaSec').replace('{n}', Math.max(10, Math.round(O.left/5)*5)) : (m<=1 ? t('eta1Min') : t('etaMin').replace('{n}', m)); } }
  $('ovEta').textContent=eta;
  $('ovCancel').hidden=!S.loading;
}
// stop opening the current song: workers stop, nothing that was still on its way is used
$('ovCancel').addEventListener('click', function(){
  S.fileToken++; S.loading=false;
  stopAll(); overlay(false); dropSong(); S.songId=null; clearTimeline(); enableControls(false);
  $('fname').textContent=t('noFile'); setMsg(t('canceled')); renderSongs();
});
function fmt(s){ if(!isFinite(s)||s<0) s=0; var m=Math.floor(s/60), x=Math.floor(s%60); return m+':'+(x<10?'0':'')+x; }

// ---------------- file loading ----------------
$('file').addEventListener('change', function(e){
  var f = e.target.files && e.target.files[0]; if(f) loadFile(f); e.target.value='';
});
function decode(ab){
  return new Promise(function(res,rej){
    try{ var p = S.ctx.decodeAudioData(ab, res, rej); if(p && p.then) p.then(res,rej); }catch(err){ rej(err); }
  });
}
// A song or a video, decoded. On the iPhone decodeAudioData may never answer (seen with a screen recording of a video: "decoding" stayed for good),
// so (and when leaving the app for the photo picker has closed the engine: then at once, apart from it) after a while its sound is taken out of the video by itself (videoSound) and decoded apart from the playing engine. null: nothing worked
function decodeFile(file, ab){
  var rate=S.ctx.sampleRate, off=function(b){ return new Promise(function(res,rej){ var O=window.OfflineAudioContext||window.webkitOfflineAudioContext, p=new O(2,1,rate).decodeAudioData(b,res,rej); if(p&&p.then) p.then(res,rej); }); };
  var within=function(p, ms){ return new Promise(function(res,rej){ var k=setTimeout(function(){ rej(new Error('decode timeout')); }, ms); p.then(function(v){ clearTimeout(k); res(v); }, function(e){ clearTimeout(k); rej(e); }); }); };
  var wait=/^video/.test(file.type||'') || /\.(mov|mp4|m4v)$/i.test(file.name||'') ? 4000+file.size/1048576*100 : 30000;   // (it takes a second or two; an old phone with a long song more)
  return within(S.ctx.state==='closed' ? off(ab) : decode(ab), wait).then(function(b){ return b; }, function(){
    return within(videoSound(file).then(off), 20000).then(function(b){ return b; }, function(){ return within(file.arrayBuffer().then(off), 60000).then(function(b){ return b; }, function(){ return null; }); }); });
}
// the AAC sound of an MP4 or MOV file as a small ADTS file: only its index and its sound are read, the pictures are not
function videoSound(file){
  var part=function(a,b){ return file.slice(a,b).arrayBuffer(); };
  function moov(at){ if(at+8>file.size) return Promise.reject(new Error('no moov')); return part(at,at+16).then(function(b){ var v=new DataView(b), n=v.getUint32(0), h=v.getUint32(4), head=8; if(n===1){ n=v.getUint32(8)*4294967296+v.getUint32(12); head=16; } if(n===0) n=file.size-at; if(n<8) throw new Error('bad box');
    return h===0x6d6f6f76 ? part(at+head,at+n) : moov(at+n); }); }
  return moov(0).then(function(b){ var v=new DataView(b);
    function kids(a,z){ var o={}; while(a+8<=z){ var n=v.getUint32(a), k=String.fromCharCode(v.getUint8(a+4),v.getUint8(a+5),v.getUint8(a+6),v.getUint8(a+7)); if(n<8) break; (o[k]=o[k]||[]).push([a+8,Math.min(a+n,z)]); a+=n; } return o; }
    var S0=null; (kids(0,b.byteLength).trak||[]).some(function(tr){ var md=kids(kids(tr[0],tr[1]).mdia[0][0],tr[1]); if(v.getUint32(md.hdlr[0][0]+8)!==0x736f756e) return false; var mi=kids(md.minf[0][0],md.minf[0][1]), st=kids(mi.stbl[0][0],mi.stbl[0][1]), d=st.stsd[0][0]+8;
      if(v.getUint32(d+4)!==0x6d703461) return false; S0={st:st,d:d}; return true; }); if(!S0) throw new Error('no AAC');
    // the decoder's own two bytes (profile, rate, channels), inside esds
    var e=S0.d, end=e+v.getUint32(e), c=0; for(;e+4<end;e++) if(v.getUint32(e)===0x65736473){ for(e+=8;e<end-4;e++) if(v.getUint8(e)===5){ var q=e+1; while(v.getUint8(q)&128) q++; c=v.getUint16(q+1); break; } break; }
    var prof=c>>11, ri=(c>>7)&15, ch=(c>>3)&15; if(prof<1 || prof>4 || ri>12 || !ch) throw new Error('AAC kind');
    var st=S0.st, z=st.stsz[0][0]+4, fix=v.getUint32(z), n=v.getUint32(z+4), size=function(i){ return fix||v.getUint32(z+8+4*i); }, sc=st.stsc[0][0]+4, sn=v.getUint32(sc), big=!!st.co64, co=(st.stco||st.co64)[0][0]+4, cn=v.getUint32(co), i=0, r=0, runs=[], tot=0;
    for(var k=0;k<cn && i<n;k++){ while(r+1<sn && v.getUint32(sc+4+12*(r+1))<=k+1) r++; var m=v.getUint32(sc+8+12*r), at=big?v.getUint32(co+4+8*k)*4294967296+v.getUint32(co+8+8*k):v.getUint32(co+4+4*k), run={at:at,s:[]}, len=0; for(;m>0&&i<n;m--,i++){ var y=size(i); run.s.push(y); len+=y; tot+=y+7; } run.len=len; runs.push(run); }
    var out=new Uint8Array(tot), w=0; return runs.reduce(function(p, u){ return p.then(function(){ return part(u.at,u.at+u.len); }).then(function(ab){ var a=new Uint8Array(ab), o=0; u.s.forEach(function(y){ var L=y+7;
      out.set([255,241,((prof-1)<<6)|(ri<<2)|(ch>>2),((ch&3)<<6)|(L>>11),(L>>3)&255,((L&7)<<5)|31,252],w); out.set(a.subarray(o,o+y),w+7); w+=L; o+=y; }); }); }, Promise.resolve()).then(function(){ return out.buffer; }); });
}
// hits where the full-song pass found only audience (applause, cheering: concert recordings) are dropped;
// the pass marks each half second (crowdFeatures in the worker, a = audience)
var CROWD_HOP=0.5;
function crowdGate(hits, crowd){
  S.crowdDropped=0;
  if(!crowd || !crowd.length || crowd[0].a===undefined) return hits;
  var t0=crowd[0].t, n=crowd.length;
  // a hit goes only when its half second and both neighbours are audience: the half second where the music
  // starts or stops keeps its hits (the first and last notes matter more than a few claps)
  var aud=function(i){ return i<0 || i>=n || crowd[i].a; };
  var keep=hits.filter(function(h){ var i=Math.round((h.t-t0)/CROWD_HOP); return i<0 || i>=n || !(crowd[i].a && aud(i-1) && aud(i+1)); });
  S.crowdDropped=hits.length-keep.length;
  return keep;
}
// hits where the band plays or sings and the drums rest: the drum track then holds only a faint trace of the voice, and an
// "s" or a slide in it looks like a cymbal or a tom. A hit goes only when all three hold: for half a second on each side
// the drum track is far below the song (22 dB; with drums playing it is 4-14 below), at the attack itself it is also
// quieter than the song in the high range, where drums are otherwise nearly all there is (this keeps a hi-hat playing
// alone), and it is far below this song's own kicks and snares. Measured on 18 mixes of real drumming with a sung backing: of
// 152 false hits in the rests 95 go, and about 1% of the true ones (very quiet drums under a loud band).
var REST_GATE={wide:22, high:5, low:20};
function blockLevels(buf){ // energy of every 10 ms, all of it and above 5 kHz
  var sr=buf.sampleRate, n=Math.floor(buf.length/sr*100), all=new Float64Array(n), hi=new Float64Array(n), a=buf.getChannelData(0), b=buf.numberOfChannels>1?buf.getChannelData(1):a;
  var w=2*Math.PI*5000/sr, c=Math.cos(w), q=Math.sin(w)/1.4142, a0=1+q, b0=(1+c)/2/a0, b1=-(1+c)/a0, a1=-2*c/a0, a2=(1-q)/a0, x1=0,x2=0,y1=0,y2=0;
  for(var i=0;i<n;i++){ var e=0, h=0, to=Math.floor((i+1)*sr/100); for(var j=Math.floor(i*sr/100);j<to;j++){ var x=(a[j]+b[j])/2, y=b0*x+b1*x1+b0*x2-a1*y1-a2*y2; x2=x1; x1=x; y2=y1; y1=y; e+=x*x; h+=y*y; } all[i]=e*100/sr; hi[i]=h*100/sr; }
  return {all:all, hi:hi, n:n}; }
function restGate(hits, stem, buf){
  S.restDropped=0; if(!hits || !hits.length || !stem || !buf) return hits;
  var A=blockLevels(stem), B=blockLevels(buf), db=function(L,t,from,to){ var i=Math.max(0,Math.round((t+from)*100)), e=Math.min(L.length,Math.round((t+to)*100)), s=0, k=0; for(;i<e;i++){ s+=L[i]; k++; } return 10*Math.log10((k?s/k:0)+1e-12); };
  var ks=hits.filter(function(h){ return h.d<2; }).map(function(h){ return db(A.all,h.t,0,0.05); }).sort(function(a,b){ return a-b; }); if(ks.length<4) return hits;
  var ref=ks[ks.length>>1];
  var keep=hits.filter(function(h){ return !(db(A.all,h.t,-0.5,0.5)<db(B.all,h.t,-0.5,0.5)-REST_GATE.wide && db(A.hi,h.t,0,0.05)<db(B.hi,h.t,0,0.05)-REST_GATE.high && db(A.all,h.t,0,0.05)<ref-REST_GATE.low); });
  S.restDropped=hits.length-keep.length; return keep; }
// A hand that keeps time does not skip a stroke: a hole of one in a steady row of hi-hats, or of rides, is filled when the
// same place in the bars around it has the stroke too. Under a kick it takes more proof, for there a drummer does leave one
// out. STEADY: the step in beats, and for an empty place, under a snare and under a kick: how many of the four neighbours,
// and what part of the same places one and two bars away. Never next to a tom or a crash. The strokes come out marked f. A hi-hat
// is always closed: an open one rings and would have been heard.
// Measured (tools/bench/steady.py, December 2026) on 532 songs and on six filmed shows.
var STEADY=[[1,{n:[2,.25],s:[2,.25],k:[3,.5]}],[.5,{n:[2,.25],s:[2,.25],k:[3,.5]}],[.25,{n:[4,.25],s:[4,.5],k:[4,.5]}]];
function steadyHand(hits, beats){
  var B=beats, nb=B?B.length:0; if(!hits || nb<9) return hits;
  var H=hits.slice(), W=H.map(function(h){ var a=0, z=nb, m; while(a<z){ m=(a+z)>>1; if(B[m]<=h.t) a=m+1; else z=m; } var i=Math.max(0,Math.min(nb-2,a-1)); return i; });
  var pos=function(h,i){ return i+(h.t-B[i])/(B[i+1]-B[i]); };
  for(var round=0;round<2;round++) STEADY.forEach(function(P){
    var step=P[0], n=Math.round((nb-1)/step), bar=Math.round(4/step), G={h:[],r:[]}, other=[], sn=[], ki=[], add=[];
    H.forEach(function(h,q){ var u=pos(h,W[q])/step, i=Math.round(u); if(i<0 || i>n || Math.abs(u-i)*step*(B[W[q]+1]-B[W[q]])>=.055) return;
      if(h.d===2||h.d===3) G.h[i]=h; else if(h.d===7) G.r[i]=h; else if(h.d===0) ki[i]=h; else if(h.d===1) sn[i]=h; else other[i]=h; });
    ['h','r'].forEach(function(f){ var y=G[f], z=G[f==='h'?'r':'h'];
      for(var i=1;i<n;i++){ if(y[i] || z[i] || other[i] || !y[i-1] || !y[i+1]) continue;
        var need=P[1][sn[i]?'s':ki[i]?'k':'n'], near=2, all=0, has=0;
        [-2,2].forEach(function(j){ if(i+j>=0 && i+j<=n && y[i+j]) near++; }); if(near<need[0]) continue;
        [-2*bar,-bar,bar,2*bar].forEach(function(j){ if(i+j>=0 && i+j<=n){ all++; if(y[i+j]) has++; } }); if(!all || has<need[1]*all) continue;
        var a=y[i-1], b=y[i+1], u=i*step, k=Math.min(nb-2,Math.floor(u)), on=sn[i]||ki[i];
        add.push([{t:on?on.t:B[k]+(u-k)*(B[k+1]-B[k]), d:f==='r'?7:2, v:.9*Math.min(a.v||.5,b.v||.5), f:1}, k]); } });
    add.forEach(function(x){ H.push(x[0]); W.push(x[1]); }); });
  if(H.length===hits.length) return hits;
  return H.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
}
// a song recorded in the room: a small speaker makes every kick sound a little like a tom. A tom right on a kick goes, unless
// a tom without a kick is next to it (a real fill). Measured on Zvi's own recording against the same song's file: of 22 toms
// 16 go, all of them false, and the 6 of the two real fills stay.
function isRecording(f){ return !!f.rec || / \d{1,2}\.\d{1,2} \d\d[:_]\d\d\.wav$/.test(f.name||''); }   // (the name recStop gives)
function roomToms(hits){
  var kicks=hits.filter(function(h){ return h.d===0; }), tom=function(h){ return h.d>=4 && h.d<=6; }, onKick=function(h){ return kicks.some(function(k){ return Math.abs(k.t-h.t)<0.035; }); };
  var free=hits.filter(function(h){ return tom(h) && !onKick(h); });
  return hits.filter(function(h){ return !tom(h) || !onKick(h) || free.some(function(f){ return Math.abs(f.t-h.t)<0.6; }); });
}
var BIG_FILE=300*1024*1024, MAX_SONG_SEC=600, LONG_SONG_SEC=360;
function trimBuffer(buf, sec){
  var n=Math.floor(sec*buf.sampleRate), b=S.ctx.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
  for(var c=0;c<buf.numberOfChannels;c++) b.getChannelData(c).set(buf.getChannelData(c).subarray(0,n));
  return b;
}
// ---------------- anonymous usage count (the web version only) ----------------
// How many people open the app and try a song, without knowing who: GoatCounter (goatcounter.com, free for small
// sites) counts one request when the app opens and one per song opened (a file, the demo, or a song listened to).
// None of its code is loaded: the request is a 1x1 image (its documented /count endpoint). No cookies, nothing
// kept on the phone, no song or file names. Browsers that ask not to be tracked (Do Not Track, Global Privacy
// Control) send nothing, and so do the iPhone and Android apps (the stores count their installs). privacy.html
// says the same.
var USAGE_URL='https://stikkodrum.goatcounter.com/count';
function usage(path, isEvent){
  try{
    if(window.NATIVE || location.hostname!=='tzvieitan41.github.io' || navigator.webdriver) return;
    if(navigator.doNotTrack==='1' || window.doNotTrack==='1' || navigator.globalPrivacyControl) return;
    var q='p='+encodeURIComponent(path)+(isEvent ? '&e=true' : '');
    if(!isEvent && document.referrer && document.referrer.indexOf(location.origin)!==0) q+='&r='+encodeURIComponent(document.referrer);
    new Image().src=USAGE_URL+'?'+q+'&rnd='+Math.random().toString(36).slice(2);
  }catch(e){}
}
function loadFile(file, fromList){
  usage(file.demo ? (file.demo.groove ? 'groove' : 'demo') : 'song', true);
  if(!(file.demo && file.demo.groove) && /^#g=/.test(location.hash)) try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}   // a groove's link (learn.js) is over
  var token = ++S.fileToken;
  S.loading=true; S.ov={};
  stopAll(); dropSong(); clearTimeline(); setMsg(''); setListen('mix', true); listenReady(-1); S.htdMono=null; S.htdProg=0;
  S.songId=(typeof fromList==='string'?fromList:songId(file)); S.loop=null; S.str=[]; if(S.strWorker){ try{S.strWorker.terminate();}catch(e){} S.strWorker=null; } paintLoop(); S.stem=null; S.rest=null; S.clean=null; S.remask=null; S.ownDrums=null; S.stemOnsets=null; S.mix44=null; S.sepOk=false; $('listen').hidden=true;
  ensureCtx();
  $('fname').textContent = S.songName = niceName(file.name); document.body.classList.toggle('grooveOn', !!(file.demo && file.demo.groove));
  overlay(true,t(file.rec?'recProcessing':'loading'),0.02);
  // a very large file (a long video) would not fit in the phone's memory once read whole: play it as it
  // streams, and find the hits live
  if(file.size > BIG_FILE){ startLive(file, 'bigFile'); return; }
  file.arrayBuffer().then(function(ab){
    if(token!==S.fileToken) return;
    overlay(true,t('decoding'),0.04);
    return decodeFile(file, ab);
  }).then(function(buf){
    // on the iPhone app: is the bigger separation there (HTDemucs)? asked once, at start-up
    // (and never waited for: without an answer the song goes on)
    return Promise.race([Promise.resolve(S.htdReady), new Promise(function(r){ setTimeout(r,6000); })]).then(function(){ return buf; }, function(){ return buf; });
  }).then(function(buf){
    if(token!==S.fileToken) return;
    if(!buf || buf.duration<0.5){ startLive(file); return; }
    // past 10 minutes the drum track and the analysis need more memory than many phones have: keep the first 10
    var trimmed = buf.duration > MAX_SONG_SEC;
    if(trimmed) buf = trimBuffer(buf, MAX_SONG_SEC);
    S.htd=!!S.htdOk && !(file.demo && HTD && HTD.raw);   // (the demo brings its own hits: the quick separation will do in the browser)
    S.htdEarly=false; S.anaNoPut=false; paintExp();
    S.mode='buffer'; S.buffer=buf; S.duration=buf.duration; S.offset=0; S.songKey=songKey(buf, S.htd?S.htdTag:null);
    S.anaKey=S.songKey+(S.htd ? '|'+S.htdModelVer : '');   // stored hits: again with a new hit model (the corrections stay)
    S.songName=niceName(file.name); S.isDemo=!!file.demo && !file.demo.groove; S.groove=!!(file.demo && file.demo.groove);
    if(!file.demo) songSave(file, S.songKey, buf.duration, S.songId);   // the demo has its own button
    if(trimmed) setMsg(t('trimmed'));
    // the full-song pass does not need the drum track: start it now, alongside the separation, quietly
    // (a long song waits, so its memory does not add to the separation's. In the apps, where the separation has its own, only until
    // the song can be played: half a minute less at the end)
    var long = buf.duration > LONG_SONG_SEC; S.sepMax = long ? 2 : 0;
    var lowMem = navigator.deviceMemory!==undefined && navigator.deviceMemory<4;
    var anaP = file.demo ? Promise.resolve(null) : anaGet(S.anaKey);
    var up, upP = new Promise(function(r){ up=r; });
    var mixP = anaP.then(function(a){ return long && S.htd && !a ? upP.then(function(){ return S.htdEarly ? null : {}; }) : a || long; }).then(function(a){ if(a || file.demo || lowMem || token!==S.fileToken) return null;
      return toMono(buf).then(function(m){ return runWorker(m.data, m.sr, token, false, null); }); });
    mixP.catch(function(){});
    // 1) separate the drums from the rest of the song (AI model, runs on the phone); with HTDemucs the song can be
    //    played while the rest is separated
    var early = (S.htd && !file.demo) ? earlyPlay(token, mixP, anaP, function(){ up(); }) : null;
    var sepP = file.demo && file.demo.groove ? Promise.resolve(buf)      // a groove somebody sent (learn.js): nothing but drums
      : !S.htd ? separateDrums(buf, token) : separateHtd(buf, token, early && early.part).then(function(stem){
      if(stem || token!==S.fileToken) return stem;
      S.htd=false; S.anaNoPut=true; return separateDrums(buf, token);   // Open-Unmix (its hits are not kept under this key)
    });
    return sepP.then(function(stem){
      up(); if(token!==S.fileToken) return;
      S.anaWorkers.filter(function(w){ return w.early; }).forEach(function(w){ try{ w.terminate(); }catch(e){} S.anaWorkers.splice(S.anaWorkers.indexOf(w),1); });   // the hits of a part: not needed any more
      var src = stem || buf;
      if(stem){ S.stem=stem; S.sepOk=true; listenReady(100); if(S.htdEarly) setMsg(t('htdLast')); }
      if(file.demo){ S.stemOnsets=[]; S.stemEvents=[]; S.stemRel=null;   // the demo song comes with its own hits and drum track
        return file.demo.drums.then(function(ab){ return ab && decode(ab); }).then(function(b){ if(b && token===S.fileToken) S.ownDrums=b; }, function(){}).then(function(){ return demoInTime(file.demo, buf); }); }
      if(!stem){ var why=S.sepWhy||'unknown', say=t(/fetch|load failed|import|MIME|network/i.test(why)?'sepNet':'sepFailed'); setMsg(say); if(window.reportProblem) reportProblem('separation', why, true, say); }
      // 2) find every hit in the drum track
      if(!S.htdEarly) overlay(true,t('analyzing'),0.05);
      if(!stem) return mixP.then(function(rm){ return rm || toMono(buf).then(function(m){ return runWorker(m.data, m.sr, token, false); }); })
        .then(function(rm){ if(rm){ S.crowd=rm.crowd||null; rm.hits=crowdGate(rm.hits, rm.crowd); } return rm; });
      // two passes: the drum track (kick, snare, hi-hat stay clean of bass and guitar)
      // and the full song (toms and cymbals, which the separation model partly removes; already under way)
      return anaP.then(function(a){
        if(a){ S.stemOnsets=a.stemOnsets||[]; S.stemEvents=a.stemEvents||[]; S.stemRel=a.stemRel||null; return {hits:a.hits, bpm:a.bpm, beats:a.beats, bars:a.bars, rec:a}; }
        var monoP = (S.htd && S.htdMono) ? Promise.resolve({data:S.htdMono, sr:SEP_SR}) : toMono(stem); S.htdMono=null;   // (HTDemucs: made while its parts came in)
        return monoP.then(function(m){ return runWorker(m.data, m.sr, token, true, S.htdEarly?null:0, (long||lowMem)?0.5:1, S.htd?S.htdModel:null, buf, 0, lowSides(stem, 0, stem.length)); }).then(function(rs){
        if(token!==S.fileToken) return null;
        return mixP.then(function(rm){ return rm || toMono(buf).then(function(m){ return runWorker(m.data, m.sr, token, false, ((long||lowMem)&&!S.htdEarly)?0.5:null, 0.5); }); }).then(function(rm){
          S.stemOnsets=rs.onsets||[]; S.stemEvents=rs.events||[]; S.stemRel=rs.rel||null;
          if(rm) S.crowd=rm.crowd||null;
          var out = rm && {hits:crowdGate(timeFix(mergeHits(rs.hits, rm.hits, rs.onsets||[], rs.model==='real')), rm.crowd), bpm:rs.bpm||rm.bpm, beats:(rs.beats&&rs.beats.length?rs.beats:rm.beats)||[]};
          if(out && token===S.fileToken && !S.anaNoPut) anaPut(S.anaKey, out.rec={hits:out.hits, bpm:out.bpm, beats:out.beats, stemOnsets:S.stemOnsets, stemEvents:S.stemEvents, stemRel:S.stemRel});
          return out;
        });
      });
      });
    }).then(function(res){
      if(!res || token!==S.fileToken) return;
      if(S.stem && !file.demo) try{ res.hits=restGate(res.hits, S.stem, buf); }catch(e){ console.warn('rest gate', e); }
      if(isRecording(file)) res.hits=roomToms(res.hits);
      if(file.demo || res.bars) return res;
      return findBars(res.hits, buf.duration, token).then(function(b){ res.bars=b; if(b && res.rec && token===S.fileToken){ res.rec.bars=b; anaPut(S.anaKey, res.rec); } return res; });
    }).then(function(res){
      if(!res || token!==S.fileToken) return;
      if(S.htdEarly){ S.htdEarly=false; setMsg(''); paintExp(); }
      S.loading=false; S.hits=res.hits; S.hits.forEach(function(h){ if(h.a==='bell') h.a='bow'; }); setBars(res); if(!file.demo && res.bars) S.hits=steadyHand(S.hits, S.beats); var none=S.hits.length<4; if(none){ S.bpm=0; S.beats=[]; S.down=-1; S.tempi=[]; }
      loadCorrections(); buildTimeline(); overlay(false); enableControls(true); updateInfo(); renderSongs();
      if(none) setMsg(t('noDrums')); else if(file.rec) setMsg(t('recReady'));
    });
  }).catch(function(err){
    if(token!==S.fileToken) return;
    S.loading=false; overlay(false);
    if(!S.htdEarly){ stopAll(); dropSong(); S.songId=null; clearTimeline(); enableControls(false); $('fname').textContent=t('noFile'); renderSongs(); setMsg(t('openBad')); }
    else { S.htdEarly=false; S.htdPart=true; enableControls(true); $('editBtn').disabled=true; listenReady(S.stem?100:-1); setMsg(t('earlyStop')); }   // what was found so far goes on playing
    if(window.reportProblem) reportProblem('open file', err, true, t('openFailed')+(err && err.message || err));
  });
}

// ---------------- drum separation (Open-Unmix UMX-HQ drums, MIT, via onnxruntime-web) ----------------
var SEP_SR=44100;
function to44k(buf, views){
  // stereo at 44.1 kHz, the rate the separation model was trained on. views: read-only use, so the song's own
  // samples are handed over as they are instead of copied (a 4-minute song is 85 MB a copy)
  if(buf.sampleRate===SEP_SR){
    var l0=buf.getChannelData(0), r0=buf.numberOfChannels>1?buf.getChannelData(1):l0;
    return Promise.resolve(views ? {left:l0, right:r0} : {left:new Float32Array(l0), right:new Float32Array(r0)});
  }
  var OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  var oac=new OAC(2, Math.ceil(buf.duration*SEP_SR), SEP_SR), s=oac.createBufferSource();
  s.buffer=buf; s.connect(oac.destination); s.start(0);
  return new Promise(function(res,rej){
    var done=function(rb){ var l=rb.getChannelData(0), r=rb.getChannelData(1); res(views ? {left:l, right:r} : {left:new Float32Array(l), right:new Float32Array(r)}); };
    oac.oncomplete=function(e){ done(e.renderedBuffer); };
    try{ var p=oac.startRendering(); if(p&&p.then) p.then(done,rej); }catch(e){ rej(e); }
  });
}
function songKey(buf, pfx){   // pfx: which separation the stored drum track and hits come from
  var d=buf.getChannelData(0), h=2166136261, step=Math.max(1,Math.floor(d.length/4096));
  for(var i=0;i<d.length;i+=step){ h^=Math.round(d[i]*32767)&0xffff; h=Math.imul(h,16777619); }
  return (pfx||'umxhq-v1-')+buf.sampleRate+'-'+buf.length+'-'+(h>>>0);
}
function stemDB(){
  return new Promise(function(res){
    try{ var rq=indexedDB.open('drum-stems',1);
      rq.onupgradeneeded=function(){ rq.result.createObjectStore('stems'); };
      rq.onsuccess=function(){ res(rq.result); }; rq.onerror=function(){ res(null); };
    }catch(e){ res(null); }
  });
}
function stemGet(db,key){ return new Promise(function(res){ if(!db) return res(null);
  try{ var q=db.transaction('stems','readonly').objectStore('stems').get(key); q.onsuccess=function(){ res(q.result||null); }; q.onerror=function(){ res(null); }; }catch(e){ res(null); } }); }
var GONE={};   // songs taken off the list since the app opened: a drum track that is still being made is not kept
function stemPut(db,key,val){ if(!db || GONE[songTail(key)]) return; try{ db.transaction('stems','readwrite').objectStore('stems').put(val,key); }catch(e){} }
// ---------------- my songs: the files you opened, kept on the phone so they reopen instantly ----------------
// Two stores: 'files' (the song file itself, newest first, at most SONG_MAX) and 'analysis' (the hits found,
// so the detector does not run again). Nothing leaves the phone. Removing a song also removes its drum track.
var SONG_MAX=12, SONG_MAX_BYTES=80*1024*1024;
var ANA_VER=(function(){ var x=document.getElementById('dsp'); return 'a3-'+(x?mark(x.textContent):0); })();   // (another worker or model: songs are analysed again)
function mark(s){ var h=7; for(var i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return (h>>>0).toString(36); }
var songDBp=null;
function songDB(){
  if(songDBp) return songDBp;
  songDBp=new Promise(function(res){
    try{ var rq=indexedDB.open('stikkodrum-songs',1);
      rq.onupgradeneeded=function(){ var d=rq.result; d.createObjectStore('files'); d.createObjectStore('analysis'); };
      rq.onsuccess=function(){ res(rq.result); }; rq.onerror=function(){ res(null); };
    }catch(e){ res(null); }
  });
  return songDBp;
}
function idbReq(store, mode, fn){
  return songDB().then(function(db){ return new Promise(function(res){
    if(!db) return res(null);
    try{ var q=fn(db.transaction(store,mode).objectStore(store)); if(!q){ res(null); return; } q.onsuccess=function(){ res(q.result===undefined?null:q.result); }; q.onerror=function(){ res(null); }; }
    catch(e){ res(null); } }); });
}
function anaGet(key){ return idbReq('analysis','readonly',function(st){ return st.get(key); }).then(function(a){ return a && a.ver===ANA_VER ? a : null; }); }
function anaPut(key, a){ if(GONE[songTail(key)]) return Promise.resolve(); a.ver=ANA_VER; return idbReq('analysis','readwrite',function(st){ return st.put(a,key); }); }
// a file name whose UTF-8 was read as other letters on its way to the phone: read it again as it was meant. "שיר" arrives as
// "×©×™×¨" (Windows), "◊©◊ô◊®" (Mac), "╫⌐╫Ö╫¿" (a zip file), "%D7%A9..." (a link), or as "ùéø" when it was old Windows Hebrew.
var CP1252='€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
var MACROMAN='ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›\ufb01\ufb02‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ', CP437='ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0';
function niceName(n){
  n=String(n||''); if(/%[c-fC-F][0-9a-fA-F]%[89abAB]/.test(n)) try{ n=decodeURIComponent(n); }catch(e){}
  if(!/[^\u0000-\u007f]/.test(n) || !window.TextDecoder) return n;
  function again(tab){ var b=[], i, c, k; for(i=0;i<n.length;i++){ c=n.charCodeAt(i); if(c>127){ k=tab.indexOf(n[i]); if(k>=0) c=0x80+k; else if(tab!==CP1252) return null; } if(c>255) return null; b.push(c); }
    try{ return new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(b)); }catch(e){ return null; } }
  var r=again(CP1252) || again(MACROMAN) || again(CP437); if(r) return r;
  // old Hebrew: whole words of à to ú, and none that mixes them with plain letters (so "Café" and "où" stay as they are)
  if(!/[^\u0000-\u00ff]/.test(n) && /[à-ú]{2}/.test(n) && !/[a-zA-Z][à-ú]|[à-ú][a-zA-Z]/.test(n))
    try{ return new TextDecoder('windows-1255').decode(new Uint8Array(n.split('').map(function(x){ return x.charCodeAt(0); }))); }catch(e){}
  return n;
}
// The title without what converters add to a file's name: "Song (320)_no_vocals_split_by_lalalai.mp3" is "Song"
function plainTitle(n){
  var s=n.replace(/\.[a-z0-9]{2,4}$/i,''), r=s.replace(/[_ -]*(no[_ ])?(vocals?|drums?|bass|piano|guitars?|instrumental|other|music)?[_ ]+split[_ ]by[_ ]lalal\.?(ai)?/i,'')
    .replace(/[ _]*[(\[](\d{2,3} ?k?(bps)?|mp3|m4a|hd|hq|4k|official (music |lyrics? )?(video|audio)|(official )?(audio|visuali[sz]er|lyrics?( video)?))[)\]]/gi,'').replace(/[_ ]\d{2,3} ?kbps$/i,'').replace(/_+/g,' ').replace(/ {2,}/g,' ').trim();
  return r || s;
}
function songId(f){ return (f.name||'song')+'|'+(f.size||0)+'|'+(f.lastModified||0); }
function songList(){ return idbReq('files','readonly',function(st){ return st.getAll ? st.getAll() : null; }).then(function(l){ return (l||[]).sort(function(a,b){ return b.last-a.last; }); }); }
function songSave(file, key, dur, id){
  if(!file || !file.size || file.size>SONG_MAX_BYTES) return;
  id=id||songId(file); var now=Date.now(); delete GONE[songTail(key)];
  idbReq('files','readonly',function(st){ return st.get(id); }).then(function(old){
    var rec=old || {id:id, name:file.name, size:file.size, added:now, file:file};
    rec.last=now; rec.key=key; rec.dur=dur; S.songId=id;
    return idbReq('files','readwrite',function(st){ return st.put(rec,id); });
  }).then(function(){ return songList(); }).then(function(l){
    var files=l.filter(function(r){ return !isRecording(r); });   // a recording exists nowhere else: only the person removes it
    files.slice(Math.max(1, SONG_MAX-(l.length-files.length))).forEach(function(r){ songRemove(r); });
    renderSongs();
  });
}
function songRemove(rec){
  var p=[idbReq('files','readwrite',function(st){ return st.delete(rec.id); })];
  if(rec.key){
    var tail=songTail(rec.key);
    p.push(songList().then(function(l){   // the same song under another name keeps them
      if(l.some(function(r){ return r.id!==rec.id && songTail(r.key)===tail; })) return;
      GONE[tail]=1; return cacheTidy(function(k){ return songTail(k)!==tail; });
    }));
  }
  return Promise.all(p);
}
// Drum tracks (about 20 MB a minute) and hits that nothing will open again: of a song that is gone from the list, or made by a
// network that this version no longer uses. keep(key): stays.
function cacheTidy(keep){
  var sweep=function(db, name){ return new Promise(function(res){
    if(!db) return res();
    try{ var tx=db.transaction(name,'readwrite'), st=tx.objectStore(name), q=st.getAllKeys(); tx.oncomplete=tx.onerror=tx.onabort=function(){ res(); };
      q.onsuccess=function(){ (q.result||[]).forEach(function(k){ if(typeof k==='string' && !keep(k)) st.delete(k); }); };
    }catch(e){ res(); } }); };
  return Promise.all([stemDB().then(function(db){ return sweep(db,'stems'); }), songDB().then(function(db){ return sweep(db,'analysis'); })]);
}
function renderSongs(){
  Promise.all([songList(), idbReq('analysis','readonly',function(st){ return st.getAllKeys ? st.getAllKeys() : null; })]).then(function(a){
    var l=a[0], done=(a[1]||[]).map(songTail);
    var box=$('songList'); box.textContent='';
    $('mySongs').hidden=!l.length; $('howto').hidden=!!l.length;   // the three cards explain the app to someone new; after the first song, the songs take their place
    l.forEach(function(r){
      var row=document.createElement('div'); row.className='song'+(r.id===S.songId?' cur':''); row.setAttribute('role','listitem');
      var b=document.createElement('button'); b.type='button'; b.className='open';
      var nm=document.createElement('span'); nm.className='nm'; nm.textContent=plainTitle(niceName(r.name)); b.appendChild(nm);
      var mt=document.createElement('span'); mt.className='meta'; mt.textContent=fmt(r.dur||0)+(done.indexOf(songTail(r.key))>=0 ? ' · '+t('ready') : ''); b.appendChild(mt);
      b.addEventListener('click', function(){
        idbReq('files','readonly',function(st){ return st.get(r.id); }).then(function(rec){
          var f=rec && rec.file;
          if(!f){ setMsg(t('songGone')); songRemove(r).then(renderSongs); return; }
          if(!(f instanceof File)){ try{ f=new File([f], rec.name, {type:f.type||''}); }catch(e){ f.name=rec.name; } }
          loadFile(f, r.id);
        });
      });
      var x=document.createElement('button'); x.type='button'; x.className='del'; x.textContent='×'; x.setAttribute('aria-label', t('removeSong')+': '+niceName(r.name));
      x.addEventListener('click', function(){   // asks once more, on the same button
        if(x.classList.contains('sure')){ songRemove(r).then(renderSongs); return; }
        x.classList.add('sure'); x.textContent=t('delSure');
        setTimeout(function(){ x.classList.remove('sure'); x.textContent='×'; }, 3000);
      });
      row.appendChild(b); row.appendChild(x); box.appendChild(row);
    });
  });
}
if(navigator.storage && navigator.storage.persist) try{ navigator.storage.persist(); }catch(e){}
renderSongs();
// the apps, once they are up: what an older version's network left behind (this one never opens it)
setTimeout(function(){ Promise.resolve(S.htdReady).then(function(){
  if(S.htdTag) return cacheTidy(function(k){ return k.indexOf(S.htdTag)===0 || k.indexOf('umxhq-v1-')===0; });
}).catch(function(){}); }, 4000);

function makeBuffer(left,right,sr){
  var b=S.ctx.createBuffer(2,left.length,sr); b.getChannelData(0).set(left); b.getChannelData(1).set(right); return b;
}
// How far the separation is. If the apps' own one stopped after the start of the song was already open and playing, this one
// goes on quietly: nothing covers the kit, and the line under it tells how far it is.
function sepShow(text, p){
  if(!S.htdEarly){ overlay(true, text, p); return; }
  S.htdProg=p; var pct=Math.floor(100*p); setMsg(pct>=100 ? t('htdLast') : t('htdMore').replace('{n}', pct)); listenReady(pct);
}
function separateDrums(buf, token){
  if(!window.Worker || !window.WebAssembly){ S.sepWhy='no Worker/WebAssembly'; return Promise.resolve(null); }
  var key=songKey(buf), dbP=stemDB();
  sepShow(t('separating'),0.05);
  return dbP.then(function(db){ return stemGet(db,key).then(function(c){ return {db:db,cached:c}; }); }).then(function(o){
    if(o.cached) return makeBuffer(o.cached.left,o.cached.right,o.cached.sampleRate||SEP_SR);
    return to44k(buf, true).then(function(mix){
      if(token!==S.fileToken) return null;
      return separatePool(mix, token).then(function(stem){
        if(stem) stemPut(o.db,key,{left:stem.getChannelData(0),right:stem.getChannelData(1),sampleRate:SEP_SR});
        return stem;
      });
    });
  }).catch(function(e){ console.warn('separation unavailable',e); S.sepWhy='unavailable: '+(e&&e.message||e); return null; });
}
// ---------------- the bigger drum separation, in the apps only: SCNet (starrytong, MIT) ----------------
// HtdSep in native/ios (ScnetCore.swift does the network's STFT and pieces, StikkoNet the network; HTDemucs until 1.6.0, and the names here
// stayed). It separates better than Open-Unmix (hit F1 73.7 -> 77.7 on 540 songs, 77.8 with HTDemucs, December 2026) but
// takes longer, so the song can be played once its start is done (earlyPlay below). On Android HtdSep is
// native/android/StikkoSepPlugin.java, with the same calls, and only on phones that separate a song faster than it plays
// (error SLOW otherwise; S.htdPatient: tests, any speed). Elsewhere, or if it fails, Open-Unmix as before.
// The same network in the browser (scnet-worker.js, from January 2027): an HtdSep of our own, with the same calls, so that everything
// here is one road. The drums come back in the page's own memory, and not as files. Zvi's song Chai Chai: a fill down the toms at 0:07 that
// Open-Unmix had wiped out. Each worker takes about 0.3 GB and one core. A device that is slower than the song (SLOW), or a page that the
// phone closed in the middle twice (localStorage sepBig), stays with Open-Unmix.
var webSep=(function(){
  var STEP=215*1024, LEN=239*1024, FADE=24*1024, RATE=44100, L=null, R=null, n=0, ws=[], out=[], parts=[], heard=null, go=0;
  function past(){ try{ return JSON.parse(localStorage.getItem('sepBig')||'{}')||{}; }catch(e){ return {}; } }
  function note(o){ try{ localStorage.setItem('sepBig', JSON.stringify(Object.assign(past(), o))); }catch(e){} }
  var phone=/iPhone|iPod|Android.*Mobile/.test(navigator.userAgent), pad=/iPad/.test(navigator.userAgent) || navigator.maxTouchPoints>1 && /Mac/.test(navigator.platform||'');
  function copies(){ var hc=navigator.hardwareConcurrency||2, dm=navigator.deviceMemory, k=phone||pad ? 2 : hc>=8 ? 4 : Math.max(1, Math.min(3, hc-1)); if(dm!==undefined) k=Math.min(k, dm>=8 ? 4 : 2); if(hc<4 || past().cut) k=1; return k; }
  function why(){
    var q=past(), simd=false; try{ simd=WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); }catch(e){}
    return !simd || !window.Worker ? 'no SIMD' : q.on==='no' ? 'off' : navigator.webdriver && q.on!=='yes' ? 'a test' : q.slow>=2 && q.ver===APP_VERSION ? 'slow' : q.cut>=2 && q.ver===APP_VERSION ? 'closed in the middle twice' : navigator.deviceMemory<4 || (navigator.hardwareConcurrency||2)<2 ? 'a small device' : '';
  }
  (function(){ var q=past(); if(q.ver!==APP_VERSION) note({ver:APP_VERSION, slow:0, cut:0, busy:0}); else if(q.busy) note({busy:0, cut:(q.cut||0)+1}); })();   // still "busy" when the page opens: it was closed from outside
  window.addEventListener('pagehide', function(){ if(go) note({busy:0}); });
  function end(){ go++; if(ws.length) note({busy:0}); ws.forEach(function(w){ w.terminate(); }); ws=[]; L=R=null; out=[]; parts=[]; return Promise.resolve(); }
  function run(o){
    var me=++go, count=n<=LEN ? 1 : 1+Math.ceil((n-LEN)/STEP), next=0, todo=[], due=0, tail=null, K=Math.min(copies(), count), t0=performance.now(), spent=[], began=0, falls=0, i; for(i=0;i<count;i++) todo.push(i);
    note({busy:1});
    return new Promise(function(res, rej){
      function stop(e){ if(me!==go) return; ws.forEach(function(w){ w.terminate(); }); ws=[]; note({busy:0}); rej(e); }
      function give(w){ if(!todo.length){ w.cur=-1; return; } var i=w.cur=todo.shift(), a=i*STEP, l=new Float32Array(LEN), r=new Float32Array(LEN); l.set(L.subarray(a, Math.min(n,a+LEN))); r.set(R.subarray(a, Math.min(n,a+LEN))); w.postMessage({i:i, l:l, r:r}, [l.buffer, r.buffer]); }
      function join(){                                  // the pieces that are next in the song, cross-faded into one another
        var some=false, i; while(out[next]){ var p=out[next], a=next*STEP, last=next===count-1, k=last ? n-a : STEP; out[next]=null;
          if(tail) for(i=0;i<FADE && i<k;i++){ var f=(i+1)/(FADE+1); p.l[i]=p.l[i]*f+tail.l[i]*(1-f); p.r[i]=p.r[i]*f+tail.r[i]*(1-f); }
          tail=last ? null : {l:p.l.slice(STEP, STEP+FADE), r:p.r.slice(STEP, STEP+FADE)}; parts.push({from:a, to:a+k, l:p.l, r:p.r}); next++; some=true; }
        if(some && heard) heard();
        if(next===count){ ws.forEach(function(w){ w.terminate(); }); ws=[]; var s=(performance.now()-t0)/1000; note({busy:0, slow:0}); res({secs:s, model:s, dsp:0}); }
      }
      function drop(w, e){                              // a copy that did not get its memory: the others go on, and the last one is tried once more
        if(w.cur>=0) todo.unshift(w.cur); w.terminate(); ws=ws.filter(function(x){ return x!==w; }); K=Math.max(1, ws.length); console.warn('scnet-worker', e);
        if(!ws.length){ if(++falls>2) return stop(new Error(e)); setTimeout(function(){ if(me===go) spawn(); }, 500*falls); return; } ws.forEach(function(x){ if(x.cur<0) give(x); });
      }
      function spawn(){
        var w; try{ w=new Worker('scnet-worker.js'); }catch(e){ return stop(e); } w.cur=-1; ws.push(w);
        w.onerror=function(e){ if(me===go) drop(w, 'worker: '+(e && e.message)); };
        w.onmessage=function(e){ var m=e.data; if(me!==go) return;
          if(m.type==='load'){ if(!due) sepShow(t('loadingModel'), 0.05*m.p); }
          else if(m.type==='up'){ if(!began){ began=1; t0=performance.now(); for(var k=1;k<K;k++) spawn(); } }   // (the first one alone: it brings the network)
          else if(m.type==='error') drop(w, m.message);
          else { due++; w.cur=-1; out[m.i]={l:m.l, r:m.r}; spent.push(m.ms); var best=Math.min.apply(null, spent)/1000/K;
            if(!(o && o.patient) && due<count && (due===1 && best>STEP/RATE || due===3 && best>0.6*STEP/RATE)){ note({slow:(past().slow||0)+1}); var x=new Error('too slow: '+best.toFixed(1)+' s a piece'); x.code='SLOW'; return stop(x); }
            give(w); join(); }
        }; give(w);
      }
      spawn();
    });
  }
  return {raw:true, why:why, copies:copies, available:function(){ var w=why(); return Promise.resolve({ok:!w, why:w, tag:'scweb1-'}); },
    begin:function(o){ end(); n=o.n; return Promise.resolve(); }, take:function(l, r){ L=l; R=r; return Promise.resolve(); }, run:run, end:end,
    addListener:function(_, f){ heard=f; return Promise.resolve({remove:function(){ heard=null; }}); },
    parts:function(o){ parts=parts.filter(function(p){ return p.from>=o.from; }); return Promise.resolve({parts:parts.slice()}); }};
})();
var HTD=null;
(function(){
  var C=window.Capacitor;
  if(C && C.isNativePlatform && C.isNativePlatform()){ if(!(C.isPluginAvailable && C.isPluginAvailable('HtdSep'))) return; HTD=C.Plugins.HtdSep||C.registerPlugin('HtdSep'); }
  else if(webSep.why()) return; else HTD=webSep;
  S.htdReady=HTD.available().then(function(r){
    if(!r || !r.ok){ console.warn('HtdSep not used:', r && r.why); return false; }
    S.htdTag=r.tag||'htd1-';   // stored drum tracks and hits: apart for each network
    return fetch('models/htd/hits.json').then(function(x){ if(!localOk(x)) throw new Error('hits.json '+x.status); return x.text(); })
      .then(function(txt){ S.htdModel=JSON.parse(txt); S.htdModelVer='m'+mark(txt); S.htdOk=true; return true; });   // (a new model: songs are analysed again)
  }).catch(function(e){ console.warn('HtdSep not used:', e); return false; });
})();
function htdStop(){
  if(S.htdRun){ S.htdRun=false; try{ HTD.end(); }catch(e){} }
  if(S.htdH){ try{ S.htdH.remove(); }catch(e){} S.htdH=null; }
}
// the song goes over as text: 16-bit samples as base64 (little-endian, as the phone)
function b64i16(f, at, k){
  var a=new Int16Array(k), i, v;
  for(i=0;i<k;i++){ v=Math.round(f[at+i]*32768); a[i]=v>32767?32767:(v<-32768?-32768:v); }
  var u=new Uint8Array(a.buffer), s='', C=0x8000;
  for(i=0;i<u.length;i+=C) s+=String.fromCharCode.apply(null, u.subarray(i, i+C));
  return btoa(s);
}
// "drums only" and "no drums" wait for the whole drum track: shown (and greyed, with how far it is) while the song
// can already be played, then usable
function listenReady(pct){
  var ready = pct>=100;
  Array.prototype.forEach.call(document.querySelectorAll('#listen button'), function(b){
    if(b.dataset.mode==='mix') return;
    b.disabled=!ready; b.textContent=t(b.dataset.mode)+(ready||pct<0?'':' · '+pct+'%');
  });
  if(pct>=0) $('listen').hidden=false;
  paintExp();
}
// the notation is exported once the hits of the whole song are in: until then the button is grey, and while the start of the
// song is already playing it tells how far it is
function paintExp(){
  $('expBtn').disabled=!!(S.htdEarly || S.htdPart || S.loading || S.mode!=='buffer');
  $('expBtn').querySelector('span').textContent=t('expBtn')+(S.htdEarly ? ' · '+Math.min(99, Math.floor(100*(S.htdProg||0)))+'%' : '');
}
// The drum track, as the phone separates it: begin, the song in pieces, run; each piece of the song that is done
// comes back as a file (parts), read with fetch. onPart(stem, n, mono): its first n samples are done (mono: the
// same as one channel, for the hit analysis), the rest still silent. S.htdProg: how far, 0..1.
function separateHtd(buf, token, onPart){
  var key=songKey(buf,S.htdTag), dbP=stemDB();
  overlay(true,t('separating'),0.05);
  return dbP.then(function(db){ return stemGet(db,key).then(function(c){ return {db:db,cached:c}; }); }).then(function(o){
    if(o.cached) return makeBuffer(o.cached.left,o.cached.right,o.cached.sampleRate||SEP_SR);
    return to44k(buf, true).then(function(mix){
      if(token!==S.fileToken) return null;
      var n=mix.left.length, stem=S.ctx.createBuffer(2,n,SEP_SR), oL=stem.getChannelData(0), oR=stem.getChannelData(1);
      var mono=new Float32Array(n), STEP=1<<18, got=0, pulling=null, C=window.Capacitor;
      htdStop(); S.htdRun=true; S.htdProg=0;
      var live=function(){ return token===S.fileToken && S.htdRun; };
      function read(p){
        if(p.l){ var q=p.to-p.from; oL.set(p.l.subarray(0,q), p.from); oR.set(p.r.subarray(0,q), p.from); for(var z=p.from;z<p.to;z++) mono[z]=(oL[z]+oR[z])/2; return Promise.resolve(); }   // (webSep)
        return fetch(C.convertFileSrc ? C.convertFileSrc(p.url) : p.url).then(function(x){ return x.arrayBuffer(); }).then(function(ab){
          var k=p.to-p.from;
          if(ab.byteLength!==4*k) throw new Error('drums file '+ab.byteLength+' bytes, not '+(4*k));
          var a=new Int16Array(ab, 0, k), b=new Int16Array(ab, 2*k, k), i, j;
          for(i=0;i<k;i++){ j=p.from+i; oL[j]=a[i]/32768; oR[j]=b[i]/32768; mono[j]=(oL[j]+oR[j])/2; }
        });
      }
      // every piece that is done and not read yet, in order (a missed "ready" changes nothing)
      function pull(){
        if(pulling) return pulling;
        pulling=HTD.parts({from:got}).then(function(r){
          var list=(r && r.parts || []).sort(function(x,y){ return x.from-y.from; });
          return list.reduce(function(p, part){ return p.then(function(){
            if(!live() || part.from!==got) return;
            return read(part).then(function(){
              got=part.to; S.htdProg=got/n;
              if(!S.htdEarly) overlay(true, t('separating'), 0.05+0.75*got/n);
              if(onPart) onPart(stem, got, mono);
            });
          }); }, Promise.resolve());
        }).then(function(){ pulling=null; }, function(e){ pulling=null; throw e; });
        return pulling;
      }
      function put(at){
        if(!live()) return Promise.reject(new Error('stopped'));
        if(HTD.raw) return HTD.take(mix.left, mix.right);
        if(at>=n) return Promise.resolve();
        var k=Math.min(STEP, n-at);
        return HTD.put({at:at, l:b64i16(mix.left,at,k), r:b64i16(mix.right,at,k)}).then(function(){ return put(at+k); });
      }
      return HTD.begin({n:n}).then(function(){ return put(0); })
        .then(function(){
          mix=null;   // the phone has the song now: let its copy go
          return HTD.addListener('ready', function(){ pull().catch(function(e){ console.warn('drums part', e); }); });
        })
        .then(function(h){ S.htdH=h; return HTD.run(S.htdPatient ? {patient:true} : {}); })
        .then(function(r){
          S.htdStats=r && {secs:+(r.secs||0).toFixed(1), model:+(r.model||0).toFixed(1), dsp:+(r.dsp||0).toFixed(2), song:Math.round(n/SEP_SR)};
          if(S.htdStats && S.htdStats.secs>=1) try{ localStorage.setItem('drumSepStat', JSON.stringify(S.htdStats)); }catch(e){}   // (shown in About)
          console.log('HtdSep: '+Math.round(n/SEP_SR)+' s of song in '+(r && r.secs ? r.secs.toFixed(1) : '?')+' s (network '+(r && r.model ? r.model.toFixed(1) : '?')+' s, the rest '+(r && r.dsp ? r.dsp.toFixed(2) : '?')+' s)');
          return (function fin(tries){ return pull().then(function(){ if(live() && got<n && tries<20) return new Promise(function(ok){ setTimeout(ok, 100); }).then(function(){ return fin(tries+1); }); }); })(0);
        })
        .then(function(){
          var ok=live() && got>=n; htdStop();
          if(!ok) return null;
          S.htdMono=mono;
          stemPut(o.db,key,{left:oL,right:oR,sampleRate:SEP_SR});
          return stem;
        });
    });
  }).catch(function(e){
    if(token!==S.fileToken) return null;   // stopped for another song: nothing went wrong
    if(e && e.code==='SLOW') S.htdOk=false;   // this phone: Open-Unmix from now on (until the app is opened again)
    htdStop(); console.warn('HtdSep failed', e && (e.message||e.code) || e); S.sepWhy='htd: '+(e&&(e.message||e.code)||e); return null;
  });
}
// Play before the whole song is separated: once its first 20 s are, the hits found there are shown and the song
// can be played. The hits are found on, from 25 s before where they end (the first 10 only for company), when the playing (or a
// jump ahead) comes within 30 s of that place, and every 90 s of song otherwise. The whole song's analysis replaces them at the end.
var E_RUN=false, E_BACK=25, E_WARM=10;
function earlyPlay(token, mixP, anaP, onUp){
  var E={busy:false, at:0, mix:null, cached:null, hits:[]};
  mixP.then(function(rm){ E.mix=rm; }, function(){});
  anaP.then(function(a){ E.cached=a; }, function(){});
  E.part=function(stem, got, mono){
    if(token!==S.fileToken) return;
    if(S.htdEarly && got<stem.length){
      var pct=Math.floor(100*got/stem.length);
      setMsg(t('htdMore').replace('{n}', pct)); listenReady(pct);
    }
    if(E.busy || got>=stem.length*0.97) return;   // (so near the end, the whole song's own analysis is next)
    var pos = S.playing ? heardPos(performance.now()) : (S.offset||0), sr=SEP_SR;
    var due = !E.at ? got>=20*sr : (got>=E.at+10*sr && (pos+30)*sr>E.at) || got>=E.at+90*sr;
    if(!due) return;
    E.busy=true;
    var sec=got/sr, off=Math.max(0, E.at/sr-E_BACK), from=Math.round(off*sr), run=function(){ E_RUN=true; try{ return runWorker(mono.slice(from, got), sr, token, true, null, 1, S.htdModel, S.buffer, off, lowSides(stem, from, got)); } finally{ E_RUN=false; } };
    var hitsP = E.cached ? Promise.resolve({hits:E.cached.hits, bpm:E.cached.bpm, beats:E.cached.beats, bars:E.cached.bars})
      : run().then(function(rs){
          var rm=E.mix, cut=function(a){ return (a||[]).filter(function(h){ return h.t < sec-0.3 && h.t>=off; }); }, turn=off ? off+E_WARM : 0;
          if(off){ rs.hits.forEach(function(h){ h.t+=off; }); rs.onsets=(rs.onsets||[]).map(function(x){ return x+off; }); rs.beats=[]; }
          var hits = rm ? crowdGate(timeFix(mergeHits(rs.hits, cut(rm.hits).map(function(h){ return Object.assign({},h); }), rs.onsets||[], rs.model==='real')), rm.crowd) : timeFix(rs.hits);   // (copies: timeFix moves them)
          E.hits=E.hits.filter(function(h){ return h.t<turn; }).concat(cut(hits).filter(function(h){ return h.t>=turn; }));
          var o={hits:E.hits.map(function(h){ return Object.assign({},h); }), bpm:rs.bpm||(rm&&rm.bpm)||0, beats:(rs.beats&&rs.beats.length?rs.beats:(rm&&rm.beats))||[]};
          return findBars(o.hits, sec, token).then(function(b){ o.bars=b; return o; });
        });
    hitsP.then(function(res){
      if(token!==S.fileToken || !S.loading && !S.htdEarly) return;
      S.hits=res.hits; S.hits.forEach(function(h){ if(h.a==='bell') h.a='bow'; }); setBars(res); if(res.bars) S.hits=steadyHand(S.hits, S.beats);
      buildTimeline(); updateInfo();
      if(!S.htdEarly){ S.htdEarly=true; S.loading=false; overlay(false); enableControls(true); onUp(); }
      $('editBtn').disabled=true; $('practice').hidden=true;   // until the whole song's hits are in
      E.at=got; sepShow('', S.htdProg);
    }).catch(function(e){ console.warn('early hits', e); }).then(function(){ E.busy=false; });
  };
  return E;
}
// The model runs on one core, and phones have 6 to 8: run a few copies side by side, each on its own piece
// of the song (about 6.5 s, neighbours overlap by 0.9 s and are cross-faded). Each copy needs memory, so
// phones with less of it get fewer. If a copy fails to start (out of memory), the others carry on.
// measured, 4-minute song: about 0.5 GB at the peak with one copy, 0.75 with two, 1 with three; so 3 copies only
// on phones with 8 GB or more, 2 from 4 GB, 1 below (and there the two analyses run one after the other too)
var SEP_CHUNK=1024*280, SEP_OVL=1024*40;
function sepPoolSize(){
  var hc=navigator.hardwareConcurrency||2, dm=navigator.deviceMemory, k=Math.max(1, Math.min(3, hc-1));
  if(dm===undefined) k=Math.min(k,2); else if(dm<4) k=1; else if(dm<8) k=Math.min(k,2);
  if(S.sepMax) k=Math.min(k,S.sepMax);
  return k;
}
function stopSeparation(){ (S.sepWorkers||[]).forEach(function(w){ try{ w.terminate(); }catch(e){} }); S.sepWorkers=[]; htdStop(); }
function separatePool(mix, token){
  var L=mix.left, R=mix.right, length=L.length, starts=[];
  for(var s0=0;;s0+=SEP_CHUNK-SEP_OVL){ starts.push(s0); if(s0+SEP_CHUNK>=length) break; }
  // the fade-out of one piece and the fade-in of the next add up to exactly 1, so no weights to divide by
  // the pieces are added straight into the drum track's own buffer (no copy at the end)
  var total=starts.length, stem=S.ctx.createBuffer(2,length,SEP_SR), outL=stem.getChannelData(0), outR=stem.getChannelData(1);
  var K=Math.min(sepPoolSize(), total), queue=starts.map(function(_,i){ return i; }), done=0, finished=false, loadP=0;
  stopSeparation();
  return new Promise(function(res){
    function end(val, why){ if(finished) return; finished=true; stopSeparation(); if(why) S.sepWhy=why; res(val); }
    function give(w){ if(!queue.length){ w.cur=-1; return; } var i=queue.shift(), a=starts[i], b=Math.min(length,a+SEP_CHUNK);
      var l=L.slice(a,b), r=R.slice(a,b); w.cur=i; w.postMessage({type:'chunk', idx:i, l:l, r:r},[l.buffer,r.buffer]); }
    function drop(w, why){
      if(w.cur>=0) queue.unshift(w.cur); w.cur=-1; try{ w.terminate(); }catch(e){}
      S.sepWorkers=S.sepWorkers.filter(function(x){ return x!==w; });
      console.warn('separation worker stopped', why);
      if(!S.sepWorkers.length){
        if(tries>=2 || ++falls>30) return end(null, why);   // (tries: since the last piece that came out)
        // a new worker: it asks again for an engine or a model that did not come down, or, if they were already at work
        // (out of memory, or WebKit's own fault), it goes on alone from the piece that failed
        tries++; more=done>0 || loadP>=0.18;
        setTimeout(function(){ if(finished) return; if(token!==S.fileToken){ finished=true; return res(null); } spawn(); }, done ? 200 : 1500*tries);
        return;
      }
      S.sepWorkers.forEach(function(x){ if(x.cur<0) give(x); });
    }
    function got(w, m){
      var a=starts[m.idx], yL=m.yL, yR=m.yR, n=yL.length, b=a+n, i, f;
      for(i=0;i<n;i++){ f=1; if(a!==0 && i<SEP_OVL) f=(i+0.5)/SEP_OVL; if(b<length && i>=n-SEP_OVL) f=Math.min(f,(n-i-0.5)/SEP_OVL);
        outL[a+i]+=yL[i]*f; outR[a+i]+=yR[i]*f; }
      done++; tries=0; sepShow(t('separating'), 0.05+0.75*(0.18+0.8*done/total));
      if(done===total) return end(stem);
      give(w);
    }
    // the first copy starts alone: the first time, it downloads the model and keeps it on the phone, and the
    // others then load it from there (and their start-up memory does not all land at once)
    var more=false, tries=0, falls=0;
    function spawn(){
      var w; try{ w=new Worker('separator-worker.js'); }catch(e){ if(!S.sepWorkers.length) end(null, 'worker: '+e.message); return; }
      w.cur=-1; S.sepWorkers.push(w);
      w.onmessage=function(e){ var m=e.data;
        if(finished) return;
        if(token!==S.fileToken) return end(null);
        if(m.type==='progress'){
          if(!done && m.progress>loadP){ loadP=m.progress; sepShow(t('loadingModel'), 0.05+0.75*loadP); }
          if(m.progress>=0.12 && !more){ more=true; for(var k=1;k<K;k++) spawn(); }
        }
        else if(m.type==='chunk') got(w, m);
        else if(m.type==='error') drop(w, 'model: '+m.message);
      };
      w.onerror=function(e){ if(!finished) drop(w, 'worker error: '+(e&&e.message)); };
      give(w);
    }
    S.sepWorkers=[]; spawn();
  });
}
// kick / snare / hi-hat from the drum track; toms and cymbals from the full song.
// Where the full song hears a tom, a snare or kick the drum track placed at that moment is the same tom.
// After drum separation the attacks come out a few ms late, by drum (median, whole app on 60 held-out songs:
// kick +8, snare +6, closed hi-hat +5, crash +9, ride +3, toms about 0). Most of that is taken off here,
// so what you see lands with what you hear.
var TIME_FIX=[0.007, 0.0045, 0.004, 0.0025, 0, 0, 0, 0.0025, 0.007, 0.007];
function timeFix(hits){
  hits.forEach(function(h){ h.t=Math.max(0, h.t-(TIME_FIX[h.d]||0)); });
  return hits.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
}
function mergeHits(stemHits, mixHits, stemOnsets, stemAll){
  if(stemAll) return mergeStemAll(stemHits, mixHits, stemOnsets);
  var near=function(arr,t,ds){ return arr.some(function(h){ return ds.indexOf(h.d)>=0 && Math.abs(h.t-t)<0.03; }); };
  // a tom from the full song counts only if the drum track also has an attack there (vocals and synths ring like toms)
  var toms=mixHits.filter(function(h){ return h.d>=4 && h.d<=6 && stemOnsets.some(function(o){ return Math.abs(o-h.t)<0.04; }); });
  var out=stemHits.filter(function(h){
    if(h.d>=4) return false;
    if((h.d===1||h.d===0) && near(toms,h.t,[4,5,6]) && !near(mixHits,h.t,[h.d])) return false;
    return true;
  });
  var cyms=mixHits.filter(function(h){ return h.d>=7 && stemHits.some(function(x){ return Math.abs(x.t-h.t)<0.03; }); });
  // the same cymbal heard as a hi-hat in the drum track: keep the full song's reading
  out=out.filter(function(h){ return !((h.d===2||h.d===3) && cyms.some(function(c){ return Math.abs(c.t-h.t)<0.03; })); });
  toms.forEach(function(h){ out.push(h); }); cyms.forEach(function(h){ out.push(h); });
  out.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
  return out;
}
// with the network trained on real drumming, the drum track decides every drum; the full song only adds a
// crash (or tom) that the separation lost, where the drum track still has an attack and nothing similar
var MERGE_ADD = {crash:false, tom:false};   // of the crashes that only the full song's old rules heard, 1 in 100 was real (360 songs, December 2026)
function mergeStemAll(stemHits, mixHits, stemOnsets){
  var fam=function(d){ return d>=4&&d<=6 ? 'tom' : (d>=8 ? 'crash' : (d===7 ? 'ride' : null)); };
  var out=stemHits.slice();
  mixHits.forEach(function(h){ var f=fam(h.d); if(!f || !MERGE_ADD[f]) return;
    if(!stemOnsets.some(function(o){ return Math.abs(o-h.t)<0.04; })) return;
    if(out.some(function(x){ var g=fam(x.d); return g && Math.abs(x.t-h.t)<0.05 && (g===f || (g==='ride'&&f==='crash')); })) return;
    out.push(h); });
  out.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
  return out;
}
// "drums only", cleaned: the separated drum track still carries a little of the voice, bass and instruments,
// mostly audible between hits. Open the track at every attack the detector found, let it ring twice as long as that
// drum rings, and turn it down by 9 dB in between. (Until 0.37.0: once as long and 20 dB. Measured against known
// drums, that and the full mask below also cut 4-6 dB of the drums' own ring, which made them choppy and metallic.)
var RING={0:0.14, 1:0.18, 2:0.07, 3:0.45, 4:0.35, 5:0.35, 6:0.4, 7:0.8, 8:1.2, 9:1.2};
// spectral re-mask, in a background worker: wherever the rest of the song is stronger than the drums at a given
// frequency and moment, that spot of the drum track is turned down (Wiener mask |D|^2 / (|D|^2 + A |R|^2); A = 0.3:
// softer than the plain mask, keeps the ring of the drums and still pushes the rest of the song down 3-6 dB)
var REMASK_SRC = function(){
  var A=0.3, N=2048, H=512, win=new Float32Array(N); for(var i=0;i<N;i++) win[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
  var rev=new Uint32Array(N), bits=11; for(i=0;i<N;i++){ var r=0,v=i; for(var k=0;k<bits;k++){ r=(r<<1)|(v&1); v>>=1; } rev[i]=r; }
  var cs=new Float64Array(N/2), sn=new Float64Array(N/2); for(i=0;i<N/2;i++){ cs[i]=Math.cos(2*Math.PI*i/N); sn[i]=Math.sin(2*Math.PI*i/N); }
  function fft(re,im,inv){ for(var i=0;i<N;i++){ var j=rev[i]; if(j>i){ var t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
    for(var size=2;size<=N;size<<=1){ var hs=size>>1, step=N/size; for(var s=0;s<N;s+=size){ for(var j2=s,k=0;j2<s+hs;j2++,k+=step){ var l=j2+hs, c=cs[k], si=inv?-sn[k]:sn[k];
      var tr=re[l]*c+im[l]*si, ti=im[l]*c-re[l]*si; re[l]=re[j2]-tr; im[l]=im[j2]-ti; re[j2]+=tr; im[j2]+=ti; } } } }
  // both channels at once: the drums of both channels go through one FFT (left real, right imaginary), the rest
  // of the song through another, and the masked drums come back through one inverse: 3 FFTs a frame, not 6
  onmessage=function(e){
    var d=e.data, xL=d.drums[0], xR=d.drums[1]||d.drums[0], mL=d.mix[0], mR=d.mix[1]||d.mix[0], n=xL.length;
    var yL=new Float32Array(n), yR=new Float32Array(n), norm=new Float32Array(n);
    var ar=new Float64Array(N), ai=new Float64Array(N), br=new Float64Array(N), bi=new Float64Array(N), zr=new Float64Array(N), zi=new Float64Array(N);
    var total=Math.ceil((n+N-H)/H), cnt=0, q, i, k;
    for(var p=-N+H;p<n;p+=H){
      for(i=0;i<N;i++){ q=p+i; var w=win[i], ok=(q>=0&&q<n), dl=ok?xL[q]:0, dr=ok?xR[q]:0, ml=(ok&&q<mL.length)?mL[q]:0, mr=(ok&&q<mR.length)?mR[q]:0;
        ar[i]=dl*w; ai[i]=dr*w; br[i]=(ml-dl)*w; bi[i]=(mr-dr)*w; }
      fft(ar,ai,false); fft(br,bi,false);
      for(k=0;k<=N/2;k++){ var nk=(N-k)&(N-1);
        var a1=ar[k], a2=ai[k], a3=ar[nk], a4=-ai[nk], b1=br[k], b2=bi[k], b3=br[nk], b4=-bi[nk];
        var DLr=0.5*(a1+a3), DLi=0.5*(a2+a4), DRr=0.5*(a2-a4), DRi=-0.5*(a1-a3);
        var RLr=0.5*(b1+b3), RLi=0.5*(b2+b4), RRr=0.5*(b2-b4), RRi=-0.5*(b1-b3);
        var pdl=DLr*DLr+DLi*DLi, gl=pdl/(pdl+A*(RLr*RLr+RLi*RLi)+1e-12), pdr=DRr*DRr+DRi*DRi, gr=pdr/(pdr+A*(RRr*RRr+RRi*RRi)+1e-12);
        var lr=DLr*gl, li=DLi*gl, rr=DRr*gr, ri=DRi*gr;
        zr[k]=lr-ri; zi[k]=li+rr;
        if(k>0&&k<N/2){ zr[N-k]=lr+ri; zi[N-k]=rr-li; }
      }
      fft(zr,zi,true);
      for(i=0;i<N;i++){ q=p+i; if(q>=0&&q<n){ var w2=win[i]; yL[q]+=zr[i]/N*w2; yR[q]+=zi[i]/N*w2; norm[q]+=w2*w2; } }
      if((cnt++)%400===0) postMessage({type:'progress', p:cnt/total});
    }
    for(i=0;i<n;i++) if(norm[i]>1e-6){ yL[i]/=norm[i]; yR[i]/=norm[i]; }
    postMessage({type:'done', out:[yL,yR]}, [yL.buffer,yR.buffer]);
  };
};
function remaskDrums(){
  return to44k(S.buffer).then(function(mix){
    var st=S.stem, drums=[new Float32Array(st.getChannelData(0)), new Float32Array(st.getChannelData(1))];
    return new Promise(function(res){
      var url=URL.createObjectURL(new Blob(['('+REMASK_SRC.toString()+')()'],{type:'text/javascript'})), w;
      try{ w=new Worker(url); }catch(e){ return res(null); }
      w.onmessage=function(e){ var m=e.data;
        if(m.type==='progress') overlay(true,t('cleaning'),0.05+0.9*m.p);
        else if(m.type==='done'){ w.terminate(); URL.revokeObjectURL(url); res(m.out); } };
      w.onerror=function(){ try{w.terminate();}catch(_){} res(null); };
      w.postMessage({drums:drums, mix:[mix.left,mix.right]}, [drums[0].buffer,drums[1].buffer,mix.left.buffer,mix.right.buffer]);
    });
  });
}
// ---------------- practice: slower without changing pitch, and loop a part ----------------
// WSOLA time-stretch, in a background worker: the song is cut into overlapping 46 ms pieces that are laid
// further apart; each piece is shifted a little (up to 9 ms) to line up with the one before it, so the
// sound keeps its pitch and stays smooth. Both channels use the same shifts.
// The song goes to the worker, and the slowed song comes back, in blocks of about 20 s: a whole song and its
// slowed copy at once, twice over, closed the iPhone app at 50% (0.25.0, a 7-minute song: about 1.5 GB).
var STRETCH_SRC = function(){
  var J=null;
  self.onmessage=function(e){
    var d=e.data;
    if(d.type==='start'){
      var sr=d.sr, N=sr>30000?1024:512, win=new Float32Array(N);
      for(var i=0;i<N;i++) win[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
      J={rate:d.rate, n:d.n, N:N, Hs:N/2, Ha:N/2*d.rate, tol:Math.round(N*0.19), win:win, D:4,
         outLen:Math.ceil(d.n/d.rate)+N, len:0, k:0, prev:0,
         base:0, have:0, cap:3*d.block+4*N, L:null, R:null, M:null,     // the part of the song in hand: base..have
         oBase:0, oCap:d.block+2*N, oL:null, oR:null, block:d.block, asked:false};
      J.frames=Math.floor((J.outLen-N)/J.Hs); J.len=Math.min(J.outLen, Math.round(d.n/d.rate));
      J.L=new Float32Array(J.cap); J.R=new Float32Array(J.cap); J.M=new Float32Array(J.cap);
      J.oL=new Float32Array(J.oCap); J.oR=new Float32Array(J.oCap);
      return;
    }
    if(d.type==='in'){
      // keep only what the coming pieces can still use: from a little before the current place
      var keep=Math.max(J.base, Math.min(J.prev, Math.round(J.k*J.Ha)) - 2*J.tol - J.N);
      if(keep>J.base){ var off=keep-J.base, cnt=J.have-keep; J.L.copyWithin(0,off,off+cnt); J.R.copyWithin(0,off,off+cnt); J.M.copyWithin(0,off,off+cnt); J.base=keep; }
      var at=J.have-J.base, k2=d.L.length;
      if(at+k2>J.cap){ var g=at+k2+J.block, nL=new Float32Array(g), nR=new Float32Array(g), nM=new Float32Array(g);
        nL.set(J.L.subarray(0,at)); nR.set(J.R.subarray(0,at)); nM.set(J.M.subarray(0,at)); J.L=nL; J.R=nR; J.M=nM; J.cap=g; }
      J.L.set(d.L,at); J.R.set(d.R,at);
      for(var q=0;q<k2;q++) J.M[at+q]=d.L[q]+d.R[q];
      J.have+=k2; J.asked=false;
      run();
    }
  };
  function emit(upto, last){   // the slowed song before upto is final: send it
    var cnt=Math.min(upto, J.len)-J.oBase;
    if(cnt<=0 && !last) return;
    if(cnt>0){
      var a=J.oL.slice(0,cnt), b=J.oR.slice(0,cnt);
      self.postMessage({type:'out', at:J.oBase, L:a, R:b}, [a.buffer, b.buffer]);
      var rest=J.oCap-cnt; J.oL.copyWithin(0,cnt); J.oR.copyWithin(0,cnt); J.oL.fill(0,rest); J.oR.fill(0,rest); J.oBase+=cnt;
    }
    if(last) self.postMessage({type:'done', len:J.len});
  }
  function run(){
    var n=J.n, N=J.N, Hs=J.Hs, tol=J.tol, D=J.D, Lc=Hs, L=J.L, R=J.R, M=J.M, B=J.base, win=J.win, all=J.have>=n;
    function corr(a,b,step){ var s=0; a-=B; b-=B; for(var j=0;j<Lc;j+=step) s+=M[a+j]*M[b+j]; return s; }
    for(;J.k<J.frames;J.k++){
      var k=J.k, target=Math.round(k*J.Ha), pos=target;
      if(!all && target+tol+N+Hs+Lc>=J.have){   // the next piece needs more of the song
        if(!J.asked){ J.asked=true; self.postMessage({type:'need'}); }
        emit(k*Hs, false); self.postMessage({type:'progress', p:k/J.frames}); return;
      }
      if(k>0){
        var nat=J.prev+Hs, lo=Math.max(0,target-tol), hi=Math.min(n-N-1,target+tol), best=-Infinity, bp=target;
        if(nat+Lc<n && hi>lo){
          for(var d=lo; d<=hi; d+=D){ var c=corr(nat,d,4); if(c>best){best=c;bp=d;} }
          var lo2=Math.max(lo,bp-D+1), hi2=Math.min(hi,bp+D-1); best=-Infinity;
          for(d=lo2; d<=hi2; d++){ c=corr(nat,d,2); if(c>best){best=c;pos=d;} }
        }
      }
      if(pos+N>n) break;
      var o=k*Hs-J.oBase, p0=pos-B;
      if(o+N>J.oCap) emit(k*Hs, false), o=k*Hs-J.oBase;
      for(var i=0;i<N;i++){ var w=win[i]; J.oL[o+i]+=L[p0+i]*w; J.oR[o+i]+=R[p0+i]*w; }
      J.prev=pos;
    }
    emit(J.len, true);
  }
};
var SPEEDS=[1,0.9,0.75,0.6,0.5], LAND_MQ=window.matchMedia('(orientation: landscape) and (max-height: 540px)');
if(LAND_MQ.addEventListener) LAND_MQ.addEventListener('change', function(){ paintLoop(); });
S.rate=1; S.str=[]; S.loop=null;
function stretchFind(base, rate){ for(var i=0;i<S.str.length;i++) if(S.str[i].base===base && S.str[i].rate===rate) return S.str[i].buf; return null; }
function stretchedOrPlain(){ var base=playBuffer(), r=S.rate||1; return r===1 ? base : (stretchFind(base,r) || base); }
function prepareStretch(){
  var base=playBuffer(), rate=S.rate||1;
  if(rate===1 || stretchFind(base,rate)) return Promise.resolve(true);
  S.str=[];   // the other speeds' copies first: memory for this one
  if(S.strWorker){ try{ S.strWorker.terminate(); }catch(e){} S.strWorker=null; }
  var label=t('slowing').replace('{n}', Math.round(rate*100)+'%'), n=base.length, sr=base.sampleRate, BLOCK=1<<20, sent=0;
  var c0=base.getChannelData(0), c1=base.numberOfChannels>1?base.getChannelData(1):c0;
  overlay(true,label,0.02);
  return new Promise(function(res){
    var url=URL.createObjectURL(new Blob(['('+STRETCH_SRC.toString()+')()'],{type:'text/javascript'})), w, out=null, ended=false;
    var fail=function(){ if(ended) return; ended=true; try{w.terminate();}catch(_){} URL.revokeObjectURL(url); S.strWorker=null; overlay(false); res(false); };
    try{ w=new Worker(url); }catch(e){ URL.revokeObjectURL(url); overlay(false); return res(false); }
    S.strWorker=w;
    try{ out=S.ctx.createBuffer(2, Math.max(1,Math.round(n/rate)), sr); }catch(e){ return fail(); }
    var o0=out.getChannelData(0), o1=out.getChannelData(1);
    function send(){   // the next block of the song (copied: the song itself stays playable)
      if(sent>=n) return;
      var k=Math.min(BLOCK, n-sent), a=c0.slice(sent, sent+k), b=c1.slice(sent, sent+k);
      w.postMessage({type:'in', L:a, R:b}, [a.buffer, b.buffer]); sent+=k;
    }
    w.onmessage=function(e){ var m=e.data;
      if(S.strWorker!==w) return fail();
      if(m.type==='need') send();
      else if(m.type==='progress') overlay(true,label,0.02+0.96*m.p);
      else if(m.type==='out'){ var k=Math.min(m.L.length, o0.length-m.at); if(k>0){ o0.set(m.L.subarray(0,k), m.at); o1.set(m.R.subarray(0,k), m.at); } }
      else if(m.type==='done'){ ended=true; w.terminate(); URL.revokeObjectURL(url); S.strWorker=null;
        S.str.push({base:base, rate:rate, buf:out}); overlay(false); res(true); } };
    w.onerror=fail;
    w.postMessage({type:'start', rate:rate, sr:sr, n:n, block:BLOCK});
    send(); send();
  });
}
// changing speed or loop while playing: carry on from the same spot of the song
// S.strPlay: the song goes on by itself once the slowed copy is made; S.strN: only the last speed asked for counts
S.strPlay=false; S.strN=0;
function stopStretch(){ S.strPlay=false; S.strN++; if(S.strWorker){ try{ S.strWorker.terminate(); }catch(e){} S.strWorker=null; if(!S.loading) overlay(false); } }
function restartAt(pos){ var was=S.playing; if(was){ killSrc(); S.playing=false; } S.offset=pos; if(was) play(); }
function setSpeed(r){
  var pos=heardPos(performance.now());
  S.rate=r; $('speedVal').textContent=Math.round(r*100)+'%'; $('speedBtn').classList.toggle('on', r!==1);
  try{ localStorage.setItem('speed', String(r)); }catch(e){}
  paintTempo();
  if(S.mode!=='buffer') return;
  var was=S.playing || S.strPlay; if(S.playing){ killSrc(); S.playing=false; setPlayIcon(); } S.offset=pos;
  stopStretch(); stretchThen(was);
}
function stretchThen(go){
  var n=++S.strN; S.strPlay=go;
  prepareStretch().then(function(ok){
    if(n!==S.strN) return;   // another speed, or another song, since
    if(!ok){ S.rate=1; $('speedVal').textContent='100%'; $('speedBtn').classList.remove('on'); paintTempo(); }
    var p=S.strPlay, n1=S.strCount; S.strPlay=S.strCount=false; if(p) play(n1);
  });
}
$('speedBtn').addEventListener('click', function(){ var i=SPEEDS.indexOf(S.rate||1); setSpeed(SPEEDS[(i+1)%SPEEDS.length]); });
// loop: first tap marks the start, second the end, third clears. Both ends move to the nearest hit,
// slightly before it, so the part starts on a beat and ends just before the next one.
function snapToHit(t){
  var best=null, bd=0.2; (S.hits||[]).forEach(function(h){ var d=Math.abs(h.t-t); if(d<bd){ bd=d; best=h.t; } });
  return Math.max(0, (best===null?t:best)-0.03);
}
function loopPos(){ return heardPos(performance.now())-S.syncMs/1000*(S.playRate||1); }
function markLoop(at){ S.loop={a:snapToHit(at===undefined?loopPos():at)}; setMsg(t('loopHintA')); paintLoop(); }
function paintLoop(){
  var L=S.loop, band=$('loopBand'), btn=$('loopBtn');
  btn.setAttribute('aria-pressed', L&&L.b?'true':'false'); btn.classList.toggle('on', !!(L&&!L.b));
  $('loopLbl').textContent = !L ? t('loop') : (!L.b ? t('loopSetA') : (LAND_MQ.matches?'':t('loopOn')+' ')+'\u2066'+fmt(L.a)+'–'+fmt(L.b)+'\u2069');
  if(!L || !S.duration){ band.hidden=true; return; }
  var a=L.a/S.duration, b=(L.b||L.a+0.3)/S.duration;
  band.hidden=false; band.style.left=(a*100)+'%'; band.style.width=Math.max(0.8,(b-a)*100)+'%';
}
$('loopBtn').addEventListener('click', function(){
  if(S.mode!=='buffer') return;
  var pos=loopPos();
  if(!S.loop){ if(!LEARN.open()) markLoop(); return; }      // the song's groove and fills (learn.js), or a part marked by hand
  if(!S.loop.b){
    var b=snapToHit(pos); if(b<S.loop.a){ var x=S.loop.a; S.loop.a=b; b=x; }
    if(b-S.loop.a<0.5){ setMsg(t('loopShort')); return; }
    S.loop.b=b; setMsg(t('loopHintOn')); paintLoop(); restartAt(S.playing ? S.loop.a : S.loop.a); return;
  } else { var p2=heardPos(performance.now()); S.loop=null; setMsg(''); paintLoop(); restartAt(p2); return; }
  paintLoop();
});
try{ var sp=+localStorage.getItem('speed'); if(SPEEDS.indexOf(sp)>0){ S.rate=sp; $('speedVal').textContent=Math.round(sp*100)+'%'; $('speedBtn').classList.add('on'); } }catch(e){}

function gateDrums(L,R,sr){
  // open the track at every attack, let it ring twice as long as that drum rings, 9 dB down in between
  var n=L.length, floor=0.35, env=new Float32Array(n).fill(floor);
  var on=(S.stemOnsets||[]).slice(); S.hits.forEach(function(h){ on.push(h.t); }); on.sort(function(a,b){return a-b;});
  var hi=0;
  on.forEach(function(tt){
    while(hi<S.hits.length && S.hits[hi].t<tt-0.04) hi++;
    var dec=0, t0=null;
    for(var j=hi;j<S.hits.length && S.hits[j].t<=tt+0.04;j++){ dec=Math.max(dec,RING[S.hits[j].d]||0.18); if(t0===null||S.hits[j].t<t0) t0=S.hits[j].t; }
    if(!dec) dec=0.18; dec*=2; if(t0===null) t0=tt-0.012;
    var i0=Math.max(0,Math.round((t0-0.01)*sr)), att=Math.round(0.004*sr), tau=dec*sr, end=Math.min(n, i0+att+Math.round(dec*5*sr));
    for(var i=i0;i<end;i++){ var k=i-i0, g = k<att ? floor+(1-floor)*k/att : floor+(1-floor)*Math.exp(-(k-att)/tau); if(g>env[i]) env[i]=g; }
  });
  for(var i=0;i<n;i++){ L[i]*=env[i]; R[i]*=env[i]; }
}
function cleanDrumBuffer(){
  if(S.clean) return Promise.resolve(S.clean);
  if(S.ownDrums){ S.clean=S.ownDrums; return Promise.resolve(S.clean); }   // the demo song: its real drum track
  // HTDemucs' drum track is clean as it is: the clean-up below (made for Open-Unmix's, which lets the song through)
  // gates it to the detected hits, which cut the hi-hat and every ring between them (0.24.0: "not smooth")
  if(S.htd && S.stem){ S.clean=S.stem; return Promise.resolve(S.clean); }
  if(S.cleaning) return S.cleaning;
  overlay(true,t('cleaning'),0.05);
  var ready = S.remask ? Promise.resolve(S.remask) : remaskDrums().then(function(out){ S.remask=out; return out; });
  S.cleaning=ready.then(function(out){
    var st=S.stem, L=out?new Float32Array(out[0]):new Float32Array(st.getChannelData(0)), R=out?new Float32Array(out[1]):new Float32Array(st.getChannelData(1));
    gateDrums(L,R,st.sampleRate);
    // the cleanup lowers the drums a little: bring the level back up, without clipping
    var pk=0; for(var i=0;i<L.length;i++){ var a=Math.abs(L[i]), b=Math.abs(R[i]); if(a>pk) pk=a; if(b>pk) pk=b; }
    var g=Math.min(1.5, pk>0?0.97/pk:1); if(g>1) for(i=0;i<L.length;i++){ L[i]*=g; R[i]*=g; }
    S.clean=makeBuffer(L,R,st.sampleRate); S.cleaning=null; overlay(false); return S.clean;
  }).catch(function(){ S.cleaning=null; overlay(false); return null; });
  return S.cleaning;
}
// "no drums" track = song minus the separated drums, built only when first asked for
function restBuffer(){
  if(S.rest) return Promise.resolve(S.rest);
  return to44k(S.buffer, true).then(function(mix){
    var st=S.stem, n=Math.min(st.length,mix.left.length), L=new Float32Array(n), R=new Float32Array(n), a=st.getChannelData(0), b=st.getChannelData(1);
    for(var i=0;i<n;i++){ L[i]=mix.left[i]-a[i]; R[i]=mix.right[i]-b[i]; }
    S.rest=makeBuffer(L,R,SEP_SR); return S.rest;
  });
}
var LISTEN='mix';
function setListen(mode, silent){
  LISTEN=mode;
  Array.prototype.forEach.call(document.querySelectorAll('#listen button'), function(b){ b.setAttribute('aria-pressed', b.dataset.mode===mode?'true':'false'); });
  if(silent) return;
  var go=function(){ if(S.playing){ var pos=heardPos(performance.now()); killSrc(); S.playing=false; S.offset=pos; play(); } };
  if(mode==='rest' && !S.rest){ restBuffer().then(go); }
  else if(mode==='drums' && S.stem && !S.clean){ cleanDrumBuffer().then(go); }
  else go();
}
// "Drums only" on its own is the drums at the level they had in the mix: far quieter than the song (about 7 dB in
// Zvi's songs), with peaks already near full scale. Zvi: "a little louder". It goes through a limiter (only the
// peaks above -12 dB are held, with the compressor's own make-up gain) and +2 dB: about 4-6 dB louder, no clipping
// (measured on two stems with OfflineAudioContext). The limiter's look-ahead holds the sound back DRUMS_LAT,
// which the clock adds. Made per audio context.
var DRUMS_LAT=0.006;
function drumsOut(c){
  if(S.drumsOut && S.drumsOut.ctx===c) return S.drumsOut.input;
  var comp=c.createDynamicsCompressor(), g=c.createGain();
  comp.threshold.value=-12; comp.knee.value=0; comp.ratio.value=20; comp.attack.value=0; comp.release.value=0.08;
  g.gain.value=Math.pow(10, 2/20); comp.connect(g); g.connect(c.destination);
  S.drumsOut={ctx:c, input:comp}; return comp;
}
function playBuffer(){ if(LISTEN==='drums' && S.stem) return S.clean||S.stem; if(LISTEN==='rest' && S.rest) return S.rest; return S.buffer; }
Array.prototype.forEach.call(document.querySelectorAll('#listen button'), function(b){ b.addEventListener('click', function(){ setListen(b.dataset.mode); }); });

function toMono(buf){
  // plain channel average at the file's own rate; the worker resamples with its own filter so results
  // don't depend on each browser's built-in resampler (some roll off the hi-hat band)
  var n=buf.length, ch=buf.numberOfChannels, m=new Float32Array(n);
  if(ch===1) m.set(buf.getChannelData(0));
  else for(var c=0;c<ch;c++){ var d=buf.getChannelData(c); for(var i=0;i<n;i++) m[i]+=d[i]/ch; }
  return Promise.resolve({data:m, sr:buf.sampleRate});
}
// the hit finder, in a background worker. Two can run at once (the full song starts while the drums are still
// being separated); with p0 === null it runs quietly, without moving the progress bar.
S.anaWorkers=[];
function stopAnalysis(){ S.anaWorkers.forEach(function(w){ try{ w.terminate(); }catch(e){} }); S.anaWorkers=[]; }
// the whole song beside the drum track, for the ear (MODEL.ear): one channel of 16-bit numbers
function monoShort(buf, n, at){   // at: from this sample on
  at=at||0; n=Math.min(n||buf.length, buf.length-at); var a=buf.getChannelData(0), b=buf.numberOfChannels>1?buf.getChannelData(1):a, m=new Int16Array(n);
  for(var i=0;i<n;i++){ var v=(a[at+i]+b[at+i])*16384; m[i]=v>32767?32767:v<-32768?-32768:v; } return m; }
// the low notes of the drum track, left and right apart (songToms in the worker): every eighth sample is plenty
function lowSides(buf, from, to){
  var n=(to-from)>>3, ch=[]; for(var c=0;c<Math.min(2,buf.numberOfChannels);c++){ var x=buf.getChannelData(c), y=new Float32Array(n); for(var i=0,a=from;i<n;i++,a+=8) y[i]=(x[a]+x[a+1]+x[a+2]+x[a+3]+x[a+4]+x[a+5]+x[a+6]+x[a+7])/8; ch.push(y); }
  return {sr:buf.sampleRate/8, ch:ch}; }
function runWorker(samples, sr, token, isStem, p0, pw, model, song, at, side){   // at: the samples are the song's from this second on
  var quiet=(p0===null); p0=p0||0; pw=pw||1;
  return new Promise(function(res,rej){
    var url = URL.createObjectURL(new Blob([$('dsp').textContent],{type:'text/javascript'}));
    var w = new Worker(url); S.anaWorkers.push(w);
    var gone=function(){ try{ w.terminate(); }catch(e){} URL.revokeObjectURL(url); S.anaWorkers=S.anaWorkers.filter(function(x){ return x!==w; }); };
    w.onmessage=function(e){
      var m=e.data; if(token!==S.fileToken){ gone(); return; }
      if(m.type==='progress'){ if(!quiet) overlay(true,t('analyzing'),0.05+0.95*(p0+pw*m.p)); }
      else if(m.type==='done'){ gone(); res(m); }
      else if(m.type==='error'){ gone(); rej(new Error(m.message)); }
    };
    w.onerror=function(e){ gone(); rej(new Error(e.message||'worker error')); };
    var mix=song ? monoShort(song, Math.ceil(samples.length*song.sampleRate/sr), Math.round((at||0)*song.sampleRate)) : null; w.early=E_RUN;
    w.postMessage({samples:samples, sr:sr, stem:!!isStem, model:model||null, mix:mix, msr:song?song.sampleRate:0, side:side||null}, mix?[samples.buffer, mix.buffer]:[samples.buffer]);
  });
}

// the beats, the bars and the tempo (or tempos) of these hits: trackBars in the worker; null when it cannot tell
function findBars(hits, dur, token){
  return new Promise(function(res){
    var url=URL.createObjectURL(new Blob([$('dsp').textContent],{type:'text/javascript'})), w=new Worker(url); S.anaWorkers.push(w);
    var end=function(b){ try{ w.terminate(); }catch(e){} URL.revokeObjectURL(url); S.anaWorkers=S.anaWorkers.filter(function(x){ return x!==w; }); res(token===S.fileToken && b || null); };
    w.onmessage=function(e){ end(e.data.type==='done' && e.data.bars); if(e.data.type==='error') console.warn('bars', e.data.message); };
    w.onerror=function(e){ console.warn('bars', e.message); end(null); };
    w.postMessage({bars:hits.filter(function(h){ return h.m!==-1; }).map(function(h){ return {t:h.t, d:h.m||h.d}; }), dur:dur});   // (m: missedToms)
  });
}
function setBars(res){ var b=res.bars; S.beats=b?b.beats:res.beats||[]; S.bpm=b?b.bpm:res.bpm; S.down=b?b.down:-1; S.tempi=b?b.tempi:[]; }

// ---------------- timeline (hands, feet, drums) ----------------
function clearTimeline(){
  if(S.fix) endFix(true);   // another song: fixing ends
  S.hits=[]; S.bpm=0; S.byEl={}; Object.keys(GEOM).forEach(function(k){ S.byEl[k]=[]; });
  S.hands={L:[],R:[]}; S.kicks=[]; S.hats=[]; S.hatEv=[]; S.hatFoot=[]; S.chicks=[]; S.beats=[]; S.down=-1; S.tempi=[]; resetPointers(); S.lastHitIdx=-1; ALONG.hold=0; ALONG.taps=[]; ALONG.round=0; showName(-1);
  updateInfo(); if(window.K3 && K3.prep) K3.prep();   // the notation of the last song goes too
}
// Which of the two crash cymbals: nobody can hear that, so a song has one (Zvi: two of them in turns made the hands race). It is the one next
// to the cymbal that keeps the time: the right one when that is mostly the ride, or else the left one. The other is there to be played.
function crashSide(hits){
  var hat=0, ride=0; hits.forEach(function(h){ if(h.d===2 || h.d===3) hat++; else if(h.d===7) ride++; });
  hits.forEach(function(h){ if(h.d===8 || h.d===9) h.d = ride>hat ? 9 : 8; });
}
function buildTimeline(){
  crashSide(S.hits);
  var hits=S.hits; Object.keys(GEOM).forEach(function(k){ S.byEl[k]=[]; });
  S.kicks=[]; S.hats=[];
  hits.forEach(function(h){ S.byEl[EL_OF[h.d]].push(h); if(h.d===0) S.kicks.push(h); if(h.d===2||h.d===3) S.hats.push(h); });
  S.hands=assignHands(hits); S.hatEv=hatEvents(S.hats, S.beats||[]); S.chicks=hits.filter(function(h){ return h.hand==='F'; });
  S.hatFoot=footCloses(S.hatEv).concat(S.chicks).sort(function(a,b){ return a.t-b.t; }); resetPointers();
  if(window.K3) K3.prep();
}
function assignHands(hits){
  var L=[],R=[], last={L:-9,R:-9}, runHand=null, runT=-9, runD=0, i=0;
  var isDrum=function(d){ return d===1 || (d>=4 && d<=6); };          // snare and toms: the hands' "run" instruments
  var cymT=hits.filter(function(h){ return h.d===2||h.d===3||h.d===7; }).map(function(h){ return h.t; });
  function cymNear(t, w){ w=w||0.18; for(var k=0;k<cymT.length;k++){ var d=cymT[k]-t; if(d>w) break; if(Math.abs(d)<=w && Math.abs(d)>0.03) return true; } return false; }
  var lastCym=-9, runGap=1e9;
  function after(k){ while(k<hits.length && hits[k].d===0) k++; return k<hits.length ? hits[k].t : 1e9; }   // the next stroke of a hand
  function runAhead(k, t){                                           // a fill starts here: the next stroke is a drum, and no cymbal with it
    var n=after(k), drum=false; if(n-t>=0.3) return false;
    for(;k<hits.length && hits[k].t<n+0.03;k++){ if(hits[k].d===0) continue; if(!isDrum(hits[k].d)) return false; drum=true; } return drum; }
  function betweenCyms(t){                                           // one or two snare notes in between two strokes of the hi-hat or ride: the right hand is there
    var n=1e9, c=0, k; for(k=0;k<cymT.length;k++) if(cymT[k]>t+0.03){ n=cymT[k]; break; }
    if(t-lastCym>0.3 || n-t>0.3) return false;
    for(k=0;k<hits.length && hits[k].t<n-0.03;k++) if(hits[k].t>lastCym+0.03 && isDrum(hits[k].d)) c++; return c<3; }
  function push(hand,h){ (hand==='L'?L:R).push({t:h.t,d:h.d,v:h.v,a:h.a,h:h}); h.hand=hand; last[hand]=h.t; if(isDrum(h.d)){ runGap=h.t-runT; runHand=hand; runT=h.t; runD=h.d; } if(h.d===2||h.d===3||h.d===7) lastCym=h.t; }
  hits.forEach(function(h){ h.hand=null; });                        // which hand played each hit, for the R/L letters
  while(i<hits.length){
    var j=i, g=[], t=hits[i].t;
    while(j<hits.length && hits[j].t-t<0.03){ if(hits[j].d!==0) g.push(hits[j]); j++; }
    g.sort(function(a,b){return PRIO[a.d]-PRIO[b.d];});
    if(g.length===1){
      var h=g[0], hand=PREF[h.d];
      if(isDrum(h.d)){
        var g1=t-runT, step=after(j)-t, r1=g1/Math.min(runAhead(j, t) ? step : 1e9, runGap);
        if(h.d===1 && betweenCyms(t)) hand='L';
        else if(g1<0.3 && runHand && lastCym<runT-0.03) hand = r1>1.6 && r1<2.5 ? runHand : runHand==='L'?'R':'L';   // fills and rolls (no hi-hat or ride in between): alternate right-left; an eighth among sixteenths: the same hand again, so that the right one stays on the beat
        else if(g1>=0.3 && g1<0.6 && step>=0.3 && runGap>=0.3 && runHand && lastCym<runT-0.5 && (h.d>=4 || runD>=4) && S.kicks.some(function(q){ return q.t>runT+0.03 && q.t<t-0.03; })) hand = runHand==='L'?'R':'L';   // round the toms with a kick after every stroke: the hands go in turns there too
        else if(runAhead(j, t)) hand = step<0.2 && t-last.R<1.5*step ? 'L' : 'R';   // a fill leads with the right hand, unless that one was on the hi-hat a sixteenth ago
        else if(h.d===1 && cymNear(t, 0.6)) hand='L';                  // groove: right keeps the hi-hat/ride, left plays the snare (backbeat and ghost notes)
        else hand = cymNear(t) ? 'L' : 'R';
      } else {
        var other=hand==='L'?'R':'L';
        if(t-last[hand]<0.085 && t-last[other]>t-last[hand] && h.d!==7 && h.d!==9) hand=other;   // (the left hand does not reach over to the ride)
        else if(hand==='R' && runHand==='R' && t-runT<0.12) hand='L';  // right hand is busy in a fill
      }
      push(hand,h);
    } else if(g.length>=2){
      var a=g[0], b=g[1], ha=PREF[a.d], hb=PREF[b.d];
      if(ha===hb){ if(X_OF[a.d]<=X_OF[b.d]){ha='L';hb='R';} else {ha='R';hb='L';} }
      if(b.d===2||b.d===3){ hb='R'; ha='L'; if(a.d===7){ hb='L'; ha='R'; } }
      push(ha,a); push(hb,b);
    }
    i=j;
  }
  acrossTheKit(hits, L, R);
  return twoHands(hits);
}
// Fast strokes are shared between the two hands, as drummers play them. In the recordings of E-GMD (134 pieces by real drummers), when the
// hi-hat runs in strokes less than 0.17 s apart the snare comes without a hi-hat stroke in 406 of 407 cases: the right hand left the
// hi-hat for it, and the left one plays between. And of 200 runs of three fast snare strokes or more, none has a cymbal in the middle.
var FAST_HAT=0.165, FAST_SNARE=0.15;
function twoHands(hits){
  var M=[], i, j, k, B=S.beats||[], cym=function(d){ return d===2||d===3||d===7; };
  hits.forEach(function(h){ if(h.d===0) return; var m=M[M.length-1]; if(!m || h.t-m.t>=0.03) M.push(m={t:h.t, sn:null, hat:null, x:0, all:[]}); m.all.push(h); if(h.d===1) m.sn=h; else if(h.d===2||h.d===3) m.hat=h; else m.x++; });
  function onBeat(t){ var a=0, b=B.length; while(a<b){ var c=(a+b)>>1; if(B[c]<=t+0.03) a=c+1; else b=c; } if(!a || a>=B.length) return 0; var f=(t-B[a-1])/(B[a]-B[a-1])*4, r=Math.round(f); return Math.abs(f-r)>0.3 ? 0 : r%2 ? -1 : 1; }   // on an eighth: the right hand's place
  // a hi-hat (and snare) that runs in sixteenths: right, left, right, left, the right hand on the eighths
  for(i=0;i<M.length;i=j){ j=i+1; if(M[i].x || !(M[i].hat||M[i].sn)) continue; while(j<M.length && !M[j].x && M[j].t-M[j-1].t<FAST_HAT) j++;
    var run=M.slice(i,j), hats=run.filter(function(m){ return m.hat; }).length; if(run.length<5 || hats<0.6*run.length || run.some(function(m){ return m.hat && m.hat.hand==='F'; })) continue;
    var vote=0; run.forEach(function(m, n){ vote+=(n%2?-1:1)*(onBeat(m.t)+(m.sn && !m.hat ? 1 : 0)); });
    run.forEach(function(m, n){ var hand=(n%2===0)===(vote>=0) ? 'R' : 'L'; m.done=true; if(m.sn){ m.sn.hand=hand; if(m.hat) m.hat.hand='F'; } else m.hat.hand=hand; }); }
  // snare strokes that follow one another fast
  for(i=0;i<M.length;i=j){ j=i+1; if(!M[i].sn || M[i].x || M[i].done) continue; while(j<M.length && M[j].sn && !M[j].x && !M[j].done && M[j].t-M[j-1].t<FAST_SNARE) j++;
    var r=M.slice(i,j), n=r.length, a=M[i-1], b=M[j]; if(n<2) continue;
    if(n===2){   // two of them between the strokes of the right hand: it takes one, if it has the time
      if(r[0].hat || r[1].hat || r[0].sn.hand!=='L' || r[1].sn.hand!=='L') continue;
      var free=function(m, t){ if(!m) return true; var w=0; m.all.forEach(function(h){ if(h.hand==='R') w=h.d===7||h.d===9||h.d===6?0.3:0.2; }); return Math.abs(m.t-t)>=w; };
      if(free(b,r[1].t)) r[1].sn.hand='R'; else if(free(a,r[0].t) && !(b && b.all.some(function(h){ return h.hand==='L'; }) && b.t-r[1].t<0.1)) r[0].sn.hand='R'; continue; }
    if(r.some(function(m, q){ return m.hat && m.hat.d===3 && q>0 && q<n-1; })) continue;
    var turn=true; for(k=1;k<n;k++) if(r[k].sn.hand===r[k-1].sn.hand) turn=false; if(turn && !r.some(function(m, q){ return m.hat && q>0 && q<n-1; })) continue;
    // the left hand has the one that comes with, or just before, a stroke of the right hand on a cymbal; or else the right hand leads
    var rs=function(m){ return m && m.all.some(function(h){ return cym(h.d) && h.hand==='R'; }); };
    var end = r[n-1].hat ? 'L' : b && b.t-r[n-1].t<0.2 && rs(b) ? 'L' : null, first = end ? ((n%2) ? end : 'R') : r[0].hat || (a && r[0].t-a.t<0.2 && rs(a)) ? 'L' : onBeat(r[0].t)<0 ? 'L' : 'R';
    r.forEach(function(m, q){ var hand=(q%2===0)===(first==='R') ? 'R' : 'L'; m.sn.hand=hand; if(m.hat) m.hat.hand = hand==='L' && (q===0 || q===n-1) ? 'R' : 'F'; }); }
  var out={L:[],R:[]}; hits.forEach(function(h){ if(h.hand==='L'||h.hand==='R') out[h.hand].push({t:h.t,d:h.d,v:h.v,a:h.a,h:h}); }); return out;
}
// The hi-hat is on the far left and the ride on the far right, a metre and a half apart: no hand goes there and back within a beat.
// A hi-hat stroke that would ask the right hand for it is the left hand's, if it has the time, or else the foot's ("chick": hand 'F'),
// and a snare between two rides is the left hand's as well.
var FAR_RIGHT={7:0.34,9:0.2,6:0.2}, REACH=0.34, REACH2=0.6;   // s: one way (from a crash that opens a phrase every drummer is back on the hi-hat an eighth later, and a fill goes from it to the floor tom), and there and back
function acrossTheKit(hits, L, R){
  var hat=function(x){ return x.d===2||x.d===3; }, near=function(arr, t, w){ for(var k=0;k<arr.length;k++){ if(arr[k].t>t+w) break; if(arr[k].t>=t-w) return true; } return false; };
  for(var i=0;i<R.length;i++){
    var x=R[i], p=R[i-1], n=R[i+1], a=p&&FAR_RIGHT[p.d] ? x.t-p.t : 9, b=n&&FAR_RIGHT[n.d] ? n.t-x.t : 9, j;
    if(x.d===1 && ((a<REACH && p.d===7 && b<REACH) || (a<0.2 && p.d===7) || (b<0.2 && n.d===7)) && !near(L, x.t, 0.045)){ x.h.hand='L'; for(j=L.length;j>0 && L[j-1].t>x.t;) j--; L.splice(j,0,x); R.splice(i--,1); continue; }
    if(!hat(x)) continue;
    if(!(a<(p&&FAR_RIGHT[p.d]||0) || b<(n&&FAR_RIGHT[n.d]||0) || (a<REACH2 && b<REACH2))) continue;
    if(!near(L, x.t, 0.2)){ x.h.hand='L'; for(j=L.length;j>0 && L[j-1].t>x.t;) j--; L.splice(j,0,x); }
    else if(x.d===2) x.h.hand='F'; else continue;
    R.splice(i--,1);
  }
  for(i=0;i<L.length;i++){   // hi-hat and ride at one moment, and the left hand on the snare right before or after
    x=L[i]; if(x.d!==2 || !near(R.filter(function(r){ return r.d===7 && Math.abs(r.t-x.t)<0.03; }), x.t, 0.03)) continue;
    if((L[i-1] && x.t-L[i-1].t<0.2) || (L[i+1] && L[i+1].t-x.t<0.2)){ x.h.hand='F'; L.splice(i--,1); }
  }
  hits.forEach(function(h){ if(h.d===2 && !h.hand) h.hand='F'; });   // three drums at one moment: the two hands have the others
}
function resetPointers(){ S.ptr={}; }
// first index with t > v (binary search when jumping backwards, linear when moving forward)
function adv(key, arr, v){
  var p=S.ptr[key];
  if(p===undefined || p>arr.length || (p>0 && arr[p-1].t>v)){ var l=0,h=arr.length; while(l<h){ var m=(l+h)>>1; if(arr[m].t<=v) l=m+1; else h=m; } p=l; }
  else while(p<arr.length && arr[p].t<=v) p++;
  S.ptr[key]=p; return p;
}

// ---------------- audio clock ----------------
// Maps performance.now() to "the AudioContext time the listener is hearing right now".
// Raw readings jitter by a render quantum or more, so the offset is smoothed.
function updateClock(){
  var c=S.ctx; if(!c || c.state!=='running') return;
  var now=performance.now(), heard=c.currentTime-(c.outputLatency||0)-(c.baseLatency||0);
  if(c.getOutputTimestamp){
    try{ var ts=c.getOutputTimestamp();
      if(ts && ts.contextTime>0 && ts.performanceTime>0){
        var h2=ts.contextTime+(now-ts.performanceTime)/1000;
        if(Math.abs(h2-heard)<0.5) heard=h2;
      } }catch(e){}
  }
  S.diag={ol:c.outputLatency, bl:c.baseLatency, simple:c.currentTime-(c.outputLatency||0)-(c.baseLatency||0), ts:heard, sr:c.sampleRate};
  var off=heard-now/1000;
  if(S.clkOff===null || Math.abs(off-S.clkOff)>0.08) S.clkOff=off; else S.clkOff+=0.04*(off-S.clkOff);
}
function heardCtxAt(perfMs){ return S.clkOff===null ? S.ctx.currentTime : perfMs/1000+S.clkOff; }
// song position the listener hears at a given performance time
function heardPos(perfMs){
  if(S.mode==='live') return S.media ? S.media.currentTime : 0;
  if(!S.playing || S.countIn && heardCtxAt(perfMs)<S.startCtx) return S.offset;   // (or being counted in)
  // slowed down, an attack sounds a few ms before its exact place (measured in test/stretch.js): the kit follows the sound
  var r=S.playRate||1, lead=r===1?0:({0.9:0.001,0.75:0.005,0.6:0.006,0.5:0.015}[r]||0);
  var p=(heardCtxAt(perfMs)-S.startCtx+lead)*r+S.offset, L=S.playLoop;
  if(L && p>=L.b){ var len=L.b-L.a; p=L.a+((p-L.a)%len); }
  return Math.min(S.duration, Math.max(S.offset>0 && p<S.offset && !L ? S.offset : 0, p));
}

// ---------------- playback ----------------
function enableControls(on){ ['playBtn','stopBtn','seek','backBtn','fwdBtn'].forEach(function(id){ $(id).disabled=!on; }); $('editBtn').disabled=!on || S.mode!=='buffer'; $('practice').hidden=!on || S.mode!=='buffer'; $('expBtn').hidden=!on || S.mode!=='buffer';
  if(on){ $('speedBtn').disabled=$('loopBtn').disabled=false; paintExp(); }
  // once a song is open, the player moves up under the kit and the song picker becomes a small "another song" button
  document.querySelector('.wrap').classList.toggle('has-song', !!on);
  var pk=document.querySelector('.file [data-i18n]'); if(pk){ pk.setAttribute('data-i18n', on?'pickOther':'pick'); pk.textContent=t(on?'pickOther':'pick'); } }
function play(count){                                     // count: with the click on, a bar of it before the song
  if(ALONG.taps.length) alongEnd(1800);                   // (a jump in the song, or another speed)
  var c=ensureCtx(); if(c.state!=='running') c.resume();
  if(S.mode==='buffer'){
    if((S.rate||1)!==1 && !stretchFind(playBuffer(), S.rate)){ S.strCount=count===true; if(S.strWorker) S.strPlay=true; else stretchThen(true); return; }
    if(S.offset>=S.duration-0.05 && !(S.loop&&S.loop.b)) S.offset=0;
    var rate=S.rate||1, src, viaDrums=LISTEN==='drums' && !!S.stem;
    killSrc(); src=c.createBufferSource(); src.buffer=stretchedOrPlain();   // (never two at once)
    var out=viaDrums ? drumsOut(c) : c.destination, chk=window.CHECK && CHECK.on; src.connect(chk ? CHECK.route(c,out) : out);   // (check.js: the drummer and the notes side by side)
    var L=S.loop && S.loop.b ? S.loop : null;
    if(L && (S.offset<L.a || S.offset>=L.b-0.02)) S.offset=L.a;
    if(L){ src.loop=true; src.loopStart=L.a/rate; src.loopEnd=L.b/rate; }
    S.countIn=count===true && !S.fix ? clickLead() : 0;
    S.startCtx=c.currentTime+0.08+S.countIn/rate; S.playRate=rate; S.playLoop=L; src.start(S.startCtx, S.offset/rate);
    if(viaDrums) S.startCtx+=DRUMS_LAT;   // heard that much later, through the limiter
    if(chk) CHECK.layer(c);
    src.onended=function(){ if(S.src===src){ S.src=null; S.playing=false; S.offset=S.duration; setPlayIcon(); alongEnd(4000); } };
    S.src=src; S.playing=true; S.clkOff=null; clickOn(); ALONG.round=0;
  } else if(S.mode==='live'){ var pl=S.media.play(); if(pl && pl.catch) pl.catch(function(e){ console.warn('play', e); S.playing=false; setPlayIcon(); }); S.playing=true; }
  setPlayIcon();
}
function hush(){ if(S.playing || S.strPlay) pause(); }   // also a song that is only waiting for its slowed copy
function pause(){
  S.strPlay=false; if(S.playing) alongEnd(4000);
  if(S.mode==='buffer'){ var pos=heardPos(performance.now()); killSrc(); S.offset=pos; }
  else if(S.mode==='live' && S.media) S.media.pause();
  S.playing=false; setPlayIcon();
}
function killSrc(){ clickOff(); if(window.CHECK) CHECK.cut(); if(S.src){ var s=S.src; S.src=null; try{s.onended=null; s.stop();}catch(e){} } }
// the open song is let go: another one is on its way. Its buttons stay where they are, grey, so that the page does not jump.
function dropSong(){
  S.mode=null; S.buffer=null; S.duration=0; S.htdEarly=S.htdPart=false; S.seeking=false; S.songName='';
  ['playBtn','stopBtn','seek','backBtn','fwdBtn','speedBtn','loopBtn','editBtn'].forEach(function(id){ $(id).disabled=true; }); paintExp();
  seekEl.value=0; paintRange(seekEl); $('tCur').textContent=fmt(0);
  if(!$('editSheet').hidden) closeEdit(); if(window.closeExport && !$('expSheet').hidden) closeExport(); if(!$('learnSheet').hidden) LEARN.close(); if(window.CHECK) CHECK.close();
}
function stopAll(){
  stopStretch(); killSrc(); stopSeparation(); stopAnalysis(); if(S.media){ try{S.media.pause();}catch(e){} }
  S.playing=false; S.offset=0; if(S.mode==='live'&&S.media) S.media.currentTime=0;
  resetPointers(); setPlayIcon();
}
function seekTo(t){
  t=Math.max(0,Math.min(S.duration||0,t));
  if(S.mode==='buffer'){ var was=S.playing; if(was){ killSrc(); S.playing=false; } S.offset=t;
    if(was && (t<S.duration-0.05 || S.loop&&S.loop.b)) play(); else if(was) setPlayIcon(); }   // dragged to the very end: the song has ended
  else if(S.mode==='live'){ S.media.currentTime=t; clearLiveHits(); }
  resetPointers();
}
// the phone does not lock itself while a song plays or is being prepared (the apps ask for it natively as well)
var WAKE=null, wakeAsk=false;
function keepAwake(){
  if(!navigator.wakeLock || wakeAsk) return;
  var want=(S.playing || REC && REC.on || !$('overlay').hidden) && !document.hidden;
  if(want && !WAKE){
    wakeAsk=true;
    navigator.wakeLock.request('screen').then(function(w){ WAKE=w; w.addEventListener('release', function(){ if(WAKE===w) WAKE=null; }); wakeAsk=false; keepAwake(); }, function(){ wakeAsk=false; });
  } else if(!want && WAKE){ var w=WAKE; WAKE=null; w.release().catch(function(){}); }
}
function setPlayIcon(){ keepAwake(); $('icPlay').style.display=S.playing?'none':''; $('icPause').style.display=S.playing?'':'none'; $('fullPlay').classList.toggle('on', !!S.playing); }
$('playBtn').addEventListener('click', function(){
  if(!S.playing && S.mixOthers){
    // a song inside the app needs full playback audio: in mixing mode iOS lets the silent switch mute it
    S.mixOthers=false; $('mixOthers').checked=false; $('mixHint').hidden=true;
    try{ localStorage.setItem('mixOthers','0'); }catch(e){}
    rebuildAudio();
    setMsg(t('mixOff'));
  }
  S.playing?pause():play(true);
});
$('stopBtn').addEventListener('click', function(){ stopAll(); });
// the demo song: made in GarageBand (tools/demo/from_garageband.py), with its own hits; opens like any song
// Its hits were read outside the browser, and Safari leaves the MP3 encoder's silence (25 ms) at the start of what it
// decodes, so there every hit was shown before its sound. Where the song really starts here is compared with where it
// starts in the file (first), and the hits and the beats move by the difference (and 4 ms, from the start of an attack to where it is heard).
function demoInTime(d, buf){
  var a=buf.getChannelData(0), b=buf.numberOfChannels>1?buf.getChannelData(1):a, sr=buf.sampleRate, n=Math.min(buf.length, 2*sr), i=0;
  while(i<n && Math.abs(a[i]+b[i])<0.1) i++;
  var off=i/sr-d.first+0.004; if(!d.first || i>=n || Math.abs(off)>0.2) return d;
  return {hits:d.hits.map(function(h){ var o={}; for(var k in h) o[k]=h[k]; o.t=h.t+off; return o; }), bpm:d.bpm, beats:d.beats.map(function(t){ return t+off; }), off:off};
}
$('demoBtn').addEventListener('click', function(){
  ensureCtx();
  function get(u, how){ return fetch(u).then(function(r){ if(!localOk(r)) throw new Error(r.status); return r[how](); }); }
  // its drum track alone, for "drums only" (not in sw.js ASSETS; without it the separated drums are used, as in any song)
  var alone=get('demo/drums.mp3','arrayBuffer').catch(function(){ return null; });
  Promise.all([get('demo/demo.mp3','blob'), get('demo/demo.json','json')]).then(function(x){
    var b=x[0], d=x[1], f; try{ f=new File([b], t('demoName'), {type:'audio/mpeg'}); }catch(e){ f=b; f.name=t('demoName'); }
    f.demo={hits:d.hits.map(function(h){ var o={t:h[0], d:h[1], v:h[2]}; if(h[3]) o.a=h[3]; return o; }), bpm:d.bpm, beats:d.beats, first:d.first, drums:alone};
    loadFile(f);
  }).catch(function(){ setMsg(t('demoFail')); });
});
// ---------------- record a song with the microphone (Zvi's decision of 17 Dec 2026, the way Moises does it) ----------
// Record first, then process, then play: nothing is found live. While recording the kit stays still (no song is
// open, so no hits); the panel says "Recording", then the usual overlay says "Processing", then "Ready, press play".
// The sound is kept as plain 16-bit PCM and handed to loadFile as a WAV file, so it goes through the same drum
// separation and hit finding as any file, and lands in "My songs". Nothing leaves the phone.
// Echo cancellation, noise suppression and auto gain are off: they are made for speech and eat drums.
var REC_MIN_SEC=5, REC={};
function recSupported(){ return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function recWav(chunks, n, sr){
  var b=new ArrayBuffer(44+n*2), v=new DataView(b), o=44;
  function str(p,s){ for(var i=0;i<s.length;i++) v.setUint8(p+i, s.charCodeAt(i)); }
  str(0,'RIFF'); v.setUint32(4,36+n*2,true); str(8,'WAVE'); str(12,'fmt '); v.setUint32(16,16,true);
  v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,sr,true); v.setUint32(28,sr*2,true);
  v.setUint16(32,2,true); v.setUint16(34,16,true); str(36,'data'); v.setUint32(40,n*2,true);
  chunks.forEach(function(c){ new Int16Array(b, o, c.length).set(c); o+=c.length*2; });
  return b;
}
function recStart(){
  if(REC.on) return;
  if(!recSupported()){ setMsg(t('recFailed')); return; }
  var c=ensureCtx(); if(c.state!=='running') c.resume();
  S.fileToken++; S.loading=false; stopAll(); dropSong(); clearTimeline(); enableControls(false); overlay(false); setMsg('');
  S.songId=null; $('fname').textContent=t('noFile');
  try{ if(navigator.audioSession) navigator.audioSession.type='play-and-record'; }catch(e){}
  navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false, noiseSuppression:false, autoGainControl:false, channelCount:1}}).then(function(stream){
    var src=c.createMediaStreamSource(stream), proc=c.createScriptProcessor(4096,1,1), mute=c.createGain();
    mute.gain.value=0;                                // the processor must reach the output to run; nothing is heard
    REC={on:true, stream:stream, src:src, proc:proc, mute:mute, chunks:[], n:0, sr:c.sampleRate, t0:performance.now(), peak:0, loud:0};
    proc.onaudioprocess=function(e){
      if(!REC.on) return;
      var d=e.inputBuffer.getChannelData(0), q=new Int16Array(d.length), pk=0;
      for(var i=0;i<d.length;i++){ var x=d[i]; if(x>1) x=1; else if(x<-1) x=-1; q[i]=x*32767; var a=x<0?-x:x; if(a>pk) pk=a; }
      REC.chunks.push(q); REC.n+=q.length; REC.peak=Math.max(pk, REC.peak*0.85); if(pk>0.02) REC.loud=performance.now();
      if(REC.n/REC.sr >= MAX_SONG_SEC){ setTimeout(function(){ recStop(true); setMsg(t('recMax')); }, 0); }
    };
    src.connect(proc); proc.connect(mute); mute.connect(c.destination);
    document.body.classList.add('recording'); keepAwake(); $('recPanel').hidden=false; $('recTime').textContent='0:00'; $('recHint').textContent=t('recHint');
    REC.timer=setInterval(function(){
      var sec=REC.n/REC.sr; $('recTime').textContent=fmt(sec);
      $('recLevel').firstChild.style.width=Math.min(100, Math.round(Math.sqrt(REC.peak)*100))+'%';
      $('recHint').textContent = (sec>4 && performance.now()-REC.loud>4000) ? t('recQuiet') : t('recHint');
    }, 150);
  }).catch(function(err){
    setSessionType(); REC={};
    setMsg(t(err && (err.name==='NotAllowedError' || err.name==='SecurityError') ? 'recDenied' : 'recFailed'));
  });
}
function recEnd(){
  REC.on=false; clearInterval(REC.timer);
  try{ REC.src.disconnect(); REC.proc.disconnect(); REC.mute.disconnect(); }catch(e){}
  try{ REC.stream.getTracks().forEach(function(tr){ tr.stop(); }); }catch(e){}
  setSessionType(); document.body.classList.remove('recording'); keepAwake(); $('recPanel').hidden=true; $('recLevel').firstChild.style.width='0';
}
// keep: false = cancel (the recording is thrown away)
function recStop(keep){
  if(!REC.on) return;
  var r=REC; recEnd(); REC={};
  if(!keep) return;
  if(r.n/r.sr < REC_MIN_SEC){ setMsg(t('recShort')); return; }
  var d=new Date(), p=function(x){ return (x<10?'0':'')+x; };
  var name=t('recName')+' '+d.getDate()+'.'+(d.getMonth()+1)+' '+p(d.getHours())+':'+p(d.getMinutes()), f, wav=recWav(r.chunks, r.n, r.sr);
  try{ f=new File([wav], name+'.wav', {type:'audio/wav', lastModified:d.getTime()}); }catch(e){ f=new Blob([wav], {type:'audio/wav'}); f.name=name+'.wav'; }
  f.rec=true;
  loadFile(f);
}
$('recBtn').addEventListener('click', recStart);
$('recStop').addEventListener('click', function(){ recStop(true); });
$('recCancel').addEventListener('click', function(){ recStop(false); });
function skipBy(d){ if(!S.duration) return; seekTo(heardPos(performance.now())+d); }
$('backBtn').addEventListener('click', function(){ skipBy(-5); });
$('fwdBtn').addEventListener('click', function(){ skipBy(5); });
// settings: sync and calibration, playing along with another app, tempo, about
function openSettings(){ closeEdit(); updateInfo(); $('setSheet').hidden=false; }
function closeSettings(){ $('setSheet').hidden=true; }
$('setBtn').addEventListener('click', openSettings); $('setBtn2').addEventListener('click', openSettings);
$('setDone').addEventListener('click', closeSettings);
var seekEl=$('seek');
seekEl.addEventListener('input', function(){ S.seeking=true; $('tCur').textContent=fmt(seekEl.value/1000*S.duration); paintRange(seekEl); });
// Letting go decides. "change" alone is not enough: it does not come when the finger ends where it began, and then the time stood still.
function seekDone(){ if(!S.seeking) return; S.seeking=false; if(S.duration) seekTo(seekEl.value/1000*S.duration); }
['change','touchend','pointerup','touchcancel','blur'].forEach(function(e){ seekEl.addEventListener(e, seekDone); });
var syncEl=$('sync');
function setSync(v){ v=Math.max(-200,Math.min(200,Math.round(+v))); S.syncMs=v; syncEl.value=v; $('syncVal').textContent=(v>0?'+':'')+v+' ms'; paintRange(syncEl, true);
  try{ localStorage.setItem('drumSync', String(v)); }catch(e){} }
syncEl.addEventListener('input', function(){ setSync(syncEl.value); });
$('syncReset').addEventListener('click', function(){ setSync(0); });
try{ var sv=localStorage.getItem('drumSync'); setSync(sv!==null ? +sv : 0); }catch(e){ setSync(0); }
function paintRange(el, centered){
  var p=(el.value-el.min)/(el.max-el.min)*100;
  if(centered){ el.style.setProperty('--a', Math.min(50,p)+'%'); el.style.setProperty('--b', Math.max(50,p)+'%'); }
  else el.style.setProperty('--p', p+'%');
}
// the tempo on the kit: the song's beats per minute, at the speed it is played
function bpmAt(pos){ var a=S.tempi||[], i=a.length-1; while(i>0 && a[i][0]>pos+0.05) i--; return a.length>1 ? a[i][1] : S.bpm; }   // a song may change its tempo
function paintTempo(){
  var r=S.rate||1, on=S.mode==='buffer' && S.bpm>0; $('tempoTag').hidden=!on; if(!on) return;
  S.bpmNow=bpmAt(heardPos(performance.now())); $('tempoNum').textContent=Math.round(S.bpmNow*r);
  $('tempoPct').textContent= r!==1 ? Math.round(r*100)+'%' : ''; $('tempoTag').setAttribute('aria-label', $('tempoNum').textContent+' BPM, '+t('clickAria'));
}
// The click: a tap on the tempo turns a metronome on, on the song's own beats, so it slows down and loops with the song. The first
// beat of a bar is higher. When the song is started, a bar is counted in before the next beat (a bar that falls into the song's own
// opening is counted there). Sounded from the audio clock, a few seconds ahead, so it goes on while the screen is locked.
var CLICK={on:false, bus:null, upto:0, seen:[]};
function clickLead(){                                    // how many seconds of the song to count before it starts
  var i=clickNext(), B=S.beats||[]; if(!CLICK.on || i<0) return 0; return Math.max(0, 4*(B[i+1]-B[i])-(B[i]-S.offset));
}
function clickNext(){ var B=S.beats||[], i=0; while(i<B.length && B[i]<S.offset-0.01) i++; return i+1<B.length ? i : -1; }
function clickTimes(from, to){                           // the clicks between two moments of the audio clock: [when, first of a bar]
  var r=S.playRate||1, L=S.playLoop, B=S.beats||[], out=[], n=clickNext(), k, len=L?L.b-L.a:0, M=NOTA.model(), down=M?M.down:0;
  var add=function(u,i){ var at=S.startCtx+u/r; if(at>=from && at<to) out.push([at, ((i-down)%4+4)%4===0]); };
  if(n<0) return out;
  for(k=4;k>0;k--){ var u=B[n]-k*(B[n+1]-B[n])-S.offset; if(u>=0 ? n===0 : u>=-(S.countIn||0)-0.01) add(u, n-k); }
  B.forEach(function(x,i){ if(i>=n && (!L || x<L.b-0.01)) add(x-S.offset, i); });
  if(L && len>0.2) for(k=Math.max(0, Math.floor(((from-S.startCtx)*r-(L.b-S.offset))/len)); S.startCtx+(L.b-S.offset+k*len)/r<to; k++) B.forEach(function(x,i){ if(x>=L.a-0.01 && x<L.b-0.01) add(L.b-S.offset+k*len+x-L.a, i); });
  return out;
}
function clickOn(){
  clickOff(); if(!CLICK.on || S.mode!=='buffer') return; var c=S.ctx; CLICK.bus=c.createGain(); CLICK.bus.connect(c.destination); CLICK.upto=c.currentTime; clickMore();
}
function clickMore(){
  var c=S.ctx, b=CLICK.bus, to; if(!b || !S.playing) return; to=c.currentTime+4;
  clickTimes(CLICK.upto, to).forEach(function(x){ var o=c.createOscillator(), g=c.createGain(), t=Math.max(x[0], c.currentTime);
    o.type='triangle'; o.frequency.setValueAtTime(x[1]?2100:1400, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(x[1]?0.6:0.42, t+0.001); g.gain.exponentialRampToValueAtTime(0.0008, t+0.045);
    o.connect(g); g.connect(b); o.start(t); o.stop(t+0.05); CLICK.seen.push(x[0]); });
  CLICK.upto=to;
}
function clickOff(){ if(CLICK.bus) try{ CLICK.bus.disconnect(); }catch(e){} CLICK.bus=null; CLICK.seen=[]; }
function clickArm(at){                                   // the arm on the button swings with it
  if(!CLICK.seen.length || at<CLICK.seen[0]) return; while(CLICK.seen.length && CLICK.seen[0]<=at) CLICK.seen.shift(); var c=$('tempoTag').classList, l=c.contains('l'); c.toggle('l', !l); c.toggle('r', l);
}
setInterval(clickMore, 1000);
$('tempoTag').addEventListener('click', function(){
  CLICK.on=!CLICK.on; this.setAttribute('aria-pressed', CLICK.on); this.classList.remove('l','r'); setMsg(t(CLICK.on?'clickOn':'clickOff')); if(CLICK.on && S.playing) clickOn(); else if(!CLICK.on){ clickOff(); if(S.playing && S.countIn && S.ctx.currentTime<S.startCtx-0.1){ killSrc(); S.playing=false; play(); } }   // (turned off while it counts: the song starts)
});
function updateInfo(){
  paintTempo();
  var parts=[]; if(S.bpm){ var lo=Math.round(S.bpm), hi=lo; (S.tempi||[]).forEach(function(x){ lo=Math.min(lo,Math.round(x[1])); hi=Math.max(hi,Math.round(x[1])); }); parts.push(t('tempo')+': \u2066'+(hi>lo?lo+'–'+hi:lo)+'\u2069'); } if(S.mode==='buffer' && S.hits.length) parts.push(t('hits')+': \u2066'+S.hits.length+'\u2069');
  if(S.mode==='live') parts.push(t('live'));
  $('info').textContent=parts.join(' · ');
}

// ---------------- tap calibration (finds the real headphone / Bluetooth delay) ----------------
var CAL=null;
$('calBtn').addEventListener('click', function(){ closeSettings(); startCal(); });
$('calCancel').addEventListener('click', function(e){ e.stopPropagation(); endCal(); });
function startCal(){
  var c=ensureCtx(); if(c.state!=='running') c.resume();
  hush();
  var n=16, iv=0.5, t0=c.currentTime+1.0, clicks=[];
  for(var i=0;i<n;i++){
    var ct=t0+i*iv, o=c.createOscillator(), g=c.createGain();
    o.type='square'; o.frequency.value = i%4===0 ? 1760 : 1320;
    g.gain.setValueAtTime(0,ct); g.gain.linearRampToValueAtTime(0.35,ct+0.0015); g.gain.exponentialRampToValueAtTime(0.0008,ct+0.05);
    o.connect(g); g.connect(c.destination); o.start(ct); o.stop(ct+0.06); clicks.push(ct);
  }
  CAL={clicks:clicks, taps:[], end:t0+n*iv+0.5, n:n};
  $('cal').hidden=false; $('calCount').textContent='0 / '+n; $('calText').textContent=t('calTap');
}
$('cal').addEventListener('pointerdown', function(e){
  if(!CAL) return; e.preventDefault();
  var tp = (e.timeStamp>0 && e.timeStamp<1e11) ? e.timeStamp : performance.now();
  CAL.taps.push(tp); $('calCount').textContent=CAL.taps.length+' / '+CAL.n;
  var p=$('calPulse'); p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
});
window.__calClicks=function(){ return CAL?CAL.clicks.slice():[]; };
function finishCal(){
  var errs=[];
  CAL.taps.forEach(function(tp){
    var hc=heardCtxAt(tp), best=null;
    CAL.clicks.forEach(function(ct,i){ if(i<3) return; var d=hc-ct; if(Math.abs(d)<0.25 && (best===null||Math.abs(d)<Math.abs(best))) best=d; });
    if(best!==null) errs.push(best*1000);
  });
  var txt;
  if(errs.length<6) txt=t('calFew');
  else {
    errs.sort(function(a,b){return a-b;});
    var med=errs[errs.length>>1], dev=errs.map(function(x){return Math.abs(x-med);}).sort(function(a,b){return a-b;})[errs.length>>1];
    if(dev>45) txt=t('calUneven');
    else { setSync(Math.round(med/5)*5); txt=t('calSet')+'\u2066'+(S.syncMs>0?'+':'')+S.syncMs+' ms\u2069'; }
  }
  endCal(); setMsg(txt);
}
function endCal(){ CAL=null; $('cal').hidden=true; }

// ---------------- live fallback (video whose audio can't be decoded) ----------------
function startLive(file, why){
  S.loading=false; S.buffer=null; S.duration=0;
  var el=$('media'), c=ensureCtx(), token=S.fileToken;
  S.mode='live'; S.media=el; S.hits=[]; S.bpm=0; clearTimeline();
  el.src=URL.createObjectURL(file); el.load();
  try{
    if(!S.mediaNode){ S.mediaNode=c.createMediaElementSource(el); S.analyser=c.createAnalyser();
      S.analyser.fftSize=1024; S.analyser.smoothingTimeConstant=0; S.mediaNode.connect(S.analyser); S.analyser.connect(c.destination);
      S.fbuf=new Float32Array(S.analyser.frequencyBinCount); }
  }catch(e){}
  el.onloadedmetadata=function(){ if(token!==S.fileToken) return; S.duration=el.duration||0; overlay(false); enableControls(true); updateInfo();
    setMsg(t(why||'liveMode')); };
  el.onended=function(){ S.playing=false; setPlayIcon(); };
  el.onerror=function(){ if(S.mode!=='live' || token!==S.fileToken) return; stopAll(); dropSong(); S.songId=null; overlay(false); enableControls(false); updateInfo(); $('fname').textContent=t('noFile'); renderSongs(); setMsg(t('openBad')); console.warn('media element', el.error && el.error.code, el.error && el.error.message); };
  S.live={prev:[0,0,0], mean:[0.05,0.05,0.05], last:[-9,-9,-9]};
}
function clearLiveHits(){ S.hits=[]; buildTimeline(); }
function liveDetect(v){
  if(!S.analyser||!S.playing) return;
  var a=S.analyser, f=S.fbuf; a.getFloatFrequencyData(f);
  var binHz=S.ctx.sampleRate/a.fftSize, bands=[[30,130],[400,5000],[5000,12000]], L=S.live, out=[];
  for(var g=0;g<3;g++){ var s=0; for(var k=Math.ceil(bands[g][0]/binHz);k<=Math.floor(bands[g][1]/binHz)&&k<f.length;k++){ var m=Math.pow(10,f[k]/20); s+=m*m; }
    var lv=Math.log1p(2000*s), fl=Math.max(0,lv-L.prev[g]); L.prev[g]=lv;
    L.mean[g]=0.95*L.mean[g]+0.05*fl;
    if(fl>L.mean[g]*2.4+0.15 && v-L.last[g]>0.09){ L.last[g]=v; out.push({g:g,s:fl}); } }
  var added=false;
  out.forEach(function(o){ var d=o.g===0?0:(o.g===1?1:2); if(o.g===2 && out.some(function(x){return x.g===1;})) return;
    S.hits.push({t:v, d:d, v:Math.min(1,0.3+o.s/3)}); added=true; });
  if(added){ S.hits=S.hits.filter(function(h){return h.t>v-4;}); buildTimeline(); }
}

// ---------------- rendering ----------------
function ease(u){ u=Math.max(0,Math.min(1,u)); return u*u*(3-2*u); }
function lerp(a,b,u){ return a.length===3 ? [a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u, a[2]+(b[2]-a[2])*u] : [a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u]; }
function overLeft(v){ var a=S.hands.R, i=adv('hR',a,v), p=a[i-1], n=a[i]; return !!((p && v-p.t<0.9 && (p.d===2||p.d===3)) || (n && n.t-v<0.6 && (n.d===2||n.d===3))); }
function handPose(k, v, P){
  var arr=S.hands[k], H=P?{rest:P.rest(k)}:HANDS[k], hp=P?P.hit:hitPt, i=adv('h'+k, arr, v), prev=i>0?arr[i-1]:null, next=i<arr.length?arr[i]:null;
  var fromT = prev?prev.t:-99, prevPt = prev?hp(k,prev.d,prev.a):H.rest;
  // a long way takes longer: the hand leaves earlier, low and straight, as in life. Between strokes that are less than 1.6 s apart it
  // waits where it is; only in a longer pause does it go back to its place.
  var to=next?hp(k,next.d,next.a):null, cm=P?1:40/STICK, way=to?cm*Math.hypot(to[0]-prevPt[0], to[1]-prevPt[1]):0, stay=prev && next && next.t-fromT<1.6;
  function base(t){ var dt=t-fromT; if(stay) return prevPt; if(!prev||dt>=0.9) return H.rest; if(dt<0.5) return prevPt; return lerp(prevPt,H.rest,ease((dt-0.5)/0.4)); }
  var pos, h, hover=0.45, z=0;
  if(next){
    var far=way>70, ms=Math.max(fromT+0.03, next.t-Math.min(0.55, 0.2+Math.max(0,way-25)*0.0025)), u1=Math.max(0,Math.min(1,(v-ms)/(next.t-ms)));
    pos = v<ms ? base(v) : lerp(base(ms), to, ease(u1));
    var gap=next.t-fromT;
    if(far){ z=16*Math.sin(Math.PI*u1); if(P) pos=[pos[0],pos[1],pos[2]+z]; }                                   // over the drums on its way
    if(far){ var low=0.32*Math.min(1,(v-fromT)/0.1); h = u1<0.62 ? low : low*Math.cos(Math.PI/2*(u1-0.62)/0.38)+0.22*Math.sin(Math.PI*(u1-0.62)/0.38); }
    else if(gap<0.45){ var amp=Math.max(0.3,Math.min(1,gap/0.3)); h=amp*Math.sin(Math.PI*Math.max(0,Math.min(1,(v-fromT)/gap))); }
    else { var ws=next.t-0.3; if(v<ws) h=hover*Math.min(1,(v-fromT)/0.12);
      else { var u=(v-ws)/0.3; h = u<0.5 ? hover+(1-hover)*Math.sin(Math.PI*u) : Math.sin(Math.PI*u); } }
  } else { pos=base(v); h=hover*Math.min(1,(v-fromT)/0.12); }
  var lv = next ? (next.v||0.8) : 0.8;
  h *= 0.35+0.75*Math.min(1,lv);
  // how high the stick goes: on a cymbal that keeps the time it hardly leaves it, and the left hand stays low while the right one
  // plays over it on the hi-hat (higher, the two sticks cross in the air)
  if(next && (next.d===2 || next.d===3 || next.d===7)) h*=0.6; else if(k==='L' && overLeft(v)) h*=0.6;
  return {pos:pos, z:z, h:Math.max(0,Math.min(1.1,h)), age:prev?v-prev.t:99, vel:prev?prev.v:0, d:prev?prev.d:-1, nd:next?next.d:-1};
}
// ---- whose hands these are ----
// While the song plays, the sticks play the song. When it does not, they belong to the person: nothing lies on the kit, and a tapped
// drum is struck by a stick, just where the finger landed; it bounces, and is gone in less than a second. Two fingers, two sticks.
// A song that was stopped or moved (to look at a moment, or to correct it) shows its own sticks, if it has a stroke there, until the first tap.
var FREE={on:true, v:-1, at:null, tap:{L:null,R:null}, a:{L:0,R:0}, ts:0};
function freeTap(d, a, vel){
  if(S.playing || d===0) return; var now=performance.now()/1000, L=FREE.tap.L, R=FREE.tap.R;
  if(!FREE.on){ FREE.on=true; FREE.a.L=FREE.a.R=0; }
  // the right hand, unless it has just played: then the left one, so fast taps go in turns
  var k = R && now-R.t<0.24 && !(L && L.t>R.t) ? 'L' : 'R';
  FREE.tap[k]={t:now, d:d, a:a||null, v:vel===undefined?0.85:vel, p:FREE.at};
}
function freePose(k, P){
  var q=FREE.tap[k], age=q ? performance.now()/1000-q.t : 9; if(age>0.75) return null;
  var p=q.p && (P?q.p.k3:q.p.top) || (P?P.hit(k,q.d,q.a):hitPt(k,q.d,q.a));
  return {pos:p, h:(P?0.22:0.4)*(0.5+0.6*q.v)*Math.sin(Math.PI/2*Math.min(1,age/0.17)), age:age, vel:q.v, d:q.d, nd:-1, free:true, alpha:age<0.4?1:1-(age-0.4)/0.35};
}
// the pose of a hand now, and how clearly it is seen (alpha); null: not at all. P: the angled view's places
function handNow(k, v, P){
  var now=performance.now(); if(now!==FREE.ts){ FREE.dt=Math.min(100, now-FREE.ts); FREE.ts=now; if(S.playing || Math.abs(v-FREE.v)>1e-3) FREE.on=false; FREE.v=v; }
  if(FREE.on) return freePose(k, P);
  var A=S.hands[k], i=adv('h'+k, A, v), near=(i>0 && v-A[i-1].t<0.6) || (i<A.length && A[i].t-v<0.6), a=FREE.a, goal=S.playing || near ? 1 : 0;
  a[k]+=(goal-a[k])*Math.min(1, (FREE.dt||16)/90); if(a[k]<0.02) return null;
  var p=handPose(k, v, P); p.alpha=Math.min(1,a[k]); return p;
}
function stickPoly(b, tp, n, wb, wn, from, to, lo, hi){
  // outline of the tapered shaft between fractions from..to of its length, and between lo..hi across its
  // width (-1 = one edge, 1 = the other); full width when lo/hi are left out
  if(lo===undefined){ lo=-1; hi=1; }
  var st=[0,0.7,0.9,1], wd=[wb,wb*0.86,wn*1.15,wn];
  function W(f){ for(var i=1;i<st.length;i++) if(f<=st[i]){ var u=(f-st[i-1])/(st[i]-st[i-1]); return wd[i-1]+(wd[i]-wd[i-1])*u; } return wn; }
  var fs=[from]; st.forEach(function(f){ if(f>from&&f<to) fs.push(f); }); fs.push(to);
  function pt(f,s){ var w=W(f)/2*s; return (b[0]+(tp[0]-b[0])*f+n[0]*w).toFixed(1)+' '+(b[1]+(tp[1]-b[1])*f+n[1]*w).toFixed(1); }
  var P=fs.map(function(f){ return pt(f,hi); }).concat(fs.slice().reverse().map(function(f){ return pt(f,lo); }));
  return 'M'+P.join('L')+'Z';
}
// the wires of a brush, from the end of its handle (fraction f0 of the length) to a fan at the tip
function brushWires(b, tp, n, w0, w1, f0){
  var o='', N=11, dx=tp[0]-b[0], dy=tp[1]-b[1];
  for(var i=0;i<N;i++){ var s=2*i/(N-1)-1, e=1-0.06*s*s;
    o+='M'+(b[0]+dx*f0+n[0]*w0*s).toFixed(1)+' '+(b[1]+dy*f0+n[1]*w0*s).toFixed(1)+'L'+(b[0]+dx*e+n[0]*w1*s).toFixed(1)+' '+(b[1]+dy*e+n[1]*w1*s).toFixed(1); }
  return o;
}
var BACK=0.75, UP=0.66;
function drawHand(k, pose){
  var g=$('hand'+k), sh=HANDS[k].sh, tip=pose.pos, h=pose.h, dx=tip[0]-sh[0], dy=tip[1]-sh[1], dist=Math.hypot(dx,dy)||1, ux=dx/dist, uy=dy/dist;
  if(!g.parts) g.parts={sh:g.querySelector('.shadow'), shaft:g.querySelector('.shaft'), grip:g.querySelector('.grip'), lit:g.querySelector('.lit'), bead:g.querySelector('.bead'), wood:g.querySelector('.wood'), spark:g.querySelector('.spark'), tag:g.querySelector('.tag'), brush:g.querySelector('.brush'), w0:g.querySelector('.w0'), w1:g.querySelector('.w1'), b0:g.querySelector('.b0'), b1:g.querySelector('.b1'), b2:g.querySelector('.b2')};
  var q=g.parts;
  // A stroke comes from the wrist: the stick turns in the hand, which hardly moves, and its tip goes up and comes down on the drum. The
  // same movement as in the angled view (stick() in kit3d.js, in cm), seen by the camera of this photo, 49 degrees above the floor:
  // what goes up in the air goes up on the screen as well (UP), and the way to the back of the kit looks shorter (BACK).
  var gx=sh[0]-tip[0], gy=-(sh[1]-tip[1])/BACK, gl=Math.hypot(gx,gy)||1, th=(9-66*h)*Math.PI/180, z=pose.z||0; gx/=gl; gy/=gl;
  var gp=27*Math.cos(9*Math.PI/180)+2*h, gz=27*Math.sin(9*Math.PI/180)+5*h+z, cm=STICK*1.14/40;   // the grip, 27 cm from the tip
  function seen(l){ var a=gp-l*Math.cos(th), up=gz-l*Math.sin(th); return [tip[0]+gx*a*cm, tip[1]-(gy*a*BACK+up*UP)*cm, up]; }
  var ptip=seen(27), butt=seen(-13), len=Math.hypot(ptip[0]-butt[0],ptip[1]-butt[1])||1, zoom=1+Math.max(0,ptip[2])/75;   // nearer to the eye: thicker
  ux=(ptip[0]-butt[0])/len; uy=(ptip[1]-butt[1])/len; var n=[-uy, ux];
  var wb=5.6*zoom, wn=2.6*zoom;
  var br=S.kit==='jazz', look=br?'brush':STICK_PIC.ok?'wood':'drawn'; if(q.look!==look){ q.look=look; q.brush.style.display=br?'':'none'; q.wood.style.display=look==='wood'?'':'none'; ['shaft','grip','lit','bead'].forEach(function(p){ q[p].style.display=look==='drawn'?'':'none'; }); }
  g.setAttribute('opacity', pose.alpha===undefined?1:pose.alpha.toFixed(2)); q.tag.style.display=pose.free?'none':'';
  if(look==='wood') q.wood.setAttribute('transform', 'matrix('+woodAt(ptip, butt, n, wb*1.12).map(function(v){ return v.toFixed(4); }).join(' ')+')');
  else if(look==='drawn'){
  q.shaft.setAttribute('d', stickPoly(butt, ptip, n, wb, wn, 0, 1));
  q.grip.setAttribute('d', stickPoly(butt, ptip, n, wb*0.98, wn, 0, 0.26));
  // light comes from the upper left: the lit strip sits on whichever edge faces it
  var side = (n[0]*-0.6 + n[1]*-0.8) > 0 ? 1 : -1;
  q.lit.setAttribute('d', stickPoly(butt, ptip, n, wb, wn, 0.03, 0.93, side>0?0.2:-0.8, side>0?0.8:-0.2)); }
  if(br){ var wr=brushWires(butt, ptip, n, wb*0.3, (10+5*(1-Math.min(1,h*2.2)))*zoom, 0.5);
    q.w0.setAttribute('d', wr); q.w1.setAttribute('d', wr); q.b0.setAttribute('d', stickPoly(butt, ptip, n, wb*1.05, wb*0.9, 0, 0.54)); q.b2.setAttribute('d', stickPoly(butt, ptip, n, wb*1.1, wb*0.95, 0.5, 0.55));
    q.b1.setAttribute('d', stickPoly(butt, ptip, n, wb, wb*0.86, 0.03, 0.5, side>0?0.35:-0.8, side>0?0.8:-0.35)); }
  q.bead.setAttribute('cx', ptip[0]); q.bead.setAttribute('cy', ptip[1]);
  q.bead.setAttribute('rx', 3.0*zoom); q.bead.setAttribute('ry', 2.6*zoom);
  q.bead.setAttribute('transform', 'rotate('+(Math.atan2(uy,ux)*180/Math.PI)+' '+ptip[0]+' '+ptip[1]+')');
  if(q.tag) q.tag.setAttribute('transform', 'translate('+(butt[0]+ux*len*0.1).toFixed(1)+' '+(butt[1]+uy*len*0.1).toFixed(1)+')');   // R/L on the grip
  // the shadow stays on the drum, straight under the stick: the tip comes down to meet it
  var ground=function(p){ return [p[0]+1.5+0.12*p[2], p[1]+p[2]*UP*cm+2.5]; }, s0=ground(ptip), s1=ground(butt), sl=Math.hypot(s0[0]-s1[0],s0[1]-s1[1])||1;
  q.sh.setAttribute('d', stickPoly(s1, s0, [-(s0[1]-s1[1])/sl,(s0[0]-s1[0])/sl], 6, 3.6, 0.3, 1));
  q.sh.setAttribute('opacity', (0.62-0.34*Math.min(1,h)).toFixed(2));
  // impact burst at the hit point, brief and scaled by how hard the hit was
  var a=pose.age;
  if(a>=0 && a<0.16){ var u=a/0.16, s=0.5+0.5*(pose.vel||0.7);
    q.spark.setAttribute('cx', tip[0]); q.spark.setAttribute('cy', tip[1]);
    q.spark.setAttribute('r', (5+9*u)*s); q.spark.setAttribute('opacity', ((1-u)*(1-u)*0.95).toFixed(2)); }
  else q.spark.setAttribute('opacity', 0);
}
function setLine(el,a,b){ el.setAttribute('x1',a[0]); el.setAttribute('y1',a[1]); el.setAttribute('x2',b[0]); el.setAttribute('y2',b[1]); }
// how far down the kick pedal is, u = 1 at the stroke: before it the beater speeds up and meets the head at full speed exactly
// on time (slowing down first, it seemed to arrive before the sound), and after it it falls back softly
function pedalIn(u){ return u*u; }
function kickPress(v, right){   // right: only the strokes of the right foot (double bass)
  var arr=right||S.kicks, i=adv(right?'kickR':'kick',arr,v), p=0;
  if(i<arr.length){ var dt=arr[i].t-v; if(dt<0.07) p=Math.max(p,pedalIn(1-dt/0.07)); }
  if(i>0){ var da=v-arr[i-1].t; if(da<0.13) p=Math.max(p,ease(1-da/0.13)); }
  return p;
}
// The hi-hat over time: an open hit opens it, and a closed hit closes it. So does the left foot (the "chick"): after
// an open hit the foot closes the hi-hat on the next beat, or halfway to the next open hit (disco: open on the
// "and", closed by the foot on the beat). Without it the hi-hat stayed open and the foot never moved.
function hatEvents(hats, beats){
  var ev=[], P=S.bpm>0 ? 60/S.bpm : 0.5, j=0;
  if(beats.length>2){ var d=[]; for(var k=1;k<beats.length;k++) d.push(beats[k]-beats[k-1]); d.sort(function(a,b){return a-b;}); P=d[d.length>>1]; }
  for(var i=0;i<hats.length;i++){ var h=hats[i], n=hats[i+1], tc=null;
    ev.push({t:h.t, open:h.d===3});
    if(h.d!==3) continue;
    if(n && n.d===3){ if(n.t-h.t>=0.24) tc=(h.t+n.t)/2; }              // between two open hits
    else {
      while(j<beats.length && beats[j]<=h.t+0.15) j++;
      tc=Math.min(j<beats.length ? beats[j] : h.t+P, h.t+1.2);          // the next beat
      if(n && n.t<=tc+0.03) tc=null;                                   // a closed hit gets there first
    }
    if(tc!==null) ev.push({t:tc, open:false, foot:true});
  }
  return ev;
}
function hatClosed(v){
  var ch=S.chicks||[], ci=adv('chick',ch,v), lift=ci<ch.length ? ch[ci].t-v : 9;   // before a "chick" the foot lifts a little
  var arr=S.hatEv||[], i=adv('hat',arr,v), last=i>0?arr[i-1]:null, next=i<arr.length?arr[i]:null;
  var open = last && last.open, p=open?0:1;
  if(next){ var dt=next.t-v, w=next.foot?0.1:0.06;                     // the foot presses a little slower, so it shows
    if(open && !next.open && dt<w) p=1-dt/w;
    else if(!open && next.open && dt<0.06) p=dt/0.06; }
  if(p===1 && lift<0.2) p=1-0.8*Math.sin(Math.PI*lift/0.2);
  return p;
}
// every time the hi-hat goes from open to closed, the foot pressed the pedal (also right before a closed hit)
function footCloses(ev){ var out=[], open=false; ev.forEach(function(e){ if(open && !e.open) out.push({t:e.t}); open=e.open; }); return out; }
// how long ago the foot closed the hi-hat (99: not lately)
function hatFootAge(v){ var arr=S.hatFoot||[], i=adv('hatFoot',arr,v); return i>0 ? v-arr[i-1].t : 99; }
// a tapped hi-hat: open after a tap on its edge until the sound has rung out, closed by the foot or a closed hit
var HAT_TAP={open:false, t:0, shut:0, foot:0};
function hatTapOpen(){ if(!HAT_TAP.open) return 0; var a=performance.now()/1000-HAT_TAP.t; return a<1.6 ? Math.min(1,a/0.03) : Math.max(0,1-(a-1.6)/0.15); }
// the drummers' own signs by the hi-hat: a ring as long as it is open, a plus for a moment when the foot closes it.
// null when there is nothing to show; k grows a little when a sign appears, a is how clearly it is seen
function hatSign(v, open){
  if(open>0.5) return {open:true, a:Math.min(1,(open-0.5)*4), k:1};
  var age=Math.min(hatFootAge(v), performance.now()/1000-HAT_TAP.shut); if(!(age>=0 && age<0.55)) return null;
  return {open:false, a:age<0.35?1:1-(age-0.35)/0.2, k:1+0.35*Math.max(0,1-age/0.1)};
}
// "Snare · Rimshot", "Ride · Edge": the drum, and how it was struck when that is not the plain stroke
function strokeName(d, a){
  if(!a || a==='center' || a==='bow' || !(d===1||d===7)) return d;
  var k = d===7 ? {edge:'artRideEdge'}[a] : ART_NAME[a];
  return k ? NAMES[d]+' · '+t(k) : d;
}
function showName(d){
  if(performance.now()<ALONG.hold && S.playing && !S.fix) return;      // how the playing went stays readable (alongEnd)
  var s=$('drumName').firstChild;
  if(d<0){ s.className='empty'; s.textContent='—'; return; }
  s.textContent=typeof d==='string'?d:NAMES[d]; s.className=''; void s.offsetWidth; s.className='pop';
}
function about(g,s,dx,dy){ return 'translate('+(g.cx+(dx||0))+' '+(g.cy+(dy||0))+') scale('+s+') translate('+(-g.cx)+' '+(-g.cy)+')'; }
function render(v){
  var hatRing=Math.max(1-hatClosed(v), hatTapOpen()), hatOpen=Math.max(hatRing, footLift(v), tapLift());   // hatRing: open to be heard
  var FT=K2 && window.K3 && K3.feet ? K3.feet() : null;   // double bass: in fast runs the left foot plays the second drum
  ORDER.forEach(function(id){
    var g=GEOM[id], two=FT && id==='kick', arr=two?FT.R:(S.byEl[id]||[]), i=adv(two?'ekR':'e'+id,arr,v), last=i>0?arr[i-1]:null, age=last?v-last.t:99;
    var tapAge=g.tapT && !(two && K2_TAP) ? performance.now()/1000-g.tapT : 99;
    if(tapAge<age || !(age>=0)){ age=tapAge; last=tapAge<99?{v:g.tapV, a:g.tapA}:null; }
    if(id==='hh'){ var fa=hatFootAge(v); if(fa<age){ age=fa; last={v:0.45}; } }   // closed by the foot: a soft "chick"
    var dur=g.cym?0.75:0.4, a=age/dur, tr='', s=last?last.v:0;
    var SC=g.sc||1, special=last && (last.a==='rim'||last.a==='side'||(id==='ride'&&last.a==='edge'));
    if(last && a<1 && age>=0){
      g.fl.setAttribute('opacity', (g.cym?0.75:0.65)*s*Math.exp(-age/(g.cym?0.2:0.08))*(special?0.3:1));
      g.ring.setAttribute('rx', g.rx*SC*(1+0.5*a)); g.ring.setAttribute('ry', g.ry*SC*(1+0.5*a));
      g.ring.setAttribute('opacity', Math.max(0,s*(1-a)*0.85)); g.ring.setAttribute('stroke-width', 0.6+3*s*(1-a));
      if(g.cym){ var wob=0.06*s*Math.exp(-age*4.5);
        tr='rotate('+(wob*40*Math.sin(age*30))+' '+g.cx+' '+g.cy+') '+about(g,SC*(1+wob*0.5*Math.cos(age*36))); }
      else tr=about(g, SC*(1+0.035*s*Math.exp(-age/0.05)));
    } else { g.fl.setAttribute('opacity',0); g.ring.setAttribute('opacity',0); }
    if(id==='hh'){ tr=(hatOpen>0.01?'translate('+(-4*hatOpen)+' '+(-11*hatOpen)+') ':'')+tr; $('hhGap').setAttribute('opacity',Math.min(1,1.6*hatOpen).toFixed(2)); }
    if(!tr && SC!==1) tr=about(g,SC);
    if(tr) g.cp.setAttribute('transform',tr); else g.cp.removeAttribute('transform');
    if(g.zn){ g.zn.setAttribute('transform', tr||about(g,SC)); zoneLight(id, g, last, age); }
  });
  if(FT){ var kl=FT.L, ki=adv('ekL',kl,v), ka=ki>0?v-kl[ki-1].t:99, kt=K2_TAP&&GEOM.kick.tapT?performance.now()/1000-GEOM.kick.tapT:99;
    ka=ka>=0?Math.min(ka,kt):kt; $('k2fl').setAttribute('opacity', ka<0.4 ? (0.6*Math.exp(-ka/0.09)).toFixed(3) : 0); }
  // feet: right on the kick pedal, left on the hi-hat pedal (down = closed)
  var kp=kickPress(v, FT?FT.R:null), closed=1-hatOpen, tapAgo=GEOM.kick.tapT && !K2_TAP ? performance.now()/1000-GEOM.kick.tapT : 99;
  if(tapAgo<0.16) kp=Math.max(kp, 1-tapAgo/0.16);   // a tap on the kick moves its pedal too
  movePedal(kp);
  var kg=kickGlow(v, FT?FT.R:S.kicks, FT?'kgR':'kg', tapAgo).toFixed(2); $('kBoard').querySelector('.kg').setAttribute('opacity',kg); $('footR').querySelector('.glow').setAttribute('opacity',kg);
  $('footR').setAttribute('transform','translate('+KPEDAL.x+' '+(KPEDAL.y+1.9*kp)+') scale(1 '+(1-0.1*kp)+')');   // the heel stays, the toes go down with the board
  var hb='matrix('+hatBoardM(closed, HBOARD.hinge, HBOARD.toe, 0.84, 1.1).map(function(x){ return x.toFixed(4); }).join(' ')+')', heel=heelUp(v)*closed, hB=$('hBoard'), lit=footGlow(v, FT?0:closed);
  if(hb!==HBOARD.at){ HBOARD.at=hb; hB.setAttribute('transform',hb); hB.querySelector('.hl').setAttribute('opacity',(0.16*(1-closed)).toFixed(2)); }
  hB.querySelector('.hg').setAttribute('opacity', lit.toFixed(2)); $('footL').querySelector('.glow').setAttribute('opacity', lit.toFixed(2));
  $('footL').setAttribute('transform', hb+' translate('+HPEDAL.x+' '+HPEDAL.y+') rotate('+HPEDAL.rot+') translate(0 '+(-2-3*heel).toFixed(2)+') scale(.86 '+(0.86-0.16*heel).toFixed(3)+')');   // the foot goes with the board; the heel comes up in time
  var sg=hatSign(v,hatRing), sE=$('hatSign'); sE.setAttribute('opacity', sg?sg.a.toFixed(2):0);
  if(sg){ var hg=GEOM.hh; sE.setAttribute('transform','translate('+(hg.cx-0.66*hg.rx).toFixed(1)+' '+(hg.cy+0.80*hg.ry+13).toFixed(1)+') scale('+sg.k.toFixed(2)+')'); sE.querySelector('.o').style.display=sg.open?'':'none'; sE.querySelector('.x').style.display=sg.open?'none':''; }
  ['L','R'].forEach(function(k){ var p=handNow(k,v), g=$('hand'+k); if(p){ if(g.off){ g.off=false; g.style.display=''; } drawHand(k,p); } else if(!g.off){ g.off=true; g.style.display='none'; } });
}
// the zone of the last stroke lights up (and its label), fading over 0.8 s
function zoneKeyOf(id, a){ if(id==='snare') return a==='rim'||a==='side'||a==='edge' ? a : 'center'; return a==='edge' ? 'edge' : 'bow'; }
function zoneLight(id, g, last, age){
  var zk=null, hot=0;
  if(last && age>=0 && age<0.8){ hot=Math.max(0,1-age/0.8)*Math.min(1,(last.v||0.8)+0.3); zk=zoneKeyOf(id, last.a); }
  if(g.zk && g.zk!==zk){ g.zh[g.zk].setAttribute('opacity',0); g.zl[g.zk].classList.remove('on'); }
  if(zk){ g.zh[zk].setAttribute('opacity', ((zk==='edge'||zk==='bow')?0.5:0.95)*hot); if(g.zk!==zk) g.zl[zk].classList.add('on'); }
  g.zk=zk;
}
function nameTick(v){
  var gi=adv('all',S.hits,v)-1;
  if(performance.now()<(S.fix ? S.fix.holdName : ALONG.hold)){ S.lastHitIdx=gi; return; }   // what was just tapped stays readable
  if(gi!==S.lastHitIdx){ S.lastHitIdx=gi; if(gi>=0 && v-S.hits[gi].t<1.0){
      var t=S.hits[gi].t, best=S.hits[gi];
      for(var j=gi;j>=0&&t-S.hits[j].t<0.03;j--) if(S.hits[j].d!==2 && (best.d===2||best.d===0)) best=S.hits[j];
      showName(strokeName(best.d, best.a)); } }
}
function loop(ts){
  requestAnimationFrame(loop);
  if(S.lastTs){ var d=ts-S.lastTs; if(d>4&&d<50) S.frameMs+=0.1*(d-S.frameMs); } S.lastTs=ts;
  updateClock();
  if(CAL && S.ctx && S.ctx.currentTime>CAL.end) finishCal();
  // what we draw now appears on screen about one frame later, so draw for that moment
  var shown=performance.now()+S.frameMs, pos=heardPos(shown), v;
  if(S.mode==='live'){ v=pos; liveDetect(v); }
  else v=pos - S.syncMs/1000*(S.playRate||1);
  if(S.lastV!=null && v<S.lastV-0.15){ resetPointers(); if(S.playing && S.playLoop) alongEnd(1800, true); } S.lastV=v;
  if(!S.seeking && S.duration){ seekEl.value=Math.round(pos/S.duration*1000); paintRange(seekEl); $('tCur').textContent=fmt(pos); }
  $('tDur').textContent=fmt(S.duration);
  if(window.K3 && K3.on) K3.render(v); else render(v);
  nameTick(v); if(CLICK.bus) clickArm(heardCtxAt(shown)-S.syncMs/1000);
  if(S.tempi && S.tempi.length>1 && S.bpmNow!==bpmAt(pos)) paintTempo();
}

// technical details for diagnosing sync on a real phone: tap the word "סנכרון"
$('syncTitle').addEventListener('click', function(){ $('diag').hidden=!$('diag').hidden; });
setInterval(function(){
  if($('diag').hidden) return;
  var d=S.diag||{}, c=S.ctx, f=function(x){ return (x===undefined||x===null)?'n/a':(Math.round(x*1000))+'ms'; };
  var ua=navigator.userAgent.match(/OS (\d+_\d+)|Version\/([\d.]+)/g)||[];
  $('diag').textContent='outputLatency '+f(d.ol)+'  baseLatency '+f(d.bl)+'\n'+
    'timestamp vs simple '+(d.ts!==undefined?Math.round((d.ts-d.simple)*1000)+'ms':'n/a')+'  getOutputTimestamp '+(c&&c.getOutputTimestamp?'yes':'no')+'\n'+
    'rate '+(d.sr||'-')+'  state '+(c?c.state:'-')+'  frame '+S.frameMs.toFixed(1)+'ms  sync '+S.syncMs+'ms\n'+
    'separation '+(S.sepOk?'yes':'no')+'  hits '+S.hits.length+'  '+ua.join(' ');
}, 400);
// ---------------- drum pads: tap a drum on the picture to play it ----------------
var PADS=null;
function noiseBuf(oac,len){ var b=oac.createBuffer(1,len,oac.sampleRate), d=b.getChannelData(0); for(var i=0;i<len;i++) d[i]=Math.random()*2-1; return b; }
function renderPad(kind){
  var SRp=44100, dur={kick:0.6,snare:0.45,hh:0.12,hho:1.3,hhp:0.12,t1:0.8,t2:0.9,ft:1.1,ride:2.2,c1:2.8,c2:2.8}[kind], OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  var o=new OAC(1,Math.ceil(SRp*dur),SRp), out=o.createGain(); out.connect(o.destination);
  function tone(f0,f1,tc,decay,gain){ var os=o.createOscillator(), g=o.createGain(); os.frequency.setValueAtTime(f0,0); os.frequency.exponentialRampToValueAtTime(f1,tc);
    g.gain.setValueAtTime(0,0); g.gain.linearRampToValueAtTime(gain,0.002); g.gain.exponentialRampToValueAtTime(0.0005,decay); os.connect(g); g.connect(out); os.start(0); os.stop(dur); }
  function hiss(type,freq,q,decay,gain){ var n=o.createBufferSource(); n.buffer=noiseBuf(o,Math.ceil(SRp*dur)); var f=o.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q;
    var g=o.createGain(); g.gain.setValueAtTime(0,0); g.gain.linearRampToValueAtTime(gain,0.001); g.gain.exponentialRampToValueAtTime(0.0005,decay); n.connect(f); f.connect(g); g.connect(out); n.start(0); }
  function metal(base,decay,gain){ [1,1.48,1.93,2.57,3.21,4.13].forEach(function(r){ var os=o.createOscillator(); os.type='square'; os.frequency.value=base*r;
    var f=o.createBiquadFilter(); f.type='highpass'; f.frequency.value=6000; var g=o.createGain(); g.gain.setValueAtTime(gain,0); g.gain.exponentialRampToValueAtTime(0.0005,decay);
    os.connect(f); f.connect(g); g.connect(out); os.start(0); os.stop(dur); }); }
  if(kind==='kick'){ tone(140,45,0.08,0.45,1.0); hiss('lowpass',3000,0.7,0.01,0.25); }
  else if(kind==='snare'){ tone(220,180,0.05,0.15,0.45); hiss('highpass',1500,0.7,0.22,0.6); }
  else if(kind==='hh'){ metal(330,0.07,0.08); hiss('highpass',7000,0.8,0.06,0.35); }
  else if(kind==='hho'){ metal(330,1.1,0.06); hiss('highpass',6500,0.8,1.0,0.3); }
  else if(kind==='hhp'){ metal(330,0.05,0.05); hiss('highpass',5500,0.8,0.05,0.25); }
  else if(kind==='t1'){ tone(260,200,0.1,0.55,0.8); hiss('bandpass',2500,1,0.02,0.15); }
  else if(kind==='t2'){ tone(190,145,0.1,0.65,0.8); hiss('bandpass',2200,1,0.02,0.15); }
  else if(kind==='ft'){ tone(120,90,0.12,0.9,0.9); hiss('bandpass',1800,1,0.02,0.15); }
  else if(kind==='ride'){ metal(420,1.8,0.05); hiss('highpass',8000,0.8,1.6,0.08); tone(1800,1750,0.5,1.2,0.04); }
  else { metal(300,2.5,0.07); hiss('highpass',4500,0.6,2.4,0.3); }
  return o.startRendering ? new Promise(function(res){ o.oncomplete=function(e){ res(e.renderedBuffer); }; var pr=o.startRendering(); if(pr&&pr.then) pr.then(res); }) : Promise.resolve(null);
}
// A file of the app itself, fetched in the iPhone app (capacitor://), comes back with status 0 when it is audio or
// video (.wav, .mp3: Capacitor serves those without an HTTP status) although the whole file is there. That is why
// none of the drum recordings loaded in the iPhone app (the simulator check saw "http 0" for every one).
function localOk(r){ return r.ok || (r.status===0 && r.type!=='opaque'); }
// Real drum recordings (Sonic Pi samples, CC0 public domain) — fetched early so the first tap is ready.
// If a file can't be loaded, that drum falls back to the synthesized sound above.
var PAD_BASE=['kick','snare','hh','hho','hhp','t1','t2','ft','ride','ride-edge','c1','c2'], PAD_KEYS=PAD_BASE;   // hho = open hi-hat, hhp = hi-hat pedal; jazz also has sweep = a brush swept over the snare
// The drum kit the pads play: the acoustic one (sounds/), or jazz with brushes, heavy rock, 80s, 808, 909, lo-fi (sounds/kits/<kit>/, made by
// tools/make_kits.py). Kept between visits (localStorage drumKit). The other kits are cached when first used.
var KITS=['acoustic','jazz','rock','eighties','e808','d909','lofi'];
S.kit='acoustic'; try{ var _k=localStorage.getItem('drumKit'); if(KITS.indexOf(_k)>=0) S.kit=_k; }catch(e){}
function kitPath(k){ return S.kit==='acoustic' ? 'sounds/'+k+'.wav' : 'sounds/kits/'+S.kit+'/'+k+'.wav'; }
var PAD_RAW={}, PAD_WHY={};
function fetchPads(){ PAD_WHY={}; PAD_KEYS=PAD_BASE.concat(S.kit==='jazz'?['sweep']:[]); PAD_KEYS.forEach(function(k){ PAD_RAW[k]=fetch(kitPath(k)).then(function(r){ if(!localOk(r)){ PAD_WHY[k]='http '+r.status; return null; } return r.arrayBuffer(); })
  .catch(function(e){ PAD_WHY[k]='fetch: '+(e && e.message || e); return null; }); }); }
fetchPads();
// Our drum sounds are plain 16-bit PCM WAV files: they are read straight into an AudioBuffer here instead of going
// through decodeAudioData, which in the iPhone app gave none of them back (every drum then played its synthesized
// stand-in, a thin electronic "bloop"). Anything that is not such a file still goes to decodeAudioData.
function wavBuffer(ab){
  try{
    var v=new DataView(ab); if(v.byteLength<44 || v.getUint32(0,false)!==0x52494646 || v.getUint32(8,false)!==0x57415645) return null;   // RIFF....WAVE
    var p=12, fmt=null, data=null;
    while(p+8<=v.byteLength){ var id=v.getUint32(p,false), sz=v.getUint32(p+4,true);
      if(id===0x666d7420) fmt={tag:v.getUint16(p+8,true), ch:v.getUint16(p+10,true), sr:v.getUint32(p+12,true), bits:v.getUint16(p+22,true)};   // "fmt "
      else if(id===0x64617461){ data={off:p+8, len:Math.min(sz, v.byteLength-p-8)}; break; }                                                  // "data"
      p+=8+sz+(sz&1); }
    if(!fmt || !data || fmt.tag!==1 || fmt.bits!==16 || !fmt.ch) return null;
    var n=Math.floor(data.len/(2*fmt.ch)), b=ensureCtx().createBuffer(fmt.ch, n, fmt.sr);
    for(var ch=0; ch<fmt.ch; ch++){ var d=b.getChannelData(ch), o=data.off+ch*2, st=2*fmt.ch; for(var i=0;i<n;i++) d[i]=v.getInt16(o+i*st, true)/32768; }
    return b;
  }catch(e){ return null; }
}
function decodeSound(ab){ var b=wavBuffer(ab); return b ? Promise.resolve(b) : decode(ab); }
// how each drum sits in the mix: level, stereo position from the drummer's seat, pitch
var PAD_MIX={kick:{g:1.0,p:0}, snare:{g:0.8,p:-0.12}, hh:{g:0.85,p:-0.3}, hho:{g:0.42,p:-0.45}, hhp:{g:0.5,p:-0.4}, t1:{g:0.75,p:-0.15}, t2:{g:0.75,p:0.12},
  ft:{g:0.85,p:0.4}, ride:{g:0.5,p:0.5,r:0.82}, 'ride-edge':{g:0.55,p:0.5}, c1:{g:0.55,p:-0.55}, c2:{g:0.5,p:0.6}, sweep:{g:0.8,p:-0.12}};
function loadPads(){
  if(PADS) return PADS;
  var bufs={}; ensureCtx();
  PADS=Promise.all(PAD_KEYS.map(function(k){
    return PAD_RAW[k].then(function(ab){ return ab ? decodeSound(ab.slice(0)) : null; }).catch(function(e){ PAD_WHY[k]='decode: '+(e && e.message || e); return null; })
      .then(function(b){ if(!b && !PAD_WHY[k]) PAD_WHY[k]='empty'; return b || (k.indexOf('ride-')===0 || k==='sweep' ? null : renderPad(k)); }).then(function(b){ bufs[k]=b; });
  })).then(function(){ if(!bufs['ride-edge']) bufs['ride-edge']=bufs.ride;
    var bad=Object.keys(PAD_WHY); console.info('pads: '+(PAD_KEYS.length-bad.length)+' recorded'+(bad.length ? ', synthesized: '+bad.map(function(k){ return k+' ('+PAD_WHY[k]+')'; }).join(', ') : ''));
    return bufs; });
  return PADS;
}
// small room + gentle bus compression, the way a recorded kit is mixed
function roomIR(c){
  var len=Math.floor(c.sampleRate*0.6), b=c.createBuffer(2,len,c.sampleRate);
  for(var ch=0;ch<2;ch++){ var d=b.getChannelData(ch); for(var i=0;i<len;i++){ var t=i/c.sampleRate; d[i]=t<0.006?0:(Math.random()*2-1)*Math.exp(-t/0.12)*0.5; } }
  return b;
}
function padBus(){
  if(S.padBus) return S.padBus;
  var c=S.ctx, input=c.createGain(), dry=c.createGain(), wet=c.createGain(), comp=c.createDynamicsCompressor();
  comp.threshold.value=-12; comp.knee.value=10; comp.ratio.value=3; comp.attack.value=0.003; comp.release.value=0.12;
  dry.gain.value=1; wet.gain.value=0.16;
  input.connect(dry); dry.connect(comp);
  try{ var conv=c.createConvolver(); conv.buffer=roomIR(c); input.connect(conv); conv.connect(wet); wet.connect(comp); }catch(e){}
  comp.connect(c.destination); S.padBus=input; return input;
}
var PAD_D={kick:0,snare:1,hh:2,t1:4,t2:5,ft:6,ride:7,c1:8,c2:9};
// The top view, tapped with a finger: the piece drawn on top under the finger plays (the feet on the pedals are on
// top of everything); a tap just outside every piece plays the nearest one within a fingertip (FINGER_PX), so a
// slightly-off finger still plays what it aimed at. Returns a GEOM id, or 'hhp' for the hi-hat pedal.
var FINGER_PX=40;
function pedalDist(P, x, y){ // in the shoe's own frame: the shoe is 16 x 37, the pedal under it a little larger
  var a=-(P.rot||0)*Math.PI/180, dx=x-P.x, dy=y-P.y, u=dx*Math.cos(a)-dy*Math.sin(a), v=dx*Math.sin(a)+dy*Math.cos(a);
  return Math.hypot(u/11, (v+1)/22); }
function padAt(clientX, clientY){
  var svg=$('kit'), m=svg.getScreenCTM(), pt=svg.createSVGPoint(); pt.x=clientX; pt.y=clientY; var p=pt.matrixTransform(m.inverse());
  var ids=ORDER.slice().reverse(), dist=function(g){ var sc=g.sc||1; return Math.hypot((p.x-g.cx)/(g.rx*sc),(p.y-g.cy)/(g.ry*sc)); },
      feet=[['hhp',HPEDAL],['kick',KPEDAL]], i;
  for(i=0;i<feet.length;i++) if(pedalDist(feet[i][1],p.x,p.y)<=1) return feet[i][0];
  for(i=0;i<ids.length;i++) if(dist(GEOM[ids[i]])<=1) return ids[i];
  if(K2 && inPoly(K2,p.x,p.y)) return 'kick2';
  var best=null, bd=FINGER_PX/(Math.hypot(m.a,m.b)||1);
  ids.forEach(function(id){ var g=GEOM[id], gap=(dist(g)-1)*Math.min(g.rx,g.ry)*(g.sc||1); if(gap<bd){ bd=gap; best=id; } });
  feet.forEach(function(f){ var gap=(pedalDist(f[1],p.x,p.y)-1)*11; if(gap<bd){ bd=gap; best=f[0]; } });
  return best;
}
// a light tap felt under the finger, in the iPhone and Android apps (browsers on iPhone cannot vibrate)
function feel(strong){
  var H=window.NATIVE && Capacitor.Plugins && Capacitor.Plugins.Haptics; if(!H) return;
  try{ var p=H.impact({style: strong?'MEDIUM':'LIGHT'}); if(p && p.catch) p.catch(function(){}); }catch(e){}
}
function hitPad(id){
  if(id==='hh'){ playHat('closed'); return; }
  feel(id==='kick'||id==='c1'||id==='c2');
  var c=ensureCtx();
  var g=GEOM[id]; g.tapT=performance.now()/1000; g.tapV=0.9; g.tapA=null; showName(PAD_D[id]); freeTap(PAD_D[id]);
  if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  loadPads().then(function(b){ padSound(c, b, id); });
}
function padSound(c, b, key){
  var buf=b[key]; if(!buf) return null; if(c.state!=='running' && c.state!=='suspended') return null;
  var m=PAD_MIX[key]||{g:0.8,p:0}, src=c.createBufferSource(), gn=c.createGain(), out=gn;
  src.buffer=buf; src.playbackRate.value=(m.r||1)*(1+(Math.random()-0.5)*0.015);   // tiny variation so repeats don't sound like a machine gun
  gn.gain.value=m.g*(0.9+Math.random()*0.1);
  src.connect(gn);
  if(c.createStereoPanner){ var pn=c.createStereoPanner(); pn.pan.value=m.p; gn.connect(pn); out=pn; }
  out.connect(padBus()); src.start(0);
  return {src:src, gn:gn};
}
// The hi-hat: closed (center), open (edge: rings for almost two seconds), or the foot closing it (pedal).
// Like a real one, closing it - with the foot or a closed hit - cuts off the ringing open sound.
function playHat(kind){
  feel(false);
  var c=ensureCtx(), g=GEOM.hh, now=performance.now()/1000;
  g.tapT=now; g.tapV= kind==='pedal' ? 0.35 : 0.9; if(kind!=='pedal') freeTap(kind==='open'?3:2);
  if(kind==='pedal' || (kind==='closed' && hatTapOpen()>0.5)) HAT_TAP.shut=now;
  if(kind==='pedal') HAT_TAP.foot=now;
  HAT_TAP.open = kind==='open'; HAT_TAP.t=now;
  showName(kind==='pedal' ? t('hhPedal') : kind==='open' ? 3 : 2);
  if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  loadPads().then(function(b){
    if(kind!=='open') chokeHat(c);
    var s=padSound(c, b, kind==='open'?'hho':kind==='pedal'?'hhp':'hh');
    if(kind==='open' && s) S.hhRing=s;
  });
}
function chokeHat(c){
  var r=S.hhRing; if(!r) return; S.hhRing=null;
  var t0=c.currentTime; try{ r.gn.gain.cancelScheduledValues(t0); r.gn.gain.setValueAtTime(r.gn.gain.value||0.4,t0); r.gn.gain.exponentialRampToValueAtTime(0.001,t0+0.05); r.src.stop(t0+0.07); }catch(e){}
}
// The outer rim of the hi-hat plays it open (from 'edge' of the radius; the angled view passes a higher one).
// In fast playing - a tap under 200 ms after the one before - it plays closed: with two fingers taking turns on a
// small hi-hat one of them often lands near the rim, and nobody opens the hi-hat on every sixteenth.
var HAT_USER={t:-1};
function hatZone(r, edge){
  var now=performance.now()/1000, open=r>=(edge||0.72) && now-HAT_USER.t>=0.2;
  HAT_USER.t=now;
  return open ? 'open' : 'closed';
}
function kitHatZone(x,y){
  var svg=$('kit'), pt=svg.createSVGPoint(); pt.x=x; pt.y=y; var p=pt.matrixTransform(svg.getScreenCTM().inverse()), g=GEOM.hh;
  var sc=g.sc||1; return hatZone(Math.hypot((p.x-g.cx)/(g.rx*sc), (p.y-g.cy)/(g.ry*sc)));
}
document.addEventListener('touchend', function(){ loadPads(); }, {once:true, passive:true});
$('kit').addEventListener('pointerdown', function(e){
  var editing=!$('editSheet').hidden && ED.sel;
  var id=padAt(e.clientX,e.clientY); if(!id) return; e.preventDefault(); K2_TAP=id==='kick2'; if(K2_TAP) id='kick';
  FREE.at=null; if(GEOM[id]){ var kp=$('kit').createSVGPoint(), kg=GEOM[id], ks=kg.sc||1; kp.x=e.clientX; kp.y=e.clientY; kp=kp.matrixTransform($('kit').getScreenCTM().inverse()); if(Math.hypot((kp.x-kg.cx)/(kg.rx*ks),(kp.y-kg.cy)/(kg.ry*ks))<=1) FREE.at={top:[kp.x,kp.y]}; }
  if(S.fix && S.playing){ if(id!=='hhp') fixPad(e, id, id==='hh' ? (kitHatZone(e.clientX,e.clientY)==='open'?3:2) : norm(PAD_D[id])); return; }
  if(!editing) playAlong(e, id);
  if(id==='hhp'){ if(!editing) playHat('pedal'); return; }
  if(id==='hh'){ var hz=kitHatZone(e.clientX,e.clientY); if(editing) toggleDrum(hz==='open'?3:2); else playHat(hz); return; }
  if(editing){ toggleDrum(norm(PAD_D[id])); return; }
  if(id==='snare'){ var z=kitSnareZone(e.clientX,e.clientY); playSnare(z.art, z.vel); armLongPress(e); return; }
  if(id==='ride'){ var rz=kitRideZone(e.clientX,e.clientY); playRide(rz.art, rz.vel); armLongPress(e, openBigRide); return; }
  hitPad(id);
});

// ---------------- snare sounds: every way a drummer plays it ----------------
// Recorded 14x8" aluminum snare from Karoryfer's Frankensnare (public domain / CC0): center hits in 6
// loudness layers, rimshots in 3 and cross-sticks in 3, each with 2-3 takes so fast notes never repeat the
// same recording. All of it sits in one file; SNK_IDX gives each take's start and length (in samples).
var SNK_IDX = {"center":[{"pk":0.099,"s":[[0,37485],[38367,37485],[76734,37485]]},{"pk":0.116,"s":[[115101,37485],[153468,37485],[191835,37485]]},{"pk":0.17,"s":[[230202,37485],[268569,37485],[306936,37485]]},{"pk":0.303,"s":[[345303,37485],[383670,37485],[422037,37485]]},{"pk":0.4,"s":[[460404,37485],[498771,37485],[537138,37485]]},{"pk":0.719,"s":[[575505,37485],[613872,37485],[652239,37485]]}],"rim":[{"pk":0.491,"s":[[690606,41895],[733383,41895],[776160,41895]]},{"pk":0.71,"s":[[818937,41895],[861714,41895],[904491,41895]]},{"pk":0.95,"s":[[947268,41895],[990045,41895],[1032822,41895]]}],"side":[{"pk":0.047,"s":[[1075599,19845],[1096326,19845]]},{"pk":0.217,"s":[[1117053,19845],[1137780,19845]]},{"pk":0.442,"s":[[1158507,19845],[1179234,19845]]}]};
var SNK=null, SNK_LAST={};
function loadSnareKit(){
  if(SNK) return SNK; ensureCtx();
  SNK=fetch('sounds/snare-kit.wav').then(function(r){ return localOk(r)?r.arrayBuffer():null; })
    .then(function(ab){ return ab?decodeSound(ab):null; }).catch(function(e){ console.info('snare kit: '+(e && e.message || e)); return null; });
  return SNK;
}
document.addEventListener('touchend', function(){ loadSnareKit(); }, {once:true, passive:true});
var ART_NAME={sweep:'artSweep', shot:'artShot', center:'artCenter', edge:'artEdge', ghost:'artGhost', rim:'artRim', side:'artSide', roll:'artRoll', buzz:'artBuzz'};
// art: center | edge | rim | side.  vel: 0..1.  when: audio-clock time (for rolls scheduled ahead), or now.
function playSnare(art, vel, when, quiet){
  var c=ensureCtx(); vel=Math.max(0.03, Math.min(1, vel));
  if(!quiet){ var g=GEOM.snare; g.tapT=performance.now()/1000; g.tapV=0.35+0.65*vel; g.tapA=art; freeTap(1, art, g.tapV); showName(tapName(1, art==='edge'&&S.kit==='jazz'?'sweep':art==='edge'&&vel<0.3?'ghost':art)); if(!when) feel(art==='rim'); }
  if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  if(S.kit!=='acoustic'){ loadPads().then(function(b){ if(art==='edge' && b.sweep) kitSnare(c, b.sweep, 'sweep', Math.min(1,vel+0.45), when); else kitSnare(c, b.snare, art, vel, when); }); return; }
  loadSnareKit().then(function(buf){
    if(!buf){ if(!quiet) hitPad('snare'); return; }
    if(c.state!=='running' && c.state!=='suspended') return;
    if(art==='shot'){ playStickShot(c, buf, vel, when); return; }
    var set=SNK_IDX[art==='edge'?'center':art], n=set.length;
    // softer hits come from softer recordings (they sound different, not just quieter)
    var li=Math.round(vel*(n-1) + (Math.random()-0.5)*0.5); li=Math.max(0,Math.min(n-1,li));
    var lay=set[li], key=art+li, k=Math.floor(Math.random()*lay.s.length);
    if(lay.s.length>1 && k===SNK_LAST[key]) k=(k+1)%lay.s.length; SNK_LAST[key]=k;
    var top=set[n-1].pk, want=top*(0.06+0.94*Math.pow(vel,1.6)), gain=Math.max(0.3,Math.min(3,want/lay.pk));
    var src=c.createBufferSource(), gn=c.createGain(), out=gn, sr=buf.sampleRate, seg=lay.s[k];
    src.buffer=buf; src.playbackRate.value=1+(Math.random()-0.5)*0.012;
    gn.gain.value=gain*(art==='edge'?0.8:1)*0.95;
    src.connect(gn);
    if(art==='edge'){   // near the edge: less body, more ring
      var hp=c.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=260;
      var pk=c.createBiquadFilter(); pk.type='peaking'; pk.frequency.value=1500; pk.Q.value=1.2; pk.gain.value=5;
      gn.disconnect(); src.disconnect(); src.connect(hp); hp.connect(pk); pk.connect(gn);
    }
    if(c.createStereoPanner){ var pn=c.createStereoPanner(); pn.pan.value=-0.12; gn.connect(pn); out=pn; }
    out.connect(padBus());
    var at=Math.max(c.currentTime, when||0);
    src.start(at, seg[0]/sr, seg[1]/sr);
  });
}

// The other kits have one snare sound: softer hits are quieter and darker, the rim brighter, the cross-stick and the
// stick shot thin and short, the edge without its body.
function kitSnare(c, buf, art, vel, when){
  if(!buf || (c.state!=='running' && c.state!=='suspended')) return;
  var src=c.createBufferSource(), gn=c.createGain(), f=c.createBiquadFilter(), out=gn, at=Math.max(c.currentTime, when||0);
  src.buffer=buf; src.playbackRate.value=1+(Math.random()-0.5)*0.012;
  f.type='lowpass'; f.frequency.value=2500+16000*Math.pow(vel,1.2);
  var g=(0.08+0.92*Math.pow(vel,1.5))*0.8;
  if(art==='rim'){ f.type='highshelf'; f.frequency.value=2500; f.gain.value=6; g*=1.15; }
  else if(art==='side'||art==='shot'){ f.type='highpass'; f.frequency.value=art==='side'?1400:900; g*=art==='side'?0.9:1.1; }
  else if(art==='edge'){ f.type='highpass'; f.frequency.value=260; g*=0.8; }
  gn.gain.setValueAtTime(g, at);
  if(art==='side'||art==='shot') gn.gain.setTargetAtTime(0, at+0.03, 0.03);
  src.connect(f); f.connect(gn);
  if(c.createStereoPanner){ var pn=c.createStereoPanner(); pn.pan.value=-0.12; gn.connect(pn); out=pn; }
  out.connect(padBus()); src.start(at);
}
// Choosing a kit: its sounds are read now, and the pads play a short beat with it (jazz: a swing with the ride, the
// hi-hat's foot on 2 and 4 and the brush sweeping the snare; times in 0.18 s).
var JAZZ_BEAT=[['kick',0],['ride',0],['sweep',0],['ride',2.5],['hhp',2.5],['ride',4.17],['ride',5],['sweep',5],['ride',7.5],['hhp',7.5],['snare',7.5],['ride',9.17],['ride',10],['kick',10],['c2',10]];
function setKit(id){
  if(KITS.indexOf(id)<0) return;
  S.kit=id; try{ localStorage.setItem('drumKit', id); }catch(e){}
  fetchPads(); PADS=null; if(window.K3 && K3.setTheme) K3.setTheme(id); setKitPhoto(id); zoneLabelsText();
  document.querySelectorAll('#kitPick button').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.kit===id ? 'true' : 'false'); });
  var c=ensureCtx(); if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  loadPads().then(function(b){ if(S.kit!==id) return; var t0=c.currentTime+0.06, q=0.18;
    (id==='jazz' ? JAZZ_BEAT : [['kick',0],['hh',0],['hh',1],['snare',2],['hh',2],['hh',3],['kick',3.5],['kick',4],['hh',4],['hh',5],['snare',6],['hh',6],['c1',8],['kick',8]]).forEach(function(e){
      var buf=b[e[0]]; if(!buf) return; var m=PAD_MIX[e[0]]||{g:0.8,p:0}, src=c.createBufferSource(), gn=c.createGain(); src.buffer=buf; gn.gain.value=m.g*0.9;
      src.connect(gn); gn.connect(padBus()); src.start(t0+e[1]*q); }); });
}
function tapName(d, art){ var k = d===7 ? RIDE_NAME[art] : ART_NAME[art]; return k ? NAMES[d]+' · '+t(k) : d; }

// ---------------- ride sounds: bow, edge, and the hand that stops it ----------------
// bow = sounds/ride.wav (the "ping"), edge = ride-edge.wav (see tools/make_ride_sounds.py). No separate bell
// sound: the middle of the cymbal, cup included, plays the ride's own ping. Zones by distance from the center (1 = the edge): under 0.8 the bow.
var RIDE_NAME={bow:'artBow', edge:'artRideEdge', choke:'artChoke'};
S.rideRing=[];
function rideZone(r){
  if(r<0.8) return {art:'bow', vel:0.85-0.25*Math.max(0,r-0.24)/0.56};
  return {art:'edge', vel:0.95};
}
function kitRideZone(x,y){
  var svg=$('kit'), pt=svg.createSVGPoint(); pt.x=x; pt.y=y; var p=pt.matrixTransform(svg.getScreenCTM().inverse()), g=GEOM.ride, sc=g.sc||1;
  return rideZone(Math.hypot((p.x-g.cx)/(g.rx*sc), (p.y-g.cy)/(g.ry*sc)));
}
function playRide(art, vel, quiet){
  var c=ensureCtx(); vel=Math.max(0.05,Math.min(1,vel));
  if(!quiet){ var g=GEOM.ride; g.tapT=performance.now()/1000; g.tapV=art==='choke'?0.25:0.35+0.65*vel; g.tapA=art==='choke'?null:art; if(art!=='choke') freeTap(7, art, g.tapV); showName(tapName(7, art)); feel(art==='edge'); }
  if(c.state!=='running'){ try{ c.resume(); }catch(e){} }
  if(art==='choke'){ chokeRide(c); return; }
  loadPads().then(function(b){
    var key = art==='edge' ? 'ride-edge' : 'ride', s=padSound(c, b, key); if(!s) return;
    s.gn.gain.value*= (0.35+0.65*vel);
    S.rideRing.push(s); if(S.rideRing.length>6) S.rideRing.shift();
  });
}
function chokeRide(c){   // a hand grabs the cymbal: everything still ringing stops within 60 ms
  var t0=c.currentTime; S.rideRing.forEach(function(r){ try{ r.gn.gain.cancelScheduledValues(t0); r.gn.gain.setValueAtTime(r.gn.gain.value||0.3,t0); r.gn.gain.exponentialRampToValueAtTime(0.001,t0+0.06); r.src.stop(t0+0.08); }catch(e){} });
  S.rideRing=[];
}

// the snare in the kit picture has the same zones as the big snare (like GarageBand): center, edge, rim, cross-stick
function kitSnareZone(x,y){
  var svg=$('kit'), pt=svg.createSVGPoint(); pt.x=x; pt.y=y; var p=pt.matrixTransform(svg.getScreenCTM().inverse()), g=GEOM.snare;
  var dx=(p.x-g.cx)/(g.rx*g.sc), dy=(p.y-g.cy)/(g.ry*g.sc), r=Math.hypot(dx,dy), ang=Math.atan2(dy,dx)*180/Math.PI;
  if(r>=0.9) return (ang>45&&ang<135) ? {art:'side',vel:0.75} : {art:'rim',vel:0.8};
  if(r<0.55) return {art:'center', vel:0.92-0.25*r/0.55};
  return {art:'edge', vel:0.6-0.45*(r-0.55)/0.35};
}
// Stick shot: one stick lies on the head and the other strikes it. Wood on wood (a short bright crack,
// made here), the loose stick slapping the head (a cross-stick take) and the wires answering softly
// (a quiet center take), all at the same moment.
var SHOT_CLICK=null;
function shotClick(c){
  if(SHOT_CLICK) return SHOT_CLICK;
  var sr=c.sampleRate, n=Math.floor(sr*0.08), b=c.createBuffer(1,n,sr), d=b.getChannelData(0), lp=0;
  for(var i=0;i<n;i++){ var t=i/sr, w=Math.random()*2-1;
    lp+=0.55*(w-lp); var hiN=w-lp;
    d[i]=0.9*hiN*Math.exp(-t/0.004) + 0.75*Math.sin(2*Math.PI*1850*t)*Math.exp(-t/0.011)
        + 0.45*Math.sin(2*Math.PI*3150*t+1)*Math.exp(-t/0.007) + 0.35*Math.sin(2*Math.PI*820*t)*Math.exp(-t/0.02);
    if(t<0.0004) d[i]*=t/0.0004; }
  SHOT_CLICK=b; return b;
}
function playSeg(c, buf, seg, gain, at){
  var src=c.createBufferSource(), gn=c.createGain(), out=gn; src.buffer=buf; src.playbackRate.value=1+(Math.random()-0.5)*0.012;
  gn.gain.value=gain; src.connect(gn);
  if(c.createStereoPanner){ var pn=c.createStereoPanner(); pn.pan.value=-0.12; gn.connect(pn); out=pn; }
  out.connect(padBus());
  if(seg) src.start(at, seg[0]/buf.sampleRate, seg[1]/buf.sampleRate); else src.start(at);
}
function playStickShot(c, buf, vel, when){
  var at=Math.max(c.currentTime, when||0), side=SNK_IDX.side, cen=SNK_IDX.center;
  var sl=side[Math.min(side.length-1, Math.round(vel*(side.length-1)))], sseg=sl.s[Math.floor(Math.random()*sl.s.length)];
  var cl=cen[1], cseg=cl.s[Math.floor(Math.random()*cl.s.length)];
  playSeg(c, shotClick(c), null, 0.55*vel+0.15, at);
  playSeg(c, buf, sseg, Math.min(2.5, 0.42/sl.pk)*(0.4+0.6*vel), at+0.0015);
  playSeg(c, buf, cseg, 0.55*(0.4+0.6*vel), at+0.003);
}
// long-press on the snare in the kit picture opens the big snare
var LP=null;
function armLongPress(e, open){
  var x=e.clientX, y=e.clientY, id=e.pointerId;
  function cancel(){ clearTimeout(LP); LP=null; window.removeEventListener('pointerup',up); window.removeEventListener('pointercancel',up); window.removeEventListener('pointermove',mv); }
  function up(ev){ if(ev.pointerId===id) cancel(); }
  function mv(ev){ if(ev.pointerId===id && Math.hypot(ev.clientX-x, ev.clientY-y)>12) cancel(); }
  clearTimeout(LP); LP=setTimeout(function(){ cancel(); (open||openBigSnare)(); }, 550);
  window.addEventListener('pointerup',up); window.addEventListener('pointercancel',up); window.addEventListener('pointermove',mv);
}

// ---- the big snare screen ----
// Zones by distance from the center (1 = edge of the head): under 0.6 a center hit that gets softer
// outward, 0.6-0.97 an edge hit fading to a ghost note, 0.97-1.16 the rim: rimshot, except the part
// nearest the player (bottom), which is a cross-stick. One finger held = buzz roll; two = open roll.
var BS={ptrs:{}, roll:null, buzz:null};
function buildBigSnare(){
  var svg=$('bsSvg'); if(svg.firstChild) return;
  var h=['<defs>',
    '<radialGradient id="bsHead" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#f7f6f2"/><stop offset=".7" stop-color="#e6e3dc"/><stop offset="1" stop-color="#c9c5bc"/></radialGradient>',
    '<linearGradient id="bsRim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdfdfd"/><stop offset=".3" stop-color="#9aa1ad"/><stop offset=".55" stop-color="#eef0f3"/><stop offset=".8" stop-color="#6b727e"/><stop offset="1" stop-color="#d9dce1"/></linearGradient>',
    '<radialGradient id="bsFlash"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>',
    '<filter id="bsTex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>',
    '</defs>',
    '<circle r="118" fill="#050608"/>'];
  for(var i=0;i<10;i++){ var a=i*Math.PI/5, x=Math.cos(a)*111, y=Math.sin(a)*111;   // tension lugs
    h.push('<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') rotate('+(a*180/Math.PI+90).toFixed(1)+')"><rect x="-4" y="-7" width="8" height="12" rx="2.5" fill="url(#bsRim)" stroke="#2a2e35" stroke-width=".6"/></g>'); }
  h.push('<circle id="bsRimC" r="103" fill="none" stroke="url(#bsRim)" stroke-width="9"/>',
    '<circle id="bsRimHi" r="103" fill="none" stroke="#ffe7a3" stroke-width="10" opacity="0"/>',
    '<path id="bsSideHi" d="'+arcPath(103,50,130)+'" fill="none" stroke="#ffcf6b" stroke-width="10" opacity="0" stroke-linecap="round"/>',
    '<circle r="98" fill="url(#bsHead)"/>','<circle r="98" fill="#fff" filter="url(#bsTex)"/>',
    '<circle r="32" fill="#d9d5cc" opacity=".45"/>',
    '<circle r="59" fill="none" stroke="#8a8f9a" stroke-width=".7" stroke-dasharray="3 4" opacity=".7"/>',
    '<path d="'+arcPath(114,58,122)+'" fill="none" stroke="#f5a524" stroke-width="2" stroke-dasharray="2 3" opacity=".8"/>',
    '<text y="-74" text-anchor="middle" font-size="9" fill="#6b707b" class="bsZ" data-z="artEdge"></text>',
    '<text y="4" text-anchor="middle" font-size="10" fill="#6b707b" class="bsZ" data-z="artCenter"></text>',
    '<text y="-108" text-anchor="middle" font-size="8.5" fill="#cfd3da" class="bsZ" data-z="artRim"></text>',
    '<text y="116" text-anchor="middle" font-size="8.5" fill="#f5c46b" class="bsZ" data-z="artSide"></text>',
    '<g id="bsStick" transform="rotate(-18) translate(-6 52)">'+
      '<rect x="-78" y="2" width="150" height="9" rx="4.5" fill="#000" opacity=".25"/>'+
      '<image href="kits/stick.webp" x="0" y="-4.6" width="161" height="9.2" preserveAspectRatio="none" transform="translate(79 0) scale(-1 1)"/></g>',
    '<text y="72" text-anchor="middle" font-size="8.5" fill="#8a6a43" class="bsZ" data-z="artShot" transform="rotate(-18) translate(-6 0)"></text>',
    '<circle id="bsFl" r="98" fill="url(#bsFlash)" opacity="0" style="mix-blend-mode:screen"/>',
    '<g id="bsRip"></g>');
  svg.innerHTML=h.join(''); bsLabels();
}
function bsLabels(){ Array.prototype.forEach.call(document.querySelectorAll('#bsSvg .bsZ'), function(el){ el.textContent=t(el.getAttribute('data-z')); }); }
function arcPath(r,a0,a1){ // angles in degrees, 0 = right, 90 = bottom (screen y goes down)
  var p=function(a){ a*=Math.PI/180; return (Math.cos(a)*r).toFixed(1)+' '+(Math.sin(a)*r).toFixed(1); };
  return 'M'+p(a0)+' A'+r+' '+r+' 0 0 1 '+p(a1);
}
function bsPoint(e){ var svg=$('bsSvg'), pt=svg.createSVGPoint(); pt.x=e.clientX; pt.y=e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }
function bsZone(p){
  // on the stick lying on the head? (in its own frame it runs along x from -80 to 77: rotate(-18) translate(-6 52))
  var a=18*Math.PI/180, qx=Math.cos(a)*p.x-Math.sin(a)*p.y+6, qy=Math.sin(a)*p.x+Math.cos(a)*p.y-52;
  if(qx>-82 && qx<80 && Math.abs(qy)<10) return {art:'shot', vel:0.85, r:0};
  var r=Math.hypot(p.x,p.y)/98, ang=Math.atan2(p.y,p.x)*180/Math.PI;
  if(r>1.18) return null;
  if(r>=0.97) return (ang>50&&ang<130) ? {art:'side', vel:0.75, r:r} : {art:'rim', vel:0.8, r:r};
  if(r<0.6) return {art:'center', vel:1-0.35*(r/0.6), r:r};
  var u=(r-0.6)/0.37; return {art:'edge', vel:0.62-0.5*u, r:r};
}
function bsShow(z, p, big){
  var name = z.art==='edge' && z.vel<0.3 ? 'artGhost' : ART_NAME[z.art];
  if(BS.roll) name='artRoll'; else if(BS.buzz) name='artBuzz';
  $('bsArt').textContent=t(name);
  var fl=$('bsFl'); fl.style.transition='none'; fl.setAttribute('opacity', (z.art==='center'||z.art==='edge')?(0.25+0.6*z.vel)*(big?1:0.5):0);
  var rim=z.art==='rim'?$('bsRimHi'):z.art==='side'?$('bsSideHi'):null;
  [$('bsRimHi'),$('bsSideHi')].forEach(function(el){ el.style.transition='none'; el.setAttribute('opacity', el===rim?0.9:0); });
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ [fl,$('bsRimHi'),$('bsSideHi')].forEach(function(el){ el.style.transition='opacity .35s ease-out'; el.setAttribute('opacity',0); }); }); });
  if(p){ var g=$('bsRip'), c=document.createElementNS('http://www.w3.org/2000/svg','circle');
    c.setAttribute('cx',p.x); c.setAttribute('cy',p.y); c.setAttribute('r',4); c.setAttribute('fill','none');
    c.setAttribute('stroke', z.art==='side'||z.art==='rim'||z.art==='shot' ? '#ffcf6b' : '#ffffff');
    if(z.art==='shot'){ var st=$('bsStick'); st.style.transition='none'; st.style.opacity='.75'; requestAnimationFrame(function(){ requestAnimationFrame(function(){ st.style.transition='opacity .2s ease-out'; st.style.opacity=''; }); }); } c.setAttribute('stroke-width',2.5);
    c.style.transition='r .4s ease-out, opacity .4s ease-out'; c.style.opacity=0.9; g.appendChild(c);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ c.setAttribute('r', 10+22*z.vel); c.style.opacity=0; }); });
    setTimeout(function(){ c.remove(); }, 450); }
}
function openBigSnare(){
  buildBigSnare(); bsLabels(); $('bigSnare').hidden=false; $('bsArt').innerHTML='&nbsp;'; loadSnareKit();
  if(navigator.vibrate) try{ navigator.vibrate(12); }catch(e){}
}
function closeBigSnare(){ bsStopAll(); BS.ptrs={}; $('bigSnare').hidden=true; }
function bsStopAll(){ if(BS.roll){ clearInterval(BS.roll.timer); BS.roll=null; } if(BS.buzz){ clearInterval(BS.buzz.timer); BS.buzz=null; } clearTimeout(BS.holdT); }
// rolls are scheduled a little ahead on the audio clock, so they stay even even if the screen stutters
function bsStartRoll(){
  if(BS.buzz){ clearInterval(BS.buzz.timer); BS.buzz=null; }
  if(BS.roll) return;
  var c=ensureCtx(), R={next:c.currentTime+0.02, hand:0};
  R.timer=setInterval(function(){
    var ids=Object.keys(BS.ptrs); if(ids.length<2){ clearInterval(R.timer); BS.roll=null; return; }
    var a=BS.ptrs[ids[0]], b=BS.ptrs[ids[1]], my=(a.p.y+b.p.y)/2, z=bsZone({x:(a.p.x+b.p.x)/2, y:my})||{art:'center',vel:0.6};
    var rate=8+20*Math.max(0,Math.min(1,(90-my)/180));               // higher on screen = faster (8-28 strokes a second)
    var art=(z.art==='rim'||z.art==='side'||z.art==='shot')?'center':z.art; if(z.art==='shot') z.vel=0.6;
    while(R.next < c.currentTime+0.1){
      var acc = R.hand===0 ? 1 : 0.88;                                 // the two hands are never exactly equal
      playSnare(art, z.vel*acc*(0.9+Math.random()*0.1), R.next, true);
      R.next += (1/rate)*(1+(Math.random()-0.5)*0.06); R.hand^=1;
    }
    GEOM.snare.tapT=performance.now()/1000; GEOM.snare.tapV=0.4+0.5*z.vel;
    $('bsFl').style.transition='none'; $('bsFl').setAttribute('opacity', 0.25+0.35*z.vel*(0.6+0.4*Math.random()));
  }, 25);
  BS.roll=R; $('bsArt').textContent=t('artRoll');
}
function bsStartBuzz(id){
  if(BS.roll||BS.buzz) return;
  var c=ensureCtx(), B={next:c.currentTime+0.01, id:id, t0:c.currentTime};
  B.timer=setInterval(function(){
    var P=BS.ptrs[B.id]; if(!P){ clearInterval(B.timer); BS.buzz=null; return; }
    var z=bsZone(P.p)||{art:'center',vel:0.6}; if(z.art==='shot') z={art:'center',vel:0.6}; var art=(z.art==='rim'||z.art==='side')?'center':z.art;
    while(B.next < c.currentTime+0.08){
      // a press roll is many tiny bounces: soft, quick and uneven
      var v=z.vel*(0.32+0.18*Math.random());
      playSnare(art, v, B.next, true);
      B.next += 1/34*(0.8+Math.random()*0.4);
    }
    $('bsFl').style.transition='none'; $('bsFl').setAttribute('opacity', 0.15+0.2*Math.random());
  }, 25);
  BS.buzz=B; $('bsArt').textContent=t('artBuzz');
}
(function(){
  var svg=$('bsSvg');
  svg.addEventListener('pointerdown', function(e){
    e.preventDefault(); try{ svg.setPointerCapture(e.pointerId); }catch(er){}
    var p=bsPoint(e), z=bsZone(p); if(!z) return;
    BS.ptrs[e.pointerId]={p:p, p0:p, t:performance.now()};
    playAlong(e, 'snare'); playSnare(z.art, z.vel*(0.95+Math.random()*0.05)); bsShow(z, p, true);
    var n=Object.keys(BS.ptrs).length;
    clearTimeout(BS.holdT);
    if(n>=2){ bsStartRoll(); return; }
    if(z.art==='center'||z.art==='edge'){ var id=e.pointerId; BS.holdT=setTimeout(function(){ if(BS.ptrs[id] && Object.keys(BS.ptrs).length===1) bsStartBuzz(id); }, 300); }
  });
  svg.addEventListener('pointermove', function(e){
    var P=BS.ptrs[e.pointerId]; if(!P) return; P.p=bsPoint(e);
    if(!BS.buzz && !BS.roll && Math.hypot(P.p.x-P.p0.x,P.p.y-P.p0.y)>8) clearTimeout(BS.holdT);
  });
  function up(e){ delete BS.ptrs[e.pointerId]; var n=Object.keys(BS.ptrs).length;
    if(n<2 && BS.roll){ clearInterval(BS.roll.timer); BS.roll=null; }
    if(BS.buzz && BS.buzz.id===e.pointerId){ clearInterval(BS.buzz.timer); BS.buzz=null; }
    if(!n) clearTimeout(BS.holdT); }
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  $('bsClose').addEventListener('click', closeBigSnare);
  $('bigSnareBtn').addEventListener('click', function(e){ e.stopPropagation(); openBigSnare(); });
  $('bigSnareBtn').addEventListener('pointerdown', function(e){ e.stopPropagation(); });
})();
// ---- the big ride screen ----
// The cymbal fills the screen: the bow (the raised cup in the middle plays like it), the edge (see rideZone). A press held
// still for a moment is a hand grabbing the cymbal: the ringing stops (a choke).
var BR={holdT:null};
function buildBigRide(){
  var svg=$('brSvg'); if(svg.firstChild) return;
  var R=108, h=['<defs>',
    '<radialGradient id="brDisc" cx="42%" cy="38%" r="70%"><stop offset="0" stop-color="#f3d488"/><stop offset=".35" stop-color="#d6a64a"/><stop offset=".75" stop-color="#b3842f"/><stop offset="1" stop-color="#7d5a1e"/></radialGradient>',
    '<radialGradient id="brBell" cx="38%" cy="34%" r="70%"><stop offset="0" stop-color="#fff1c4"/><stop offset=".6" stop-color="#ddb257"/><stop offset="1" stop-color="#94692a"/></radialGradient>',
    '<radialGradient id="brFlash"><stop offset="0" stop-color="#fffbe8" stop-opacity="1"/><stop offset=".6" stop-color="#ffd36b" stop-opacity=".5"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>',
    '</defs>',
    '<circle r="'+(R+4)+'" fill="#050608"/>','<circle r="'+R+'" fill="url(#brDisc)"/>'];
  for(var q=30;q<R;q+=4.5) h.push('<circle r="'+q+'" fill="none" stroke="'+((q|0)%2?'rgba(70,45,10,.16)':'rgba(255,240,200,.12)')+'" stroke-width=".7"/>');
  h.push('<circle r="'+R+'" fill="none" stroke="rgba(60,40,10,.8)" stroke-width="1.4"/>',
    '<path id="brEdgeHi" d="'+annulus(0.8*R,R)+'" fill="#ffd36b" fill-rule="evenodd" opacity="0"/>',
    '<circle id="brBowHi" r="'+(0.8*R)+'" fill="#fff3cf" opacity="0"/>',
    '<circle r="'+(0.8*R)+'" fill="none" stroke="rgba(60,38,8,.65)" stroke-width=".9" stroke-dasharray="3 4"/>',
    '<circle r="'+(0.24*R+2)+'" fill="rgba(0,0,0,.25)"/>','<circle r="'+(0.24*R)+'" fill="url(#brBell)" stroke="rgba(90,60,15,.7)" stroke-width=".8"/>',
    '<circle r="4.5" fill="#1b1b1d"/><circle r="2" fill="#3a3a3e"/>',
    '<text y="-50" text-anchor="middle" font-size="10" font-weight="700" fill="#4a320c" class="brZ" data-z="zn_ride_bow"></text>',
    '<text y="-93" text-anchor="middle" font-size="9" font-weight="700" fill="#3a270a" class="brZ" data-z="zn_ride_edge"></text>',
    '<text y="'+(R+10)+'" text-anchor="middle" font-size="8" fill="#c9cdd8" class="brZ" data-z="brHold"></text>',
    '<g id="brRip"></g>');
  svg.innerHTML=h.join(''); brLabels();
}
function annulus(r0,r1){ return 'M'+(-r1)+' 0a'+r1+' '+r1+' 0 1 0 '+(2*r1)+' 0a'+r1+' '+r1+' 0 1 0 '+(-2*r1)+' 0Z M'+(-r0)+' 0a'+r0+' '+r0+' 0 1 1 '+(2*r0)+' 0a'+r0+' '+r0+' 0 1 1 '+(-2*r0)+' 0Z'; }
function brLabels(){ Array.prototype.forEach.call(document.querySelectorAll('#brSvg .brZ'), function(el){ el.textContent=t(el.getAttribute('data-z')); }); }
function brShow(z, p){
  $('brArt').textContent=t(RIDE_NAME[z.art]);
  var on={bow:$('brBowHi'), edge:$('brEdgeHi')};
  Object.keys(on).forEach(function(k){ var el=on[k]; el.style.transition='none'; el.setAttribute('opacity', k===z.art ? (k==='bow'?0.45:0.85)*(0.5+0.5*z.vel) : 0); });
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ Object.keys(on).forEach(function(k){ on[k].style.transition='opacity .6s ease-out'; on[k].setAttribute('opacity',0); }); }); });
  if(p){ var g=$('brRip'), c=document.createElementNS(NS,'circle');
    c.setAttribute('cx',p.x); c.setAttribute('cy',p.y); c.setAttribute('r',4); c.setAttribute('fill','none'); c.setAttribute('stroke', z.art==='choke'?'#9fb4ff':'#fff6d8'); c.setAttribute('stroke-width',2.5);
    c.style.transition='r .5s ease-out, opacity .5s ease-out'; c.style.opacity=0.9; g.appendChild(c);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ c.setAttribute('r', z.art==='choke'?8:14+24*(z.vel||0.5)); c.style.opacity=0; }); });
    setTimeout(function(){ c.remove(); }, 550); }
}
function openBigRide(){ buildBigRide(); brLabels(); $('bigRide').hidden=false; $('brArt').innerHTML='&nbsp;'; loadPads(); if(navigator.vibrate) try{ navigator.vibrate(12); }catch(e){} }
function closeBigRide(){ clearTimeout(BR.holdT); $('bigRide').hidden=true; }
(function(){
  var svg=$('brSvg');
  function pt(e){ var p2=svg.createSVGPoint(); p2.x=e.clientX; p2.y=e.clientY; return p2.matrixTransform(svg.getScreenCTM().inverse()); }
  svg.addEventListener('pointerdown', function(e){
    e.preventDefault(); var p=pt(e), r=Math.hypot(p.x,p.y)/108; if(r>1.06) return;
    var z=rideZone(Math.min(1,r)); playRide(z.art, z.vel); brShow(z, p);
    var x0=e.clientX, y0=e.clientY, id=e.pointerId; clearTimeout(BR.holdT);
    BR.holdT=setTimeout(function(){ playRide('choke', 0.3); brShow({art:'choke'}, p); }, 380);
    function mv(ev){ if(ev.pointerId===id && Math.hypot(ev.clientX-x0, ev.clientY-y0)>10) end(ev); }
    function end(ev){ if(ev.pointerId!==id) return; clearTimeout(BR.holdT); svg.removeEventListener('pointermove',mv); svg.removeEventListener('pointerup',end); svg.removeEventListener('pointercancel',end); }
    svg.addEventListener('pointermove',mv); svg.addEventListener('pointerup',end); svg.addEventListener('pointercancel',end);
  });
  $('brClose').addEventListener('click', closeBigRide);
  $('bigRideBtn').addEventListener('click', function(e){ e.stopPropagation(); openBigRide(); });
  $('bigRideBtn').addEventListener('pointerdown', function(e){ e.stopPropagation(); });
})();
// ---------------- correcting hits ----------------
// Corrections are saved per song on this phone and re-applied when the song is opened again.
// "Send corrections" (after a box that says what is sent) opens an e-mail to us with the corrections not sent yet:
// times, drum labels and each hit's 46-number fingerprint. No audio, no song name; a short tag groups one song's
// corrections. They become training rows (tools/bench/corrections_rows.py).
var ED={sel:null, center:0};
var ED_NAMES=t('edNames');
var ED_SHORT=t('edShort');
S.corr=[];
// The person's corrections belong to the song's sound, not to the network that separated its drums: until 1.8.0 the key had the
// network's tag in it, and an update that brought a new network left them behind. Found under any tag, the longest list counts.
function songTail(key){ var m=/(\d+-\d+-\d+)(\||$)/.exec(key||''); return m ? m[1] : (key||''); }
function ownKey(kind){
  var tail=songTail(S.songKey), key=kind+tail, best=null, i, k, v;
  try{ if(tail && localStorage.getItem(key)===null){
    for(i=0;i<localStorage.length;i++){ k=localStorage.key(i); if(k.indexOf(kind)===0 && k.slice(-tail.length-1)==='-'+tail){ v=localStorage.getItem(k); if(!best || v.length>best.length) best=v; } }
    if(best) localStorage.setItem(key, best); } }catch(e){}
  return key;
}
function corrKey(){ return ownKey('drumcorr:'); }
function unsentCorr(){ return S.corr.filter(function(c){ return !c.sent; }); }
function saveCorrections(){ try{ localStorage.setItem(corrKey(), JSON.stringify(S.corr)); }catch(e){} $('edCount').textContent=unsentCorr().length; }
// "From here on, time is kept on": one tap moves the right hand between the hi-hat and the ride, from this moment to the
// next such mark or the end of the song. Moments the person corrected one by one stay as they are.
// h.o: what the app heard; S.handOff: hits left out because the other cymbal was already written at the same moment.
S.hand=[]; S.handOff=[];
function handKey(){ return ownKey('drumhand:'); }
function handAt(tm){ var m=null; S.hand.forEach(function(x){ if(x.t<=tm+0.025) m=x; }); return m; }
function applyHand(){
  var H=S.hits.concat(S.handOff.filter(function(h){ return !corrAt(h.t); })), n=0, off=[];
  H.forEach(function(h){ if(h.o!==undefined){ h.d=h.o; delete h.o; } });
  H.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
  if(S.hand.length) H.forEach(function(h, i){
    if(!(h.d===2 || h.d===3 || h.d===7) || h.u || corrAt(h.t)) return;
    var m=handAt(h.t); if(!m || (m.d===7)===(h.d===7)) return;
    var both=H.some(function(k, j){ return j!==i && Math.abs(k.t-h.t)<0.025 && (m.d===7 ? k.d===7 : k.d===2 || k.d===3); });
    if(both) off.push(h); else { h.o=h.d; h.d=m.d; } n++; });
  S.handOff=off; S.hits=H.filter(function(h){ return off.indexOf(h)<0; }); S.clean=null; return n;
}
function setHand(d){
  var tm=ED.sel?ED.sel.t:ED.center, m=handAt(tm), n;
  if(m && m.d===d) S.hand.splice(S.hand.indexOf(m),1);                     // a second tap takes it back
  else { S.hand=S.hand.filter(function(x){ return Math.abs(x.t-tm)>0.3; }); S.hand.push({t:Math.round(tm*1000)/1000, d:d}); S.hand.sort(function(a,b){ return a.t-b.t; }); }
  try{ localStorage.setItem(handKey(), JSON.stringify(S.hand)); }catch(e){}   // (none is written too: an older key would come back)
  n=applyHand(); buildTimeline(); if(ED.sel){ var g=groupAt(ED.sel.t); if(g.length) hitPadQuiet(d, true); } renderEdit();
  $('edHint').textContent = m && m.d===d ? t('editHint') : t(n?'handDone':'handNone');
}
$('handHat').addEventListener('click', function(){ setHand(2); });
$('handRide').addEventListener('click', function(){ setHand(7); });
// All the corrections of this song taken back at once: the hits as the app heard them (S.heard, kept before any correction)
S.heard=null;
function undoAll(){
  if(!S.heard) return;
  S.corr=[]; S.hand=[]; S.handOff=[]; S.hits=S.heard.map(function(h){ return Object.assign({},h); }); S.clean=null; S.lastHitIdx=-1;
  try{ localStorage.setItem(handKey(), '[]'); }catch(e){}
  buildTimeline(); saveCorrections(); ED.sel=null; renderEdit(); $('edHint').textContent=t('undoAllDone');
}
function showUndoAll(){ var n=S.corr.length+S.hand.length, b=$('edReset'); b.hidden=!n; b.classList.remove('sure'); b.textContent=t('undoAll')+' ('+n+')'; }
$('edReset').addEventListener('click', function(){   // asks once more, on the same button
  if(this.classList.contains('sure')){ undoAll(); return; }
  this.classList.add('sure'); this.textContent=t('undoAllSure'); clearTimeout(undoAll.tm); undoAll.tm=setTimeout(showUndoAll, 3000);
});
function loadCorrections(){
  S.heard=S.hits.map(function(h){ return Object.assign({},h); });
  S.corr=[]; try{ S.corr=JSON.parse(localStorage.getItem(corrKey())||'[]'); }catch(e){}
  S.hand=[]; S.handOff=[]; try{ S.hand=JSON.parse(localStorage.getItem(handKey())||'[]'); }catch(e){}
  if(S.hand.length) applyHand();
  S.corr.forEach(function(c){ replaceAt(c.t, c.after); });
  $('edCount').textContent=unsentCorr().length;
}
function norm(d){ return d===9?8:d; }
// the 46 numbers of the drum-track attack nearest to time t (within 40 ms), or null
function eventFeatures(t){
  var ev=S.stemEvents||[], best=null, bd=0.04;
  for(var i=0;i<ev.length;i++){ var d=Math.abs(ev[i].t-t); if(d<bd){ bd=d; best=ev[i]; } }
  return best ? best.x : null;
}
// the same 144 numbers the context model hears (index.html's ctxVec): this attack, the ones on either side, the gaps
function eventIndex(t){ var ev=S.stemEvents||[], bi=-1, bd=0.04; for(var i=0;i<ev.length;i++){ var d=Math.abs(ev[i].t-t); if(d<bd){ bd=d; bi=i; } } return bi; }
function eventContext(t){
  var ev=S.stemEvents||[], i=eventIndex(t); if(i<0) return null;
  var Z=new Array(46).fill(0), p1=ev[i-1], n1=ev[i+1], p2=ev[i-2], n2=ev[i+2], cap=1;
  var g=function(o, s){ return o ? Math.min(cap, s*(o.t-ev[i].t)) : cap; };
  return ev[i].x.concat(p1?p1.x:Z, n1?n1.x:Z, [g(p1,-1), g(n1,1), g(p2,-1), g(n2,1), p1?1:0, n1?1:0]);
}
function groupAt(t){ return S.hits.filter(function(h){ return Math.abs(h.t-t)<0.025; }); }
function replaceAt(t, set){
  S.clean=null;
  S.hits=S.hits.filter(function(h){ return Math.abs(h.t-t)>=0.025; });
  set.forEach(function(d){ S.hits.push({t:t, d:d, v:0.85, u:1}); });   // u: the person's own
  S.hits.sort(function(a,b){ return a.t-b.t || a.d-b.d; });
}
function groupsAround(t0,t1){
  var out=[]; S.hits.forEach(function(h){ if(h.t<t0||h.t>t1) return; var g=out[out.length-1];
    if(g && h.t-g.t<0.025){ if(g.ds.indexOf(norm(h.d))<0) g.ds.push(norm(h.d)); } else out.push({t:h.t, ds:[norm(h.d)]}); });
  return out;
}
// attacks the model heard and did not write (it was not sure enough): the editor shows them too, as "?", so that a missed hit
// gets its drums at its exact place. Not where the person took a hit out.
var HEARD=12;   // sure to 12% of one drum at least
function heardAround(t0,t1,gs){
  return (S.stemEvents||[]).filter(function(e){ return e.t>=t0 && e.t<=t1 && e.p && Math.max.apply(null, e.p.slice(0,9))>=HEARD && !gs.some(function(g){ return Math.abs(g.t-e.t)<0.035; }) && !isFixed(e.t); })
    .map(function(e){ return {t:e.t, ds:[], heard:true}; });
}
function isFixed(t){ return S.corr.some(function(c){ return Math.abs(c.t-t)<0.025; }); }
function showAt(t){ S.offset=Math.max(0,t+0.06+S.syncMs/1000); resetPointers(); }
function fmtT(t){ var m=Math.floor(t/60), s=(t%60); return m+':'+(s<10?'0':'')+s.toFixed(2); }
function openEdit(){
  if(S.mode!=='buffer' || !S.hits.length) return;
  hush();
  ED.center=Math.max(0,S.offset-S.syncMs/1000); ED.sel=null;
  $('edHint').textContent=t('editHint'); $('editSheet').hidden=false; renderEdit();
}
function closeEdit(){ $('editSheet').hidden=true; ED.sel=null; }
function renderEdit(){
  var gs=groupsAround(ED.center-1.6, ED.center+0.6), list=$('hitList'), written=gs.slice(); list.textContent='';
  gs=gs.concat(heardAround(ED.center-1.6, ED.center+0.6, gs)).sort(function(a,b){ return a.t-b.t; });
  if(ED.sel && !gs.some(function(g){ return Math.abs(g.t-ED.sel.t)<0.025; }) && !ED.sel.added) ED.sel=null;
  if(!ED.sel && written.length){ var best=written[0]; written.forEach(function(g){ if(Math.abs(g.t-ED.center)<Math.abs(best.t-ED.center)) best=g; }); ED.sel=best; showAt(best.t); }
  if(ED.sel && ED.sel.added && !gs.some(function(g){ return Math.abs(g.t-ED.sel.t)<0.025; })) gs.push(ED.sel), gs.sort(function(a,b){return a.t-b.t;});
  if(!gs.length){ var e=document.createElement('div'); e.className='empty'; e.textContent=t('noHitsHere'); list.appendChild(e); }
  gs.forEach(function(g){
    var b=document.createElement('button'); b.type='button';
    var tm=document.createElement('span'); tm.className='tm'; tm.textContent=fmtT(g.t); b.appendChild(tm);
    b.appendChild(document.createTextNode(g.ds.length? g.ds.map(function(d){return ED_SHORT[d];}).join(' + ') : g.heard ? '?' : t('noHit')));
    if(ED.sel && Math.abs(ED.sel.t-g.t)<0.025) b.className='sel';
    if(isFixed(g.t)) b.className+=' fixed'; if(g.heard){ b.className+=' heard'; b.setAttribute('aria-label', fmtT(g.t)+' '+t('noHit')); }
    b.addEventListener('click', function(){ ED.sel=g; showAt(g.t); renderEdit(); });
    list.appendChild(b);
  });
  var cur=ED.sel ? groupsAround(ED.sel.t-0.02, ED.sel.t+0.02)[0] : null, ds=cur?cur.ds:[];
  Array.prototype.forEach.call($('drumGrid').children, function(btn){ var d=+btn.dataset.d; btn.disabled=!ED.sel; btn.setAttribute('aria-pressed', ds.indexOf(d)>=0?'true':'false'); });
  var hm=handAt(ED.sel?ED.sel.t:ED.center); $('handHat').setAttribute('aria-pressed', hm && hm.d===2?'true':'false'); $('handRide').setAttribute('aria-pressed', hm && hm.d===7?'true':'false');
  $('edTime').textContent=fmtT(ED.center);
  $('edListen').disabled=!ED.sel; showUndoAll();
  var sl=list.querySelector('.sel'); if(sl && sl.scrollIntoView) sl.scrollIntoView({inline:'center', block:'nearest'});
}
function buildDrumGrid(){ $('drumGrid').textContent=''; ED_NAMES.forEach(function(n,d){ var b=document.createElement('button'); b.type='button'; b.dataset.d=d; b.textContent=n; b.addEventListener('click', function(){ toggleDrum(d); }); $('drumGrid').appendChild(b); }); }
buildDrumGrid();
function toggleDrum(d){
  if(!ED.sel) return;
  var t=ED.sel.t, grp=groupAt(t), before=grp.map(function(h){return norm(h.d);}), set=before.filter(function(x,i,a){return a.indexOf(x)===i;});
  var i=set.indexOf(d); if(i>=0) set.splice(i,1); else set.push(d);
  if(d===2 && i<0) set=set.filter(function(x){return x!==3;}); if(d===3 && i<0) set=set.filter(function(x){return x!==2;});
  var fx=null; grp.forEach(function(h){ if(h.x && !fx) fx=h.x; });
  if(!fx) fx=eventFeatures(t);   // a hit from the full-song pass, or a hit the detector missed
  var c=S.corr.filter(function(c){ return Math.abs(c.t-t)<0.025; })[0];
  // o: the hits as they were, for taking the correction back
  if(!c){ c={t:Math.round(t*10000)/10000, before:before, after:[], x:fx, o:grp.map(function(h){ var q=Object.assign({},h); delete q.x; return q; })}; S.corr.push(c); }
  c.after=set.slice().sort(); delete c.sent;
  replaceAt(t, set);
  if(sameSet(c.after, c.before)){   // back to what the app wrote: nothing was corrected
    S.corr.splice(S.corr.indexOf(c),1);
    if(c.o) S.hits=S.hits.filter(function(h){ return Math.abs(h.t-t)>=0.025; }).concat(c.o).sort(function(a,b){ return a.t-b.t || a.d-b.d; });
  }
  if(fx) groupAt(t).forEach(function(h){ h.x=fx; });
  if(S.hand.length) applyHand();
  buildTimeline(); saveCorrections(); ED.sel={t:t, ds:set, added:!set.length}; showAt(t);   // (added: a moment with no drum in it stays chosen, for the next one)
  hitPadQuiet(d, i<0);
  renderEdit();
}
function hitPadQuiet(d, on){ if(!on) return; var id=['kick','snare','hh','hh','t1','t2','ft','ride','c1'][d]; if(id==='snare') playSnare('center',0.8); else if(d===2||d===3) playHat(d===3?'open':'closed'); else if(id) hitPad(id); }
// ---------------- fixing by drumming ----------------
// The song plays (slowed if wanted) and the drummer taps the drums in the picture where the app got it wrong.
// Only the tapped moments change: a tapped drum replaces the drums of its own kind there (kick / snare and toms /
// cymbals), the others stay, and the erase button takes the moment out. Each is a correction like the editor's.
var FIX_KIND=[0,1,2,2,1,1,1,2,2];                  // by drum id
var FIX_CHORD=0.055, FIX_CHORD_ERASE=0.09;         // taps this close (real seconds) are one moment
var FIX_SNAP=0.09;                                 // a tap moves to an attack this close to it
S.fix=null;
function corrAt(tm){ return S.corr.filter(function(c){ return Math.abs(c.t-tm)<0.025; })[0]; }
function sameSet(a,b){ return a.slice().sort().join()===b.slice().sort().join(); }
function fixMerge(before, drums, erase){
  var set = erase ? [] : before.filter(function(d){ return !drums.some(function(x){ return FIX_KIND[x]===FIX_KIND[d]; }); });
  drums.forEach(function(d){ if(set.indexOf(d)<0) set.push(d); });
  return set.sort();
}
// the song time the drummer was hearing when the finger landed
function fixWhen(e){
  var now=performance.now(), ts=e && e.timeStamp; if(!(ts>now-300 && ts<=now+5)) ts=now;
  return {ts:ts, pos:Math.max(0, heardPos(ts) - S.syncMs/1000*(S.playRate||1))};
}
function fixSnap(pos, ts, eraseOnly){
  var best=null, bd=Math.max(0.05, FIX_SNAP*(S.playRate||1));
  var used=S.fix.recent.filter(function(g){ return ts-g.ts<400; });   // two quick taps are two moments
  var near=function(tm){ var d=Math.abs(tm-pos); if(d<bd && !used.some(function(g){ return Math.abs(g.t-tm)<0.025; })){ bd=d; best=tm; } };
  S.hits.forEach(function(h){ near(h.t); });
  // an attack on the drum track with no hit on it: a missed hit. Erasing only looks at hits that are there.
  if(!eraseOnly) (S.stemEvents||[]).forEach(function(ev){
    if(Math.abs(ev.t-pos)<bd && !S.hits.some(function(h){ return Math.abs(h.t-ev.t)<0.035; })) near(ev.t); });
  return best===null ? Math.round(pos*1000)/1000 : best;
}
function fixRestore(g){
  S.hits=S.hits.filter(function(h){ return Math.abs(h.t-g.t)>=0.025; }).concat(g.hits).sort(function(a,b){ return a.t-b.t || a.d-b.d; });
  S.corr=S.corr.filter(function(c){ return Math.abs(c.t-g.t)>=0.025; });
  if(g.corr) S.corr.push(JSON.parse(g.corr));
}
function fixChanged(){ S.clean=null; buildTimeline(); saveCorrections(); paintFix(); }
function paintFix(){ var n=S.fix?S.fix.undo.length:0; $('fixCount').textContent=n?' ('+n+')':''; $('fixUndo').disabled=!n; }
function fixShow(text){ S.fix.holdName=performance.now()+900; showName(text); }
function fixApply(g){
  var before=[]; g.hits.forEach(function(h){ var d=norm(h.d); if(before.indexOf(d)<0) before.push(d); });
  var set=fixMerge(before, g.drums, g.erase), U=S.fix.undo, at=U.indexOf(g);
  if(at>=0) U.splice(at,1);
  fixRestore(g);
  if(!sameSet(set,before)){
    var fx=null; g.hits.forEach(function(h){ if(h.x && !fx) fx=h.x; }); if(!fx) fx=eventFeatures(g.t);
    var c=corrAt(g.t);
    if(!c){ c={t:Math.round(g.t*1e4)/1e4, before:before.slice().sort(), after:[], x:fx}; S.corr.push(c); }
    c.after=set; delete c.sent;
    if(sameSet(c.after, c.before)) S.corr.splice(S.corr.indexOf(c),1);   // back to what the app heard
    var keep=g.hits.filter(function(h){ return set.indexOf(norm(h.d))>=0; });
    var add=set.filter(function(d){ return before.indexOf(d)<0; }).map(function(d){ return {t:g.t, d:d, v:0.85, x:fx||undefined}; });
    S.hits=S.hits.filter(function(h){ return Math.abs(h.t-g.t)>=0.025; }).concat(keep, add).sort(function(a,b){ return a.t-b.t || a.d-b.d; });
    U.push(g);
  }
  fixChanged();
  fixShow(set.length ? '\u2713 '+set.map(function(d){ return ED_SHORT[d]; }).join(' + ') : g.erase ? '\u2715 '+t('fixErased') : t('fixNothing'));
}
// one tap while fixing: a drum (d) or the erase button
function fixTap(e, d, erase){
  var F=S.fix, w=fixWhen(e), g=F.group;
  if(!(g && w.ts-g.ts < ((erase||g.erase)?FIX_CHORD_ERASE:FIX_CHORD)*1000)){
    var tm=fixSnap(w.pos, w.ts, erase), c=corrAt(tm);
    g=F.group={ts:w.ts, t:tm, drums:[], erase:false, hits:groupAt(tm), corr:c?JSON.stringify(c):null};
    F.recent.push(g); if(F.recent.length>12) F.recent.shift();
  }
  if(erase) g.erase=true;
  else { if(d===3) g.drums=g.drums.filter(function(x){ return x!==2; }); if(g.drums.indexOf(d)<0 && !(d===2 && g.drums.indexOf(3)>=0)) g.drums.push(d); }
  fixApply(g);
}
// Playing along: whoever drums on the picture while the song plays hears how much of it was in time, when the song stops or a loop comes
// round. The taps are compared with the song's own strokes on the drums that were played (a hi-hat is a hi-hat, any tom is a tom).
var ALONG={taps:[], round:0, hold:0, last:0, song:null}, ALONG_AS={kick:0,snare:1,hh:2,t1:4,t2:4,ft:4,ride:7,c1:8,c2:8}, ALONG_MIN=8;
function alongLen(){ var L=S.playLoop; return L ? L.b-L.a : 0; }
function playAlong(e, id){
  if(!S.playing || S.fix || S.mode!=='buffer' || ALONG_AS[id]===undefined || ALONG.taps.length>=3000) return;
  var w=fixWhen(e); if(S.countIn && heardCtxAt(w.ts)<S.startCtx-0.15) return;   // (warming up while it counts)
  ALONG.taps.push([w.pos+ALONG.round*alongLen(), ALONG_AS[id]]);
}
function alongScore(taps, hits, r, beat){                // -> per cent, or null when too little was played to tell; beat: in seconds
  if(taps.length<ALONG_MIN) return null; var G=function(d){ return d===3?2:d===5||d===6?4:d===9?8:d; }, a=Infinity, b=-Infinity, by={}, tol=0.065*r, best=0, at=0, n=0, o, most=Math.floor(Math.min(0.2, 0.3*(beat||0.5)/r)/0.005);
  taps.forEach(function(x){ a=Math.min(a,x[0]); b=Math.max(b,x[0]); (by[x[1]]=by[x[1]]||{t:[],h:[]}).t.push(x[0]); });
  hits.forEach(function(h){ var g=by[G(h.d)]; if(g && h.t>a-0.2*r && h.t<b+0.2*r) g.h.push([h.t, h.a==='ghost' || h.v<0.3]); });
  // The headphones may be later than the phone knows, so the shift that fits best is taken first: the smallest of the good ones, and
  // never as much as half a beat, so that playing between the beats is not taken for playing on them
  for(o=0;o<=most;o++) [o,-o].forEach(function(s){ var m=0, w=0, sh=s*0.005*r, k;
    for(k in by){ var T=by[k].t, H=by[k].h, i=0, j=0; T.sort(function(x,y){ return x-y; }); while(i<T.length && j<H.length){ var d=T[i]-sh-H[j][0]; if(d>tol) j++; else if(d<-tol) i++; else { m++; if(H[j][1]) w++; i++; j++; } } }
    if(m-0.002*taps.length*o>best){ best=m-0.002*taps.length*o; at=m; n=w; } });
  var all=0; for(o in by) by[o].h.forEach(function(h){ if(!h[1]) all++; });   // a ghost note that was left out is no mistake
  return Math.round(100*at/Math.max(taps.length, all+n));
}
function alongEnd(ms, round){                            // round: a loop came round. Too few taps so far wait for the next round
  if(round && ALONG.taps.length<ALONG_MIN && ALONG.round<30){ ALONG.round++; return; }
  var H=S.hits, L=S.playLoop, len=alongLen(), k; if(L && ALONG.round){ H=[]; for(k=0;k<=ALONG.round;k++) S.hits.forEach(function(h){ if(h.t>=L.a && h.t<L.b) H.push({t:h.t+k*len, d:h.d, v:h.v, a:h.a}); }); }
  var p=S.fix ? null : alongScore(ALONG.taps, H, S.playRate||1, S.bpm ? 60/S.bpm : 0.5), up=ALONG.song===S.songKey && p>ALONG.last, s; ALONG.taps=[]; ALONG.round=0; if(p===null) return;
  s=(window.innerWidth<360 ? p+'%' : t('inTime').replace('{p}', p))+(up?' \u2191':''); ALONG.hold=0; showName(s); $('said').textContent=t('inTime').replace('{p}', p); if(!$('bigSnare').hidden) $('bsArt').textContent=s;
  ALONG.hold=performance.now()+ms; ALONG.last=p; ALONG.song=S.songKey;
}
// a tap on a drum in the picture while fixing and playing: it flashes and counts, and makes no sound of its own
// (over Bluetooth it would be heard late). Paused, the pads play as usual.
function fixPad(e, id, d){
  if(!S.fix || !S.playing) return false;
  var g=GEOM[id], now=performance.now()/1000; g.tapT=now; g.tapV=0.9; g.tapA=null;
  if(id==='hh'){ HAT_TAP.open= d===3; HAT_TAP.t=now; }
  feel(id==='kick'||id==='c1'||id==='c2');
  fixTap(e, d, false);
  return true;
}
function startFix(){
  if(S.mode!=='buffer' || !S.hits.length || S.fix) return;
  var from=Math.max(0, ED.center-2); closeEdit();
  S.fix={group:null, recent:[], undo:[], holdName:0};
  document.body.classList.add('fixing'); paintFix(); setMsg(t('fixHint'));
  clearTimeout(snipTimer); hush();
  S.offset=Math.max(0, from+S.syncMs/1000); resetPointers(); $('playBtn').click();   // as the play button: full playback audio
}
function endFix(quiet){
  if(!S.fix) return;
  var n=S.fix.undo.length; S.fix=null; document.body.classList.remove('fixing');
  if(quiet) return;
  hush();
  setMsg(n ? t('fixSaved').replace('{n}', n) : '');
}
$('edDrum').addEventListener('click', startFix);
$('fixDone').addEventListener('click', function(){ endFix(); });
$('fixErase').addEventListener('pointerdown', function(e){ e.preventDefault(); e.stopPropagation(); if(S.fix && S.playing){ feel(true); fixTap(e, null, true); } });
$('fixUndo').addEventListener('click', function(){
  var g=S.fix && S.fix.undo.pop(); if(!g) return;
  fixRestore(g); S.fix.group=null; fixChanged(); fixShow('\u21b6 '+t('fixUndone'));
});
$('editBtn').addEventListener('click', openEdit);
$('edDone').addEventListener('click', closeEdit);
$('edPrev').addEventListener('click', function(){ ED.center=Math.max(0,ED.center-1); ED.sel=null; showAt(ED.center); renderEdit(); });
$('edNext').addEventListener('click', function(){ ED.center=Math.min(S.duration,ED.center+1); ED.sel=null; showAt(ED.center); renderEdit(); });
$('edAdd').addEventListener('click', function(){ var at=Math.round(ED.center*1000)/1000; ED.sel={t:at, ds:[], added:true}; showAt(at); renderEdit(); $('edHint').textContent=t('editHintAdd'); });
var snipTimer=null;
$('edListen').addEventListener('click', function(){
  if(!ED.sel) return; var t=ED.sel.t; clearTimeout(snipTimer);
  S.offset=Math.max(0,t-1.0+S.syncMs/1000); play();
  snipTimer=setTimeout(function(){ hush(); showAt(t); }, 1400);
});
// sending corrections: a box says what is sent, then an e-mail to us (or a file, for a computer without mail)
var CORR_MAX=60;   // per e-mail, so the message stays small; the rest go with the next one
function modelTag(){ var d=$('dsp'), m=d && /learned drum classifier ([\w.-]+)/.exec(d.textContent); return m ? m[1] : '?'; }
function songTag(){ var k=S.songKey||'', h=2166136261; for(var i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36); }
function corrText(list){
  var head=['StikkoDrum corrections v3', 'app '+APP_VERSION+' '+PLATFORM.replace(/ /g,'-')+' model '+modelTag(),
    'song '+songTag()+' length '+(S.duration||0).toFixed(1)+' bpm '+(S.bpm?Math.round(S.bpm):0)+' hits '+S.hits.length];
  // one line per hit: time  drums-before>drums-after  numbers  (drums as digits 0-8: kick snare hh hh-open tom-high tom-mid tom-floor ride crash).
  // The numbers: 144 when the attack is on the drum track (46 of its own, 46 of the attack before, 46 of the one after,
  // 6 gaps; the first 46 are what a plain model hears), else the 46 kept with the hit, else none (a hit never heard).
  head.push('inputs 144 = 46 own + 46 before + 46 after + 6 gaps');
  // Since 1.7.1 a line ends with |18 numbers, 0-100: how sure the model was of each of the nine drums there, at first and after its second look.
  // this song's own snare and kick as the song-relative model heard them (medians), when it has them
  var R=S.stemRel||{}, num=function(a){ return a.map(function(v){ return +(+v).toFixed(3); }).join(','); };
  if(R.s) head.push('song-snare '+num(R.s));
  if(R.k) head.push('song-kick '+num(R.k));
  return head.concat(list.map(function(c){ var x=eventContext(c.t)||c.x||eventFeatures(c.t), a=(S.stemEvents||[])[eventIndex(c.t)];
    return c.t.toFixed(3)+' '+((c.before||[]).join('')||'-')+'>'+(c.after.join('')||'-')+(x?' '+x.map(function(v){ return +(+v).toFixed(3); }).join(','):'')+(x && a && a.p && a.p.length?'|'+a.p.join(','):''); })).join('\n');
}
function openShareBox(){
  var n=unsentCorr().length;
  if(!n){ setMsg(t('noCorrections')); return; }
  $('shareBox').hidden=false; $('shareN').textContent=Math.min(n,CORR_MAX);
}
$('edShare').addEventListener('click', openShareBox);
$('shareCancel').addEventListener('click', function(){ $('shareBox').hidden=true; });
function markSent(list){ var now=Date.now(); list.forEach(function(c){ c.sent=now; }); saveCorrections(); }
$('shareMail').addEventListener('click', function(){
  var all=unsentCorr(), list=all.slice(0,CORR_MAX);
  var body=t('corrMailBody')+'\n\n\n--- '+t('corrMailKeep')+' ---\n'+corrText(list);
  var a=document.createElement('a'); a.href='mailto:'+FEEDBACK_MAIL+'?subject='+encodeURIComponent('StikkoDrum – '+t('shareTitle')+' ('+list.length+')')+'&body='+encodeURIComponent(body);
  a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  markSent(list); $('shareBox').hidden=true;
  setMsg(all.length>list.length ? t('corrMore').replace('{n}', list.length) : t('corrThanks'));
});
$('shareFile').addEventListener('click', function(){
  var list=unsentCorr(), name='stikkodrum-corrections-'+new Date().toISOString().slice(0,10)+'.txt',
      blob=new Blob([corrText(list)+'\n'],{type:'text/plain'});
  var file=null; try{ file=new File([blob],name,{type:'text/plain'}); }catch(e){}
  if(file && navigator.canShare && navigator.canShare({files:[file]})) navigator.share({files:[file], title:t('shareTitle')}).catch(function(){});
  else { var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  markSent(list); $('shareBox').hidden=true; setMsg(t('corrFileSaved'));
});
// ---------------- first-visit introduction ----------------
function showIntro(){ $('intro').hidden=false; }
function closeIntro(){ $('intro').hidden=true; try{ localStorage.setItem('introSeen','1'); }catch(e){} }
$('introOk').addEventListener('click', closeIntro);
$('introDemo').addEventListener('click', function(){ closeIntro(); $('demoBtn').click(); });
// ---------------- about, privacy and licenses ----------------
function openAbout(){
  $('intro').hidden=true; try{ localStorage.setItem('introSeen','1'); }catch(e){}
  $('aboutVer').textContent=t('version')+' '+APP_VERSION;
  if(window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App && Capacitor.Plugins.App.getInfo)
    Capacitor.Plugins.App.getInfo().then(function(i){ $('aboutVer').textContent=t('version')+' '+i.version+' ('+i.build+')'; }).catch(function(){});
  var q=null; try{ q=JSON.parse(localStorage.getItem('drumSepStat')||'null'); }catch(e){}   // how long the phone's last separation took
  $('aboutSep').hidden=!(HTD && q && q.secs); if(HTD && q && q.secs) $('aboutSep').textContent=t('aboutSep').replace('{a}', fmt(Math.round(q.secs))).replace('{b}', fmt(q.song));
  $('about').hidden=false;
}
$('aboutBtn').addEventListener('click', openAbout);
$('setAbout').addEventListener('click', function(){ closeSettings(); openAbout(); });
// feedback by e-mail, with what helps us reproduce a problem (version, device, screen); nothing else is sent
var FEEDBACK_MAIL='stikkodrum@gmail.com';
var PLATFORM=(window.Capacitor && Capacitor.getPlatform && Capacitor.getPlatform()!=='web') ? (Capacitor.getPlatform()==='ios'?'iPhone app':'Android app') : 'web';
function feedbackMail(){
  var lines=['', '', '', '— '+t('feedbackInfo')+' —', 'StikkoDrum '+APP_VERSION+' ('+PLATFORM+')',
    navigator.userAgent, 'screen '+screen.width+'x'+screen.height+' @'+(window.devicePixelRatio||1)+', cores '+(navigator.hardwareConcurrency||'?')+', memory '+(navigator.deviceMemory?navigator.deviceMemory+' GB':'?'),
    (S.songName ? 'song '+fmt(S.duration||0)+', hits '+(S.hits||[]).length+', separation '+(S.sepOk?'ok':'no') : 'no song open')];
  return 'mailto:'+FEEDBACK_MAIL+'?subject='+encodeURIComponent(t('feedbackSubj')+' ('+APP_VERSION+')')+'&body='+encodeURIComponent(t('feedbackBody')+lines.join('\n'));
}
$('setFeedback').addEventListener('click', function(){ var a=document.createElement('a'); a.href=feedbackMail(); a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); });
$('aboutOk').addEventListener('click', function(){ $('about').hidden=true; });
$('about').addEventListener('click', function(e){ if(e.target===this) this.hidden=true; });
$('helpBtn').addEventListener('click', showIntro);
try{ if(!localStorage.getItem('introSeen')) showIntro(); }catch(e){ showIntro(); }

// ---------------- drum along with music from another app ----------------
function rebuildAudio(){
  setSessionType();
  var old=S.ctx; if(!old) return;
  hush();
  S.ctx=null; S.padBus=null; PADS=null; S.unlocked=false; S.clkOff=null;
  try{ old.close(); }catch(e){}
  ensureCtx(); unlockAudio();
}
// coming back from Spotify (or a call): reconnect our audio
function wake(){ if(S.ctx && S.ctx.state!=='running' && S.ctx.state!=='closed'){ try{ S.ctx.resume(); }catch(e){} } }
// Leaving the app (for another app or the home screen) pauses the song where it is: iOS silences us in the
// background anyway. Coming back, WebKit can hand back an audio context that says "running" but stays silent
// until the app is reopened (Zvi, 0.30.0 and again 0.34.1; WebKit bugs 240646, 263627, 281955). A new context alone
// did not help (0.30.2): WebKit still believed the phone's audio session was active, so it never asked iOS for it
// again. It forgets that only when the page holds no audio at all. So on leaving the context is closed and the
// session type goes back to "auto"; the first tap after coming back (play, a pad) sets the type again and makes a
// fresh context inside the tap, the only place iOS surely lets new sound start, and plays a moment of silence
// through a media element, which asks iOS for the audio session by another road. Not while a song loads (its
// decoding runs on the context), while recording, or for the live video fallback: then it waits until that is over.
var AWAY=false;
function canRetire(){ return !S.loading && !REC.on && S.mode!=='live'; }
function retireCtx(){
  var old=S.ctx; if(!old || old.state==='closed' || !canRetire()) return;
  hush();
  S.fresh=true;   // S.ctx stays (closed) until the tap: it still makes and holds the song's buffers
  try{ if(navigator.audioSession) navigator.audioSession.type='auto'; }catch(e){}
  try{ var p=old.close(); if(p && p.catch) p.catch(function(){}); old.resume=function(){ return Promise.resolve(); }; }catch(e){}
}
function goAway(){ if(AWAY) return; AWAY=true; if(S.playing && S.mode==='buffer') pause(); retireCtx(); }
function comeBack(){ if(!AWAY) return; AWAY=false; if(S.ctx) S.fresh=true; wake(); lateRetire(); }
// it could not be closed on leaving (a song was loading): close it as soon as it can be, before the next tap
function lateRetire(){ if(!S.fresh || AWAY || !S.ctx || S.ctx.state==='closed' || S.mode==='live') return;
  if(canRetire()) retireCtx(); else setTimeout(lateRetire, 400); }
function freshCtx(){
  retireCtx(); S.fresh=false;
  if(!S.ctx) return;
  S.ctx=null; S.padBus=null; PADS=null; S.unlocked=false; S.clkOff=null;
  ensureCtx(); silentClip(); loadPads();
}
function silentClip(){
  try{
    var n=2205, b=new ArrayBuffer(44+n*2), v=new DataView(b), str=function(o,x){ for(var i=0;i<x.length;i++) v.setUint8(o+i,x.charCodeAt(i)); };
    str(0,'RIFF'); v.setUint32(4,36+n*2,true); str(8,'WAVEfmt '); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
    v.setUint32(24,22050,true); v.setUint32(28,44100,true); v.setUint16(32,2,true); v.setUint16(34,16,true); str(36,'data'); v.setUint32(40,n*2,true);
    var url=URL.createObjectURL(new Blob([b],{type:'audio/wav'})), a=new Audio(), done=function(){ if(!url) return; URL.revokeObjectURL(url); url=null; a.removeAttribute('src'); };
    a.setAttribute('playsinline',''); a.onended=done; a.src=url;
    var p=a.play(); if(p && p.catch) p.catch(done);
  }catch(e){}
}
document.addEventListener('visibilitychange', function(){ if(document.hidden) goAway(); else comeBack(); keepAwake(); });
window.addEventListener('pagehide', goAway);
window.addEventListener('pageshow', function(){ comeBack(); wake(); }); window.addEventListener('focus', wake);
$('mixOthers').checked=S.mixOthers; $('mixHint').hidden=!S.mixOthers;
$('mixOthers').addEventListener('change', function(){
  S.mixOthers=this.checked; try{ localStorage.setItem('mixOthers', S.mixOthers?'1':'0'); }catch(e){}
  $('mixHint').hidden=!S.mixOthers;
  // iOS fixes the mixing mode when audio starts, so restart our audio in the new mode
  rebuildAudio();
  if(!navigator.audioSession && S.mixOthers) setMsg(t('noSession'));
});
// which hand plays each note: R/L letters under the lane or the notation (on unless turned off)
S.showHands=true; try{ S.showHands=localStorage.getItem('showHands')!=='0'; }catch(e){}
function setShowHands(on){ S.showHands=!!on; $('stage').classList.toggle('hands', S.showHands); $('handsOn').checked=S.showHands; if(window.K3) K3.recheck(); }
setShowHands(S.showHands);
document.querySelectorAll('#kitPick button').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.kit===S.kit ? 'true' : 'false');
  b.addEventListener('click', function(){ setKit(b.dataset.kit); }); });
$('handsOn').addEventListener('change', function(){ setShowHands(this.checked); try{ localStorage.setItem('showHands', S.showHands?'1':'0'); }catch(e){} });
// ---------------- full screen drumming: the kit alone, as big as the screen ----------------
// Everything but the kit (and a way out) goes away. Android browsers also go truly full screen and turn sideways;
// iPhone browsers cannot, so in portrait a line asks to turn the phone.
function setDrumMode(on){
  on=!!on; if(document.body.classList.contains('drumMode')===on) return;
  document.body.classList.toggle('drumMode', on);
  $('fullPlay').classList.toggle('on', !!S.playing);
  try{
    var de=document.documentElement;
    if(on && !window.NATIVE && de.requestFullscreen){
      var pr=de.requestFullscreen({navigationUI:'hide'});
      if(pr && pr.then) pr.then(function(){ try{ var q=screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if(q && q.catch) q.catch(function(){}); }catch(e){} }).catch(function(){});
    } else if(!on && document.fullscreenElement && document.exitFullscreen){ var x=document.exitFullscreen(); if(x && x.catch) x.catch(function(){}); }
  }catch(e){}
  window.dispatchEvent(new Event('resize'));
}
['fullBtn','fullExit','fullPlay'].forEach(function(id){ $(id).addEventListener('pointerdown', function(e){ e.stopPropagation(); }); });
$('fullBtn').addEventListener('click', function(){ setDrumMode(true); });
$('fullExit').addEventListener('click', function(){ setDrumMode(false); });
$('fullPlay').addEventListener('click', function(){ $('playBtn').click(); });
// Escape closes the window on top (its own button does it), then the full screen
Array.prototype.forEach.call(document.querySelectorAll('.sheet,.intro,#bigSnare,#bigRide'), function(x){ x.setAttribute('aria-modal','true'); });
document.addEventListener('keydown', function(e){
  if(e.key!=='Escape') return;
  var L=[['shareBox','shareCancel'],['about','aboutOk'],['bigSnare','bsClose'],['bigRide','brClose'],['intro','introOk'],['srcSheet','srcDone'],['expSheet','expDone'],['learnSheet','learnDone'],['chkSheet','chkDone'],['editSheet','edDone'],['setSheet','setDone']];
  for(var i=0;i<L.length;i++) if($(L[i][0]) && !$(L[i][0]).hidden && $(L[i][1])){ $(L[i][1]).click(); return; }
  if(document.body.classList.contains('drumMode')) setDrumMode(false);
});
document.addEventListener('fullscreenchange', function(){ if(!document.fullscreenElement && !window.NATIVE && document.body.classList.contains('drumMode')) setDrumMode(false); });

// ---------------- language switch ----------------
window.onLangChange=function(){
  NAMES=t('names'); ED_NAMES=t('edNames'); ED_SHORT=t('edShort'); buildDrumGrid();
  updateInfo(); setMsg(''); if(S.songName) $('fname').textContent=S.songName;
  S.lastHitIdx=-1; showName(-1); if(!$('editSheet').hidden) renderEdit(); if($('bsSvg').firstChild) bsLabels(); if($('brSvg').firstChild) brLabels(); zoneLabelsText(); renderSongs(); paintLoop(); paintExp();
  if(S.htdEarly) sepShow('', S.htdProg||0);
};
$('langSel').addEventListener('change', function(){ setLang(this.value); this.blur(); });
buildKit(); if(KIT_PHOTOS[S.kit]) setKitPhoto(S.kit); clearTimeline(); paintRange(seekEl); requestAnimationFrame(loop);
// ---------------- inside the Android or iPhone app ----------------
// The apps (Capacitor) carry every file inside them, so they need no offline cache; Android's back button
// closes whatever is open, then pauses, then leaves the app.
var NATIVE = window.NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
usage('/stikkodrum/', false);
// "Open in StikkoDrum" from Files, WhatsApp, Voice Memos or any share menu: the phone hands the app the file's
// address (iPhone: a copy in the app's Inbox, file://; Android: content://)
function b64Blob(data, type){
  if(data instanceof Blob) return data;
  var bin=atob(data), a=new Uint8Array(bin.length); for(var i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i);
  return new Blob([a], type?{type:type}:undefined);
}
function openShared(url){
  if(!url || !/^(file|content):/.test(url)) return;
  var name=decodeURIComponent(String(url).split('?')[0].split('/').pop()||'song'), FS=Capacitor.Plugins && Capacitor.Plugins.Filesystem;
  // through the Filesystem plugin (the web view's own file server does not answer fetch() on iPhone); straight
  // from the file server only where the plugin is missing
  var viaPlugin=function(){ return FS.readFile({path:url}).then(function(r){ return b64Blob(r.data); }); };
  var got = FS ? viaPlugin()
    : fetch(Capacitor.convertFileSrc(url)).then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.blob(); });
  got.then(function(b){
    ['intro','about','diag'].forEach(function(id){ if($(id)) $(id).hidden=true; });
    if(!$('setSheet').hidden) closeSettings();
    loadFile(new File([b], name, {type:b.type||''}));
    // the copy in the Inbox is no longer needed: the song is kept in "My songs"
    if(/^file:/.test(url) && /\/Inbox\//.test(url) && FS) FS.deleteFile({path:url}).catch(function(){});
  }).catch(function(e){ console.warn('shared file: '+(e && e.message || e)); setMsg(t('openFailed')+name); });
}
// iPhone app: "Choose a song" first asks where from: the iPhone's Music library (our native picker,
// native/ios/StikkoNative.swift) or Files and Photos (the usual file chooser)
function pickFromMusic(){
  var MP=Capacitor.Plugins.MusicPicker||Capacitor.registerPlugin('MusicPicker'), FS=Capacitor.Plugins.Filesystem;
  ensureCtx();
  var back=function(){ if(window.K3 && K3.recheck) K3.recheck(); };   // the picker covered the app: redraw if needed
  MP.pick({prompt:t('srcMusicPrompt')}).then(function(r){ back();
    overlay(true, t('musicCopying'), 0.02);
    return FS.readFile({path:r.path}).then(function(x){
      var name=(r.artist ? r.artist+' – ' : '')+(r.title||'Song')+'.m4a';
      FS.deleteFile({path:r.path}).catch(function(){});
      loadFile(new File([b64Blob(x.data,'audio/mp4')], name, {type:'audio/mp4'}));
    });
  }).catch(function(e){
    back(); var code=e && e.code; if(code==='CANCELLED') return;
    overlay(false); console.warn('music library: '+code+' '+(e && e.message));
    setMsg(t(code==='PROTECTED'?'musicProtected':code==='DENIED'?'musicDenied':'musicFailed'));
  });
}
function setupMusicLibrary(){
  if(!(NATIVE && Capacitor.getPlatform && Capacitor.getPlatform()==='ios' && Capacitor.isPluginAvailable && Capacitor.isPluginAvailable('MusicPicker'))) return;
  var MP=Capacitor.Plugins.MusicPicker||Capacitor.registerPlugin('MusicPicker');
  MP.addListener('picked', function(){ overlay(true, t('musicCopying'), 0.02); });
  var letThrough=false;                               // set by "Files and Photos": open the real chooser
  $('file').addEventListener('click', function(e){
    if(letThrough){ letThrough=false; return; }
    e.preventDefault(); $('srcSheet').hidden=false;
  });
  $('srcFiles').addEventListener('click', function(){ $('srcSheet').hidden=true; letThrough=true; $('file').click(); });
  $('srcMusic').addEventListener('click', function(){ $('srcSheet').hidden=true; pickFromMusic(); });
  $('srcDone').addEventListener('click', function(){ $('srcSheet').hidden=true; });
}
// ---------------- asking for a rating in the store (Zvi, 25 Dec 2026) ----------------
// Only in the apps, with the phone's own rating window (Apple's or Google's; native code: StikkoReview). It is never a button
// and never comes with a question of ours before it: both stores forbid that. They also decide whether to show it (Apple: at
// most three times a year), and don't tell us, so we only choose the moment: the user has just stopped, or reached the end of,
// a song of their own that they listened to properly, for the second time or later, with nothing on the screen to disturb.
var RATE={need:2, everyDays:120, heard:0, song:null, counted:false, was:false, due:false};
function rateState(){ try{ return JSON.parse(localStorage.getItem('rating'))||{}; }catch(e){ return {}; } }
function rateSave(o){ try{ localStorage.setItem('rating', JSON.stringify(o)); }catch(e){} }
function rateQuiet(){ // nothing open, nothing went wrong in this visit, and not drumming on the full screen
  return !S.playing && !S.fix && !S.loading && !document.hidden && $('overlay').hidden && !document.body.classList.contains('drumMode') && !$('problemCard') &&
    ['editSheet','expSheet','learnSheet','chkSheet','setSheet','srcSheet','shareBox','bigSnare','bigRide','about','intro','cal','recPanel'].every(function(id){ return !$(id) || $(id).hidden; }); }
function rateTick(){ // once a second
  if(S.songId!==RATE.song){ RATE.song=S.songId; RATE.heard=0; RATE.counted=false; }
  if(S.playing){ RATE.was=true; if(S.mode==='buffer' && !S.isDemo && !S.groove) RATE.heard++; return; }
  var stopped=RATE.was; RATE.was=false;
  if(stopped && !RATE.counted && S.mode==='buffer' && !S.isDemo && !S.groove && RATE.heard>=Math.min(90, 0.6*(S.duration||0))){
    RATE.counted=true; var st=rateState(); st.n=(st.n||0)+1; rateSave(st); }
  if(!stopped && !RATE.due) return;        // (due: the moment came with a window open; ask when it closes)
  var s=rateState(); if(!RATE.counted || (s.n||0)<RATE.need || s.ver===APP_VERSION || (s.at && Date.now()-s.at<RATE.everyDays*864e5)){ RATE.due=false; return; }
  if(!rateQuiet()){ RATE.due=true; return; }
  RATE.due=false; s.at=Date.now(); s.ver=APP_VERSION; rateSave(s);
  var P=Capacitor.Plugins, R=P && (P.StikkoReview || (Capacitor.registerPlugin && Capacitor.registerPlugin('StikkoReview')));
  if(R) R.request().catch(function(e){ console.warn('rating: '+(e && e.message)); });
}
if(NATIVE) setInterval(rateTick, 1000);
if(NATIVE){
  document.documentElement.classList.add('native');
  setupMusicLibrary();
  var CapApp = Capacitor.Plugins && Capacitor.Plugins.App;
  if(CapApp){
    CapApp.addListener('appUrlOpen', function(e){ openShared(e && e.url); });
    CapApp.addListener('appStateChange', function(st){ if(st && st.isActive && window.K3 && K3.recheck) K3.recheck(); });
    // the app went to the background and came back (not Control Center or a banner, which only make it inactive)
    CapApp.addListener('pause', goAway); CapApp.addListener('resume', comeBack);
    if(CapApp.getLaunchUrl) CapApp.getLaunchUrl().then(function(r){ if(r && r.url) openShared(r.url); }).catch(function(){});
  }
  if(CapApp) CapApp.addListener('backButton', function(){
    if(document.body.classList.contains('drumMode')){ setDrumMode(false); return; }
    var pc=document.getElementById('problemCard');
    if(pc && pc.style.display!=='none'){ pc.style.display='none'; return; }
    if(!$('cal').hidden){ endCal(); return; }
    if(!$('bigSnare').hidden){ closeBigSnare(); return; }
    if(!$('expSheet').hidden){ closeExport(); return; }
    if(!$('learnSheet').hidden){ LEARN.close(); return; }
    if(!$('chkSheet').hidden){ CHECK.close(); return; }
    if(!$('editSheet').hidden){ closeEdit(); return; }
    if(S.fix){ endFix(); return; }
    if(!$('setSheet').hidden){ closeSettings(); return; }
    if(!$('about').hidden){ $('about').hidden=true; return; }
    if(!$('intro').hidden){ $('intro').hidden=true; try{ localStorage.setItem('introSeen','1'); }catch(e){} return; }
    if(!$('diag').hidden){ $('diag').hidden=true; return; }
    if(S.playing){ pause(); return; }
    CapApp.exitApp();
  });
}
if(!NATIVE && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)){
  window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js').catch(function(){}); });
}
