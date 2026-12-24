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
const CAP={
  he:[['רואים כל מכה של התופים','בכל שיר שתבחרו מהטלפון'],['תווי תופים שזזים עם השיר','ידיים למעלה, רגליים למטה'],['מאטים ומתרגלים בלופ','בלי לשנות את גובה הצליל'],
      ['מבט מלמעלה','כמו תמונה של מערכת תופים'],['מתופפים על כל המסך','מערכת גדולה שעונה מיד'],['מכה לא נכונה? תופפו אותה','מתקנים תוך כדי השיר'],['סנר עם כל הצלילים','רימשוט, קרוס סטיק, באז ורול']],
  en:[['See every drum hit','in any song on your phone'],['Drum notation that moves','hands up, feet down'],['Slow down and loop','without changing the pitch'],
      ['See it from above','like a photo of a real kit'],['Play on the full screen','a big kit that answers at once'],['A wrong hit? Drum it','fix it while the song plays'],['A snare with every sound','rimshot, cross-stick, buzz and roll']],
  es:[['Mira cada golpe','en cualquier canción de tu teléfono'],['Partitura en movimiento','manos arriba, pies abajo'],['Más lento y en bucle','sin cambiar el tono'],
      ['Mírala desde arriba','como la foto de una batería real'],['Toca a pantalla completa','una batería grande que responde al instante'],['¿Un golpe mal? Tócalo','corrige mientras suena la canción'],['Una caja completa','rimshot, cross-stick, buzz y redoble']],
  pt:[['Veja cada batida','em qualquer música do seu celular'],['Partitura em movimento','mãos em cima, pés embaixo'],['Mais devagar e em loop','sem mudar o tom'],
      ['Veja de cima','como a foto de uma bateria real'],['Toque em tela cheia','uma bateria grande que responde na hora'],['Batida errada? Toque','corrija enquanto a música toca'],['Uma caixa completa','rimshot, cross-stick, buzz e rulo']]};
const SHOTS=CAP.he.length;
const SIDEWAYS=4;    // on a phone, shot 5 (full screen drumming) is two sideways screens: angled and from above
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
      await at(p,[1],12,0.03); await p.screenshot({path:raw(1)});
      await p.click('#notesBtn'); await at(p,[1],16.5,0.03); await p.screenshot({path:raw(2)}); await p.click('#notesBtn');
      await p.evaluate(()=>{ __drum.rate=0.75; document.getElementById('speedVal').textContent='75%'; document.getElementById('speedBtn').classList.add('on'); __drum.loop={a:10.05,b:19.65}; paintLoop(); paintTempo(); });
      await at(p,[0],14,0.02); await p.screenshot({path:raw(3)});
      await p.evaluate(()=>{ __drum.rate=1; document.getElementById('speedVal').textContent='100%'; document.getElementById('speedBtn').classList.remove('on'); __drum.loop=null; paintLoop(); paintTempo(); });
      await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(300); await at(p,[7,8],20,0.02); await p.screenshot({path:raw(4)});
      await p.evaluate(()=>K3.setView(true, true)); await p.waitForTimeout(300);
      await p.evaluate(()=>openBigSnare()); await p.waitForTimeout(500); await p.screenshot({path:raw(7)}); await p.evaluate(()=>closeBigSnare());
      // fixing by drumming: enter the mode, correct two moments while it plays, and catch it playing
      await p.evaluate(()=>{ __drum.offset=18; resetPointers(); }); await p.click('#editBtn'); await p.click('#edDrum'); await p.waitForTimeout(900);
      await p.evaluate(()=>fixTap({timeStamp:performance.now()}, 5, false)); await p.waitForTimeout(700);
      await p.evaluate(()=>fixTap({timeStamp:performance.now()}, 8, false)); await p.waitForTimeout(350);
      await p.screenshot({path:raw(6)});
      await p.close();
      // full screen drumming, sideways (upright the app asks to turn the device)
      p=await open(lang, S.h, S.w, S.x);
      await p.evaluate(()=>setDrumMode(true)); await p.waitForTimeout(600);
      await at(p,[4,5,6],8,0.03); await p.screenshot({path:raw(5)});
      if(S.phone){ await p.evaluate(()=>K3.setView(false, true)); await p.waitForTimeout(400); await at(p,[7,8],20,0.02); await p.screenshot({path:raw('5b')});
        await p.evaluate(()=>K3.setView(true, true)); }
      await p.close();
      // frame each with its caption
      const W=S.w*S.x, H=S.h*S.x;
      const f=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});
      const top=Math.round(H*(S.phone?0.175:0.17)), pad=Math.round(W*(S.phone?0.017:0.013));
      let ih=H-top-Math.round(H*0.022)-2*pad, iw=Math.round(ih*S.w/S.h);
      if(iw>W*0.86){ iw=Math.round(W*0.86); ih=Math.round(iw*S.h/S.w); }
      const rad=Math.round(iw*(S.phone?0.085:0.035));
      const T=W*(S.phone?0.068:0.052), T2=W*(S.phone?0.039:0.029);
      for(let i=1;i<=(S.phone?SHOTS:SHOTS-1);i++){   // the big snare screen is mostly empty on an iPad: left out
        const img='data:image/png;base64,'+fs.readFileSync(raw(i)).toString('base64'); const [t1,t2]=CAP[lang][i-1];
        const frame=(src,fw,fh,r)=>`<div style="margin:0 auto;width:${fw}px;height:${fh}px;padding:${pad}px;border-radius:${r+pad}px;background:linear-gradient(160deg,#3a3f49,#121418);box-shadow:0 40px 100px rgba(0,0,0,.6),inset 0 0 0 3px rgba(255,255,255,.08)">
          <img src="${src}" style="width:${fw}px;height:${fh}px;display:block;border-radius:${r}px"></div>`;
        let body=frame(img,iw,ih,rad);
        if(!S.phone && i-1===SIDEWAYS){
          const sw=Math.round(W*0.93)-2*pad, sh=Math.round(sw*S.w/S.h);
          body=`<div style="height:${H-top-Math.round(H*0.06)}px;display:flex;flex-direction:column;justify-content:center">${frame(img,sw,sh,Math.round(sh*0.035))}</div>`;
        }
        if(S.phone && i-1===SIDEWAYS){
          const sw=Math.round(W*0.93)-2*pad, sh=Math.round(sw*S.w/S.h), r=Math.round(sh*0.085);
          const img2='data:image/png;base64,'+fs.readFileSync(raw('5b')).toString('base64');
          body=`<div style="height:${H-top-Math.round(H*0.06)}px;display:flex;flex-direction:column;justify-content:center;gap:${Math.round(H*0.035)}px">${frame(img,sw,sh,r)}${frame(img2,sw,sh,r)}</div>`;
        }
        await f.setContent(`<html dir="${lang==='he'?'rtl':'ltr'}"><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;font-family:'Segoe UI',Arial,sans-serif;
          background:radial-gradient(120% 70% at 50% 0%,#2b2414 0%,#14161c 45%,#0a0b0e 100%);color:#fff">
          <div style="height:${top}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(T2*0.45)}px;text-align:center">
            <div style="font-size:${T}px;font-weight:800;line-height:1.12;white-space:nowrap">${t1}</div>
            <div style="font-size:${T2}px;color:#f5c15a;font-weight:600">${t2}</div></div>
          ${body}</body></html>`);
        await f.evaluate(()=>document.fonts.ready); await f.waitForTimeout(150);
        await f.screenshot({path:`${OUT}/${S.id}-${lang}-${i}.png`});
      }
      await f.close(); console.log(S.id, lang, 'ok');
    }
  }
  await b.close(); console.log(errs.length?'page errors: '+errs.join(' | '):'done, no page errors');
})();
