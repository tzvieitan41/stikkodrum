// What the detector does to the sound around the drums (index.html's worker, no browser): a song that fades out is made loud
// again to its end, and a crash that does not ring in the drum track is none (trumpets, an "s" of the singer).
// Run from the project folder: node test/horns.js
const fs=require('fs'), html=fs.readFileSync('index.html','utf8'), i=html.indexOf('<script id="dsp"'), src=html.slice(html.indexOf('>',i)+1, html.indexOf('</script>',i));
const W=new Function('self','postMessage','atob',src+';return {liftFade,dryCrashes,HOP,SR};')({},()=>{},s=>Buffer.from(s,'base64').toString('binary'));
let bad=0; const ok=(c,m,x)=>{ console.log((c?'ok   ':'FAIL ')+m+(c?'':' '+JSON.stringify(x))); if(!c) bad++; }, sr=44100; let q=7; const rnd=()=>(q=q*16807%2147483647)/1073741823.5-1;
const db=(x,a,b)=>{ let s=0; for(let k=Math.floor(a*sr);k<b*sr;k++) s+=x[k]*x[k]; return 10*Math.log10(s/((b-a)*sr)+1e-12); };
// strokes every half second; g: dB at a time
const strokes=(sec,g)=>{ const x=new Float32Array(sec*sr); for(let t=.25;t<sec-.3;t+=.5) for(let k=0;k<.12*sr;k++) x[Math.floor(t*sr)+k]+=.3*rnd()*Math.exp(-k/(.02*sr)); if(g) for(let k=0;k<x.length;k++) x[k]*=Math.pow(10,g(k/sr)/20); return x; };
let x=strokes(80,t=>t>55?-(t-55)*1.2:0), y=Int16Array.from(x,v=>v*20000), was=db(x,68,74); W.liftFade({samples:x,sr,mix:y,msr:sr});
ok(was<db(x,20,40)-12 && Math.abs(db(x,68,74)-db(x,20,40))<4 && Math.abs(db(y.map(v=>v),68,74)-db(y,20,40))<4,'a fade of 25 s: as loud as before to its end, the drum track and the song',[was,db(x,68,74),db(x,20,40)]);
const same=(name,x)=>{ const c=x.slice(); W.liftFade({samples:x,sr,mix:null}); ok(x.every((v,k)=>v===c[k]),name); };
same('no fade: nothing changes',strokes(60)); same('a quiet last part: nothing changes',strokes(60,t=>t>40?-9:0)); same('a quiet middle: nothing changes',strokes(60,t=>t>20&&t<35?-20:0));
{ const x=strokes(60,t=>t>48?-120:0); for(let k=48*sr;k<x.length;k++) x[k]+=.2*rnd()*Math.exp(-(k/sr-48)/1.6); same('the last chord rings for 10 s: nothing changes',x); }
// hi-hats, a crash that rings, a trumpet stab with a kick, an "s"
{ const x=new Float32Array(20*sr), hits=[], put=(t,a,tau,f)=>{ for(let k=0;k<1.2*sr&&t*sr+k<x.length;k++) x[Math.floor(t*sr)+k]+=a*f(k/sr)*Math.exp(-k/(tau*sr)); };
  for(let t=1;t<18;t+=.5){ const z=[4,8,12].indexOf(t); if(z<0){ put(t,.2,.03,rnd); hits.push({t,d:2}); } else { if(z===0) put(t,.25,.6,rnd); else { put(t,.2,.01,rnd); put(t,.08,.3,s=>{ let v=0; for(let h=1;h<40;h++) v+=Math.sin(2*Math.PI*350*h*s)/Math.sqrt(h); return v; }); } hits.push({t,d:8}); } }
  const ev=hits.map(h=>({t:Math.round(h.t*W.SR/W.HOP)})); hits.forEach((h,k)=>h.t=ev[k].t*W.HOP/W.SR); const C=W.dryCrashes(ev,hits,{x,sr}).map(k=>Math.round(hits[k].t)); ok(C+''==='8,12','the crash that rings stays, the two trumpet stabs go',C); }
console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0);
