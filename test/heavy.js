// Heavy files: a 10-minute song and a 3-minute video. Time to ready, peak memory of the browser, and
// whether "drums only" / "no drums" still work. usage: node test/heavy.js FILE [cores] [memory GB]
const {chromium}=require('playwright'); const {execSync}=require('child_process');
function rssMB(){ try{ return +execSync("ps -eo rss,comm | grep -i -E 'chrom|headless' | awk '{s+=$1} END {print s/1024}'").toString().trim(); }catch(e){ return 0; } }
(async()=>{
  const file=process.argv[2]; const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('crash',()=>errs.push('PAGE CRASHED'));
  const cores=+(process.argv[3]||0), gb=+(process.argv[4]||8);
  if(cores) await p.addInitScript(([c,g])=>{ Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>c}); Object.defineProperty(navigator,'deviceMemory',{get:()=>g}); }, [cores,gb]);
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  const base=rssMB(); let peak=base; const iv=setInterval(()=>{ const m=rssMB(); if(m>peak) peak=m; }, 500);
  const t0=Date.now(); await p.setInputFiles('#file', file);
  await p.waitForFunction(()=>(__drum.hits.length>0&&document.getElementById('overlay').hidden)||!!document.querySelector('#msg:not(:empty)')&&document.getElementById('overlay').hidden, undefined, {timeout:900000, polling:1000});
  const ready=(Date.now()-t0)/1000;
  const st=await p.evaluate(()=>({hits:__drum.hits.length, dur:Math.round(__drum.duration), mode:__drum.mode, sep:__drum.sepOk, msg:document.getElementById('msg').textContent}));
  const afterLoad=peak;
  // drums only, then no drums
  const res={};
  for(const [mode,key] of [['drums','clean'],['rest','rest']]){
    const t1=Date.now(); await p.evaluate(m=>setListen(m), mode);
    const ok=await p.waitForFunction(k=>!!__drum[k], key, {timeout:600000, polling:250}).then(()=>true,()=>false);
    res[mode]={s:((Date.now()-t1)/1000).toFixed(1), ok};
  }
  await p.waitForTimeout(1500); clearInterval(iv);
  console.log(JSON.stringify({file:file.split('/').pop(), readyS:ready.toFixed(1), ...st, memMB:{base:Math.round(base), peakAfterLoad:Math.round(afterLoad), peakAll:Math.round(peak)}, listen:res, errors:errs}));
  await b.close(); })();
