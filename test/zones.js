// Snare and ride zones: taps on each zone (top and angled views) name the stroke and light that zone; the big
// ride plays bell / bow / edge and a held press stops it; songs come back with the stroke of every snare and ride
// hit; the microphone (a fake one playing the demo) lights drums up with their names.
// Usage: node test/zones.js   (server on :8766, like the other tests)
const {chromium}=require('playwright'), fs=require('fs');
(async()=>{
  const wav='/tmp/zones-demo.wav';
  if(!fs.existsSync(wav)) require('child_process').execSync(`ffmpeg -loglevel error -y -i demo/demo.mp3 -t 20 -ac 1 -ar 48000 ${wav}`);
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wav]});
  let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); localStorage.setItem('kitView','angle'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  const name=()=>p.textContent('#drumName span');
  // angled view: a point on a disc, in units of its radius (x across, y away from the drummer)
  const at3=(id,u,w)=>p.evaluate(([id,u,w])=>{ const r=document.getElementById('kit3').getBoundingClientRect(), o=K3.KIT[id];
    const P=[0,1,2].map(i=>o.c[i]+o.a[i]*u*o.r+o.b[i]*w*o.r), q=K3.proj(P); return [r.left+q[0], r.top+q[1]]; }, [id,u,w]);
  for(const [id,u,w,want] of [['snare',0,0,'סנר · מכה במרכז'],['snare',0,0.7,'סנר · מכה בשוליים'],['snare',0.7,0.68,'סנר · רימשוט'],['snare',0,-0.97,'סנר · קרוס סטיק'],
                              ['ride',0.05,0,'רייד · פעמון'],['ride',-0.5,0.1,'רייד · גוף'],['ride',0.3,-0.88,'רייד · קצה']]){
    const [x,y]=await at3(id,u,w); await p.mouse.click(x,y); await p.waitForTimeout(60);
    ok((await name())===want, 'angled view, '+id+' at '+u+','+w+': '+(await name()));
  }
  // top view
  await p.click('#viewBtn'); await p.waitForTimeout(200);
  const at2=(id,u,w)=>p.evaluate(([id,u,w])=>{ const g=GEOM[id], sc=g.sc||1, svg=document.getElementById('kit'), pt=svg.createSVGPoint();
    pt.x=g.cx+u*g.rx*sc; pt.y=g.cy+w*g.ry*sc; const q=pt.matrixTransform(svg.getScreenCTM()); return [q.x,q.y]; }, [id,u,w]);
  for(const [id,u,w,want] of [['ride',0,0.05,'רייד · פעמון'],['ride',-0.5,0,'רייד · גוף'],['ride',0.6,0.72,'רייד · קצה'],['snare',0,0,'סנר · מכה במרכז'],['snare',0,0.96,'סנר · קרוס סטיק']]){
    const [x,y]=await at2(id,u,w); await p.mouse.click(x,y); await p.waitForTimeout(60);
    ok((await name())===want, 'top view, '+id+' at '+u+','+w+': '+(await name()));
  }
  const lit=await p.evaluate(()=>({zk:GEOM.snare.zk, op:+GEOM.snare.zh.side.getAttribute('opacity'), label:GEOM.snare.zl.side.classList.contains('on')}));
  ok(lit.zk==='side' && lit.op>0.3 && lit.label, 'the struck zone and its label light up '+JSON.stringify(lit));
  ok(await p.evaluate(()=>GEOM.snare.sc>=1.4 && GEOM.ride.sc>=1.2 && K3.KIT.snare.r>20 && K3.KIT.ride.r>30), 'snare and ride drawn larger in both views');
  // big ride
  await p.click('#bigRideBtn'); const box=await (await p.$('#brSvg')).boundingBox(), cx=box.x+box.width/2, cy=box.y+box.height/2, R=box.width/2*108/120;
  const arts=[]; for(const r of [0.1,0.5,0.9]){ await p.mouse.click(cx+r*R, cy); await p.waitForTimeout(40); arts.push(await p.textContent('#brArt')); }
  ok(arts.join('|')==='פעמון|גוף|קצה', 'big ride zones: '+arts.join('|'));
  await p.mouse.move(cx, cy-0.5*R); await p.mouse.down(); await p.waitForTimeout(500); const ch=await p.textContent('#brArt'); await p.mouse.up();
  ok(ch==='עצירה ביד', 'big ride: a held press chokes it ('+ch+')');
  ok(await p.evaluate(()=>{ return PADS.then(b=>!!(b['ride-bell']&&b['ride-edge'])); }), 'bell and edge sounds loaded');
  await p.click('#brClose');
  // a song: every snare and ride hit carries its stroke
  await p.setInputFiles('#file','test/hard112.wav');
  await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,{timeout:300000});
  const st=await p.evaluate(()=>{ const h=__drum.hits, sn=h.filter(x=>x.d===1), ri=h.filter(x=>x.d===7), c={};
    h.forEach(x=>{ if(x.a) c[x.d+':'+x.a]=(c[x.d+':'+x.a]||0)+1; }); return {sn:sn.length, snA:sn.filter(x=>x.a).length, ri:ri.length, riA:ri.filter(x=>x.a).length, c}; });
  ok(st.sn>0 && st.snA===st.sn && st.riA===st.ri, 'song: every snare and ride hit has its stroke '+JSON.stringify(st));
  // microphone
  await p.click('#micBtn'); await p.waitForTimeout(5000);
  const mic=await p.evaluate(()=>({on:MIC.on, heard:MIC.total, seen:MIC.seen.length, name:document.querySelector('#drumName span').textContent}));
  ok(mic.on && mic.heard>48000 && mic.seen>0, 'microphone: hears and finds hits '+JSON.stringify(mic));
  await p.click('#micBtn'); ok(!(await p.evaluate(()=>MIC.on)) && (await p.getAttribute('#micBtn','aria-pressed'))==='false', 'microphone stops');
  // drum size: larger by default sideways, adjustable in Settings, kept per orientation
  const q=await b.newPage({viewport:{width:844,height:390}}); q.on('pageerror',e=>errs.push(e.message));
  await q.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); localStorage.setItem('kitView','top'); });
  await q.goto('http://localhost:8766/index.html'); await q.waitForTimeout(400);
  const vb0=await q.getAttribute('#kit','viewBox');
  await q.evaluate(()=>{ const el=document.getElementById('kitSize'); el.value=170; el.dispatchEvent(new Event('input')); });
  const z=await q.evaluate(()=>({land:localStorage.getItem('kitSize-land'), port:localStorage.getItem('kitSize-port'), zoom:kitZoom(), vb:document.getElementById('kit').getAttribute('viewBox')}));
  ok(vb0.split(' ')[2]<400 && z.land==='170' && z.port===null && z.zoom===1.7 && +z.vb.split(' ')[2] < +vb0.split(' ')[2], 'drum size: sideways default larger, slider closes in, kept for sideways only '+vb0+' -> '+JSON.stringify(z));
  await q.close();
  ok(errs.length===0, 'no page errors '+errs.join('|'));
  await b.close(); console.log(fails? fails+' FAILED':'all passed'); process.exit(fails?1:0);
})();
