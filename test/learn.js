// "What to practice" (learn.js): the song's groove, its other grooves and fills are found, and a tap loops whole bars. Run from the repo's folder.
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']}); let fail=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fail++; };
 for(const [lang,w,h] of [['he',390,844],['en',320,568]]){
  const p=await b.newPage({viewport:{width:w,height:h}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.addInitScript(l=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang',l); },lang);
  await p.goto('http://localhost:8766/index.html'); await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:200000});
  if(lang==='he'){ // a song made up: 16 bars of one groove, 4 of another, fills in bars 7 and 15, some strokes missed
   const r=await p.evaluate(()=>{ const H=[], at=(n,s,d,v)=>H.push({t:n*2+s/8,d,v:v||.8}); for(let n=0;n<20;n++){ if(n===7||n===15){ [0,2,4,6,8,10,12,14].forEach((s,i)=>at(n,s,[1,1,4,4,5,5,6,6][i])); at(n,0,0); continue; }
      const B=n>=8&&n<12; for(let s=0;s<16;s+=2) if((n*7+s)%23) at(n,s,B?7:2); (B?[0,3,6,10,14]:[0,8,10]).forEach(s=>at(n,s,0)); [4,12].forEach(s=>at(n,s,1)); } H.sort((a,b)=>a.t-b.t);
      return LEARN.scan(H,{down:0,fb:t=>t*2,period:.5},81); });
   ok(r.length===4 && r[0].kind==='groove' && r[0].count===14 && r[0].bars===2, 'the groove: 14 bars, looped two at a time'); ok(r[1].kind==='more' && r[1].count===4 && r[1].show>=8 && r[1].show<12, 'the other groove: 4 bars'); ok(r[2].kind==='fill' && r[2].show===7 && r[2].n===6 && r[3].show===15, 'the fills, each with the bar before it');
  }
  const before=await p.evaluate(()=>JSON.stringify(NOTA.model().used)); await p.click('#loopBtn'); const s=await p.evaluate(()=>({open:!$('learnSheet').hidden, cards:[...document.querySelectorAll('.learnCard')].map(x=>[x.innerText.trim(), x.querySelector('canvas').width>200, x.getBoundingClientRect().right<=innerWidth+1&&x.getBoundingClientRect().left>=-1]), same:JSON.stringify(NOTA.model().used), wide:document.documentElement.scrollWidth<=innerWidth+1}));
  ok(s.open && s.cards.length>=1 && s.cards.every(c=>c[0]&&c[1]&&c[2]) && s.wide, lang+' '+w+': '+s.cards.length+' cards fit the screen'); ok(s.same===before,'the notation on the screen is left as it was');
  const d=p.waitForEvent('download'); await p.locator('.learnShare').first().click(); const f=require('fs').readFileSync(await (await d).path()); ok(f.length>200000 && f.readUInt32BE(16)===1080 && f.readUInt32BE(20)===1350, 'a picture to share, '+Math.round(f.length/1024)+' KB');
  await p.keyboard.press('Escape'); ok(await p.evaluate(()=>$('learnSheet').hidden && !S.loop),'Escape closes it, nothing loops'); await p.click('#loopBtn'); await p.locator('.learnPlay').first().click(); await p.waitForTimeout(700);
  const l=await p.evaluate(()=>({L:S.loop, play:S.playing, shut:$('learnSheet').hidden, beat:NOTA.model().period, pos:heardPos(performance.now())})); const beats=(l.L.b-l.L.a)/l.beat; ok(l.shut && l.play && l.pos>=l.L.a-.1 && l.pos<=l.L.b, 'a tap plays it'); ok(Math.abs(beats-4*Math.round(beats/4))<.2 && beats>3, 'whole bars: '+beats.toFixed(2)+' beats');
  await p.click('#loopBtn'); ok(await p.evaluate(()=>S.loop===null),'the loop button ends it'); await p.click('#loopBtn'); await p.click('#learnSelf'); ok(await p.evaluate(()=>!!S.loop && !S.loop.b && $('learnSheet').hidden),'a part marked by hand, as before'); ok(!errs.length,'no errors '+errs.join(' ')); await p.close(); }
 await b.close(); process.exit(fail?1:0); })();
