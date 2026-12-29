// The drum separation when its workers keep failing in the middle of a song, as WebKit's engine does now and then on iOS 26
// ("access to a null reference"): a new worker goes on from the piece that failed, and the drum track is the same as without.
// Usage: from the repo root, with a server on 8766:  node test/sep-retry.js
const { chromium }=require('playwright'), fs=require('fs'), path=require('path');
(async()=>{
  const b=await chromium.launch(), src=fs.readFileSync(path.join(__dirname,'../separator-worker.js'),'utf8'); let bad=0;
  const run=async(every)=>{
    const c=await b.newContext({serviceWorkers:'block'}), p=await c.newPage(); let n=0;
    p.on('console', m=>{ if(/separation worker stopped/.test(m.text())) n++; });
    await p.addInitScript(()=>localStorage.setItem('introSeen','1'));
    if(every) await p.route('**/separator-worker.js', r=>r.fulfill({contentType:'text/javascript', body:src+`
      ;(function(){ const on=self.onmessage; let k=0; self.onmessage=function(e){ if(e.data && e.data.type==='chunk' && ++k===${every}){ self.postMessage({type:'error', message:'a made-up fault'}); return; } return on.call(self,e); }; })();`}));
    await p.goto('http://localhost:8766/index.html');
    await p.setInputFiles('#file', path.join(__dirname,'hard112.wav'));
    await p.waitForFunction(()=>!S.loading && document.getElementById('overlay').hidden, null, {timeout:240000});
    const r=await p.evaluate(()=>{ let s=0; if(S.stem){ const d=S.stem.getChannelData(0); for(let i=0;i<d.length;i++) s+=d[i]*d[i]; } return {sep:S.sepOk, hits:S.hits.length, energy:+s.toFixed(3), msg:document.getElementById('msg').textContent}; });
    await c.close(); return Object.assign(r,{stopped:n});
  };
  const ok=(x,t)=>{ console.log((x?'ok   ':'FAIL ')+t); if(!x) bad++; };
  const a=await run(0), two=await run(2), one=await run(1);
  ok(a.sep && !a.stopped, 'no faults: '+JSON.stringify(a));
  ok(two.sep && two.stopped>2 && Math.abs(two.hits-a.hits)<5 && Math.abs(two.energy-a.energy)<1e-3*a.energy, 'every worker fails at its second piece: the same drum track '+JSON.stringify(two));
  ok(!one.sep && one.hits>0, 'no piece ever comes out: the hits are found in the full song '+JSON.stringify(one));
  await b.close(); console.log(bad?'FAILED':'all passed'); process.exit(bad?1:0);
})();
