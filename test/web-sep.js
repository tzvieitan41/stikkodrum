// The better drum separation in the browser (scnet-worker.js, webSep in app.js): a short song through it, another song in the middle, a
// device that is too slow, and a page that was closed in the middle.   node test/web-sep.js
const {chromium}=require('playwright'),{execSync}=require('child_process'); let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m, x===undefined?'':JSON.stringify(x)); if(!c) bad++; };
(async()=>{ execSync('ffmpeg -v error -y -ss 4 -t 13 -i demo/demo.mp3 /tmp/ws-a.wav && ffmpeg -v error -y -ss 20 -t 7 -i demo/demo.mp3 /tmp/ws-b.wav'); const b=await chromium.launch(), errs=[];
  const open=async big=>{ const c=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}), p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(q=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en'); if(!localStorage.getItem('sepBig')) localStorage.setItem('sepBig',q); },JSON.stringify(big)); await p.goto('http://localhost:8766/index.html'); await p.waitForFunction(()=>typeof S!=='undefined'); await p.waitForTimeout(900); return p; };
  const done=p=>p.waitForFunction(()=>!S.loading&&!S.htdEarly&&S.hits.length>0&&$('overlay').hidden,undefined,{timeout:200000});
  let p=await open({}); ok(await p.evaluate(()=>webSep.why()==='a test'&&!HTD),'other tests keep the quick separation'); await p.context().close();
  p=await open({on:'yes'}); ok(await p.evaluate(()=>S.htdOk===true),'here it is on'); await p.evaluate(()=>{ S.htdPatient=true; });
  await p.setInputFiles('#file','/tmp/ws-a.wav'); await p.waitForTimeout(4000); await p.setInputFiles('#file','/tmp/ws-b.wav'); await done(p);
  ok(await p.evaluate(()=>S.htd&&Math.abs(S.duration-7)<0.1&&!!S.stem&&!S.sepWhy),'another song in the middle: only that one comes');
  await p.setInputFiles('#file','/tmp/ws-a.wav'); await p.waitForFunction(()=>Math.abs(S.duration-13)<0.1,undefined,{timeout:30000}); await done(p);
  const r=await p.evaluate(()=>{ const a=S.stem.getChannelData(0), m=S.buffer.getChannelData(0), n=Math.min(a.length,m.length); let e=0,q=0,jump=0; for(let i=1;i<n;i++){ e+=a[i]*a[i]; q+=m[i]*m[i]; } for(let s=5;s<13;s+=0.02){ let u=0; const k=Math.round(s*S.stem.sampleRate); for(let i=0;i<800&&k+i<n;i++) u+=Math.abs(a[k+i]); if(!isFinite(u)) jump++; } const h={}; S.hits.forEach(x=>h[x.d]=(h[x.d]||0)+1); return {part:+(e/q).toFixed(2), jump, h, said:JSON.parse(localStorage.drumSepStat).song, key:S.songKey.indexOf('scweb')===0, big:localStorage.sepBig}; });
  ok(r.part>0.1&&r.part<1.5&&!r.jump&&r.key&&JSON.parse(r.big).busy===0,'a drum track of two pieces',r); ok(r.h[0]>8&&r.h[1]>6&&r.h[2]>20,'with its strokes',r.h);
  const t0=Date.now(); await p.setInputFiles('#file','/tmp/ws-b.wav'); await p.waitForFunction(()=>Math.abs(S.duration-7)<0.1,undefined,{timeout:30000}); await done(p); ok(Date.now()-t0<6000,'opened again: at once',Date.now()-t0);
  // closed from outside while it was at work, twice
  const ver=await p.evaluate(()=>APP_VERSION); await p.context().close();
  p=await open({on:'yes',ver,busy:1}); ok(await p.evaluate(()=>JSON.parse(localStorage.sepBig).cut===1&&!!HTD&&webSep.copies()===1),'closed in the middle: one copy from now on'); await p.reload(); await p.waitForTimeout(600); ok(await p.evaluate(()=>JSON.parse(localStorage.sepBig).cut===1),'an ordinary reload does not count'); await p.context().close();
  p=await open({on:'yes',ver,busy:1,cut:1}); ok(await p.evaluate(()=>/closed/.test(webSep.why())&&!HTD),'after the second time: the quick one'); await p.context().close();
  p=await open({on:'yes',ver:'1.0',busy:0,cut:2}); ok(await p.evaluate(()=>!webSep.why()),'a new version tries again'); await p.context().close();
  ok(!errs.length,'no page errors',errs); await b.close(); process.exit(bad?1:0); })();
