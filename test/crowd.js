// Applause in concert recordings: the demo drumming with generated applause before (and after) it must not
// get hits in the applause, and a drummer alone on hi-hat or ride (no bass, no chords, sometimes with noise
// under it) must keep every hit. Recordings in test/data/crowd (made with tools/bench/crowd.py and the app's
// own drum sounds).
const {chromium}=require('playwright'); const fs=require('fs'); const path=require('path');
const D=path.join(__dirname,'data','crowd');
(async()=>{ const b=await chromium.launch(); let ok=true; const errs=[];
  const run=async f=>{ const p=await (await b.newContext()).newPage(); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); });
    await p.goto('http://localhost:8766/index.html'); await p.setInputFiles('#file', path.join(D,f));
    await p.waitForFunction(()=>(__drum.hits.length>0||!__drum.loading) && document.getElementById('overlay').hidden, undefined, {timeout:600000});
    const r=await p.evaluate(()=>({hits:__drum.hits.map(h=>h.t), dropped:__drum.crowdDropped||0})); await p.close(); return r; };
  for(const f of ['hh16.mp3','hh16noise.mp3','hhbusy.mp3','ride8.mp3']){
    const r=await run(f); const good=r.dropped===0 && r.hits.length>5; ok=ok&&good;   // (the app's own Sonic Pi hats and ride are not what the model learned on: this checks the gate, not the drum names)
    console.log(good?'ok  ':'FAIL', f, 'hits', r.hits.length, 'dropped', r.dropped); }
  for(const f of ['live1','live2']){
    const m=JSON.parse(fs.readFileSync(path.join(D,f+'.json'))), r=await run(f+'.mp3');
    const inApplause=r.hits.filter(t=>t<m.musicStart-0.05 || (m.outro>0 && t>m.musicEnd+0.3)).length, inMusic=r.hits.length-inApplause;
    const good=inApplause<=3 && inMusic>200; ok=ok&&good;
    console.log(good?'ok  ':'FAIL', f, 'hits in applause', inApplause, '| in the music', inMusic, '| dropped', r.dropped); }
  console.log(errs.length?'errors: '+errs.join(' | '):'no page errors', ok?' all passed':' FAILED'); await b.close(); process.exit(ok&&!errs.length?0:1); })();
