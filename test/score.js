// Basic and full notation: the basic one (the default) writes kick, snare, hi-hat and ride, the full one every drum; on the
// screen, in the export and in the MIDI file. A drum the person corrected is written in both. Remembered.
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let ok=true; const errs=[], is=(n,g,x)=>{ ok=ok&&!!g; console.log(g?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x)); };
  const p=await b.newPage({viewport:{width:320,height:568},hasTouch:true}); p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); if(!localStorage.getItem('lang')) localStorage.setItem('lang','he'); });
  const demo=async()=>{ await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000}); };
  const used=()=>p.evaluate(()=>NOTA.model().used.map((n,d)=>n?d:-1).filter(d=>d>=0));
  const midi=()=>p.evaluate(async()=>{ const u=new Uint8Array(await SHEET.midi(scoreHits(__drum.hits),{title:'x'}).arrayBuffer()), k={}; for(let i=0;i<u.length-2;i++) if(u[i]===0x99) k[u[i+1]]=1; return Object.keys(k).map(Number); });
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
  is('no switch before a song is open', !(await p.isVisible('#scoreBtn'))); await demo();
  is('no switch over the lane', !(await p.isVisible('#scoreBtn')));
  is('basic at first', (await used()).every(d=>d<=3||d===7), await used()); is('MIDI: basic too', (await midi()).every(k=>[36,37,38,40,42,46,51,53,59].includes(k)), await midi());
  is('the ride is basic', (await p.evaluate(()=>scoreHits([0,1,2,3,4,5,6,7,8,9].map(d=>({t:1,d}))).map(h=>h.d))).join()==='0,1,2,3,7');
  is('a bar with one tom left out is no fill', !(await p.evaluate(()=>NOTA.model().fill(2))));
  await p.evaluate(()=>{ const M=NOTA.model(), B=__drum.beats, k=M.down+8; __drum.hits=__drum.hits.filter(h=>h.t<B[k]-.05||h.t>B[k+4]-.05); [0,1,2,3].forEach(i=>__drum.hits.push({t:B[k+i],d:4+i%3,v:.8})); __drum.hits.sort((a,b)=>a.t-b.t); K3.prep(); });
  is('a bar of toms is marked as a fill, not a rest', await p.evaluate(()=>NOTA.model().fill(2) && !SHEET.plan({title:'x'}).pages[0].some(r=>r.items.some(i=>i.rest && i.n===2))));
  await p.click('#notesBtn'); is('the switch shows with the notes', await p.isVisible('#scoreBtn') && (await p.textContent('#scoreBtn'))==='בסיס');
  const box=await p.evaluate(()=>{ const r=document.getElementById('scoreBtn').getBoundingClientRect(), l=document.getElementById('lane').getBoundingClientRect(); return [r.top>=l.top, r.right<l.left+l.width*0.2+8, r.left>=l.left]; }); is('inside the strip, left of the now line', box.every(Boolean), box);
  await p.tap('#scoreBtn'); is('full', (await p.textContent('#scoreBtn'))==='מלא' && (await used()).some(d=>d>3&&d!==7), await used()); is('it says what is written', /כל התופים/.test(await p.textContent('#msg')));
  await p.click('#expBtn'); is('the export window follows', await p.isChecked('#expFull')); await p.click('label:has(#expFull)'); is('and turns it back', (await used()).every(d=>d<=3||d===7)); await p.click('#expDone'); is('on the screen as well', (await p.textContent('#scoreBtn'))==='בסיס');
  await p.evaluate(()=>{ const h=__drum.hits.find(h=>h.d===2&&h.t>5); replaceAt(h.t,[8]); K3.prep(); }); is('a corrected crash is written in the basic one', (await used()).includes(8));
  await p.tap('#scoreBtn'); await p.evaluate(()=>localStorage.setItem('lang','es')); await p.reload(); await p.waitForTimeout(400); await demo();
  is('remembered, in Spanish', (await p.textContent('#scoreBtn'))==='Completa' && (await used()).some(d=>d>3&&d!==7));
  is('no page errors', !errs.length, errs); console.log(ok?'all passed':'FAILED'); await b.close(); process.exit(ok?0:1); })();
