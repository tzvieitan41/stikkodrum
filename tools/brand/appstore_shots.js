// App Store screenshots (iPhone 6.9" display, 1320x2868), from the real app (local server on :8766),
// in Hebrew and English. usage: node tools/brand/appstore_shots.js OUTDIR
// Raw app screens are taken at 430x932 CSS px (a 6.9" iPhone) x2; then each is framed with a caption.
const {chromium}=require('playwright'); const fs=require('fs');
const OUT=process.argv[2]||'tools/brand/out'; fs.mkdirSync(OUT,{recursive:true});
const W=1320, H=2868;
const CAP={
  he:[['רואים כל מכה של התופים','בכל שיר שתבחר מהטלפון'],['האטה ולופ לתרגול','בלי לשנות את גובה הצליל'],['שתי זוויות צפייה','בזווית, או מלמעלה כמו תמונה'],
      ['מתופפים על כל המסך','מערכת גדולה שעונה מיד'],['סנר עם כל הצלילים','רימשוט, קרוס סטיק, באז ורול'],['פשוט להתחיל','שיר לדוגמה בלחיצה אחת. הכול נשאר בטלפון']],
  en:[['See every drum hit','in any song on your phone'],['Slow down & loop','without changing the pitch'],['Two camera angles','angled, or straight from above'],
      ['Drum on the full screen','a big kit that answers at once'],['A snare with every sound','rimshot, cross-stick, buzz and roll'],['Easy to start','a demo song in one tap, all on your phone']]};
(async()=>{
  const b=await chromium.launch();
  for(const lang of ['he','en']){
    const p=await b.newPage({viewport:{width:430,height:932},deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await p.addInitScript(l=>{ localStorage.setItem('lang',l); localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','angle'); }, lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
    await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,{timeout:120000});
    const at=async t=>{ await p.evaluate(t=>{ __drum.offset=t+__drum.syncMs/1000; resetPointers(); setMsg(''); }, t); await p.waitForTimeout(250); };
    const shot=async n=>p.screenshot({path:`${OUT}/ios-raw-${lang}-${n}.png`});
    // 1: the angled kit mid-groove, right after a snare hit
    const tSn=await p.evaluate(()=>__drum.hits.filter(h=>h.d===1&&h.t>12)[0].t); await at(tSn+0.03); await shot(1);
    // 2: practice: 75% and a loop
    await p.evaluate(()=>{ __drum.rate=0.75; document.getElementById('speedVal').textContent='75%'; document.getElementById('speedBtn').classList.add('on'); __drum.loop={a:10.05,b:19.65}; paintLoop(); });
    const tK=await p.evaluate(()=>__drum.hits.filter(h=>h.d===0&&h.t>14)[0].t); await at(tK+0.02); await shot(2);
    await p.evaluate(()=>{ __drum.rate=1; document.getElementById('speedVal').textContent='100%'; document.getElementById('speedBtn').classList.remove('on'); __drum.loop=null; paintLoop(); });
    // 3: the top view
    await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(200);
    const tC=await p.evaluate(()=>{ const h=__drum.hits.filter(h=>(h.d===8||h.d===7)&&h.t>20); return (h[0]||__drum.hits[200]).t; }); await at(tC+0.02); await shot(3);
    await p.evaluate(()=>K3.setView(true, true)); await p.waitForTimeout(200);
    // 4: full screen drumming, with the phone turned sideways (taken on a landscape page below)
    // 5: the big snare
    await p.evaluate(()=>openBigSnare()); await p.waitForTimeout(400); await shot(5);
    await p.evaluate(()=>closeBigSnare());
    // 6: the welcome screen
    await p.evaluate(()=>showIntro()); await p.waitForTimeout(300); await shot(6);
    await p.close();
    { const q=await b.newPage({viewport:{width:932,height:430},deviceScaleFactor:2,isMobile:true,hasTouch:true});
      await q.addInitScript(l=>{ localStorage.setItem('lang',l); localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','angle'); }, lang);
      await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(500);
      await q.click('#demoBtn'); await q.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,{timeout:120000});
      await q.evaluate(()=>setDrumMode(true)); await q.waitForTimeout(500);
      const tT=await q.evaluate(()=>{ const h=__drum.hits.filter(h=>h.d>=4&&h.d<=6&&h.t>8); return (h[0]||__drum.hits[150]).t; });
      await q.evaluate(t=>{ __drum.offset=t+__drum.syncMs/1000; resetPointers(); setMsg(''); }, tT+0.03); await q.waitForTimeout(300);
      await q.screenshot({path:`${OUT}/ios-raw-${lang}-4.png`}); await q.close(); }
    // frame each with its caption
    const f=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
    for(let i=1;i<=6;i++){
      const img='data:image/png;base64,'+fs.readFileSync(`${OUT}/ios-raw-${lang}-${i}.png`).toString('base64'); const [t1,t2]=CAP[lang][i-1];
      await f.setContent(`<html dir="${lang==='he'?'rtl':'ltr'}"><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;
        background:radial-gradient(120% 70% at 50% 0%,#2b2414 0%,#14161c 45%,#0a0b0e 100%);color:#fff;display:flex;flex-direction:column;align-items:center">
        <div style="margin-top:130px;font-size:96px;font-weight:800;letter-spacing:-0.5px;text-align:center;line-height:1.1">${t1}</div>
        <div style="margin-top:28px;font-size:50px;color:#f5c15a;font-weight:600;text-align:center">${t2}</div>
        <div style="margin-top:90px;width:1040px;height:2254px;border-radius:84px;padding:22px;box-sizing:border-box;background:linear-gradient(160deg,#3a3f49,#121418);box-shadow:0 50px 110px rgba(0,0,0,.6),inset 0 0 0 3px rgba(255,255,255,.08)">
          ${i===4 ? `<div style="position:relative;width:100%;height:100%;overflow:hidden;border-radius:64px"><img src="${img}" style="position:absolute;left:50%;top:50%;width:2210px;height:996px;
            transform:translate(-50%,-50%) rotate(90deg);display:block;object-fit:cover"></div>` : `<img src="${img}" style="width:100%;height:100%;border-radius:64px;display:block;object-fit:cover;object-position:top">`}</div></body></html>`);
      await f.waitForTimeout(150); await f.screenshot({path:`${OUT}/appstore-${lang}-${i}.png`});
    }
    await f.close();
  }
  await b.close(); console.log('done');
})();
