// CI only, in the iPhone simulator build (scripts/build-ios.sh with AUTOTEST=1; never in an App Store build).
// The app opens a song by itself through the whole pipeline (drum separation, analysis), plays it, turns on
// "drums only", and prints each result as one "AUTOTEST <step> {json}" line, which Capacitor sends to the log.
(function(){
  var t0=Date.now(), errs=[];
  window.addEventListener('error', function(e){ errs.push(String(e.message||e)); });
  window.addEventListener('unhandledrejection', function(e){ errs.push('promise: '+String(e.reason && e.reason.message || e.reason)); });
  var log=function(step, o){ console.log('AUTOTEST '+step+' '+JSON.stringify(o)); };
  var wait=function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
  var until=async function(f, ms){ var t=Date.now(); while(Date.now()-t<ms){ try{ if(f()) return true; }catch(e){} await wait(250); } return false; };
  var simd=function(){ try{ return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); }catch(e){ return false; } };
  window.addEventListener('load', async function(){
    log('start', {ua:navigator.userAgent, url:location.href, cores:navigator.hardwareConcurrency||null, memory:navigator.deviceMemory||null,
      wasm:typeof WebAssembly==='object', simd:simd(), worker:typeof Worker!=='undefined', caches:typeof caches, audioSession:!!navigator.audioSession,
      platform:(window.Capacitor&&Capacitor.getPlatform)?Capacitor.getPlatform():'none'});
    await wait(7000);                                  // the welcome screen is photographed here
    try{ closeIntro(); }catch(e){ errs.push('closeIntro: '+e.message); }
    await wait(1500);
    var blob=await (await fetch('demo/demo.mp3')).blob();
    var f=new File([blob], 'autotest.mp3', {type:'audio/mpeg'});   // a plain file: the full pipeline, not the demo's notes
    var t1=Date.now(), maxW=0, iv=setInterval(function(){ var n=(__drum.sepWorkers||[]).length; if(n>maxW) maxW=n; }, 200);
    loadFile(f);
    var ok=await until(function(){ return !__drum.loading && document.getElementById('overlay').hidden; }, 600000);
    clearInterval(iv);
    log('song', {ok:ok, seconds:(Date.now()-t1)/1000, duration:Math.round(__drum.duration||0), hits:(__drum.hits||[]).length,
      separation:!!__drum.sepOk, why:__drum.sepWhy||'', copies:maxW, message:document.getElementById('msg').textContent});
    document.getElementById('playBtn').click();
    await wait(4000);
    log('play', {playing:!!__drum.playing, ctx:__drum.ctx && __drum.ctx.state, position:+(heardPos(performance.now())||0).toFixed(2)});
    var t2=Date.now(); setListen('drums');
    var ok2=await until(function(){ return !!__drum.clean; }, 300000);
    log('drumsOnly', {ok:ok2, seconds:(Date.now()-t2)/1000});
    await wait(2500);                                  // the kit, playing, is photographed here
    log('done', {errors:errs, seconds:(Date.now()-t0)/1000}); window.__doneFlag=true;
  });
})();
