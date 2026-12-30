// The tempo on the kit (0.32.0): shown with a song, follows the speed, and on the full screen does not take taps from the drums. A tap on it: test/click.js
// Needs a server on the site root: python3 -m http.server 8766
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); const bad=[], errs=[];
  const check=(name,ok,info)=>{ console.log((ok?'ok   ':'FAIL ')+name+(info?'  '+info:'')); if(!ok) bad.push(name); };
  for(const [name,w,h,full] of [['se',375,667,false],['i16e',390,763,false],['land',667,375,false],['land-full',844,390,true],['ipad',1180,820,false],['ipad-tall',820,1180,false]]){
    const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:true}); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
    if(name==='se') check('no tag without a song', await p.$eval('#tempoTag',e=>e.hidden));
    await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:180000});
    await p.waitForTimeout(400);
    const text=()=>p.$eval('#tempoTag',e=>e.textContent.trim());
    const bpm=await p.evaluate(()=>__drum.bpm);
    check(name+': shows the tempo', await text()===Math.round(bpm)+' BPM', await text()+' (song '+bpm+')');
    if(full){ await p.click('#fullBtn'); await p.waitForTimeout(600); }
    const hits=await p.evaluate(()=>{ const r=e=>e.getBoundingClientRect(); const a=r(document.getElementById('tempoTag')), s=r(document.getElementById('stage'));
      const over=[...document.querySelectorAll('#stage button:not(#tempoTag), #drumName span')].filter(e=>e.offsetParent && !e.hidden).filter(e=>{ const c=r(e); return c.width && a.left<c.right && c.left<a.right && a.top<c.bottom && c.top<a.bottom; }).map(e=>e.id||'name');
      return {over, inside:a.left>=s.left && a.right<=s.right && a.top>=s.top, through:(document.elementFromPoint(a.left+a.width/2,a.top+a.height/2)||{}).id}; });
    check(name+': inside the kit, on no button'+(full?', taps go through':''), hits.inside && !hits.over.length && (hits.through==='tempoTag')===!full, JSON.stringify(hits));
    if(!full){ await p.evaluate(()=>setSpeed(0.75)); await p.waitForFunction(()=>document.getElementById('overlay').hidden, undefined, {timeout:60000});
      check(name+': follows the speed', await text()===Math.round(bpm*0.75)+' BPM75%', await text()); }
    await p.screenshot({path:'/tmp/tm-'+name+'.png'});
    await p.close();
  }
  check('no errors', !errs.length, errs.join(' | ')); await b.close(); process.exit(bad.length?1:0); })();
