// iPhone: when iOS throws away the kit's kept pictures (while the Music library or another app covers it),
// the angled kit notices within 2 s and draws them again. Simulated by wiping the floor picture.
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:844}, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'});
  const logs=[]; p.on('console',m=>logs.push(m.text())); p.on('pageerror',e=>logs.push('ERR '+e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','angle'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(800);
  await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000}); await p.click('#playBtn'); await p.waitForTimeout(1500);
  const a0=await p.evaluate(()=>K3._bgCanvas().getContext('2d').getImageData(1,1,1,1).data[3]);
  await p.evaluate(()=>{ const g=K3._bgCanvas(); g.getContext('2d').clearRect(0,0,g.width,g.height); });   // what iOS does
  const a1=await p.evaluate(()=>K3._bgCanvas().getContext('2d').getImageData(1,1,1,1).data[3]);
  await p.waitForTimeout(2600);
  const a2=await p.evaluate(()=>K3._bgCanvas().getContext('2d').getImageData(1,1,1,1).data[3]);
  console.log('alpha before', a0, 'after clearing', a1, 'after 2.6 s', a2, '|', logs.filter(l=>/lost|ERR/.test(l)).join(' | '));
  await b.close(); process.exit(a0===255&&a1===0&&a2===255?0:1); })();
