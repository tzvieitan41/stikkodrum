// Separation run as several copies side by side must give the same drum track as one worker doing the whole
// song in one go; also checks the analysis still finds the same hits. usage: node test/sep-pool.js FILE [cores] [reference worker]
const {chromium}=require('playwright');
(async()=>{
  const file=process.argv[2], cores=+(process.argv[3]||4);
  const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if(m.type()==='warning'||m.type()==='error') errs.push(m.text()); });
  await p.addInitScript(c=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en');
    Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>c}); Object.defineProperty(navigator,'deviceMemory',{get:()=>8}); }, cores);
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  const t0=Date.now(); await p.setInputFiles('#file', file);
  let maxW=0; const iv=setInterval(async()=>{ try{ const n=await p.evaluate(()=>(__drum.sepWorkers||[]).length); if(n>maxW) maxW=n; }catch(e){} }, 300);
  await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden, undefined, {timeout:900000, polling:300});
  clearInterval(iv); const ready=(Date.now()-t0)/1000;
  const r=await p.evaluate(async(REF)=>{
    const st=__drum.stem, mix=await to44k(__drum.buffer);
    const ref=await new Promise(res=>{ const w=new Worker(REF); w.onmessage=e=>{ if(e.data.type==='done'){ w.terminate(); res(e.data); } }; w.postMessage({id:1,left:mix.left,right:mix.right}); });
    let md=0, mr=0; for(const [c,arr] of [[0,ref.left],[1,ref.right]]){ const d=st.getChannelData(c); for(let i=0;i<d.length;i++){ const x=Math.abs(d[i]-arr[i]); if(x>md) md=x; if(Math.abs(arr[i])>mr) mr=Math.abs(arr[i]); } }
    let e=0, sg=0; for(const [c,arr] of [[0,ref.left],[1,ref.right]]){ const d=st.getChannelData(c); for(let i=0;i<d.length;i++){ const x=d[i]-arr[i]; e+=x*x; sg+=arr[i]*arr[i]; } }
    return {maxDiff:md, peak:mr, snrDb:+(10*Math.log10(sg/(e||1e-30))).toFixed(1), hits:__drum.hits.length, sep:__drum.sepOk};
  }, process.argv[4]||'separator-worker.js');
  console.log(JSON.stringify({file:file.split('/').pop(), cores, workers:maxW, readyS:ready.toFixed(1), ...r, errs}));
  await b.close(); })();
