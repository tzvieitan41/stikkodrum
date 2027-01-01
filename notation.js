// Drum notation, in place of the lane under the angled kit: the hits written as drum music on a five-line staff,
// scrolling with the song. Hands on stems up, feet on stems down; every beat is one group, in 16th notes, or in
// 8th-note triplets when the beat swings. Bar lines come from the beat tracker (4/4). Drum positions are the
// usual ones for drum kit: kick in the bottom space, floor tom, snare in the third space, toms above it, ride on
// the top line, hi-hat above the staff and crash on a ledger line (cymbals with x noteheads).
// Which drums are written: the basic ones (kick, snare, hi-hat, ride), which the app hears well, or the toms and
// crashes too (remembered).
// A drum the person put there while correcting (h.u) is always written.
var SCORE={full:false};
try{ SCORE.full=localStorage.getItem('drumScore')==='full'; }catch(e){}
function scoreHits(H){ return SCORE.full ? H : (H||[]).filter(function(h){ return h.d<=3 || h.d===7 || h.u; }); }
// The toms that the basic notation leaves out: a bar with two of them or more is marked as a fill, so nobody takes it for a
// rest (of the bars marked in 360 test songs, 94% really have toms on the iPhone and 89% on the site).
function leftOut(H){ return SCORE.full ? [] : (H||[]).filter(function(h){ return h.d>=4 && h.d<=6 && !h.u; }); }
function setScore(full){
  SCORE.full=!!full; try{ localStorage.setItem('drumScore', SCORE.full?'full':'basic'); }catch(e){}
  if(window.K3) K3.prep(); showScore();
}
function showScore(){
  var b=$('scoreBtn'), k=SCORE.full?'scoreFull':'scoreBasic'; if(!b) return;
  b.hidden=!NOTA.model(); b.setAttribute('data-i18n',k); b.textContent=t(k); b.setAttribute('aria-label', t('scoreAria')+': '+t(k)); $('expFull').checked=SCORE.full;
}
var NOTA=(function(){
  //           kick snare hhC hhO  t1  t2  ft ride  c1  c2
  var STEP  = [  1,   5,   9,  9,  7,  6,  3,  8,  10, 10];   // half-spaces above the bottom line
  var XHEAD = [  0,   0,   1,  1,  0,  0,  0,  1,   1,  1];
  var M=null;

  // fractional beat number of a time; before the first and after the last beat, the median beat length
  function makeFb(B, period){
    var n=B.length;
    return function(t){
      if(t<B[0]) return (t-B[0])/period;
      if(t>=B[n-1]) return n-1+(t-B[n-1])/period;
      var l=0, h=n-1; while(h-l>1){ var m=(l+h)>>1; if(B[m]<=t) l=m; else h=m; }
      return l+(t-B[l])/(B[l+1]-B[l]);
    };
  }

  // hits -> beats, each with a grid (4 = 16ths, 3 = triplets) and its notes by slot, hands and feet apart
  function prep(B, hits, down, period, toms){
    M=null; B=B||[]; hits=hits||[];
    if(B.length<4 || !(period>0)) return;
    var fb=makeFb(B, period), nb=B.length+8, beats=[], i, k;
    for(k=0;k<nb;k++) beats.push({g:4, up:[], dn:[]});
    var F=hits.map(function(h){ return fb(h.t); });
    // a beat swings when its hits sit clearly better on thirds than on quarters of the beat
    var e3=new Float64Array(nb), e4=new Float64Array(nb), cnt=new Int32Array(nb), off=new Int32Array(nb);
    for(i=0;i<hits.length;i++){ k=Math.floor(F[i]+0.12); if(k<0||k>=nb) continue;
      var f=F[i]-k, d4=Math.abs(f*4-Math.round(f*4))/4, d3=Math.abs(f*3-Math.round(f*3))/3;
      e4[k]+=d4; e3[k]+=d3; cnt[k]++; if(d4>0.05 && d3<0.035) off[k]++; }
    for(k=0;k<nb;k++) if(cnt[k]>=2 && off[k]>=1 && e3[k]<0.55*e4[k]) beats[k].g=3;
    // A song does not swing for one beat: a single late note in a song of 16ths is a 16th played early. It takes a whole
    // triplet, another one within two beats, or a song that swings (one beat in 25).
    var beatsIn=0, tri=0; for(k=0;k<nb;k++){ if(cnt[k]) beatsIn++; if(beats[k].g===3) tri++; }
    var alone=[]; if(tri<0.04*beatsIn) for(k=0;k<nb;k++) if(beats[k].g===3 && off[k]<2 && ![k-2,k-1,k+1,k+2].some(function(j){ return beats[j] && beats[j].g===3; })) alone.push(k);
    alone.forEach(function(k){ beats[k].g=4; });
    for(i=0;i<hits.length;i++){
      var x=F[i]; if(x<-0.5) continue;
      var q3=Math.round(x*3), k3=Math.floor(q3/3), slot, kk;
      if(k3>=0 && k3<nb && beats[k3].g===3){ kk=k3; slot=q3-3*k3; }
      else { var q4=Math.round(x*4); kk=Math.floor(q4/4); slot=q4-4*kk;
        if(kk>=0 && kk<nb && beats[kk].g===3){ slot=Math.min(2, Math.max(0, Math.round((x-kk)*3))); } }
      if(kk<0||kk>=nb) continue;
      var h=hits[i], b=beats[kk], side=h.d===0?b.dn:b.up, notes=side[slot]||(side[slot]=[]), v=h.v||0.8, same=null;
      for(var j=0;j<notes.length;j++) if(STEP[notes[j].d]===STEP[h.d]) same=notes[j];
      if(same){ if(h.d===3) same.d=3; if(v>same.v){ same.v=v; same.t=h.t; same.a=h.a; same.hand=h.hand||same.hand; } }   // one note per staff position
      else notes.push({d:h.d, v:v, t:h.t, a:h.a, hand:h.hand||null});
    }
    var used=[0,0,0,0,0,0,0,0,0,0]; hits.forEach(function(h){ used[h.d]++; });
    var fills={}; (toms||[]).forEach(function(h){ var n=Math.floor((fb(h.t)+0.12-(down||0))/4); fills[n]=(fills[n]||0)+1; });
    M={fb:fb, beats:beats, down:down||0, period:period, nb:nb, used:used, fill:function(n){ return fills[n]>=2; }};
  }

  // ---- drawing ----
  var c, g, yB, LW, LH, LHS, now, nowX, Wb, fbNow, cols, ink, bx=null;   // bx: where each beat of a printed bar starts (on paper a busy beat is wider)
  function Y(s){ return yB - s*g/2; }
  function X(pos){ if(!bx) return nowX + (pos-fbNow)*Wb; var i=Math.max(0, Math.min(3, Math.floor(pos-fbNow+1e-6))); return bx[i]+(pos-fbNow-i)*(bx[i+1]-bx[i]); }
  function hexA(h, a){ var n=parseInt(h.slice(1),16); return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')'; }

  // how the snare or ride was struck, written the usual way: cross-stick = an x on the snare, rimshot = a slash
  // through the notehead, ghost note = in parentheses; ride edge = an x in a circle
  function notehead(d, x, y, v, near, al, a){
    var col=cols[d]||'#ddd', big=cols===PAPER?1.18:1; c.globalAlpha=al;   // in colour on paper the heads are a little bigger
    if(near){ var gr=c.createRadialGradient(x,y,0,x,y,g*2.2); gr.addColorStop(0,hexA(col,0.6)); gr.addColorStop(1,hexA(col,0));
      c.fillStyle=gr; c.beginPath(); c.arc(x,y,g*2.2,0,2*Math.PI); c.fill(); }
    if(XHEAD[d] || (d===1 && a==='side')){
      var q=g*0.48*big; c.strokeStyle=col; c.lineWidth=Math.max(1.4,g*0.2*big*big); c.lineCap='round';
      c.beginPath(); c.moveTo(x-q,y-q); c.lineTo(x+q,y+q); c.moveTo(x+q,y-q); c.lineTo(x-q,y+q); c.stroke();
      if(d===7 && a==='edge'){ c.lineWidth=Math.max(1,g*0.13); c.beginPath(); c.arc(x,y,g*0.82,0,2*Math.PI); c.stroke(); }
    } else {
      c.fillStyle=col; c.save(); c.translate(x,y); c.rotate(-0.35); c.beginPath(); c.ellipse(0,0,g*0.62*big,g*0.44*big,0,0,2*Math.PI); c.fill(); c.restore();
      if(d===1 && a==='rim'){ c.strokeStyle=ink; c.lineWidth=Math.max(1.2,g*0.16); c.beginPath(); c.moveTo(x-g*0.85,y+g*0.7); c.lineTo(x+g*0.85,y-g*0.7); c.stroke(); }
      if(d===1 && (a==='ghost' || (!a && v<0.38))){ // ghost note: in parentheses
        c.strokeStyle=col; c.lineWidth=Math.max(1,g*0.14); c.beginPath();
        c.arc(x+g*0.25,y,g*1.05,Math.PI*0.72,Math.PI*1.28); c.stroke();
        c.beginPath(); c.arc(x-g*0.25,y,g*1.05,-Math.PI*0.28,Math.PI*0.28); c.stroke(); }
    }
    if(STEP[d]>=10){ c.strokeStyle=ink; c.lineWidth=1; c.beginPath(); c.moveTo(x-g*0.95,Math.round(Y(10))+0.5); c.lineTo(x+g*0.95,Math.round(Y(10))+0.5); c.stroke(); }
    c.globalAlpha=1;
  }
  function rest(x, up, sixteenth, dotted, high){
    var y0=up?Y(high?(sixteenth?7.8:6.4):5.5):Y(1.6), r=g*0.24;
    c.fillStyle=ink; c.strokeStyle=ink; c.lineWidth=Math.max(1.1,g*0.15); c.lineCap='round';
    var hooks=sixteenth?2:1;
    for(var h=0;h<hooks;h++){ var yy=y0+h*g*0.9, xx=x-h*g*0.22;
      c.beginPath(); c.arc(xx-g*0.28,yy,r,0,2*Math.PI); c.fill();
      c.beginPath(); c.moveTo(xx-g*0.28,yy+r*0.4); c.quadraticCurveTo(xx,yy+g*0.25,xx+g*0.3,yy-g*0.3); c.stroke(); }
    c.beginPath(); c.moveTo(x+g*0.3,y0-g*0.3); c.lineTo(x-g*0.25-(hooks-1)*g*0.22,y0+g*(1.6+0.9*(hooks-1))); c.stroke();
    if(dotted){ c.beginPath(); c.arc(x+g*0.75,y0,g*0.16,0,2*Math.PI); c.fill(); }
  }
  function flag(sx, tip, up, n){
    c.strokeStyle=ink; c.lineWidth=Math.max(1.2,g*0.2); c.lineCap='round';
    for(var i=0;i<n;i++){ var y0=tip+(up?1:-1)*i*g*0.8;
      c.beginPath(); c.moveTo(sx,y0); c.bezierCurveTo(sx+g*0.2,y0+(up?1:-1)*g*0.9, sx+g*1.1,y0+(up?1:-1)*g*1.2, sx+g*0.65,y0+(up?1:-1)*g*2.2); c.stroke(); }
  }

  // one voice of one beat: notes, stems, beams or flags, rests, dots, triplet mark. A rest for the feet is written only where
  // the hands have nothing in the whole beat (next to the hands' notes it says nothing new, and it runs into them); the hands' rest stands
  // higher over a kick
  function group(k, b, up){
    var side=up?b.up:b.dn, G=b.g, P=[], hands=false, rests, high=up && !!(b.dn[0] && b.dn[0].length);
    for(var s=0;s<G;s++){ if(side[s] && side[s].length) P.push(s); if(b.up[s] && b.up[s].length) hands=true; }
    if(!P.length) return; rests=up || !hands;
    var dir=up?-1:1, xs=[], tips=[], durs=[], i, j, n=P.length;
    for(i=0;i<n;i++) durs.push((i+1<n?P[i+1]:G)-P[i]);
    var quarter = (n===1 && P[0]===0);
    var beamed = !quarter && n>=2;
    // where the stems end: one flat beam for the group, 3.4 spaces past the outermost note
    var far=up?99:-99;
    for(i=0;i<n;i++){ var st=side[P[i]].map(function(o){ return STEP[o.d]; });
      var e=up?Math.max.apply(null,st):Math.min.apply(null,st); far=up?Math.min(far,Y(e)-3.4*g):Math.max(far,Y(e)+3.4*g); }
    if(up) far=Math.max(Math.min(far, Y(8)+g*0.2), g*2.4); else far=Math.min(Math.max(far, Y(0)-g*0.2), LHS-2);
    for(i=0;i<n;i++){
      var pos=k+P[i]/G, x=X(pos), notes=side[P[i]].slice().sort(function(a,b2){ return STEP[a.d]-STEP[b2.d]; });
      var sx=up?x+g*0.58:x-g*0.58, near=false, al=1, lastSt=-99, shifted=false, yLow=-1e9, yHigh=1e9;
      for(j=0;j<notes.length;j++){ var o=notes[j], stp=STEP[o.d], dt=o.t-now;
        if(Math.abs(dt)<0.07) near=true;
        al = dt<0 ? Math.max(0.25, 1+dt/(2.5*M.period)) : 1;
        var nx=x; if(stp-lastSt===1 && !shifted){ nx = up ? x+g*1.16 : x-g*1.16; shifted=true; } else shifted=false;
        lastSt=stp; var ny=Y(stp); yLow=Math.max(yLow,ny); yHigh=Math.min(yHigh,ny);
        notehead(o.d, nx, ny, o.v, Math.abs(dt)<0.07, al, o.a);
        if(o.d===3 && up){ var oy=Math.max(g*0.45,(beamed?far:yHigh-3.4*g)-g*(G===3?2.3:1.0)); c.strokeStyle=ink; c.lineWidth=1.2; c.beginPath(); c.arc(sx,oy,g*0.38,0,2*Math.PI); c.stroke(); }
      }
      var tip = beamed ? far : (up ? yHigh-3.4*g : yLow+3.4*g);
      c.strokeStyle=ink; c.lineWidth=Math.max(1,g*0.13);
      c.beginPath(); c.moveTo(sx, up?yLow:yHigh); c.lineTo(sx, tip); c.stroke();
      if(durs[i]===3 && G===4 && !quarter){ c.fillStyle=ink; var sp=up?Y(Math.max.apply(null,notes.map(function(o){return STEP[o.d];}))|1):Y(1); c.beginPath(); c.arc(x+g*1.0, sp-(up?0:0), g*0.17, 0, 2*Math.PI); c.fill(); }
      if(!beamed && !quarter) flag(sx, tip, up, (G===4 && durs[i]===1)?2:1);
      xs.push(sx); tips.push(tip);
    }
    // rests: before the first note (16ths), or in every empty slot (triplets)
    if(rests && G===4 && P[0]>0) rest(X(k)+g*0.2, up, P[0]===1, P[0]===3, high);
    if(rests && G===3 && !quarter) for(var e2=0;e2<3;e2++) if(P.indexOf(e2)<0) rest(X(k+e2/3)+g*0.2, up, false, false, up && !!(b.dn[e2] && b.dn[e2].length));
    if(beamed){
      var bw=g*0.46, y1=far, y2=far+(up?1:-1)*g*0.78;
      c.fillStyle=ink;
      c.fillRect(xs[0]-0.5, up?y1:y1-bw, xs[n-1]-xs[0]+1, bw);
      if(G===4) for(i=0;i<n;i++){ if(durs[i]!==1) continue;
        var prev=i>0 && durs[i-1]===1, next=i+1<n && durs[i+1]===1;
        if(next){ c.fillRect(xs[i]-0.5, up?y2:y2-bw, xs[i+1]-xs[i]+1, bw); }
        else if(!prev){ var stub=g*1.1, toLeft=(i===n-1); c.fillRect(toLeft?xs[i]-stub:xs[i]-0.5, up?y2:y2-bw, stub+0.5, bw); } }
    }
    if(G===3 && !quarter && up){ c.fillStyle=ink; c.font='italic 700 '+(g*1.35).toFixed(1)+'px Georgia,serif'; c.textAlign='center'; c.textBaseline='middle';
      var xm=(X(k)+X(k+2/3))/2+g*0.58; c.fillText('3', xm, far-g*1.15); }
  }

  // ---- which hand: R/L letters in a strip under the notes, right hand in the upper row and left in the lower ----
  function handStrip(cx, w, y0, h){
    cx.fillStyle='rgba(5,7,11,.9)'; cx.fillRect(0,y0,w,h);
    cx.fillStyle='rgba(255,255,255,.09)'; cx.fillRect(0,y0,w,1);
    cx.fillStyle='rgba(255,255,255,.035)'; cx.fillRect(0,y0+1,w,h/2-1);
  }
  function handLetter(cx, hand, x, y0, h, al, near){
    var row=h/2, y=y0+row*(hand==='R'?0.5:1.5)+0.5, col=HAND_COL[hand], fs=Math.min(row>11 ? 15 : 10.5, row*1.02)*(near?1.3:1);
    cx.globalAlpha=al;
    if(near){ var gr=cx.createRadialGradient(x,y,0,x,y,row*1.3); gr.addColorStop(0,hexA(col,0.55)); gr.addColorStop(1,hexA(col,0));
      cx.fillStyle=gr; cx.beginPath(); cx.arc(x,y,row*1.3,0,2*Math.PI); cx.fill(); }
    cx.fillStyle=near?'#fff':col; cx.font='800 '+fs.toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif';
    cx.textAlign='center'; cx.textBaseline='middle'; cx.fillText(hand, x, y);
    cx.globalAlpha=1;
  }

  // the key at the start of the staff: the names of the instruments the song is built on, each on its own place on
  // the staff. Rare ones (under 4% of the hits) are left out, and where two would overlap the more used one wins.
  // The hi-hat and the ride are half a space apart, so the second of them is written next to the first.
  var KEY_OF=['kick','snare','hh','hh','t1','t2','ft','ride','crash','crash'];
  function key(){
    if(!M.used || typeof t!=='function') return;
    var names=t('laneNames'), fs=Math.max(7.5, Math.min(9.5, g*1.1)), tot=0, by={}, L=[], d;
    for(d=0;d<10;d++) tot+=M.used[d];
    for(d=0;d<10;d++){ var k=KEY_OF[d]; if(!by[k]) by[k]={k:k, d:d, n:0, txt:names[k], x:4}; by[k].n+=M.used[d]; }
    Object.keys(by).forEach(function(k){ var o=by[k]; if(o.n>=Math.max(2, tot*0.04)){ o.y=Y(STEP[o.d]); L.push(o); } });
    L.sort(function(a,b){ return b.n-a.n; });
    var keep=[]; L.forEach(function(o){ if(keep.every(function(q){ return Math.abs(q.y-o.y)>=fs*1.05; })) keep.push(o); });
    c.font='700 '+fs.toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif'; c.textAlign='left'; c.textBaseline='middle';
    c.lineJoin='round'; c.lineWidth=3; c.strokeStyle='rgba(10,12,18,.9)';
    var hat=by.hh, ride=by.ride, two=L.indexOf(hat)>=0 && L.indexOf(ride)>=0 && (keep.indexOf(hat)<0)!==(keep.indexOf(ride)<0);
    if(two){ var a=keep.indexOf(hat)>=0?hat:ride, b=a===hat?ride:hat, bx=4+c.measureText(a.txt).width+fs*0.6;
      if(bx+c.measureText(b.txt).width<nowX-3){ b.x=bx; b.y=a.y; keep.push(b); } }
    keep.forEach(function(o){ c.strokeText(o.txt, o.x, o.y+0.5); c.fillStyle=hexA(cols[o.d]||'#dddddd', 0.95); c.fillText(o.txt, o.x, o.y+0.5); });
  }

  function render(ctx, w, h, v, colors, sel, sh){
    c=ctx; LW=w; LH=h; now=v; cols=colors; ink='rgba(226,230,238,.86)';
    var SH=sh||0, HS=LH-SH; LHS=HS;                                            // the staff above, the hand letters below it
    var bg=c.createLinearGradient(0,0,0,LH); bg.addColorStop(0,'#0f121a'); bg.addColorStop(1,'#0a0c12'); c.fillStyle=bg; c.fillRect(0,0,LW,LH);
    if(!M) return false;
    g=Math.max(4.5, Math.min(LW>=640 ? 15 : 8.2, (HS-6)/12.4));       // an iPad's taller strip writes bigger notes
    yB=3+5.3*g+4*g;
    nowX=Math.round(LW*0.2); Wb=Math.max(52, Math.min(Math.max(120, g*14.6), (LW-nowX)/4.6));
    fbNow=M.fb(v);
    // staff
    c.strokeStyle='rgba(255,255,255,.26)'; c.lineWidth=1;
    for(var s=0;s<=8;s+=2){ var y=Math.round(Y(s))+0.5; c.beginPath(); c.moveTo(0,y); c.lineTo(LW,y); c.stroke(); }
    var k0=Math.max(0, Math.floor(fbNow-nowX/Wb)-1), k1=Math.min(M.nb-1, Math.ceil(fbNow+(LW-nowX)/Wb)+1), k;
    // bar lines and bar numbers
    c.font='600 '+Math.max(8,g*1.2).toFixed(1)+'px -apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif'; c.textAlign='left'; c.textBaseline='alphabetic';
    for(k=k0;k<=k1;k++){ if(((k-M.down)%4+4)%4) continue;
      var xb=Math.round(X(k)-g*0.9)+0.5; c.strokeStyle='rgba(255,255,255,.5)'; c.lineWidth=1.2;
      c.beginPath(); c.moveTo(xb,Y(8)); c.lineTo(xb,Y(0)); c.stroke();
      var bar=Math.floor((k-M.down)/4)+1; if(bar>=1){ c.fillStyle='rgba(255,205,120,.8)'; c.textBaseline='top'; c.fillText(String(bar), xb+3, 2); if(M.fill(bar-1)) c.fillText(t('fillMark'), xb+3+c.measureText(bar+'  ').width, 2); c.textBaseline='alphabetic'; }
      c.strokeStyle='rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(xb,0); c.lineTo(xb,Y(8)); c.stroke(); }
    // notes, beat by beat
    for(k=k0;k<=k1;k++){ var b=M.beats[k]; if(!b) continue; group(k,b,true); group(k,b,false); }
    // R/L under each hand note
    if(SH>0){ handStrip(c, LW, HS, SH);
      for(k=k0;k<=k1;k++){ var bb=M.beats[k]; if(!bb) continue;
        for(var sl=0;sl<bb.g;sl++){ var ns=bb.up[sl]; if(!ns || !ns.length) continue;
          var x=X(k+sl/bb.g); if(x<-10||x>LW+10) continue;
          ['R','L'].forEach(function(hd){ var o=null; for(var q=0;q<ns.length;q++) if(ns[q].hand===hd && (!o || ns[q].v>o.v)) o=ns[q];
            if(!o) return; var dt=o.t-now; handLetter(c, hd, x, HS, SH, dt<0 ? Math.max(0.25, 1+dt/(2.5*M.period)) : 1, Math.abs(dt)<0.07); }); } } }
    // the corrected hit, while correcting
    if(sel){ var xs=X(M.fb(sel.t)); c.fillStyle='rgba(245,165,36,.22)'; c.fillRect(xs-7,0,14,LH); c.fillStyle='rgba(245,165,36,.95)'; c.fillRect(xs-1,0,2,LH); }
    // the past fades out
    var fg=c.createLinearGradient(0,0,nowX,0); fg.addColorStop(0,'rgba(10,12,18,.86)'); fg.addColorStop(1,'rgba(10,12,18,0)'); c.fillStyle=fg; c.fillRect(0,0,nowX,LH);
    key();
    // now line
    c.fillStyle='rgba(255,255,255,.07)'; c.fillRect(nowX-6,0,12,LH);
    c.fillStyle='rgba(255,255,255,.9)'; c.fillRect(nowX-0.75,2,1.5,LH-4);
    return true;
  }
  // ---- one bar for the printed sheet (sheet.js): the same notes, in black, standing still ----
  // o: {g: staff space, x, y: the top left of the bar (the staff's bottom line is 9.4 g below), w: the bar's width, k0: its first beat, hands}
  var BLACK=['#111','#111','#111','#111','#111','#111','#111','#111','#111','#111'];
  // the app's colours, darker, for white paper (kick, snare, hi-hat twice, high, mid and floor tom, ride, crash twice)
  var PAPER=['#dd2257','#1f78d8','#c48a00','#c48a00','#22a35f','#0f98a8','#7b4fe0','#f07818','#94673a','#94673a'];
  function empty(k){ var b=M.beats[k], s; if(!b) return true; for(s=0;s<b.g;s++) if((b.up[s]&&b.up[s].length)||(b.dn[s]&&b.dn[s].length)) return false; return true; }
  function sixteenths(k){ var b=M.beats[k]; return !!b && b.g===4 && [1,3].some(function(s){ return (b.up[s]&&b.up[s].length)||(b.dn[s]&&b.dn[s].length); }); }
  function busy(k0){ for(var k=k0;k<k0+4;k++) if(sixteenths(k)) return true; return false; }   // a bar with 16ths in it
  function room(k){ return sixteenths(k) ? 1.6 : M.beats[k] && M.beats[k].g===3 ? 1.25 : 1; }  // how much of the bar a beat needs
  function quarterRest(x){ var y=Y(4); c.strokeStyle=ink; c.lineCap='round'; c.lineJoin='round'; c.lineWidth=g*0.34; c.beginPath(); c.moveTo(x-g*0.3,y-g*1.35); c.lineTo(x+g*0.3,y-g*0.6); c.lineTo(x-g*0.22,y+g*0.05); c.lineTo(x+g*0.36,y+g*0.8); c.stroke();
    c.lineWidth=g*0.2; c.beginPath(); c.moveTo(x+g*0.36,y+g*0.8); c.bezierCurveTo(x-g*0.5,y+g*0.45, x-g*0.6,y+g*1.1, x,y+g*1.5); c.stroke(); }
  function spread(k0, w){ var sum=0, i, x=[0]; for(i=0;i<4;i++) sum+=room(k0+i); for(i=0;i<4;i++) x.push(x[i]+w*room(k0+i)/sum); return x; }   // where the four beats of a printed bar start, and its end
  function printBar(ctx, o){
    c=ctx; g=o.g; yB=9.4*g; LHS=yB+8*g; cols=o.colors?PAPER:BLACK; ink='#111'; now=-1e9; fbNow=o.k0; nowX=0; Wb=o.w/4;
    bx=spread(o.k0, o.w);
    c.save(); c.translate(o.x,o.y);
    for(var k=o.k0;k<o.k0+4;k++){ if(empty(k)){ quarterRest(X(k)+g*0.2); continue; }
      group(k,M.beats[k],true); group(k,M.beats[k],false);
      if(o.hands) for(var s=0;s<M.beats[k].g;s++){ var ns=M.beats[k].up[s]; if(!ns) continue;
        ['R','L'].forEach(function(hd,row){ if(!ns.some(function(q){ return q.hand===hd; })) return;
          c.fillStyle='#555'; c.font='700 '+(g*(o.handSize||1.15)).toFixed(1)+'px Helvetica,Arial,sans-serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(hd, X(k+s/M.beats[k].g), yB+g*(3.8+row*(o.handSize?1.7:1.2))); }); }
    }
    c.restore(); bx=null;
  }
  function printHead(ctx, o){ c=ctx; g=o.g; yB=9.4*g; ink='#111'; cols=o.colors?PAPER:BLACK; c.save(); c.translate(o.x,o.y); notehead(o.d, 0, Y(STEP[o.d]), 0.9, false, 1, null);
    if(o.d===3){ c.strokeStyle=ink; c.lineWidth=1.2; c.beginPath(); c.arc(0,Y(STEP[3])-g*1.3,g*0.38,0,2*Math.PI); c.stroke(); } c.restore(); }
  return {PAPER:PAPER, spread:spread, empty:empty, busy:busy, room:function(k0){ return room(k0)+room(k0+1)+room(k0+2)+room(k0+3); }, printBar:printBar, printHead:printHead, prep:prep, render:render, model:function(){ return M; }, STEP:STEP, handStrip:handStrip, handLetter:handLetter};
})();
