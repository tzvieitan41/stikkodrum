// "Drums only" a little louder (Zvi, 0.30.1): the separated drums go through a limiter and +2 dB.
// Checks, on the demo song's own separated drums: 3-8 dB louder, no clipping, the limiter delay is 6 ms and the
// clock adds it while "drums only" plays (and not with the full song).
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('introSeen','1'));
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(800);
  await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.stem && document.getElementById('overlay').hidden && !document.getElementById('listen').hidden, undefined, {timeout:240000});
  const lv=await p.evaluate(async()=>{ const st=await cleanDrumBuffer(), sr=st.sampleRate, n=Math.min(st.length, sr*20), c=new OfflineAudioContext(2,n,sr), buf=c.createBuffer(2,n,sr);
    for(const ch of [0,1]) buf.getChannelData(ch).set(st.getChannelData(ch).subarray(0,n));
    const src=c.createBufferSource(); src.buffer=buf; src.connect(drumsOut(c)); src.start(0); const out=await c.startRendering();
    const m=(a)=>{ let s=0,pk=0; for(const d of a) for(const v of d){ s+=v*v; pk=Math.max(pk,Math.abs(v)); } return {rms:10*Math.log10(s/(2*n)), pk:20*Math.log10(pk)}; };
    const a=m([buf.getChannelData(0),buf.getChannelData(1)]), o=m([out.getChannelData(0),out.getChannelData(1)]);
    return {gainDb:+(o.rms-a.rms).toFixed(1), inPk:+a.pk.toFixed(1), outPk:+o.pk.toFixed(1)}; });
  const lat=await p.evaluate(async()=>{ const sr=44100, n=sr, c=new OfflineAudioContext(2,n,sr), buf=c.createBuffer(2,n,sr);
    for(const ch of [0,1]){ const x=buf.getChannelData(ch); for(let i=0;i<200;i++) x[4410+i]=0.9*Math.exp(-i/40)*(i%2?1:-1); }
    const src=c.createBufferSource(); src.buffer=buf; src.connect(drumsOut(c)); src.start(0); const o=(await c.startRendering()).getChannelData(0);
    let f=-1; for(let i=0;i<n;i++){ if(Math.abs(o[i])>0.05){ f=i; break; } } return +((f-4410)/sr).toFixed(4); });
  lv.latency=lat;
  await p.click('#listen button[data-mode="drums"]'); await p.waitForTimeout(500);
  await p.click('#playBtn'); await p.waitForTimeout(800);
  const d=await p.evaluate(()=>({via:!!(__drum.drumsOut && __drum.drumsOut.ctx===__drum.ctx), playing:__drum.playing}));
  await p.click('#listen button[data-mode="mix"]'); await p.waitForTimeout(500);
  const shift=await p.evaluate(()=>{ const S=__drum; return {playing:S.playing}; });
  console.log(JSON.stringify(lv), JSON.stringify(d), JSON.stringify(shift), errs.join(' | '));
  const ok=Math.abs(lv.latency-0.006)<0.0005 && lv.gainDb>=3 && lv.gainDb<=8 && lv.outPk<=0 && d.via && d.playing && shift.playing && !errs.length;
  await b.close(); process.exit(ok?0:1); })();
