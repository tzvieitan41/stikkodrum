// The check by ear (check.js): the drummer and the notes side by side, the marks, and the score.
//   node test/check.js [folder for pictures]
const {chromium}=require('playwright'),D=process.argv[2]; let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m, x===undefined?'':JSON.stringify(x)); if(!c) bad++; };
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}), errs=[];
  for(const [name,w,h,lang] of [['phone',390,844,'he'],['se',375,667,'es'],['ipad',820,1180,'en'],['small',320,568,'pt']]){
    const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,serviceWorkers:'block'}), p=await c.newPage(); p.on('pageerror',e=>errs.push(name+': '+e.message));
    await p.addInitScript(l=>{ localStorage.setItem('introSeen','1'); if(!localStorage.getItem('lang')) localStorage.setItem('lang',l);
      // everything that goes to the speaker is also recorded
      const con=AudioNode.prototype.connect; AudioNode.prototype.connect=function(to){ const r=con.apply(this,arguments); if(to===this.context.destination && this.context instanceof AudioContext && !this.__r){ const c=this.context; if(!c.__sp){ const sp=c.createScriptProcessor(1024,2,1); sp.__r=1; c.__sp=sp; window.__rec=[]; sp.onaudioprocess=e=>{ if(window.__on) __rec.push([e.playbackTime, e.inputBuffer.getChannelData(0).slice(), e.inputBuffer.getChannelData(1).slice()]); }; con.call(sp,c.destination); } con.call(this,c.__sp); } return r; }; },lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
    await p.click('#demoBtn'); await p.waitForFunction(()=>S.hits.length>0&&$('overlay').hidden&&NOTA.model(),undefined,{timeout:120000}); await p.waitForTimeout(300);
    await p.click('#expBtn'); await p.waitForTimeout(200); await p.click('#chkOpen'); await p.waitForFunction(()=>CHECK.on&&S.playing,undefined,{timeout:20000}); await p.waitForTimeout(400);
    const f=await p.evaluate(()=>{ const s=$('chkSheet').getBoundingClientRect(), y=$('chkYes').getBoundingClientRect(); return {wide:$('chkSheet').scrollWidth<=$('chkSheet').clientWidth, in:y.bottom<=innerHeight+1, top:Math.round(s.top), cut:[...document.querySelectorAll('#chkSheet button')].filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth+1).map(b=>b.id||b.textContent)}; });
    ok(f.wide&&f.in&&!f.cut.length,name+': the window fits',f); if(D) await p.screenshot({path:D+'/chk-'+name+'.png'});
    if(name!=='phone'){ await p.click('#chkNo'); await p.waitForTimeout(100); const g=await p.evaluate(()=>({wide:$('chkSheet').scrollWidth<=$('chkSheet').clientWidth, in:$('chkNext').getBoundingClientRect().bottom<=innerHeight+1, cut:[...document.querySelectorAll('#chkSheet button')].filter(b=>b.offsetParent&&b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)})); ok(g.wide&&g.in&&!g.cut.length,name+': and with the drums',g); if(D) await p.screenshot({path:D+'/chk-'+name+'-no.png'}); await c.close(); continue; }
    // what is heard in each way of listening
    const hear=async m=>{ await p.click('#chkModes [data-m='+m+']'); await p.waitForTimeout(300); return p.evaluate(async()=>{ __rec.length=0; window.__on=true; await new Promise(r=>setTimeout(r,3200)); window.__on=false; let L=0,R=0,n=0; const env=[]; __rec.forEach(([t,l,r])=>{ for(let k=0;k<l.length;k+=256){ let e=0; for(let i=k;i<k+256;i++){ e+=l[i]*l[i]+r[i]*r[i]; L+=l[i]*l[i]; R+=r[i]*r[i]; n++; } env.push(Math.sqrt(e/512)); } }); return {L:Math.sqrt(L/n),R:Math.sqrt(R/n),env,dt:256/S.ctx.sampleRate,t0:__rec[0][0],start:S.startCtx,a:S.playLoop.a,b:S.playLoop.b,off:S.offset}; }); };
    const real=await hear('real'), notes=await hear('notes'), both=await hear('both'); const db=x=>+(20*Math.log10(x+1e-9)).toFixed(1);
    ok(real.L>0.005&&notes.L>0.005,'both are heard',{real:db(real.L),notes:db(notes.L)}); ok(Math.abs(db(real.L)-db(notes.L))<8,'and about as loud');
    // the same bars, so their strokes come at the same moments: how the two loudness curves line up, over the loop
    const fold=(r)=>{ const len=r.b-r.a, N=400, a=new Float64Array(N); r.env.forEach((e,i)=>{ const u=(((r.t0+i*r.dt-r.start)+r.off-r.a)%len+len)%len; a[Math.floor(u/len*N)%N]=Math.max(a[Math.floor(u/len*N)%N],e); }); const d=a.map((x,i)=>Math.max(0,x-a[(i+N-1)%N])); return d; };
    const A=fold(real), B=fold(notes); let best=-1, lag=0; for(let s=-40;s<=40;s++){ let c2=0; for(let i=0;i<400;i++) c2+=A[i]*B[(i+s+400)%400]; if(c2>best){ best=c2; lag=s; } } const ms=lag*(real.b-real.a)/400*1000; ok(Math.abs(ms)<30,'the notes come with the drummer, ms apart',+ms.toFixed(0));
    const q=await p.evaluate(()=>{ const g=CHECK.notes(CHECK.list[0]); return g.length; }); ok(q>=4,'notes in these bars',q); ok(both.L>0.003&&both.R>0.003,'both together');
    const kept=await p.evaluate(()=>[S.playing, S.loop&&S.loop.a]); ok(kept[0],'changing between them does not stop the song');
    const slow=await p.evaluate(async()=>{ S.rate=0.5; $('chkPlay').click(); $('chkPrev').disabled=false; CHECK.open; const b=await CHECK.render(CHECK.list[0]); S.rate=1; return [b.duration, S.loop.b-S.loop.a]; }); ok(Math.abs(slow[0]-2*slow[1])<0.02,'slowed down: the notes take twice as long',slow);
    // the marks
    const n=await p.evaluate(()=>CHECK.list.length); await p.click('#chkYes'); await p.waitForTimeout(500); await p.click('#chkNo'); await p.click('#chkDrums [data-g=S]'); await p.click('#chkDrums [data-g=T]'); if(D) await p.screenshot({path:D+'/chk-no.png'}); await p.click('#chkNext'); await p.waitForTimeout(400);
    await p.click('#chkPrev'); await p.waitForTimeout(300); await p.click('#chkNo'); await p.click('#chkDrums [data-g=S]'); await p.click('#chkNext'); await p.waitForTimeout(300);
    for(let i=2;i<n;i++){ await p.click('#chkYes'); await p.waitForTimeout(150); }
    const s=await p.evaluate(()=>({score:$('chkScore').textContent, said:$('chkSaid').textContent, t:[...$('chkTable').children].map(x=>x.lastChild.textContent).join(), play:S.playing, rep:CHECK.report()})); const pc=Math.round(100*(n-1)/n)+'%';
    ok(s.score===pc&&s.t===['100%',pc,'100%','100%','100%','100%'].join()&&!s.play,'the score: '+s.score+' | '+s.t); ok(s.rep.split('\n').length>=5&&/✗ 0:/.test(s.rep),'the report',s.rep); if(D) await p.screenshot({path:D+'/chk-sum.png'});
    await p.click('#chkEnd'); const e=await p.evaluate(()=>({on:CHECK.on, loop:S.loop, listen:LISTEN, full:SCORE.full, hid:$('chkSheet').hidden})); ok(!e.on&&!e.loop&&e.listen==='mix'&&!e.full&&e.hid,'closing puts everything back',e);
    await p.click('#playBtn'); await p.waitForTimeout(400); ok(await p.evaluate(()=>S.playing),'and the song plays as before'); await c.close(); }
  ok(!errs.length,'no page errors',errs); await b.close(); process.exit(bad?1:0);
})();
