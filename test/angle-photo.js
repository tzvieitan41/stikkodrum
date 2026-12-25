// The photo look of the angled view: shown for the acoustic kit, drawn for the others, and drawn when the photo is slow or missing.
const {chromium}=require('playwright'); let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch();
  const open=async(route,kit)=>{ const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,serviceWorkers:'block'}), p=await c.newPage(); p.errs=[]; p.on('pageerror',e=>p.errs.push(e.message));
    if(route) await p.route('**/kits/angle/*',route); await p.addInitScript(k=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('drumKit',k); localStorage.setItem('kitView','angle'); },kit||'acoustic');
    await p.goto('http://localhost:8766/index.html',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(900); return p; };
  const lum=p=>p.evaluate(()=>{ const c=document.getElementById('kit3'), s=K3.proj(K3.KIT.ft.c), d=c.width/c.getBoundingClientRect().width, q=c.getContext('2d').getImageData(s[0]*d,s[1]*d,1,1).data; return q[0]+q[1]+q[2]; });
  let p=await open(); ok(await p.evaluate(()=>K3.photo())==='shown' && await lum(p)>300, 'acoustic: the photo is on (floor tom head '+await lum(p)+')');
  // the kick pedal: the beater swings onto the head when the kick is tapped
  const ped=()=>p.evaluate(()=>{ const c=document.getElementById('kit3'), d=c.width/c.getBoundingClientRect().width, s=K3.proj([1.1,33,28]); return [].slice.call(c.getContext('2d').getImageData(Math.round(s[0]*d)-3,Math.round(s[1]*d)-3,7,7).data).join(); });
  const rest=await ped(); await p.waitForTimeout(100); const still=await ped(); await p.evaluate(()=>{ const r=document.getElementById('kit3').getBoundingClientRect(), s=K3.proj(K3.KIT.kick.c); document.getElementById('kit3').dispatchEvent(new PointerEvent('pointerdown',{clientX:r.left+s[0],clientY:r.top+s[1],pointerId:1,bubbles:true})); });
  await p.waitForTimeout(40); const hit=await ped(); ok(rest===still && hit!==rest,'the kick pedal rests, and moves on a tap');
  for(const k of ['jazz','eighties','e808','d909','lofi','rock']){ await p.evaluate(k=>setKit(k),k); await p.waitForTimeout(500);
    ok(await p.evaluate(()=>K3.photo()==='shown' && !K3.KIT.kick2 && K3.KIT.kick.c[0]===2.13), k+': its photo'); }
  // heavy rock: the second bass drum of the photo plays the left foot's strokes and is tapped by itself; the pedal stays
  const k2=await p.evaluate(()=>{ const r=document.getElementById('kit3').getBoundingClientRect(), h=K3.hitShapes().find(h=>h.id==='kick2').poly, x=(h[2][0]+h[9][0])/2, y=(h[2][1]+h[9][1])/2; return {got:K3.pick(r.left+x,r.top+y).id, x:r.left+x, y:r.top+y}; });
  await p.waitForTimeout(300); const px=()=>p.evaluate(([x,y])=>{ const c=document.getElementById('kit3'), r=c.getBoundingClientRect(), d=c.width/r.width, q=c.getContext('2d').getImageData((x-r.left)*d,(y-r.top)*d,1,1).data; return q[0]+q[2]; },[k2.x,k2.y]);
  const dark=await px(), r2=await ped(); await p.evaluate(([x,y])=>document.getElementById('kit3').dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,pointerId:1,bubbles:true})),[k2.x,k2.y]); await p.waitForTimeout(30);
  ok(k2.got==='kick' && await px()>dark+60 && await ped()===r2, 'heavy rock: a tap on the second bass drum lights it up, and the pedal of the first stays');
  await p.waitForTimeout(500); await p.evaluate(()=>setKit('acoustic')); await p.waitForTimeout(200); ok(await p.evaluate(()=>K3.photo()==='shown' && !K3.hitShapes().some(h=>h.id==='kick2')) && await lum(p)>300, 'back to acoustic: one bass drum'); ok(!p.errs.length,'no errors '+p.errs);
  // without its photo a kit is drawn, everything in the drawing's places
  p=await open(r=>/rock|jazz/.test(r.request().url())?r.abort():r.continue()); await p.evaluate(()=>setKit('rock')); await p.waitForTimeout(300); ok(await p.evaluate(()=>K3.photo()===null && !!K3.KIT.kick2 && K3.KIT.snare.r===30.5), 'heavy rock without its photo: drawn, two kicks');
  await p.evaluate(()=>setKit('jazz')); await p.waitForTimeout(300); ok(await p.evaluate(()=>K3.photo()===null && K3.KIT.kick.c[0]===4 && K3.HH_PEDAL.heel[0]===-79.2), 'jazz without its photo: drawn'); ok(!p.errs.length,'no errors '+p.errs);
  p=await open(r=>r.abort()); ok(await p.evaluate(()=>K3.photo())===null && await lum(p)>300, 'no photo: the drawn kit'); ok(!p.errs.length,'no errors '+p.errs);
  p=await open(async r=>{ await new Promise(f=>setTimeout(f,4000)); r.continue().catch(()=>{}); });
  ok(await p.evaluate(()=>K3.photo())==='loading','slow network: waiting'); await p.waitForTimeout(2600); ok(await p.evaluate(()=>K3.photo())===null && await lum(p)>300,'then the drawn kit'); await p.waitForTimeout(2500); ok(await p.evaluate(()=>K3.photo())==='shown' && await lum(p)>300,'and the photo when it arrives'); ok(!p.errs.length,'no errors '+p.errs);
  await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
