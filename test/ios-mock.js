// The iPhone app's own paths, in a desktop browser with a stand-in for Capacitor: the "open from" chooser, the
// Music library flow (picked -> copying -> the song opens), protected and denied songs, "Files and Photos"
// opening the normal chooser, and "Open in StikkoDrum".
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{ const b=await chromium.launch(); let ok=true; const errs=[];
  const b64=fs.readFileSync('demo/demo.mp3').toString('base64');
  const p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('__demoB64', ()=>b64);
  await p.addInitScript(()=>{
    localStorage.setItem('introSeen','1'); if(!localStorage.getItem('lang')) localStorage.setItem('lang','he');
    const listeners={}; window.__calls=[]; window.__next='ok';
    window.Capacitor={ isNativePlatform:()=>true, getPlatform:()=>'ios', isPluginAvailable:n=>n==='MusicPicker', convertFileSrc:u=>u,
      Plugins:{
        App:{ addListener:(ev,f)=>{ (listeners[ev]=listeners[ev]||[]).push(f); return Promise.resolve({remove(){}}); }, getLaunchUrl:()=>Promise.resolve({}) },
        Haptics:{ impact:()=>Promise.resolve() },
        Filesystem:{ readFile:async o=>{ __calls.push('read '+o.path); return {data:await __demoB64()}; }, deleteFile:async o=>{ __calls.push('delete '+o.path); } },
        MusicPicker:{ addListener:(ev,f)=>{ (listeners['mp:'+ev]=listeners['mp:'+ev]||[]).push(f); return Promise.resolve({remove(){}}); },
          pick:o=>{ __calls.push('pick '+o.prompt); const n=window.__next;
            if(n!=='ok') return Promise.reject(Object.assign(new Error(n), {code:n}));
            (listeners['mp:picked']||[]).forEach(f=>f({title:'Test Song'}));
            return new Promise(r=>setTimeout(()=>r({path:'file:///tmp/music/Test Song.m4a', title:'Test Song', artist:'The Band', duration:50}), 300)); } } } };
    window.__fireOpen=url=>(listeners.appUrlOpen||[]).forEach(f=>f({url}));
  });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  const check=(name, good, info)=>{ ok=ok&&good; console.log(name, good?'ok':'FAIL', info||''); };
  // the chooser opens instead of the file dialog
  let chooser=false; p.on('filechooser', ()=>{ chooser=true; });
  await p.click('label.file'); await p.waitForTimeout(300);
  check('chooser shown', await p.isVisible('#srcSheet') && !chooser);
  await p.screenshot({path:'test/ios-chooser-he.png'});
  // Music library -> the song opens
  await p.click('#srcMusic');
  await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000});
  const r1=await p.evaluate(()=>({name:__drum.songName, calls:__calls, sheet:document.getElementById('srcSheet').hidden}));
  check('music library song', /Test Song/.test(r1.name) && r1.calls.some(c=>c.startsWith('delete')) && r1.sheet, JSON.stringify(r1));
  // protected and denied songs: a clear message
  for(const code of ['PROTECTED','DENIED']){
    await p.evaluate(c=>{ window.__next=c; }, code); await p.click('label.file'); await p.click('#srcMusic'); await p.waitForTimeout(300);
    const m=await p.evaluate(()=>document.getElementById('msg').textContent); check('message '+code, m.length>20, m);
  }
  await p.evaluate(()=>{ window.__next='CANCELLED'; }); await p.click('label.file'); await p.click('#srcMusic'); await p.waitForTimeout(300);
  check('cancel: no new message, overlay hidden', await p.evaluate(()=>document.getElementById('overlay').hidden));
  // Files and Photos -> the normal file chooser
  await p.click('label.file'); const [fc]=await Promise.all([p.waitForEvent('filechooser',{timeout:3000}).catch(()=>null), p.click('#srcFiles')]);
  check('files chooser', !!fc);
  // "Open in StikkoDrum"
  await p.evaluate(()=>__fireOpen('file:///var/mobile/Documents/Inbox/Shared%20Beat.mp3'));
  await p.waitForFunction(()=>__drum.songName && /Shared Beat/.test(__drum.songName) && document.getElementById('overlay').hidden, undefined, {timeout:120000}).catch(()=>{});
  const r2=await p.evaluate(()=>({name:__drum.songName, del:__calls.filter(c=>c.includes('Inbox'))}));
  check('open in', /Shared Beat/.test(r2.name) && r2.del.length===2, JSON.stringify(r2));
  // English labels
  await p.evaluate(()=>{ localStorage.setItem('lang','en'); }); await p.reload(); await p.waitForTimeout(400);
  await p.click('label.file'); await p.waitForTimeout(200);
  const en=await p.evaluate(()=>document.getElementById('srcSheet').innerText.replace(/\s+/g,' '));
  check('english', /Music library/.test(en) && /Files and Photos/.test(en), en);
  console.log(errs.length?'errors: '+errs.join(' | '):'no page errors', ok?' all passed':' FAILED'); await b.close(); process.exit(ok&&!errs.length?0:1); })();
