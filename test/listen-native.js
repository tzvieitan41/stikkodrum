// "Listen to a song" inside the iPhone app, where the app's own recorder (native/ios/StikkoNative.swift: Listen)
// takes the place of the browser's microphone so the other app's music keeps playing. Here a stand-in recorder
// reports levels at 10x speed: 2 s of quiet, 50 s of music, then quiet. Listening must stop by itself after the
// song, ask the recorder to keep only the part with music (from..to), open what it hands back, show the app's own
// steps (not the browser warning), and keep listening while the app is in the background. Then "Play from YouTube"
// and a song shared from YouTube (Android "Share"): listening starts first, then YouTube opens (the very song when
// shared), and the recording is named after the song.
// Usage: node test/listen-native.js   (server on :8766, like the other tests)
const {chromium}=require('playwright'), fs=require('fs');
const SONG=fs.readFileSync('demo/demo.mp3').toString('base64');
const {execSync}=require('child_process');
if(!fs.existsSync('/tmp/demo48.wav')) execSync('ffmpeg -loglevel error -y -i demo/demo.mp3 -ac 1 -ar 48000 -c:a pcm_s16le /tmp/demo48.wav');
(async()=>{
  let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:375,height:667}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('songB64', ()=>SONG);
  await p.addInitScript(()=>{
    localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he');
    const L=window.__listen={calls:[], t:0, samples:0};
    const level=sec=> sec<2 ? -72 : (sec<52 ? -18+3*Math.sin(sec*7) : -70);
    // an Android recorder hands back a WAV, fetched through the app's file address; the iPhone's .m4a here comes
    // through Filesystem.readFile (the file address of the stand-in does not load)
    window.Capacitor={ isNativePlatform:()=>true, getPlatform:()=>'ios', isPluginAvailable:n=>n==='Listen', registerPlugin:()=>null,
      convertFileSrc:x=>x.endsWith('.wav') ? 'http://localhost:8766/__capfile/listen.wav' : x,
      Plugins:{
        Listen:{
          addListener:(n,cb)=>{ L.on=L.on||{}; L.on[n]=cb; return Promise.resolve({remove(){}}); },
          takeShared:()=>{ const d=L.pending||{}; L.pending=null; return Promise.resolve(d); },
          start:()=>{ L.calls.push(['start']); L.samples=0; return Promise.resolve({sampleRate:48000}); },
          status:()=>{ const db=[]; for(let i=0;i<30;i++){ db.push(level(L.samples/48000)); L.samples+=4096; } return Promise.resolve({samples:L.samples, sampleRate:48000, db, peak:0.4, stopped:false}); },
          stop:o=>{ L.calls.push(['stop',o]); return Promise.resolve(o.keep ? {path:L.wav ? 'file:///data/cache/listen-2.wav' : 'file:///tmp/listen-1.m4a'} : {}); }
        },
        Filesystem:{ readFile:async o=>{ L.calls.push(['read',o.path]); return {data:await window.songB64()}; }, deleteFile:o=>{ L.calls.push(['delete',o.path]); return Promise.resolve(); } }
      } };
  });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  await p.click('#listenBtn');
  const steps=await p.$$eval('#recSheet .recSteps li', l=>l.filter(x=>!x.hidden).map(x=>x.textContent));
  ok(steps.length===3 && /נגן מספוטיפיי/.test(steps[0]) && /לא באוזניות/.test(steps[1]) && await p.isHidden('#recWebNote'), 'the app\'s own steps: Spotify or YouTube, the speaker not headphones, come back (no browser warning)');
  ok((await p.textContent('#listenBtn b'))==='נגן מספוטיפיי או מיוטיוב', 'in the app the start screen says "Play from Spotify or YouTube"');
  await p.click('#recGo'); await p.waitForSelector('#recLive', {state:'visible'});
  ok((await p.textContent('#recGo'))==='סיום, הראה לי את התופים', 'listening through the app\'s recorder');
  // the app goes to the background (the user is in Spotify): listening goes on
  await p.evaluate(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(600);
  ok(await p.evaluate(()=>REC.on), 'leaving the app does not stop the app\'s recorder');
  await p.evaluate(()=>{ Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForSelector('#recSheet', {state:'hidden', timeout:30000});
  const calls=await p.evaluate(()=>__listen.calls), st=calls.find(c=>c[0]==='stop');
  ok(st && st[1].keep===true && Math.abs(st[1].from-1.5)<0.2 && Math.abs(st[1].to-53)<0.3, 'stops by itself after the song and keeps 1.5 s .. 53 s ('+JSON.stringify(st && st[1])+')');
  await p.waitForFunction(()=>window.__drum && __drum.loading===false && __drum.hits.length>0 && document.getElementById('overlay').hidden, null, {timeout:300000});
  const name=await p.textContent('#fname');
  ok(/^האזנה \d+\.\d+ \d\d:\d\d\.m4a/.test(name) && calls.some(c=>c[0]==='delete'), 'opens what the recorder kept, as "'+name+'", and lets go of its file');
  // cancel: the recorder throws the recording away
  await p.click('#listenBtn'); await p.click('#recGo'); await p.waitForSelector('#recLive', {state:'visible'}); await p.click('#recCancel');
  const last=(await p.evaluate(()=>__listen.calls)).slice(-1)[0];
  ok(last[0]==='stop' && last[1].keep===false && await p.isHidden('#recSheet'), 'cancel throws the recording away');
  // "Play from YouTube": listening first, then YouTube
  await p.route('http://localhost:8766/__capfile/listen.wav', r=>r.fulfill({status:200, contentType:'audio/wav', body:fs.readFileSync('/tmp/demo48.wav')}));
  await p.evaluate(()=>{ window.__opened=[]; window.openExternal=u=>__opened.push(u); __listen.wav=true; });
  await p.click('#listenBtn');
  ok(await p.isVisible('#recYoutube') && await p.isVisible('#recSpotify') && (await p.textContent('#recGo'))==='רק להקשיב (שיר ממכשיר אחר)', 'the sheet offers Spotify, YouTube, or just listening');
  await p.click('#recYoutube'); await p.waitForTimeout(600);
  let c2=await p.evaluate(()=>({calls:__listen.calls.slice(-1), opened:__opened}));
  ok(c2.calls[0][0]==='start' && c2.opened.length===1 && c2.opened[0]==='https://www.youtube.com/', 'listening starts, then YouTube opens ('+c2.opened+')');
  await p.click('#recCancel');
  // shared from YouTube: listening starts by itself and the same song opens again; the recording takes its name
  await p.evaluate(()=>{ __opened.length=0; __listen.pending={text:'https://youtu.be/abc123?si=x', subject:'Watch "Back in Black" on YouTube'}; __listen.on.shared({}); });
  await p.waitForSelector('#recLive', {state:'visible'}); await p.waitForTimeout(400);
  const sh=await p.evaluate(()=>({opened:__opened, hint:document.getElementById('recHint').textContent}));
  ok(sh.opened[0]==='https://youtu.be/abc123?si=x' && /Back in Black/.test(sh.hint), 'a shared song starts listening, opens again, and is named ('+sh.hint+')');
  await p.waitForSelector('#recSheet', {state:'hidden', timeout:30000});
  await p.waitForFunction(()=>window.__drum && __drum.loading===false && /Back in Black/.test(document.getElementById('fname').textContent) && document.getElementById('overlay').hidden && __drum.hits.length>0, null, {timeout:300000});
  ok(true, 'the WAV comes straight from the app\'s file address and opens as "'+(await p.textContent('#fname'))+'"');
  ok(!errs.length, 'no page errors '+errs.join(' | '));
  await b.close(); console.log(fails ? fails+' FAILED' : 'all passed'); process.exit(fails?1:0);
})();
