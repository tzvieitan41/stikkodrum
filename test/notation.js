// Drum notation: the quantizer (16ths, triplets, hands/feet) on a made-up groove, then the real thing on the
// demo song, in Hebrew and English, phone portrait and landscape. Screenshots: test/notation-*.png
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let ok=true; const errs=[];
  const p=await b.newPage({viewport:{width:390,height:844}, deviceScaleFactor:2}); p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); localStorage.setItem('kitView','angle'); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(500);
  // made-up groove at 120 bpm: 8th hi-hats, kick on 1 and 3, snare on 2 and 4; bar 2 beat 4: 16th fill on toms;
  // bar 3 beat 2: triplet on the snare; a ghost note; an open hi-hat
  const r=await p.evaluate(()=>{
    const B=[], H=[]; for(let i=0;i<20;i++) B.push(1+i*0.5);
    const add=(t,d,v)=>H.push({t,d,v:v||0.8});
    for(let bar=0;bar<4;bar++) for(let bt=0;bt<4;bt++){ const t=1+(bar*4+bt)*0.5;
      if(!(bar===1&&bt===3)) { add(t,2); if(!(bar===2&&bt===1)) add(t+0.25,bt===1&&bar===0?3:2); }
      if(bt===0||bt===2) add(t,0); if((bt===1||bt===3) && !(bar===1&&bt===3)) add(t,1);
      if(bar===1&&bt===3){ add(t,4); add(t+0.125,4); add(t+0.25,5); add(t+0.375,6); }
      if(bar===2&&bt===1){ add(t+1/6*0.5*2,1,0.3); add(t+2/6*0.5*2+0.0,1); }
    }
    H.sort((a,b)=>a.t-b.t);
    NOTA.prep(B,H,0,0.5); const M=NOTA.model();
    const show=k=>{ const bt=M.beats[k]; const f=o=>Object.keys(o).filter(s=>o[s]&&o[s].length).map(s=>s+':'+o[s].map(n=>n.d).join('+')).join(' '); return 'g'+bt.g+' up['+f(bt.up)+'] dn['+f(bt.dn)+']'; };
    return {b0:show(0), b1:show(1), b7:show(7), b9:show(9)};
  });
  const want={b0:'g4 up[0:2 2:2] dn[0:0]', b1:'g4 up[0:2+1 2:3] dn[]', b7:'g4 up[0:4 1:4 2:5 3:6] dn[]', b9:'g3 up[0:2+1 1:1 2:1] dn[]'};
  for(const k in want){ const good=r[k]===want[k]; ok=ok&&good; console.log(k, good?'ok':'FAIL', r[k], good?'':'(want '+want[k]+')'); }
  // one late note in a straight song is a 16th; a whole triplet stays one, and so does a song that swings
  const tri=await p.evaluate(()=>{ const go=(beat,all)=>{ const B=[],H=[]; for(let i=0;i<80;i++) B.push(1+i*0.5); for(let i=0;i<72;i++){ const t=1+i*0.5; H.push({t,d:2,v:.8}); if(all||i===20) beat.forEach(f=>H.push({t:t+f*0.5,d:1,v:.8})); else H.push({t:t+0.25,d:2,v:.8}); }
    NOTA.prep(B,H,0,0.5); return NOTA.model().beats[20].g; }; return [go([0.68]),go([1/3,2/3]),go([0.667],true)]; });
  console.log('triplets', tri+''==='4,3,3'?'ok':'FAIL', tri+''); ok=ok&&tri+''==='4,3,3';
  // the end of a song that fades out: its backbeats are no ghost notes; soft notes in the middle, or a song that just gets softer once, stay
  const fade=await p.evaluate(()=>{ const f=new Function('self','postMessage',document.getElementById('dsp').textContent+';return fadeBack;')({},()=>{}), mk=g=>{ const h=[]; for(let i=0;i<120;i++) h.push({t:i*0.5,d:1,ax:Object.assign(new Array(25).fill(0),{20:-20+g(i*0.5)-(i%4===3?14:0)})}); return h; }, med={1:-20,7:-20};
    const r=g=>f(mk(g),med); const a=r(t=>t>45?-(t-45)*1.5:0), b=r(t=>t>20&&t<35?-12:0), c=r(()=>0); return [a[118]>14&&a[118]<24, a[60]===0, b.every(x=>!x), c.every(x=>!x)]; });
  console.log('fade out', fade.every(Boolean)?'ok':'FAIL', fade+''); ok=ok&&fade.every(Boolean);
  // the demo song in notation
  await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000});
  await p.click('#notesBtn'); await p.waitForTimeout(200);
  const st=await p.evaluate(()=>({pressed:document.getElementById('notesBtn').getAttribute('aria-pressed'), saved:localStorage.getItem('laneMode'), cls:document.getElementById('stage').className, model:!!NOTA.model(), laneH:document.getElementById('lane').getBoundingClientRect().height, page:document.documentElement.scrollHeight}));
  console.log('switch', JSON.stringify(st)); ok=ok&&st.pressed==='true'&&st.saved==='notes'&&st.model;
  await p.click('#playBtn'); await p.waitForTimeout(6500);
  await p.locator('#stage').screenshot({path:'test/notation-he.png'});
  await p.evaluate(()=>{ document.getElementById('playBtn').click(); seekTo(18.5); }); await p.waitForTimeout(400);
  await p.locator('#lane').screenshot({path:'test/notation-lane-he.png'});
  // English, landscape
  await p.close(); const p2=await b.newPage({viewport:{width:844,height:390}, deviceScaleFactor:2}); p2.on('pageerror',e=>errs.push(e.message));
  await p2.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','en'); localStorage.setItem('kitView','angle'); localStorage.setItem('laneMode','notes'); });
  await p2.goto('http://localhost:8766/index.html'); await p2.waitForTimeout(600);
  await p2.click('#demoBtn'); await p2.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000});
  const st2=await p2.evaluate(()=>({pressed:document.getElementById('notesBtn').getAttribute('aria-pressed'), text:document.getElementById('notesBtn').textContent.trim(), kit3:Math.round(document.getElementById('kit3').getBoundingClientRect().height)}));
  console.log('landscape, English', JSON.stringify(st2)); ok=ok&&st2.pressed==='true'&&st2.text==='Notation'&&st2.kit3>200;
  await p2.evaluate(()=>seekTo(12)); await p2.waitForTimeout(300); await p2.screenshot({path:'test/notation-land-en.png'});
  console.log(errs.length?'errors: '+errs.join(' | '):'no page errors', ok?' all passed':' FAILED'); await b.close(); process.exit(ok&&!errs.length?0:1); })();
