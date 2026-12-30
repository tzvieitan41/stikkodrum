// The notation export: the window, a long made-up song on several pages, a section, and the three kinds of files.
//   node test/export.js [folder for pictures and files]
const {chromium}=require('playwright'),fs=require('fs'),D=process.argv[2]; let bad=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) bad++; };
(async()=>{ const b=await chromium.launch(), errs=[];
  for(const [name,w,h,lang] of [['se',375,667,'he'],['phone',390,844,'en'],['ipad',820,1180,'es'],['land',667,375,'pt']]){
    const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,serviceWorkers:'block',acceptDownloads:true,locale:lang==='en'?'en-US':lang}), p=await c.newPage(); p.on('pageerror',e=>errs.push(name+': '+e.message));
    await p.addInitScript(l=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang',l); },lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400); ok(await p.evaluate(()=>$('expBtn').hidden),name+': no button before a song is open');
    await p.click('#demoBtn'); await p.waitForFunction(()=>S.hits.length>0&&$('overlay').hidden,undefined,{timeout:120000}); await p.waitForTimeout(200);
    if(name==='land'){ ok(!await p.isVisible('#expBtn'),'land: no room for the button, turn the phone'); await c.close(); continue; }
    await p.click('#expBtn'); await p.waitForTimeout(300);
    const f=await p.evaluate(()=>{ const s=$('expSheet').getBoundingClientRect(), k=$('expMidi').getBoundingClientRect(), n=$('expNote').getBoundingClientRect(); return {wide:$('expSheet').scrollWidth<=$('expSheet').clientWidth, in:k.bottom<=innerHeight+1, note:n.bottom<=innerHeight+1, pages:$('expPages').children.length, over:[...document.querySelectorAll('.expKinds small,.expKinds b')].some(e=>e.scrollWidth>e.parentNode.clientWidth)}; });
    ok(f.wide&&f.in&&f.pages===1&&!f.over,name+': the window fits '+JSON.stringify(f)); if(D) await p.screenshot({path:D+'/exp-'+name+'.png'});
    if(name==='phone'){
      // a long song at 96, in late, with a silent stretch, triplets, and a pickup
      const r=await p.evaluate(()=>{ const P=60/96, off=0.37, H=[], hit=(beat,d,v,a)=>{ const o={t:off+beat*P,d,v:v||0.8}; if(a) o.a=a; H.push(o); }; S.beats=[]; for(let k=0;k<4*70;k++) S.beats.push(off+k*P);
        for(let n=4;n<70;n++){ if(n>=20&&n<26||n===40) continue; for(let k=0;k<4;k++){ const q=4*n+k; if(n>=50&&n<54){ [0,1/3,2/3].forEach(x=>hit(q+x,7)); } else { hit(q,k===0&&n%8===0?8:2); hit(q+.5,2,.5); } if(k%2) hit(q,1,.9,n%5===0?'side':undefined); else hit(q,0,.9); if(n%8===7&&k===3){ hit(q+.25,4);hit(q+.5,5);hit(q+.75,6); } } }
        H.sort((x,y)=>x.t-y.t); S.hits=H; DOWN=0; PERIOD=P; K3.prep(); $('expName').value='Long “test” (song) – ñ'; const D=SHEET.plan({title:'x',hands:true}); return {pages:D.pages.length,bars:D.bars,rests:D.pages.flat().flatMap(r=>r.items).filter(i=>i.rest).map(i=>i.n+':'+i.rest)}; }).catch(e=>({err:e.message}));
      const last=await p.evaluate(()=>{ const D=SHEET.plan({title:'x',hands:true}), n=D.pages.map(a=>a.length), H=D.H, y=Math.max(...D.pages.map(a=>a[a.length-1].y)); return {n,fits:y+146<=H-60}; }); ok(last.n[last.n.length-1]>1&&last.fits,'no page for one row: '+JSON.stringify(last));
      ok(r.pages>=2&&r.bars===70&&r.rests+''==='0:4,20:6,40:1','a long song: '+JSON.stringify(r));
      await p.evaluate(()=>{ $('expName').dispatchEvent(new Event('change')); });
      const get=async id=>{ const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]); const path=await d.path(); await p.waitForTimeout(200); return [d.suggestedFilename(),fs.readFileSync(path)]; };
      const [pn,pdf]=await get('#expPdf'), [mn,mid]=await get('#expMidi'); if(D){ fs.writeFileSync(D+'/long.pdf',pdf); fs.writeFileSync(D+'/long.mid',mid); }
      const x=pdf.toString('latin1'), at=+x.match(/startxref\n(\d+)/)[1]; ok(x.startsWith('%PDF-1.4')&&x.slice(at,at+4)==='xref'&&(x.match(/\/Type \/Page /g)||[]).length===r.pages,'PDF with '+r.pages+' pages, '+Math.round(pdf.length/1024)+' KB, '+pn);
      ok(mid.slice(0,4).toString()==='MThd'&&mid.readUInt32BE(18)===mid.length-22,'MIDI, '+mn);
      const got=[]; p.on('download',d=>got.push(d.suggestedFilename())); await p.click('#expImg'); await p.waitForTimeout(3500); ok(got.length===r.pages,'pictures: '+got);
      const s=await p.evaluate(()=>{ const P=60/96; S.loop={a:0.37+16*P,b:0.37+24*P}; closeExport(); $('expBtn').click(); const row=!$('expLoopRow').hidden&&$('expLoop').checked, D=SHEET.plan({title:'x',from:S.loop.a,to:S.loop.b}); return [row,D.bars,D.pages[0][0].items[0].n]+''; });
      ok(s==='true,2,4','only the loop: '+s);
      const l=await p.evaluate(async()=>{ const u=new Uint8Array(await SHEET.midi(S.hits,{from:S.loop.a,to:S.loop.b,title:'x'}).arrayBuffer()); let n=0; for(let i=22;i<u.length;i++) if(u[i]===0x99) n++; return [n, S.hits.filter(h=>h.t>=S.loop.a-.01&&h.t<S.loop.b-.05).length]; }); ok(l[0]===l[1],'the loop in MIDI: '+l);
      // a file name's leftovers stay out of the title; a busy beat is wider than a plain one, and its bar than the next
      const tt=await p.evaluate(()=>['מה Ma (320)_no_vocals_split_by_lalalai.mp3','Funky Medley (Live).mp3','A - B (128k).m4a','My_Song [Official Video].mp4','320.mp3'].map(plainTitle).join('|')); ok(tt==='מה Ma|Funky Medley (Live)|A - B|My Song|320','titles: '+tt);
      const wd=await p.evaluate(()=>{ const keep=S.hits, q=60/96, H=[]; for(let n=0;n<8;n++) for(let e=0;e<8;e++){ H.push({t:0.37+(n*4+e/2)*q,d:2,v:.8}); if(n===2&&e===2) H.push({t:0.37+(n*4+1.25)*q,d:1,v:.8}); } const b=S.beats, dn=S.down; S.hits=H; K3.prep(); const M=NOTA.model(), k=[0,1,2,3].map(n=>NOTA.room(M.down+n*4)), bz=[NOTA.busy(M.down+4),NOTA.busy(M.down+8)]; S.hits=keep; K3.prep(); return {k,bz}; });
      ok(wd.bz+''==='false,true'&&wd.k[2]>wd.k[1]&&wd.k[1]===4,'room for 16ths: '+JSON.stringify(wd));
      // in colour: the notes in the drums' colours, a page of stickers more in the PDF, and the tip for teachers
      const c0=await p.evaluate(()=>{ S.loop=null; closeExport(); $('expBtn').click(); $('expColors').click(); return [$('expPages').children.length, $('expNote').textContent===t('expTip'), localStorage.getItem('drumExpColors')]+''; });
      const [,cp]=await get('#expPdf'), cn=(cp.toString('latin1').match(/\/Type \/Page /g)||[]).length; if(D) fs.writeFileSync(D+'/colors.pdf',cp);
      ok(cn===r.pages+1&&/true,1$/.test(c0),'colours: '+cn+' pages, '+c0); await p.evaluate(()=>$('expColors').click());
    }
    await p.click('#expDone'); ok(await p.evaluate(()=>$('expSheet').hidden),name+': closes'); await c.close();
  }
  ok(!errs.length,'no errors '+errs); await b.close(); console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0); })();
