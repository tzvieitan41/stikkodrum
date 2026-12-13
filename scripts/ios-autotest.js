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
    // native extras: a haptic tap, and "Open in StikkoDrum" with the song the check put in the Inbox
    try{ var H=Capacitor.Plugins.Haptics; await H.impact({style:'LIGHT'}); log('haptics', {ok:true}); }catch(e){ log('haptics', {ok:false, error:String(e.message||e)}); }
    try{
      var u=await Capacitor.Plugins.Filesystem.getUri({directory:'DOCUMENTS', path:'Inbox/shared-test.mp3'});
      var before=__drum.songName, t3=Date.now(); openShared(u.uri);
      var ok3=await until(function(){ return __drum.songName==='shared-test.mp3' && !__drum.loading && document.getElementById('overlay').hidden; }, 300000);
      var left=null; try{ await Capacitor.Plugins.Filesystem.stat({path:u.uri}); left=true; }catch(e){ left=false; }
      log('openIn', {ok:ok3, seconds:(Date.now()-t3)/1000, song:__drum.songName, hits:(__drum.hits||[]).length, inboxCopyLeft:left});
    }catch(e){ log('openIn', {ok:false, error:String(e.message||e)}); }
    // the "open from" chooser, and our native Music library picker: shown (photographed), then closed
    try{
      document.getElementById('file').click(); await wait(600);
      log('chooser', {shown:!document.getElementById('srcSheet').hidden}); document.getElementById('srcDone').click();
      var avail=!!(Capacitor.isPluginAvailable && Capacitor.isPluginAvailable('MusicPicker'));
      if(avail){
        var MP=Capacitor.Plugins.MusicPicker;
        var res=MP.pick({prompt:'StikkoDrum self-test'}).then(function(r){ return {resolved:r}; }, function(e){ return {code:e.code, message:e.message}; });
        var early=await Promise.race([res, wait(6000).then(function(){ return null; })]);
        log('musicShown', {available:true, endedEarly:early});
        await wait(9000); await MP.close();
        log('music', await res);
      } else log('music', {available:false});
    }catch(e){ log('music', {error:String(e.message||e)}); }
    // "Listen to a song": the app's own recorder (the simulator may have no microphone: NO_INPUT is fine)
    try{
      if(Capacitor.isPluginAvailable && Capacitor.isPluginAvailable('Listen')){
        var LN=Capacitor.Plugins.Listen, r0;
        try{ r0=await LN.start(); }catch(e){ r0={code:e.code, message:e.message}; }
        if(r0 && r0.sampleRate){
          await wait(3000); var st=await LN.status(), kept=await LN.stop({keep:true, from:0, to:2}), size=null;
          try{ size=(await Capacitor.Plugins.Filesystem.stat({path:kept.path})).size; await Capacitor.Plugins.Filesystem.deleteFile({path:kept.path}); }catch(e){ size='stat failed: '+(e.message||e); }
          log('listen', {started:true, sampleRate:r0.sampleRate, samples:st.samples, blocks:(st.db||[]).length, kept:kept.path, size:size});
        } else log('listen', {started:false, result:r0});
      } else log('listen', {available:false});
    }catch(e){ log('listen', {error:String(e.message||e)}); }
    log('done', {errors:errs, seconds:(Date.now()-t0)/1000}); window.__doneFlag=true;
  });
})();
