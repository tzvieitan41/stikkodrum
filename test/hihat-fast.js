// Fast two-finger hi-hat on a small phone (iPhone SE, 375 x 667): fingers 7 mm apart take turns on the
// hi-hat, 16 taps at 45-120 ms apart, in both views. Every tap must sound a hi-hat (a missed or wrong tap is
// what "the sound drops out when I play the hi-hat fast" was), and fast playing stays closed. Run from the repo root.
const {chromium}=require('playwright');
const MM=375/58;   // CSS px per mm on an iPhone SE
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  for(const view of ['angle','top']){
    const ctx=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,hasTouch:true,isMobile:true}); const p=await ctx.newPage();
    await p.addInitScript(v=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('kitView',v);
      // the hi-hat samples: closed 0.21 s, open 1.75 s (anything else, like the snare, is a wrong drum)
      window.__closed=0; window.__open=0; window.__other=0; const o=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(){ if(this.buffer){ const d=this.buffer.duration; if(d>0.15 && d<0.25) window.__closed++; else if(d>1.7 && d<1.8) window.__open++; else window.__other++; } return o.apply(this,arguments); }; }, view);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(600);
    const c=await p.evaluate(view=>{ if(view==='angle'){ const r=document.getElementById('kit3').getBoundingClientRect(), s=K3.hitShapes().find(h=>h.id==='hh').poly; let x=0,y=0; s.forEach(q=>{x+=q[0];y+=q[1];}); return [r.left+x/s.length, r.top+y/s.length]; }
      const svg=document.getElementById('kit'), m=svg.getScreenCTM(), q=svg.createSVGPoint(); q.x=GEOM.hh.cx; q.y=GEOM.hh.cy; const r=q.matrixTransform(m); return [r.x, r.y]; }, view);
    const cdp=await ctx.newCDPSession(p);
    const tap=async(x,y,id)=>{ await cdp.send('Input.dispatchTouchEvent',{type:'touchStart', touchPoints:[{x,y,id}]}); await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd', touchPoints:[]}); };
    await tap(c[0],c[1],0); await p.waitForTimeout(800);   // the first tap starts the sound and loads the samples
    for(const gap of [120,70,45]){
      await p.evaluate(()=>{ window.__closed=0; window.__open=0; window.__other=0; });
      for(let i=0;i<16;i++){ await tap(Math.max(4, c[0]+(i%2?3.5:-3.5)*MM), c[1]+(i%2?1.5:-1.5)*MM, i%2); await p.waitForTimeout(gap); }
      await p.waitForTimeout(300);
      const r=await p.evaluate(()=>({closed:window.__closed, open:window.__open, other:window.__other}));
      ok(r.closed+r.open===16 && r.other===0, view+' view, taps '+gap+' ms apart: every tap a hi-hat ('+r.closed+' closed, '+r.open+' open, '+r.other+' other drums)');
      ok(r.closed>=15, view+' view, taps '+gap+' ms apart: fast playing stays closed (at most the first tap open)');
    }
    await ctx.close();
  }
  await b.close(); console.log(fails?fails+' FAILED':'all passed'); process.exit(fails?1:0); })();
