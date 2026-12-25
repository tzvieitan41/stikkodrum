// Hits where the drums rest are dropped (restGate): a faint trace of a voice goes, real drums and a hi-hat alone stay.
const {chromium}=require('playwright'); let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(), p=await b.newPage(), errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(()=>localStorage.setItem('introSeen','1')); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(300);
  const r=await p.evaluate(()=>{ const sr=44100, n=sr*12, c=new OfflineAudioContext(2,n,sr), st=c.createBuffer(2,n,sr), mx=c.createBuffer(2,n,sr), D=new Float32Array(n), V=new Float32Array(n), hits=[]; let s=1; const rnd=()=>{ s=(s*16807)%2147483647; return s/1073741823.5-1; };
    const burst=(t,g,tau,f)=>{ for(let i=0;i<sr*0.3;i++){ const q=Math.floor(t*sr)+i; if(q<n) D[q]+=g*Math.exp(-i/sr/tau)*(f?Math.sin(6.283*f*i/sr):rnd()); } };
    for(let k=0;k<8;k++){ burst(k*.5,.8,.1,60); hits.push({t:k*.5,d:0,v:1}); }                       // 0-4 s: kicks with the band
    [5,5.7,6.4].forEach(t=>hits.push({t:t,d:2,v:.5}));                                                // 4-8 s: only a voice; false hits on its "s"
    for(let k=0;k<8;k++){ burst(8.5+k*.4,.12,.03); hits.push({t:8.5+k*.4,d:2,v:.6}); }                 // from 8.5 s: a hi-hat alone over the band
    for(let i=0;i<n;i++) V[i]=0.25*Math.sin(6.283*220*i/sr)+0.1*Math.sin(6.283*660*i/sr); [5,5.7,6.4].forEach(t=>{ for(let i=0;i<sr*.12;i++) V[Math.floor(t*sr)+i]+=.15*rnd(); });
    for(let ch=0;ch<2;ch++){ const a=st.getChannelData(ch), m=mx.getChannelData(ch); for(let i=0;i<n;i++){ a[i]=D[i]+0.02*V[i]; m[i]=D[i]+V[i]; } }
    const k=restGate(hits,st,mx), L=60*6, big=c.createBuffer(2,sr*L,sr), t0=performance.now(); restGate([0,1,2,3].map(i=>({t:i,d:0})),big,big);
    return {all:hits.length, kicks:k.filter(h=>h.d===0).length, voice:k.filter(h=>h.t>4.5&&h.t<8).length, hats:k.filter(h=>h.t>8).length, none:restGate(hits,null,mx).length, ms:Math.round(performance.now()-t0)}; });
  ok(r.kicks===8,'kicks stay'); ok(r.voice===0,'false hits of the voice go'); ok(r.hats===8,'a hi-hat alone stays ('+r.hats+')'); ok(r.none===r.all,'nothing without a drum track'); console.log('six minutes:',r.ms,'ms'); ok(!errs.length,'no errors '+errs);
  await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
