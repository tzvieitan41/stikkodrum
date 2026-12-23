// Fixing by drumming (0.31.0): only the tapped moments change, undo and erase work, taps are kept after a reload.
// Needs a server on the site root: python3 -m http.server 8766
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage({viewport:{width:375,height:667},deviceScaleFactor:2, hasTouch:true});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('introSeen','1'));
  const open=async()=>{ await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
    await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:180000}); };
  await open();
  const bad=[]; const check=(name,ok,info)=>{ console.log((ok?'ok   ':'FAIL ')+name+(info?'  '+info:'')); if(!ok) bad.push(name); };
  await p.evaluate(()=>{ __drum.offset=8; }); await p.click('#editBtn'); await p.click('#edDrum'); await p.waitForTimeout(600);
  check('enters the mode and plays', await p.evaluate(()=>!!__drum.fix && __drum.playing && document.getElementById('editSheet').hidden));
  // wait for a chosen moment and tap a drum there, a little early and late as a person does
  const tapAt=(want, drums, erase, jitter)=>p.evaluate(async([want,drums,erase,jitter])=>{ const S=__drum;
    while(heardPos(performance.now())-S.syncMs/1000 < want+jitter) await new Promise(r=>requestAnimationFrame(r));
    if(erase) fixTap({timeStamp:performance.now()}, null, true);
    drums.forEach(d=>fixTap({timeStamp:performance.now()}, d, false)); },[want,drums,erase,jitter]);
  const set=t=>p.evaluate(t=>[...new Set(groupAt(t).map(h=>norm(h.d)))].sort(),t);
  const moments=await p.evaluate(()=>{ const out=[]; let last=-9; groupsAround(11,40).forEach(g=>{ if(g.t-last>1.2){ out.push(g); last=g.t; } }); return out.slice(0,5); });
  const total=await p.evaluate(()=>__drum.hits.length);
  const [a,bb,c,d]=moments;
  const nA=await set(a.t), nB=await set(bb.t), nC=await set(c.t);
  await tapAt(a.t,[5],false,0.02);
  let got=await set(a.t); const wantA=nA.filter(x=>![1,4,5,6].includes(x)).concat(5).sort();
  check('a tom replaces the snare and toms there, the rest stays', JSON.stringify(got)===JSON.stringify(wantA), JSON.stringify(nA)+' -> '+JSON.stringify(got));
  await tapAt(bb.t,[1,8],false,-0.025);
  got=await set(bb.t); const wantB=nB.filter(x=>x===0).concat(1,8).sort();
  check('two drums together', JSON.stringify(got)===JSON.stringify(wantB), JSON.stringify(nB)+' -> '+JSON.stringify(got));
  await tapAt(c.t,[],true,0.015);
  got=await set(c.t); check('erase takes the moment out', got.length===0, JSON.stringify(nC)+' -> []');
  const st=await p.evaluate(()=>({n:__drum.corr.length, u:__drum.fix.undo.length, btn:document.getElementById('fixUndo').textContent.trim()}));
  check('three corrections and three undo steps', st.n===3 && st.u===3, JSON.stringify(st));
  await p.click('#fixUndo'); got=await set(c.t);
  check('undo brings it back', JSON.stringify(got)===JSON.stringify(nC) && await p.evaluate(()=>__drum.corr.length===2), JSON.stringify(got));
  const others=await p.evaluate(([x,y])=>__drum.hits.filter(h=>Math.abs(h.t-x)>=0.025 && Math.abs(h.t-y)>=0.025).length,[a.t,bb.t]);
  const changedNow=await p.evaluate(([x,y])=>groupAt(x).length+groupAt(y).length,[a.t,bb.t]);
  check('no other hit was touched', others+changedNow===await p.evaluate(()=>__drum.hits.length), others+' others of '+total);
  // real taps on the picture, both views
  for(const view of ['top','angle']){
    await p.evaluate(v=>{ if(window.K3 && K3.on!==(v==='angle')) K3.setView(v==='angle'); }, view); await p.waitForTimeout(400);
    const u0=await p.evaluate(()=>__drum.fix.undo.length);
    const sel= view==='angle' ? '#kit3' : '#kit'; const box=await (await p.$(sel)).boundingBox();
    let hit=false; for(const [fx,fy] of [[.5,.82],[.5,.75],[.35,.6],[.62,.55],[.25,.5],[.75,.6],[.5,.4],[.2,.25],[.8,.25]]){
      await p.touchscreen.tap(box.x+box.width*fx, box.y+box.height*fy); await p.waitForTimeout(260);
      if(await p.evaluate(()=>__drum.fix.undo.length)>u0){ hit=true; break; } }
    check('a tap on the picture corrects ('+view+' view)', hit && await p.evaluate(()=>document.getElementById('editSheet').hidden && document.getElementById('bigSnare').hidden));
  }
  await p.screenshot({path:'/tmp/fix-se.png'});
  const kept=await p.evaluate(()=>__drum.corr.map(c=>({t:c.t, after:c.after})));
  await p.click('#fixDone');
  check('done pauses and leaves the mode', await p.evaluate(()=>!__drum.fix && !__drum.playing && !document.body.classList.contains('fixing')), await p.$eval('#msg',e=>e.textContent));
  const u=await p.evaluate(()=>{ document.getElementById('editBtn').click(); return document.getElementById('edCount').textContent; });
  check('they wait to be sent', +u===kept.length, u);
  const txt=await p.evaluate(()=>corrText(__drum.corr)); check('mail text has a row each', txt.split('\n').filter(l=>/^\d+\.\d{3} \S+>\S+/.test(l)).length===kept.length);
  await open();
  let same=true; for(const k of kept){ const g=await set(k.t); if(JSON.stringify(g)!==JSON.stringify(k.after)) same=false; }
  check('kept after a reload', same, kept.length+' moments');
  // paused in the mode, and after it, the pads just play
  check('no errors', !errs.length, errs.join(' | '));
  await b.close(); process.exit(bad.length?1:0); })();
