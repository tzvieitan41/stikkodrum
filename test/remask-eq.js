// The faster "drums only" clean-up must give the same sound as the previous version (temporary _old_app.js).
const {chromium}=require('playwright');
(async()=>{
  const b=await chromium.launch(); const p=await b.newPage();
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  await p.setInputFiles('#file', process.argv[2]);
  await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden, undefined, {timeout:600000, polling:300});
  const r=await p.evaluate(async()=>{
    const t0=performance.now(); const nw=await remaskDrums(); const tn=performance.now()-t0;
    const src=await (await fetch('_old_app.js')).text(); const m=src.match(/var REMASK_SRC = (function\(\)\{[\s\S]*?\n\};)\n/);
    const OLD=m[1].replace(/;$/,'');
    const mix=await to44k(__drum.buffer), st=__drum.stem, drums=[new Float32Array(st.getChannelData(0)), new Float32Array(st.getChannelData(1))];
    const t1=performance.now();
    const old=await new Promise(res=>{ const u=URL.createObjectURL(new Blob(['('+OLD+')()'],{type:'text/javascript'})); const w=new Worker(u);
      w.onmessage=e=>{ if(e.data.type==='done'){ w.terminate(); res(e.data.out); } }; w.postMessage({drums, mix:[mix.left,mix.right]}); });
    const to=performance.now()-t1;
    let e=0, sg=0, md=0; for(let c=0;c<2;c++) for(let i=0;i<old[c].length;i++){ const x=nw[c][i]-old[c][i]; e+=x*x; sg+=old[c][i]*old[c][i]; if(Math.abs(x)>md) md=Math.abs(x); }
    return {newMs:Math.round(tn), oldMs:Math.round(to), snrDb:+(10*Math.log10(sg/(e||1e-30))).toFixed(1), maxDiff:md};
  });
  console.log(JSON.stringify(r)); await b.close(); })();
