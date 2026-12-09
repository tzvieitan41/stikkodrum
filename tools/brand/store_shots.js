// Google Play screenshots and feature graphic, from the real app (local server on :8766), in Hebrew and English.
// usage: node tools/brand/store_shots.js OUTDIR
// Raw app screens are taken at 432x768 CSS px, x2.5 = 1080x1920; then each is framed with a caption.
const {chromium}=require('playwright'); const fs=require('fs'); const path=require('path');
const OUT=process.argv[2]||'tools/brand/out'; fs.mkdirSync(OUT,{recursive:true});
const CAP={
  he:[['רואים כל מכה של התופים','בכל שיר שתבחר מהטלפון'],['האטה ולופ לתרגול','בלי לשנות את גובה הצליל'],['שתי זוויות צפייה','בזווית, או מלמעלה כמו תמונה'],['סנר עם כל הצלילים','רימשוט, קרוס סטיק, באז ורול'],['פשוט להתחיל','שיר לדוגמה בלחיצה אחת. הכול נשאר בטלפון']],
  en:[['See every drum hit','in any song on your phone'],['Slow down & loop','without changing the pitch'],['Two camera angles','angled, or straight from above'],['A snare with every sound','rimshot, cross-stick, buzz and roll'],['Easy to start','a demo song in one tap, all on your phone']]};
const FEAT={he:['StikkoDrum','רואים את התופים של כל שיר'], en:['StikkoDrum','See the drums of any song']};
(async()=>{
  const b=await chromium.launch();
  for(const lang of ['he','en']){
    const p=await b.newPage({viewport:{width:432,height:768},deviceScaleFactor:2.5});
    await p.addInitScript(l=>{ localStorage.setItem('lang',l); localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','angle'); }, lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
    await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,{timeout:120000});
    const at=async t=>{ await p.evaluate(t=>{ __drum.offset=t+__drum.syncMs/1000; resetPointers(); setMsg(''); }, t); await p.waitForTimeout(250); };
    // 1: the angled kit mid-groove, right after a snare hit
    const tSn=await p.evaluate(()=>{ const h=__drum.hits.filter(h=>h.d===1&&h.t>12); return h[0].t; });
    await at(tSn+0.03); await p.screenshot({path:`${OUT}/raw-${lang}-1.png`});
    // the kit alone (no buttons over it), for the feature graphic
    await p.addStyleTag({content:'#drumName,#viewBtn,#bigSnareBtn,#setBtn2{visibility:hidden!important}'}); await p.waitForTimeout(100);
    await (await p.$('#kit3')).screenshot({path:`${OUT}/kit-${lang}.png`});
    await p.addStyleTag({content:'#drumName,#viewBtn,#bigSnareBtn,#setBtn2{visibility:visible!important}'});
    // 2: practice: 75% and a loop
    await p.evaluate(()=>{ __drum.rate=0.75; document.getElementById('speedVal').textContent='75%'; document.getElementById('speedBtn').classList.add('on'); __drum.loop={a:10.05,b:19.65}; paintLoop(); });
    const tK=await p.evaluate(()=>__drum.hits.filter(h=>h.d===0&&h.t>14)[0].t); await at(tK+0.02); await p.screenshot({path:`${OUT}/raw-${lang}-2.png`});
    await p.evaluate(()=>{ __drum.rate=1; document.getElementById('speedVal').textContent='100%'; document.getElementById('speedBtn').classList.remove('on'); __drum.loop=null; paintLoop(); });
    // 3: the top view
    await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(200);
    const tC=await p.evaluate(()=>{ const h=__drum.hits.filter(h=>(h.d===8||h.d===7)&&h.t>20); return (h[0]||__drum.hits[200]).t; }); await at(tC+0.02);
    await p.screenshot({path:`${OUT}/raw-${lang}-3.png`});
    await p.evaluate(()=>K3.setView(true, true)); await p.waitForTimeout(200);
    // 4: the big snare
    await p.evaluate(()=>openBigSnare()); await p.waitForTimeout(400); await p.screenshot({path:`${OUT}/raw-${lang}-4.png`});
    await p.evaluate(()=>closeBigSnare());
    // 5: the welcome screen
    await p.evaluate(()=>{ showIntro(); }); await p.waitForTimeout(300); await p.screenshot({path:`${OUT}/raw-${lang}-5.png`});
    await p.close();
    // frame each with its caption: 1080x1920
    const f=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
    for(let i=1;i<=5;i++){
      const img='data:image/png;base64,'+fs.readFileSync(`${OUT}/raw-${lang}-${i}.png`).toString('base64'); const [t1,t2]=CAP[lang][i-1];
      await f.setContent(`<html dir="${lang==='he'?'rtl':'ltr'}"><body style="margin:0;width:1080px;height:1920px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;
        background:radial-gradient(120% 70% at 50% 0%,#2b2414 0%,#14161c 45%,#0a0b0e 100%);color:#fff;display:flex;flex-direction:column;align-items:center">
        <div style="margin-top:96px;font-size:76px;font-weight:800;letter-spacing:-0.5px;text-align:center;line-height:1.1">${t1}</div>
        <div style="margin-top:22px;font-size:40px;color:#f5c15a;font-weight:600;text-align:center">${t2}</div>
        <div style="margin-top:70px;width:780px;height:1387px;border-radius:64px;padding:18px;background:linear-gradient(160deg,#3a3f49,#121418);box-shadow:0 40px 90px rgba(0,0,0,.6),inset 0 0 0 2px rgba(255,255,255,.08)">
          <img src="${img}" style="width:100%;height:100%;border-radius:48px;display:block;object-fit:cover;object-position:top"></div></body></html>`);
      await f.waitForTimeout(150); await f.screenshot({path:`${OUT}/play-${lang}-${i}.png`});
    }
    // feature graphic 1024x500: the kit on one side, the name and line on the other
    const kit='data:image/png;base64,'+fs.readFileSync(`${OUT}/kit-${lang}.png`).toString('base64');
    const icon='data:image/png;base64,'+fs.readFileSync('icon-512.png').toString('base64');
    await f.setViewportSize({width:1024,height:500});
    await f.setContent(`<html dir="${lang==='he'?'rtl':'ltr'}"><body style="margin:0;width:1024px;height:500px;overflow:hidden;position:relative;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;background:radial-gradient(60% 90% at ${lang==='he'?'82%':'18%'} 50%,#2b2414 0%,#0d0e12 70%) ,#0c0d11;color:#fff">
      <div style="position:absolute;top:0;bottom:0;${lang==='he'?'left':'right'}:0;width:620px;background:url(${kit}) no-repeat center 62%;background-size:660px auto;
        -webkit-mask-image:linear-gradient(${lang==='he'?'to right':'to left'},#000 62%,transparent 100%),linear-gradient(to bottom,transparent 0,#000 22%,#000 88%,transparent 100%);
        -webkit-mask-composite:source-in;mask-composite:intersect"></div>
      <div style="position:absolute;top:0;bottom:0;${lang==='he'?'right':'left'}:56px;width:400px;display:flex;flex-direction:column;justify-content:center;gap:16px">
        <img src="${icon}" style="width:96px;height:96px;border-radius:24px;box-shadow:0 10px 30px rgba(0,0,0,.6)">
        <div style="font-size:64px;font-weight:800;letter-spacing:-0.5px;direction:ltr;text-align:${lang==='he'?'right':'left'}">${FEAT[lang][0]}</div>
        <div style="font-size:30px;color:#f5c15a;font-weight:600">${FEAT[lang][1]}</div></div></body></html>`);
    await f.waitForTimeout(150); await f.screenshot({path:`${OUT}/feature-${lang}.png`});
    await f.close();
  }
  await b.close(); console.log('done');
})();
