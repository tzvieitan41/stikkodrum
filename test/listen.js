// "Listen to a song": the phone hears a song playing from another device (Spotify, YouTube...) through the microphone.
// A fake microphone plays the demo song as a phone would hear it from a speaker across a room (no deep bass, no top,
// room echo, background noise), after 3 s of room noise and followed by 9 s more. Listening must start, stop by itself
// once the song is over, open the recording (quiet cut off) and draw the drums; what it draws is scored against the
// demo drummer's own notes and against the same song opened as a file.
// Usage: node test/listen.js   (server on :8766, like the other tests)
const {chromium}=require('playwright'), fs=require('fs'), {execSync}=require('child_process');
const ROOM='/tmp/listen-room.wav', CLEAN='/tmp/listen-clean.wav';
if(!fs.existsSync(ROOM)) execSync(`ffmpeg -loglevel error -y -i demo/demo.mp3 -filter_complex "[0]highpass=f=110,lowpass=f=10000,aecho=0.8:0.6:23|41:0.22|0.12,volume=0.6,adelay=3000:all=1,apad=pad_dur=9[s];anoisesrc=d=70:c=pink:r=48000:a=0.004[n];[s][n]amix=inputs=2:duration=first:normalize=0" -ac 1 -ar 48000 -c:a pcm_s16le ${ROOM}`);
if(!fs.existsSync(CLEAN)) execSync(`ffmpeg -loglevel error -y -i demo/demo.mp3 -ar 44100 ${CLEAN}`);
const notes=JSON.parse(fs.readFileSync('demo/demo.json','utf8')).hits.map(h=>({t:h[0], d:h[1]}));
const fam=d=>d<=1?d:(d<=3?2:(d<=6?4:7));
// F1 per family after the best time shift (the recording starts wherever listening started)
function score(hits){
  const match=(off,tol)=>{ let tp=0; const used=new Set();
    for(const h of hits){ let bi=-1, bd=tol; notes.forEach((n,i)=>{ const d=Math.abs(h.t-off-n.t); if(!used.has(i) && fam(n.d)===fam(h.d) && d<bd){ bd=d; bi=i; } });
      if(bi>=0){ used.add(bi); tp++; } }
    return tp; };
  let best=[0,-1]; for(let o=-5;o<=5;o+=0.01){ const m=match(o,0.03); if(m>best[1]) best=[o,m]; }
  let fine=best; for(let o=best[0]-0.01;o<=best[0]+0.01;o+=0.001){ const m=match(o,0.03); if(m>fine[1]) fine=[o,m]; }
  const off=fine[0], out={off:+off.toFixed(3)};
  for(const f of [0,1,2,4,7]){ const H=hits.filter(h=>fam(h.d)===f), N=notes.filter(n=>fam(n.d)===f); let tp=0; const used=new Set();
    for(const h of H){ let bi=-1, bd=0.05; N.forEach((n,i)=>{ const d=Math.abs(h.t-off-n.t); if(!used.has(i) && d<bd){ bd=d; bi=i; } }); if(bi>=0){ used.add(bi); tp++; } }
    out[['kick','snare','hh',,'toms',,,'cymbals'][f]]=Math.round(200*tp/Math.max(1,H.length+N.length)); }
  return out;
}
(async()=>{
  let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const done=p=>p.waitForFunction(()=>window.__drum && __drum.loading===false && __drum.hits.length>0 && document.getElementById('overlay').hidden, null, {timeout:600000});
  // the song opened as a file: what listening is measured against
  let b=await chromium.launch(); let p=await b.newPage({viewport:{width:390,height:844}});
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
  await p.goto('http://localhost:8766/index.html'); await p.setInputFiles('#file', CLEAN); await done(p);
  const clean=score(await p.evaluate(()=>__drum.hits.map(h=>({t:h.t,d:h.d}))));
  console.log('as a file:     ', JSON.stringify(clean)); await b.close();

  b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+ROOM+'%noloop']});
  p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  ok(await p.isVisible('#listenBtn'), 'the start screen offers listening to a song');
  // an iPhone browser: the warning that music on the same phone will stop (WebKit pauses it for the microphone)
  { const ctx=await b.newContext({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport:{width:375,height:667}});
    const q=await ctx.newPage(); await q.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
    await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(400); await q.click('#listenBtn');
    ok(await q.isVisible('#recWebNote'), 'on an iPhone browser it says to play the song from another device'); await ctx.close(); }
  await p.click('#listenBtn'); ok(await p.isHidden('#recWebNote'), 'elsewhere no such warning'); await p.click('#recCancel');
  // cancel while listening: the microphone is let go
  await p.click('#listenBtn'); ok(await p.isVisible('#recSheet'), 'the listening sheet opens, with what to do');
  await p.click('#recGo'); await p.waitForSelector('#recLive', {state:'visible'});
  await p.waitForTimeout(1200); await p.click('#recCancel');
  ok(await p.evaluate(()=>!REC.on && document.getElementById('recSheet').hidden && !__drum.loading), 'cancel stops listening and opens nothing');
  await b.close();

  // the whole song, from the start
  b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+ROOM+'%noloop']});
  p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  await p.click('#listenBtn'); await p.click('#recGo'); await p.waitForSelector('#recLive', {state:'visible'});
  ok((await p.textContent('#recGo'))==='סיום, הראה לי את התופים', 'while listening the button finishes');
  await p.waitForTimeout(3000);
  const t1=await p.textContent('#recTime'), lv=await p.evaluate(()=>parseFloat(document.querySelector('#recLvl b').style.width)||0);
  ok(t1!=='0:00' && lv>0, 'the clock runs and the level moves ('+t1+', '+lv+'%)');
  const t0=Date.now();
  await p.waitForSelector('#recSheet', {state:'hidden', timeout:120000});
  const stopAfter=(Date.now()-t0)/1000+3;
  ok(stopAfter>50 && stopAfter<66, 'listening stops by itself once the song is over (after '+stopAfter.toFixed(0)+' s; the song is 51 s)');
  await done(p);
  const r=await p.evaluate(()=>({dur:__drum.duration, name:document.getElementById('fname').textContent, hits:__drum.hits.map(h=>({t:h.t,d:h.d}))}));
  ok(r.dur>48 && r.dur<53.5, 'the recording keeps the song and cuts the quiet around it ('+r.dur.toFixed(1)+' s; 3 s of noise before, 9 after)');
  ok(/^האזנה \d+\.\d+ \d\d:\d\d/.test(r.name), 'it opens as a song named for when it was heard ('+r.name+')');
  const heard=score(r.hits); console.log('heard by mic:  ', JSON.stringify(heard));
  ok(heard.kick>=0.8*clean.kick && heard.snare>=0.8*clean.snare, 'kick and snare from the room nearly as good as from the file');
  // a speaker across a room smears the hi-hat's short ring with echo: expect it to suffer most
  ok(heard.hh>=0.4*clean.hh, 'hi-hat from the room at least 40% as good as from the file (it varies with where listening starts: 30-33 of 65-67)');
  ok(!errs.length, 'no page errors '+errs.join(' | '));
  await b.close();
  console.log(fails ? fails+' FAILED' : 'all passed'); process.exit(fails?1:0);
})();
