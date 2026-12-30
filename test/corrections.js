// Sending hit corrections: a real recording is analysed, one hit is corrected in the edit sheet, and
// "Send corrections" shows a box that says what is sent, then opens an e-mail to us whose data lines
// carry the time, the drums before>after and the hit's 46 numbers - and no song or file name. The
// e-mail text then turns into training rows (tools/bench/corrections_rows.py). Run from the repo root.
const {chromium}=require('playwright'); const path=require('path'); const fs=require('fs'); const {execFileSync}=require('child_process');
(async()=>{ const b=await chromium.launch(); let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const p=await (await b.newContext()).newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he');
    // catch the mailto link instead of leaving the page
    document.addEventListener('click', e=>{ const a=e.target.closest && e.target.closest('a[href^="mailto:"]'); if(a){ window.__mail=a.href; e.preventDefault(); } }, true); });
  await p.goto('http://localhost:8766/index.html');
  await p.setInputFiles('#file', path.join(__dirname,'data','crowd','live1.mp3'));
  await p.waitForFunction(()=>__drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:600000});
  ok(await p.evaluate(()=>(__drum.stemEvents||[]).length>50), 'the drum track gave sound numbers for its attacks');
  await p.click('#editBtn'); await p.waitForTimeout(300);
  // step past the applause at the start to where there are hits, select one and add a crash to it
  for(let i=0;i<20 && !(await p.$('#hitList button')); i++){ await p.click('#edNext'); await p.waitForTimeout(80); }
  await p.click('#hitList button'); await p.waitForTimeout(150);
  await p.click('#drumGrid button[data-d="8"]'); await p.waitForTimeout(150);
  ok((await p.textContent('#edCount')).trim()==='1', 'one correction counted');
  // an attack that was heard and not written is in the list as "?", and a drum given to it lands at its exact place
  const hr=await p.evaluate(()=>{ const D=__drum, ev=D.stemEvents.find(e=>e.t>8&&Math.max(...e.p.slice(0,9))>=12&&!D.hits.some(h=>Math.abs(h.t-e.t)<.035)); if(!ev) return {none:1};
    const n=D.corr.length, keep=JSON.stringify(D.corr), hits=D.hits.slice(); ED.center=ev.t; ED.sel=null; renderEdit(); const b=[...document.querySelectorAll('#hitList .heard')].find(x=>x.textContent.startsWith(fmtT(ev.t))); if(!b) return {nob:1};
    const txt=b.textContent; b.click(); document.querySelector('#drumGrid button[data-d="5"]').click(); const at=D.hits.filter(h=>h.d===5&&Math.abs(h.t-ev.t)<.001).length; const r={txt, at, added:D.corr.length-n}; D.corr=JSON.parse(keep); D.hits=hits; saveCorrections(); renderEdit(); return r; });
  ok(/\?$/.test(hr.txt||'') && hr.at===1 && hr.added===1, 'a hit heard and not written is a "?" in the list, and takes a drum: '+JSON.stringify(hr));
  await p.click('#edShare'); await p.waitForTimeout(150);
  ok(await p.isVisible('#shareBox'), 'a box explains what will be sent');
  ok((await p.textContent('#shareBox')).includes('לא השיר'), 'the box says the song is not sent');
  await p.click('#shareMail'); await p.waitForTimeout(200);
  const href=await p.evaluate(()=>window.__mail||'');
  ok(href.startsWith('mailto:stikkodrum@gmail.com?'), 'an e-mail to us opens');
  const body=decodeURIComponent((href.split('&body=')[1]||''));
  const lines=body.split('\n'), data=lines.filter(l=>/^\d+\.\d{3} [0-8-]*>[0-8-]* /.test(l));
  ok(lines.some(l=>l==='StikkoDrum corrections v3') && /model (mix|ear|song)-\w+/.test(body), 'the data says its format and the model ('+(body.match(/model \S+/)||[''])[0]+')');
  ok(data.length===1 && data[0].split(' ')[2].split('|')[0].split(',').length===144 && /8/.test(data[0].split(' ')[1].split('>')[1]), 'one data line: time, drums before>after with the crash, 144 numbers (the hit and its neighbours)');
  ok(/\|(\d+,){17}\d+$/.test(data[0]) && data[0].split('|')[1].split(',').every(v=>+v<=100), 'and 18 more: how sure the model was of every drum ('+(data[0].split('|')[1]||'')+')');
  ok(!/live1/.test(body), 'no file name in the e-mail');
  ok((await p.textContent('#edCount')).trim()==='0' && await p.isHidden('#shareBox'), 'sent corrections are not counted again');
  await p.click('#edShare'); await p.waitForTimeout(150);
  ok(await p.isHidden('#shareBox'), 'nothing new to send: no box');
  fs.writeFileSync('/tmp/corr-mail.txt', body);
  const csv=execFileSync('python3',[path.join(__dirname,'..','tools','bench','corrections_rows.py'),'/tmp/corr-mail.txt'],{stdio:['ignore','pipe','ignore']}).toString().trim().split('\n');
  ok(csv.length===1 && csv[0].split(',').length===2+46+9 && csv[0].split(',').slice(-1)[0]==='1', 'the e-mail turns into one training row with the crash label');
  const csv2=execFileSync('python3',[path.join(__dirname,'..','tools','bench','corrections_rows.py'),'--ctx','/tmp/corr-mail.txt'],{stdio:['ignore','pipe','ignore']}).toString().trim().split('\n');
  ok(csv2.length===1 && csv2[0].split(',').length===2+144+9, 'and into a 144-number row for the context model');
  ok(lines.some(l=>/^song-snare (-?[\d.]+,){45}-?[\d.]+$/.test(l)) && lines.some(l=>/^song-kick (-?[\d.]+,){45}-?[\d.]+$/.test(l)), 'it carries the song\'s own snare and kick (46 numbers each) for the song-relative model');
  const csv3=execFileSync('python3',[path.join(__dirname,'..','tools','bench','corrections_rows.py'),'--rel','/tmp/corr-mail.txt'],{stdio:['ignore','pipe','ignore']}).toString().trim().split('\n');
  ok(csv3.length===1 && csv3[0].split(',').length===2+140+9 && csv3[0].split(',').slice(2+138,2+140).join()==='1,1', 'and into a 140-number row for the song-relative model');
  // all of them taken back: the button is there only when something was corrected, and it asks once more
  const u=await p.evaluate(async()=>{ const sig=l=>l.map(h=>h.t.toFixed(4)+':'+norm(h.d)).join(), b=$('edReset'), o={}; if($('editSheet').hidden) openEdit(); setHand(7);
    o.shown=!b.hidden; o.text=b.textContent; o.differs=sig(S.hits)!==sig(S.heard); b.click(); o.asks=b.classList.contains('sure')&&S.corr.length>0; b.click();
    o.same=sig(S.hits)===sig(S.heard); o.gone=b.hidden&&!S.corr.length&&!S.hand.length; o.saved=localStorage.getItem(corrKey())+localStorage.getItem(handKey()); o.h=b.getBoundingClientRect().height; return o; });
  ok(u.shown && /\([2-9]\)/.test(u.text) && u.differs && u.asks && u.same && u.gone && u.saved==='[][]', 'all the corrections taken back in two taps: '+JSON.stringify(u));
  ok(errs.length===0, 'no page errors '+errs.join(' | '));
  await b.close(); console.log(fails?fails+' FAILED':'all passed'); process.exit(fails?1:0); })();
