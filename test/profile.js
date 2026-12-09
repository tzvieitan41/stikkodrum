// Time per processing stage (reading, decoding, loading the model, separating, finding hits) for one file.
// usage: node test/profile.js FILE [cpuSlowdown]
const {chromium}=require('playwright');
(async()=>{
  const file=process.argv[2], slow=+(process.argv[3]||1), cores=+(process.argv[4]||0);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  if(cores) await p.addInitScript(c=>{ Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>c}); Object.defineProperty(navigator,'deviceMemory',{get:()=>8}); }, cores);
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en');
    window.__stages=[]; const t0=performance.now();
    new MutationObserver(()=>{}).observe(document,{childList:true});
    document.addEventListener('DOMContentLoaded',()=>{
      const el=document.getElementById('ovText'); let last='';
      new MutationObserver(()=>{ const s=el.textContent; if(s!==last){ last=s; window.__stages.push([s, performance.now()]); } }).observe(el,{childList:true,characterData:true,subtree:true});
      const ov=document.getElementById('overlay');
      new MutationObserver(()=>{ if(ov.hidden) window.__stages.push(['(done)', performance.now()]); }).observe(ov,{attributes:true});
    });
  });
  if(slow>1){ const c=await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate',{rate:slow}); }
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  await p.evaluate(()=>{ window.__stages=[['start',performance.now()]]; });
  await p.setInputFiles('#file', file);
  await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden, undefined, {timeout:1800000, polling:500});
  const st=await p.evaluate(()=>window.__stages);
  const rows=[]; for(let i=0;i<st.length-1;i++) rows.push([st[i][0], ((st[i+1][1]-st[i][1])/1000).toFixed(1)+' s']);
  console.log(JSON.stringify({file:file.split('/').pop(), slow, cores, total:((st[st.length-1][1]-st[0][1])/1000).toFixed(1), dur:await p.evaluate(()=>Math.round(__drum.duration)), rows, errs}));
  await b.close(); })();
