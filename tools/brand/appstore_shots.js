// App Store screenshots from the real app (local server on :8766), in Hebrew, English, Spanish and Portuguese, at the sizes Apple asks for
// (checked 23 Dec 2026): iPhone with Dynamic Island, large 1320x2868 and medium 1206x2622 (required), and iPad 13"
// 2064x2752 (required, the app runs on iPad). The page runs as in the iPhone app (a minimal Capacitor stand-in).
// usage: node tools/brand/appstore_shots.js OUTDIR   (ONLY=ipad-13 for one size, LANGS=es,pt for some languages). Fonts: Hebrew and Latin installed as
// "Segoe UI" (e.g. Heebo), since the build machine has no iPhone system font.
const {chromium}=require('playwright'); const fs=require('fs');
const OUT=process.argv[2]||'/tmp/appstore'; fs.mkdirSync(OUT+'/raw',{recursive:true});
const SIZES=[
  {id:'iphone-6.9', w:440, h:956, x:3, phone:true},
  {id:'iphone-6.3', w:402, h:874, x:3, phone:true},
  {id:'ipad-13',    w:1032,h:1376,x:2, phone:false}];
// in the order of the store: the first three are what people see in the search results
const CAP={
  he:{hits:['רואים כל מכה של התופים','בכל שיר שתבחרו מהטלפון'],full:['מתופפים על כל המסך','מערכת גדולה שעונה מיד'],kits:['שבע ערכות תופים','מג׳אז ורוק כבד ועד אלקטרונית'],notes:['תווי תופים שזזים עם השיר','ידיים למעלה, רגליים למטה'], paper:['מדפיסים את התווים בצבעים','ומדביקים מדבקות על התופים'],
      slow:['מאטים ומתרגלים בלופ','בלי לשנות את גובה הצליל'],learn:['הגרוב של השיר, בלחיצה','והמעברים, בלופ מדויק'],above:['מבט מלמעלה','כמו תמונה של מערכת תופים'],fix:['מכה לא נכונה? תופפו אותה','מתקנים תוך כדי השיר'],snare:['סנר עם כל הצלילים','רימשוט, קרוס סטיק, באז ורול']},
  en:{hits:['See every drum hit','in any song on your phone'],full:['Play on the full screen','a big kit that answers at once'],kits:['Seven drum kits','from jazz to heavy rock to electronic'],notes:['Drum notation that moves','hands up, feet down'], paper:['Print it in color','with stickers for your real drums'],
      slow:['Slow down and loop','without changing the pitch'],learn:['The groove in one tap','and the fills, looped bar by bar'],above:['See it from above','like a photo of a real kit'],fix:['A wrong hit? Drum it','fix it while the song plays'],snare:['A snare with every sound','rimshot, cross-stick, buzz and roll']},
  es:{hits:['Mira cada golpe','en cualquier canción de tu teléfono'],full:['Toca a pantalla completa','una batería grande que responde al instante'],kits:['Siete baterías','del jazz al rock pesado y la electrónica'],notes:['Partitura en movimiento','manos arriba, pies abajo'], paper:['Imprímela en color','con pegatinas para tu batería'],
      slow:['Más lento y en bucle','sin cambiar el tono'],learn:['El groove, en un toque','y los fills, en bucle exacto'],above:['Mírala desde arriba','como la foto de una batería real'],fix:['Corrige tocando','mientras suena la canción'],snare:['Una caja completa','rimshot, cross-stick, buzz y redoble']},
  pt:{hits:['Veja cada batida','em qualquer música do seu celular'],full:['Toque em tela cheia','uma bateria grande que responde na hora'],kits:['Sete baterias','do jazz ao rock pesado e à eletrônica'],notes:['Partitura em movimento','mãos em cima, pés embaixo'], paper:['Imprima em cores','com adesivos para a sua bateria'],
      slow:['Mais devagar e em loop','sem mudar o tom'],learn:['O groove em um toque','e as viradas, em loop exato'],above:['Veja de cima','como a foto de uma bateria real'],fix:['Corrija tocando','enquanto a música toca'],snare:['Uma caixa completa','rimshot, cross-stick, buzz e rulo']}};
const ANY={he:'בכל שיר שתבחרו', en:'in any song you choose', es:'en cualquier canción que elijas', pt:'em qualquer música que você escolher'};   // the iPad's first one doesn't say "phone"
// the big snare screen is mostly empty on an iPad: left out there
const ORDER=phone=>['hits','learn','full','kits','notes','paper','slow','above','fix','snare'].filter(k=>phone||k!=='snare');
// sideways screens, one under the other (upright the full screen asks to turn the device)
const SIDE={full:phone=>phone?['full','full-top']:['full'], kits:phone=>phone?['kit-rock','kit-eighties','kit-jazz']:['kit-rock','kit-eighties']};
const only=process.env.ONLY;
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const errs=[];
  async function open(lang, w, h, x){
    const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:x,isMobile:true,hasTouch:true});
    p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(l=>{ localStorage.setItem('lang',l); localStorage.setItem('introSeen','1'); localStorage.setItem('kitView','angle');
      window.Capacitor={isNativePlatform:()=>true, getPlatform:()=>'ios', isPluginAvailable:()=>false, Plugins:{}}; }, lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(600);
    await p.click('#demoBtn'); await p.waitForFunction(()=>__drum.hits.length>0&&document.getElementById('overlay').hidden,undefined,{timeout:180000});
    return p;
  }
  // the moment just after a chosen hit, paused
  const at=async (p, drums, after, lead)=>{ await p.evaluate(([drums,after,lead])=>{ const h=__drum.hits.filter(h=>drums.includes(h.d)&&h.t>after);
      __drum.offset=(h[0]||__drum.hits[100]).t+lead+__drum.syncMs/1000; resetPointers(); setMsg(''); }, [drums,after,lead]); await p.waitForTimeout(350); };
  for(const S of SIZES){ if(only && only!==S.id) continue;
    for(const lang of (process.env.LANGS||'he,en,es,pt').split(',')){
      const raw=n=>`${OUT}/raw/${S.id}-${lang}-${n}.png`;
      let p=await open(lang, S.w, S.h, S.x);
      await at(p,[1],12,0.03); await p.screenshot({path:raw('hits')});
      await at(p,[0],29,0.03); await p.click('#loopBtn'); await p.waitForTimeout(400); await p.screenshot({path:raw('learn')}); await p.click('#learnDone');
      await p.click('#notesBtn'); await at(p,[1],16.5,0.03); await p.screenshot({path:raw('notes')}); await p.click('#notesBtn');
      // the printed sheet in colour, and its page of stickers
      const sheets=await p.evaluate(()=>{ const D=SHEET.plan({title:t('demoName'),hands:true,colors:true}); return [0,D.pages.length].map(i=>SHEET.canvasPage(D,i,1.6).toDataURL()); });
      await p.evaluate(()=>{ __drum.rate=0.75; document.getElementById('speedVal').textContent='75%'; document.getElementById('speedBtn').classList.add('on'); __drum.loop={a:S.beats[16],b:S.beats[32]}; paintLoop(); paintTempo(); });
      await at(p,[0],14,0.02); await p.screenshot({path:raw('slow')});
      await p.evaluate(()=>{ __drum.rate=1; document.getElementById('speedVal').textContent='100%'; document.getElementById('speedBtn').classList.remove('on'); __drum.loop=null; paintLoop(); paintTempo(); });
      await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(300); await at(p,[8,9],20,0.03); await p.screenshot({path:raw('above')});
      await p.evaluate(()=>K3.setView(true, true)); await p.waitForTimeout(300);
      await p.evaluate(()=>openBigSnare()); await p.waitForTimeout(500); await p.screenshot({path:raw('snare')}); await p.evaluate(()=>closeBigSnare());
      // fixing by drumming: enter the mode, correct two moments while it plays, and catch it playing
      await p.evaluate(()=>{ __drum.offset=11; resetPointers(); }); await p.click('#editBtn'); await p.click('#edDrum'); await p.waitForTimeout(900);
      await p.evaluate(()=>fixTap({timeStamp:performance.now()}, 5, false)); await p.waitForTimeout(700);
      await p.evaluate(()=>{ const n=performance.now(), x=fixWhen({timeStamp:n}).pos, k=__drum.hits.filter(h=>h.d===0).sort((a,b)=>Math.abs(a.t-x)-Math.abs(b.t-x))[0]; fixTap({timeStamp:n+(k.t-x)*1000}, 8, false); }); await p.waitForTimeout(60);
      // the picture stands on the stroke just drummed, so that it is the same in every language
      await p.evaluate(()=>{ const at=__drum.fix.recent[__drum.fix.recent.length-1].t+0.03+__drum.syncMs/1000; __drum.playing=false; __drum.offset=at; resetPointers(); }); await p.waitForTimeout(300);
      await p.screenshot({path:raw('fix')});
      await p.close();
      // full screen drumming, sideways (upright the app asks to turn the device)
      p=await open(lang, S.h, S.w, S.x);
      await p.evaluate(()=>setDrumMode(true)); await p.waitForTimeout(600);
      await at(p,[4,5,6],8,0.03); await p.screenshot({path:raw('full')});
      if(S.phone){ await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(400); await at(p,[5],30,0.03); await p.screenshot({path:raw('full-top')});
        await p.evaluate(()=>K3.setView(true, true)); }
      for(const [k,d,t] of [['rock',[7,8],8],['eighties',[5],30],['jazz',[3],12]]){ await p.evaluate(k=>setKit(k),k); await p.waitForFunction(()=>K3.photo()==='shown'); await p.waitForTimeout(500); await at(p,d,t,0.03); await p.screenshot({path:raw('kit-'+k)}); }
      await p.close();
      // frame each with its caption
      const W=S.w*S.x, H=S.h*S.x;
      const f=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
      const top=Math.round(H*(S.phone?0.175:0.17)), pad=Math.round(W*(S.phone?0.017:0.013));
      let ih=H-top-Math.round(H*0.022)-2*pad, iw=Math.round(ih*S.w/S.h);
      if(iw>W*0.86){ iw=Math.round(W*0.86); ih=Math.round(iw*S.h/S.w); }
      // on a phone the kit is what counts: a wider phone, running off the bottom of the picture (only the last buttons are cut)
      const bw=Math.round(W*0.92), bh=Math.round(bw*S.h/S.w), big=k=>S.phone && k!=='learn';
      const rad=Math.round(iw*(S.phone?0.085:0.035));
      const T=W*(S.phone?0.068:0.052), T2=W*(S.phone?0.039:0.029);
      const src=k=>'data:image/png;base64,'+fs.readFileSync(raw(k)).toString('base64');
      for(const [i,key] of ORDER(S.phone).entries()){
        const [t1,phoneT2]=CAP[lang][key], t2=!S.phone && key==='hits' ? ANY[lang] : phoneT2;
        const frame=(src,fw,fh,r)=>`<div style="margin:0 auto;width:${fw}px;height:${fh}px;padding:${pad}px;border-radius:${r+pad}px;background:linear-gradient(160deg,#3a3f49,#121418);box-shadow:0 40px 100px rgba(0,0,0,.6),inset 0 0 0 3px rgba(255,255,255,.08)">
          <img src="${src}" style="width:${fw}px;height:${fh}px;display:block;border-radius:${r}px"></div>`;
        let body;
        if(SIDE[key]){
          const list=SIDE[key](S.phone), box=H-top-Math.round(H*0.045), gap=Math.round(H*(list.length>2?0.018:0.035));
          let sw=Math.round(W*0.93)-2*pad, sh=Math.round(sw*S.w/S.h); const most=Math.floor((box-gap*(list.length-1))/list.length)-2*pad; if(sh>most){ sh=most; sw=Math.round(sh*S.h/S.w); }
          body=`<div style="height:${box}px;display:flex;flex-direction:column;justify-content:center;gap:${gap}px">${list.map(k=>frame(src(k),sw,sh,Math.round(sh*(S.phone?0.085:0.035)))).join('')}</div>`;
        } else if(key==='paper'){
          const box=H-top-Math.round(H*0.03), pw=Math.round(W*(S.phone?0.80:0.60)), leaf=(u,css)=>`<img src="${u}" style="position:absolute;width:${pw}px;border-radius:6px;box-shadow:0 30px 90px rgba(0,0,0,.65);${css}">`;
          body=`<div dir="ltr" style="position:relative;height:${box}px">${leaf(sheets[1],`right:${Math.round(W*0.05)}px;bottom:${Math.round(box*0.025)}px;transform:rotate(5deg)`)}${leaf(sheets[0],`left:${Math.round(W*0.05)}px;top:${Math.round(box*0.02)}px;transform:rotate(-3deg)`)}</div>`;
        } else body=big(key) ? frame(src(key),bw,bh,Math.round(bw*0.085)) : frame(src(key),iw,ih,rad);
        await f.setContent(`<html dir="${lang==='he'?'rtl':'ltr'}"><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;
          background:radial-gradient(120% 70% at 50% 0%,#2b2414 0%,#14161c 45%,#0a0b0e 100%);color:#fff">
          <div style="height:${top}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(T2*0.45)}px;text-align:center">
            <div style="font-size:${T}px;font-weight:800;line-height:1.12;white-space:nowrap">${t1}</div>
            <div style="font-size:${T2}px;color:#f5c15a;font-weight:600">${t2}</div></div>
          ${body}</body></html>`);
        await f.evaluate(()=>document.fonts.ready); await f.waitForTimeout(150);
        await f.screenshot({path:`${OUT}/${S.id}-${lang}-${i+1}.png`});
      }
      await f.close(); console.log(S.id, lang, 'ok');
    }
  }
  await b.close(); console.log(errs.length?'page errors: '+errs.join(' | '):'done, no page errors');
})();
