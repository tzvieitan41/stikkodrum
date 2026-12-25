// The demo song's hits fall on its sound, also in a browser that keeps the MP3 encoder's silence at the start (Safari);
// and the kick pedal reaches the head at the stroke, not before it.
const {chromium}=require('playwright'); let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(); const errs=[];
  for(const pad of [0,1105,2257]){ const p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(pad=>{ localStorage.setItem('introSeen','1'); if(!pad) return; const C=window.BaseAudioContext.prototype, D=C.decodeAudioData;
      C.decodeAudioData=function(ab,res,rej){ const c=this; return D.call(c,ab).then(x=>{ const n=Math.round(pad*x.sampleRate/44100), y=c.createBuffer(x.numberOfChannels,x.length+n,x.sampleRate); for(let i=0;i<x.numberOfChannels;i++) y.getChannelData(i).set(x.getChannelData(i),n); if(res) res(y); return y; }); }; },pad);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400); await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:120000});
    // for each kick: when the drum track rises in the band of the beater's click
    const r=await p.evaluate(async()=>{ const s=S.ownDrums, o=new OfflineAudioContext(1,s.length,s.sampleRate), src=o.createBufferSource(), f=o.createBiquadFilter(); f.type='highpass'; f.frequency.value=1500; src.buffer=s; src.connect(f); f.connect(o.destination); src.start(); const x=(await o.startRendering()).getChannelData(0), sr=s.sampleRate;
      const d=S.hits.filter(h=>h.d===0).map(h=>{ const a=Math.round((h.t-0.05)*sr), n=Math.round(0.1*sr); let pk=0; for(let i=0;i<n;i++) pk=Math.max(pk,Math.abs(x[a+i]||0)); for(let i=0;i<n;i++) if(Math.abs(x[a+i]||0)>0.3*pk) return (i/sr-0.05)*1000; }).sort((a,b)=>a-b); return {n:d.length, med:d[d.length>>1], beat:S.beats[0]}; });
    ok(r.n>100 && Math.abs(r.med)<8, 'silence of '+pad+' samples: the kick is heard '+r.med.toFixed(1)+' ms from its hit ('+r.n+' kicks, first beat '+r.beat.toFixed(3)+')');
    if(!pad){ const k=await p.evaluate(()=>{ const K=S.kicks, i=K.findIndex((h,i)=>i>3&&h.t-K[i-1].t>0.4&&K[i+1].t-h.t>0.4), t=K[i].t; return [-0.05,-0.02,-0.01,0,0.01].map(d=>{ resetPointers(); return +kickPress(t+d+1e-6).toFixed(2); }); }); ok(k[3]>0.98 && k[1]<0.6 && k[2]<0.8 && k[4]>0.95,'the pedal at -50, -20, -10, 0, +10 ms: '+k.join(' ')); }
    await p.close(); }
  ok(!errs.length,'no errors '+errs); await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
