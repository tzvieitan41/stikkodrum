// Free play: no stick lies on the kit while no song plays; a tapped drum is struck by a real wooden stick, where the finger landed, and
// it is gone in a second; two fingers, two sticks; the song's sticks come back with the song. And the hi-hat's pedal moves in both views.
// Run from the project folder, with the site on port 8766: node test/freeplay.js
const {chromium}=require('playwright'); let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m+(c?'':' '+JSON.stringify(x))); if(!c) bad++; };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  for(const view of ['top','angle']){ const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,hasTouch:true,serviceWorkers:'block'}), p=await c.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(v=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en'); localStorage.setItem('kitView',v); },view); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(1500);
    // which hands are on the screen now, and where their tips are (page pixels)
    const now=()=>p.evaluate(v=>['L','R'].map(k=>{ const q=handNow(k,S.offset,v==='angle'?{hit:K3.hitPoint,rest:()=>[0,0,90]}:null); if(!q) return null; let at=null; if(v==='angle'){ const r=$('kit3').getBoundingClientRect(), z=K3.proj(q.pos); at=[r.left+z[0],r.top+z[1]]; } else { const m=$('kit').getScreenCTM(); at=[m.e+m.a*q.pos[0],m.f+m.d*q.pos[1]]; } return {k,free:!!q.free,at:at.map(Math.round),a:q.alpha}; }).filter(Boolean),view);
    const place=(id,dx,dy)=>p.evaluate(([v,id,dx,dy])=>{ if(v==='angle'){ const r=$('kit3').getBoundingClientRect(), z=K3.proj(K3.KIT[id].c); return [r.left+z[0]+dx,r.top+z[1]+dy]; } const m=$('kit').getScreenCTM(), g=GEOM[id]; return [m.e+m.a*g.cx+dx,m.f+m.d*g.cy+dy]; },[view,id,dx,dy]);
    let r=await now(); ok(!r.length,view+': no sticks before anything is played',r);
    ok(view==='angle'||await p.evaluate(()=>['L','R'].every(k=>$('hand'+k).style.display==='none')),view+': none drawn');
    const sn=await place('snare',9,4); await p.touchscreen.tap(...sn); r=await now(); ok(r.length===1&&r[0].free&&Math.hypot(r[0].at[0]-sn[0],r[0].at[1]-sn[1])<4,view+': a stick strikes the snare where the finger landed',[r,sn]);
    const t1=await place('t2',0,0); await p.touchscreen.tap(...t1); r=await now(); ok(r.length===2&&r.map(x=>x.k).join('')==='LR',view+': the next one right after it, with the other hand',r);
    ok(await p.evaluate(()=>STICK_PIC.ok),view+': the wooden stick is in');
    await p.waitForTimeout(950); r=await now(); ok(!r.length,view+': a moment later they are gone',r);
    const kk=await place('kick',0,view==='top'?6:4); await p.touchscreen.tap(...kk); r=await now(); ok(!r.length,view+': the bass drum needs no stick',r);
    await p.evaluate(()=>playHat('pedal')); r=await now(); ok(!r.length,view+': nor the foot on the hi-hat',r);
    // a song: its own sticks, and after a stop a tap clears them
    await p.evaluate(()=>$('demoBtn').click()); await p.waitForFunction(()=>S.hits.length>0&&$('overlay').hidden,undefined,{timeout:60000}); await p.evaluate(()=>play()); await p.waitForTimeout(1800); r=await now(); ok(r.length===2&&!r[0].free,view+': the song plays with its own sticks',r);
    const lit=await p.evaluate(async()=>{ let m=0; for(let i=0;i<30;i++){ m=Math.max(m,footGlow(heardPos(performance.now()),1)); await new Promise(r=>setTimeout(r,25)); } return m; }); ok(lit>.35,view+': the pedal lights up on the beat',lit);
    const heel=await p.evaluate(async()=>{ let m=0,n=9; for(let i=0;i<40;i++){ const h=heelUp(heardPos(performance.now())); m=Math.max(m,h); n=Math.min(n,h); await new Promise(r=>setTimeout(r,30)); } return [n,m]; }); ok(heel[0]<.2&&heel[1]>.7,view+': the left heel keeps time',heel);
    await p.evaluate(()=>{ pause(); }); await p.waitForTimeout(250); await p.evaluate(()=>seekTo(8.2)); await p.waitForTimeout(400); r=await now(); ok(r.length>=1&&!r[0].free,view+': a stopped song shows its sticks',r);
    await p.touchscreen.tap(...sn); r=await now(); ok(r.length===1&&r[0].free,view+': until the first tap',r); await p.waitForTimeout(950); r=await now(); ok(!r.length,view+': and then the kit is free',r);
    // the pedal: how much of the picture around it changes between open and closed
    if(view==='top'){ const w=await p.evaluate(()=>{ const at=h=>{ drawHand('R',{pos:[196,160],h,age:9,vel:.8,d:1,nd:-1}); const m=$('handR').querySelector('.wood').getAttribute('transform').match(/[-\d.]+/g).map(Number), q=x=>[m[0]*x+m[2]*24+m[4],m[1]*x+m[3]*24+m[5]]; return [q(22),q(1200)]; }, a=at(0), b=at(.6), d=i=>Math.hypot(a[i][0]-b[i][0],a[i][1]-b[i][1]); return [Math.hypot(a[0][0]-196,a[0][1]-160), d(0), d(1)]; });
      ok(w[0]<.5&&w[1]>12&&w[1]>1.8*w[2],'top: a stroke turns in the hand: the tip is on the spot when it lands, and it is the tip that goes up',w); }
    if(view==='top'){ const m=await p.evaluate(async()=>{ const f=o=>{ HAT_TAP.open=o; HAT_TAP.t=performance.now()/1000-.5; return new Promise(r=>setTimeout(()=>r($('hBoard').getAttribute('transform')+'|'+$('footL').getAttribute('transform')),120)); }; const a=await f(true), b=await f(false); return [a!==b, a.split('|')[1]!==b.split('|')[1], +a.split('|')[0].match(/[-\d.]+/g)[3]-+b.split('|')[0].match(/[-\d.]+/g)[3]]; }); ok(m[0]&&m[1]&&m[2]>.12,'top: the hi-hat pedal and the foot on it move',m); }
    else { const d=await p.evaluate(async()=>{ const cv=$('kit3'), x=cv.getContext('2d'), k=cv.width/cv.getBoundingClientRect().width, q=K3.proj(K3.HH_PEDAL.toe), z=K3.proj(K3.HH_PEDAL.heel), X=Math.min(q[0],z[0])-12, Y=Math.min(q[1],z[1])-8, W=Math.abs(q[0]-z[0])+24, H=Math.abs(q[1]-z[1])+12;
        const f=o=>{ HAT_TAP.open=o; HAT_TAP.t=performance.now()/1000-.5; HAT_TAP.shut=0; return new Promise(r=>setTimeout(()=>r(x.getImageData(X*k,Y*k,W*k,H*k).data),120)); }; const a=await f(true), b=await f(false); let n=0; for(let i=0;i<a.length;i+=4) if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>40) n++; return n/(a.length/4); }); ok(d>.12,'angle: the hi-hat pedal and the foot on it move',d); }
    ok(!errs.length,view+': no errors',errs); await c.close(); }
  await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
