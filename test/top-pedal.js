// The kick pedal in the view from above: at rest the kit looks exactly like the photo, and it moves with a kick in the song and with a tap.
const {chromium}=require('playwright'); let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(); const errs=[];
  const open=async(block)=>{ const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,serviceWorkers:'block'}), p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); if(block) await p.route('**/pedals.jpg',r=>r.abort());
    await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','top'); }); await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(700); return p; };
  let p=await open(); const up=()=>p.evaluate(()=>-parseFloat(($('kBeater').getAttribute('transform')||'(0 0').split(' ')[1]));
  const clip=await p.evaluate(()=>{ const s=$('kit'), q=s.createSVGPoint(); q.x=235; q.y=182; const r=q.matrixTransform(s.getScreenCTM()); q.x=260; q.y=212; const e=q.matrixTransform(s.getScreenCTM()); return {x:r.x,y:r.y,width:e.x-r.x,height:e.y-r.y}; });
  for(const k of ['acoustic','jazz','rock','eighties','e808','d909','lofi']){ await p.evaluate(k=>setKit(k),k); await p.waitForTimeout(350);
    const a=await p.screenshot({clip}); await p.evaluate(()=>{ PEDAL.ok=false; showPedal(); }); const c=await p.screenshot({clip}); await p.evaluate(()=>{ PEDAL.ok=true; showPedal(); });
    const d=await p.evaluate(async([a,c])=>{ const px=async s=>{ const i=new Image(); i.src='data:image/png;base64,'+s; await i.decode(); const v=document.createElement('canvas'); v.width=i.width; v.height=i.height; const x=v.getContext('2d'); x.drawImage(i,0,0); return x.getImageData(0,0,i.width,i.height).data; };
      const A=await px(a), C=await px(c); let s=0; for(let i=0;i<A.length;i++) s+=Math.abs(A[i]-C[i]); return s/A.length; },[a.toString('base64'),c.toString('base64')]);
    ok(d<4 && await up()===0, k+': at rest like the photo (difference '+d.toFixed(2)+')'); }
  const K=await p.evaluate(()=>{ const s=$('kit'), q=s.createSVGPoint(); q.x=280; q.y=170; const r=q.matrixTransform(s.getScreenCTM()); return [r.x,r.y]; });
  await p.evaluate(()=>setKit('acoustic')); await p.mouse.click(K[0],K[1]); await p.waitForTimeout(30); ok(await up()>3,'a tap on the kick moves it ('+(await up())+')'); await p.waitForTimeout(400); ok(await up()===0,'and it goes back');
  p=await open(true); ok(await p.evaluate(()=>document.querySelector('#kit .ped').getAttribute('display')==='none'),'without its picture: the pedal of the photo');
  ok(!errs.length,'no errors '+errs); await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
