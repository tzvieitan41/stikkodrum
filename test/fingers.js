// Finger drumming: every piece of the kit can be played with a fingertip, in both views and on
// small and large phones. Each piece gets at least a 44x44 px patch of screen, a tap in the
// middle of what you see plays that piece, and a slightly-off tap (just outside a piece, where
// nothing else is) still plays it. Run from the repo root with the local server up.
const {chromium}=require('playwright');
const SIZES=[[390,844,'iPhone upright'],[375,667,'small phone upright'],[844,390,'phone on its side']];
(async()=>{
  const b=await chromium.launch(); let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  for(const view of ['angle','top']) for(const [vw,vh,nm] of SIZES){
    const p=await b.newPage({viewport:{width:vw,height:vh},deviceScaleFactor:2,hasTouch:false});
    const errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(v=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); localStorage.setItem('kitView',v); }, view);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(600);
    const tag=view+', '+nm+': ';
    // what a tap at (x,y) plays, without playing it
    const map=await p.evaluate(view=>{
      const el=document.getElementById(view==='angle'?'kit3':'kit'), c=el.getBoundingClientRect(), st=2, cells={};
      const what=(x,y)=>{ if(view==='angle'){ const h=K3.pick(x,y); return h&&h.id; }
        return padAt(x,y); };
      const onKit=(x,y)=>{ const t=document.elementFromPoint(x,y); return !!t && (t===el || el.contains(t)); };
      for(let y=c.top+1;y<c.bottom;y+=st) for(let x=c.left+1;x<c.right;x+=st){ if(!onKit(x,y)) continue; const id=what(x,y); if(id) (cells[id]=cells[id]||[]).push([x,y]); }
      const out={};
      for(const id in cells){ const P=cells[id], area=P.length*st*st;
        // the spot deepest inside what you see of it: all four neighbours 12 px away play it too, nearest its middle
        let mx=0,my=0; P.forEach(q=>{mx+=q[0];my+=q[1];}); mx/=P.length; my/=P.length; let best=null, bd=1e9;
        P.forEach(q=>{ if([[12,0],[-12,0],[0,12],[0,-12]].every(o=>onKit(q[0]+o[0],q[1]+o[1]) && what(q[0]+o[0],q[1]+o[1])===id)){ const d=Math.hypot(q[0]-mx,q[1]-my); if(d<bd){bd=d;best=q;} } });
        out[id]={area, spot:best}; }
      return out;
    }, view);
    const need=['kick','snare','hh','hhp','t1','t2','ft','ride','c1','c2'];
    for(const id of need){
      const m=map[id];
      ok(!!m && m.area>=44*44 && !!m.spot, tag+id+' has a finger-sized patch ('+(m?m.area:0)+' px²)');
      if(!m||!m.spot) continue;
      const before=await p.evaluate(()=>{ const o={}; for(const k in GEOM) o[k]=GEOM[k].tapT||0; return o; });
      await p.waitForTimeout(30); await p.mouse.click(m.spot[0], m.spot[1]); await p.waitForTimeout(120);
      const played=await p.evaluate(before=>{ const o=[]; for(const k in GEOM) if((GEOM[k].tapT||0)>before[k]) o.push(k); return o.join(',')+(o.indexOf('hh')>=0&&GEOM.hh.tapV===0.35?'/pedal':''); }, before);
      const want = id==='hhp' ? 'hh/pedal' : id;
      ok(played===want, tag+'a tap in the middle of '+id+' plays it (played: '+played+')');
    }
    // a slightly-off finger: just outside a piece, where no other piece is, still plays it
    const near=await p.evaluate(view=>{
      const el=document.getElementById(view==='angle'?'kit3':'kit'), c=el.getBoundingClientRect(), out={};
      const what=(x,y)=>{ if(view==='angle'){ const h=K3.pick(x,y); return h&&h.id; } return padAt(x,y); };
      const ids = view==='angle' ? ['c1','c2','hh','t1'] : ['c1','c2','hh'];
      ids.forEach(id=>{ let cx, cy;
        if(view==='angle'){ const s=K3.hitShapes().find(h=>h.id===id).poly; cx=0; cy=0; s.forEach(q=>{cx+=q[0];cy+=q[1];}); cx=c.left+cx/s.length; cy=c.top+cy/s.length; }
        else { const g=GEOM[id], m=el.getScreenCTM(), pt=el.createSVGPoint(); pt.x=g.cx; pt.y=g.cy; const q=pt.matrixTransform(m); cx=q.x; cy=q.y; }
        // walk outward in each direction to the edge, then 12 px further; keep a spot that is off every piece's outline
        for(const a of [-90,-135,-45,180,0,135,45,90]){ const dx=Math.cos(a*Math.PI/180), dy=Math.sin(a*Math.PI/180); let r=0;
          while(r<400 && what(cx+dx*r,cy+dy*r)===id) r+=1;
          if(r>=400) continue;
          // the edge of what it plays: step back to the outline itself (the finger margin), then probe 12 px inside the margin
          const x=cx+dx*(r-12), y=cy+dy*(r-12);
          if(x<c.left+2||x>c.right-2||y<c.top+2||y>c.bottom-2) continue;
          { const t=document.elementFromPoint(x,y); if(!t || !(t===el || el.contains(t))) continue; }
          if(view==='angle'){ const shapes=K3.hitShapes(), lx=x-c.left, ly=y-c.top;
            const inside=shapes.some(h=>{ let ins=false, P=h.poly; for(let i=0,j=P.length-1;i<P.length;j=i++){ const A=P[i],B=P[j]; if((A[1]>ly)!==(B[1]>ly) && lx<(B[0]-A[0])*(ly-A[1])/(B[1]-A[1])+A[0]) ins=!ins; } return ins; });
            if(inside) continue; }
          else { const svg=el, m=svg.getScreenCTM(), pt=svg.createSVGPoint(); pt.x=x; pt.y=y; const q=pt.matrixTransform(m.inverse());
            if(ORDER.some(k=>{ const g=GEOM[k], sc=g.sc||1; return Math.hypot((q.x-g.cx)/(g.rx*sc),(q.y-g.cy)/(g.ry*sc))<=1; })) continue; }
          out[id]=[x,y]; break; } });
      return out;
    }, view);
    for(const id in near){
      const before=await p.evaluate(()=>{ const o={}; for(const k in GEOM) o[k]=GEOM[k].tapT||0; return o; });
      await p.waitForTimeout(30); await p.mouse.click(near[id][0], near[id][1]); await p.waitForTimeout(120);
      const played=await p.evaluate(before=>{ const o=[]; for(const k in GEOM) if((GEOM[k].tapT||0)>before[k]) o.push(k); return o.join(','); }, before);
      ok(played===id, tag+'a tap just outside '+id+' (on nothing else) still plays it (played: '+played+')');
    }
    ok(Object.keys(near).length>=2, tag+'found near-miss spots to try: '+Object.keys(near).join(','));
    ok(errs.length===0, tag+'no page errors '+errs.join('|'));
    await p.close();
  }
  await b.close();
  console.log(fails?fails+' FAILED':'all passed'); process.exit(fails?1:0);
})();
