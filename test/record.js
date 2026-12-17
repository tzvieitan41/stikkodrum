// "Record a song with the mic" (0.23.0): record first, then process, then play. The fake microphone plays a WAV
// (MIC_WAV, e.g. the demo song: ffmpeg -i demo/demo.mp3 -t 20 -ac 1 mic.wav). Checks: the kit stays still while
// recording (no hits, controls off), the panel shows time and level, cancel throws the recording away, a short
// recording is refused, and a finished one is processed like a file and ends with "Ready, press play".
const {chromium}=require('playwright');
const MIC=process.env.MIC_WAV||'test/data/mic.wav', LANG=process.env.LANG_UI||'he';
(async()=>{
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+MIC]});
  let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const ctx=await b.newContext({viewport:{width:390,height:844}, permissions:['microphone']});
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(l=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang',l); }, LANG);
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
  const vis=s=>p.$eval(s,e=>!!(e.offsetWidth||e.offsetHeight));
  const msg=()=>p.textContent('#msg');
  ok(await vis('#recBtn'), 'record button on the main screen');
  // cancel: nothing is kept
  await p.click('#recBtn'); await p.waitForSelector('#recPanel:not([hidden])');
  await p.waitForTimeout(1200);
  ok(await p.evaluate(()=>__drum.hits.length===0 && document.getElementById('playBtn').disabled), 'recording: kit still, no hits, play is off');
  await p.click('#recCancel'); ok(!(await vis('#recPanel')) && (await p.evaluate(()=>__drum.hits.length))===0, 'cancel: panel closes, nothing opened');
  // too short
  await p.click('#recBtn'); await p.waitForTimeout(1500); await p.click('#recStop');
  ok((await msg())===(LANG==='he'?'ההקלטה קצרה מדי. הקלט לפחות 5 שניות.':'Too short. Record at least 5 seconds.'), 'a 1.5 s recording is refused');
  // a real one
  await p.click('#recBtn'); await p.waitForTimeout(2500);
  const st=await p.evaluate(()=>({time:document.getElementById('recTime').textContent, level:document.querySelector('#recLevel i').style.width}));
  ok(st.time!=='0:00' && parseInt(st.level)>0, 'panel shows time and level '+JSON.stringify(st));
  await p.waitForTimeout(6500);
  ok(await p.evaluate(()=>__drum.hits.length===0), 'still no hits after 9 s of recording');
  await p.click('#recStop');
  ok(await vis('#overlay'), 'processing overlay right after stopping');
  await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,{timeout:300000});
  const m=await msg(); ok(/מוכן|Ready/.test(m), 'ready message: '+m);
  ok(!(await p.$eval('#playBtn',e=>e.disabled)), 'play is on');
  const n=await p.evaluate(()=>({hits:__drum.hits.length, dur:__drum.duration}));
  ok(n.hits>10 && n.dur>8 && n.dur<11, 'recording opened like a song '+JSON.stringify(n));
  ok(/הקלטה|Recording/.test(await p.textContent('#fname')), 'named as a recording');
  ok(errs.length===0, 'no page errors '+errs.join('|'));
  await b.close(); console.log(fails? fails+' FAILED':'all passed'); process.exit(fails?1:0); })();
