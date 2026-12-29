// "From here on, time is on the": one tap writes a whole passage on the ride (or the hi-hat), from this moment to the next
// such mark. Single corrections stay, a second tap takes it back, and it is there when the song is opened again.
// Needs http.server on 8766 in the repo root; run from test/. SHOTS=dir also takes pictures.
const {chromium}=require('playwright'), path=require('path');
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let fails=0;
  const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const ctx=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2}), p=await ctx.newPage(), errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); if(!localStorage.getItem('lang')) localStorage.setItem('lang','he'); });
  const load=async()=>{
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
    await p.setInputFiles('#file',path.join(__dirname,'hard112.wav'));
    await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:300000}); };
  const count=()=>p.evaluate(()=>{
    const c=(a,z,f)=>S.hits.filter(h=>h.t>=a&&h.t<z&&f(h.d)).length, hat=d=>d===2||d===3, ride=d=>d===7;
    return {hat0:c(0,4.9,hat),ride0:c(0,4.9,ride),hat1:c(5.3,9.7,hat),ride1:c(5.3,9.7,ride),hat2:c(10.3,99,hat),ride2:c(10.3,99,ride),all:S.hits.map(h=>h.t.toFixed(3)+':'+h.d).join()}; });
  const at=async(t,btn)=>{ await p.evaluate(t=>{ __drum.offset=t; },t); await p.click('#editBtn'); await p.waitForTimeout(150); if(btn) await p.click(btn); await p.waitForTimeout(150); };
  const done=()=>p.click('#edDone');

  await load(); const a=await count(); ok(a.hat1>5 && a.hat2>5, 'the song has hi-hats: '+[a.hat0,a.hat1,a.hat2]);
  // one moment corrected by hand inside the passage: a snare alone
  await at(7);
  const tm=await p.evaluate(()=>{ const g=S.hits.find(h=>h.t>7&&(h.d===2||h.d===3)); ED.sel={t:g.t,ds:[]}; ED.center=g.t; renderEdit(); return g.t; });
  const was=await p.evaluate(t=>groupAt(t).map(h=>norm(h.d)),tm);
  for(const d of [1].concat(was)) await p.click('#drumGrid button[data-d="'+d+'"]');
  await done(); const f=await count();
  await at(5,'#handRide'); if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'/hand.png'}); await done(); const r=await count();
  ok(r.hat1===0 && r.hat2===0 && r.ride1>=f.hat1-1, 'from 5 seconds on the time is on the ride: '+JSON.stringify([r.hat1,r.ride1,r.hat2,r.ride2]));
  ok(r.hat0===f.hat0 && r.ride0===f.ride0, 'nothing changed before it');
  ok(await p.evaluate(t=>groupAt(t).map(h=>h.d).join()==='1',tm), 'the moment corrected by hand stayed');
  await at(10,'#handHat'); await done(); const h=await count();
  ok(h.ride1===r.ride1 && h.hat1===0 && h.hat2>=f.hat2 && h.ride2===0, 'back on the hi-hat from 10 seconds: '+JSON.stringify([h.hat1,h.ride1,h.hat2,h.ride2]));
  await load(); const again=await count(); ok(again.all===h.all, 'the same after the song is opened again');
  await at(10); ok(await p.getAttribute('#handHat','aria-pressed')==='true','the button shows where the time is kept');
  await p.click('#handHat'); await done(); await at(6,'#handRide'); await done(); const back=await count();
  ok(back.all===f.all, 'a second tap on each takes everything back');
  ok(await p.evaluate(()=>JSON.parse(localStorage.getItem(handKey())||'[]').length===0), 'and nothing is left behind');
  await p.setViewportSize({width:320,height:568});
  for(const l of ['he','en','es','pt']){
    await p.evaluate(l=>localStorage.setItem('lang',l),l); await p.reload(); await p.waitForTimeout(300);
    const w=await p.evaluate(()=>{ document.getElementById('editSheet').hidden=false; const r=document.querySelector('.handRow'); return [r.scrollWidth<=r.clientWidth+1, r.textContent.trim(), Math.round(r.getBoundingClientRect().height)]; });
    ok(w[0] && w[2]<64, l+': fits a narrow phone: '+w[1]+' '+w[2]); }
  ok(!errs.length,'no errors '+errs.join(' | ')); await b.close(); console.log(fails?fails+' FAILED':'all ok'); process.exit(fails?1:0);
})();
