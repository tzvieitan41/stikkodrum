// What the detector does to the sound around the drums (index.html's worker, no browser): a song that fades out is made loud
// again to its end, and a crash that does not ring in the drum track is none (trumpets, an "s" of the singer).
// Run from the project folder: node test/horns.js
const fs=require('fs'), html=fs.readFileSync('index.html','utf8'), i=html.indexOf('<script id="dsp"'), src=html.slice(html.indexOf('>',i)+1, html.indexOf('</script>',i));
const W=new Function('self','postMessage','atob',src+';return {liftFade,dryCrashes,handDrums,lowToms,HOP,SR};')({},()=>{},s=>Buffer.from(s,'base64').toString('binary'));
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
{ const x=new Float32Array(24*sr), mix=new Float32Array(24*sr), hits=[], put=(t,a,tau,f,only)=>{ for(let k=0;k<1.2*sr&&t*sr+k<x.length;k++){ const v=a*f(k/sr)*Math.exp(-k/(tau*sr)); mix[Math.floor(t*sr)+k]+=v; x[Math.floor(t*sr)+k]+=v*(only||1); } };
  for(let t=1;t<22;t+=.5){ const z=[4,8,12,16].indexOf(t); if(z<0){ put(t,.2,.03,rnd); hits.push({t,d:2}); } else { if(z===0) put(t,.25,.6,rnd); else if(z===3) put(t,.25,.09,rnd); else { put(t,.2,.01,rnd); put(t,.08,.3,s=>{ let v=0; for(let h=1;h<40;h++) v+=Math.sin(2*Math.PI*350*h*s)/Math.sqrt(h); return v; },.1); } hits.push({t,d:8}); } }
  const ev=hits.map(h=>({t:Math.round(h.t*W.SR/W.HOP)})); hits.forEach((h,k)=>h.t=ev[k].t*W.HOP/W.SR); const C=W.dryCrashes(ev,hits,{x,sr},{x:mix,sr}).map(k=>Math.round(hits[k].t)); ok(C+''==='8,12','the crash that rings stays, and so does the short one; the two trumpet stabs go',C); }
// a snare on 2 and 4 with soft notes between, and a conga in two of its bars
{ const go=(conga)=>{ const x=new Float32Array(34*sr), hits=[], put=(t,a,tau,f)=>{ for(let k=0;k<.6*sr;k++) x[Math.floor(t*sr)+k]+=a*f(k/sr)*Math.exp(-k/(tau*sr)); }, sine=f=>s=>Math.sin(2*Math.PI*f*s);
    const snare=(t,v)=>{ put(t,.4*v,.03,sine(188)); put(t,.12*v,.05,rnd); hits.push({t,d:1,w:'snare'}); };
    for(let b=0;b<8;b++){ const t=1+b*4; snare(t+1,1); snare(t+3,1); snare(t+1.75,.12); snare(t+2.25,.12); if(conga&&(b===4||b===5)) [.5,1.5,2.5,2.75].forEach(q=>{ put(t+q,.12,.15,sine(250)); put(t+q,.01,.01,rnd); hits.push({t:t+q,d:1,w:'conga'}); }); if(b===0){ put(t+.5,.12,.15,sine(250)); hits.push({t:t+.5,d:1,w:'one'}); } }
    hits.sort((a,b)=>a.t-b.t); const ev=hits.map(h=>({t:Math.round(h.t*W.SR/W.HOP)})); hits.forEach((h,k)=>h.t=ev[k].t*W.HOP/W.SR); const r={}; W.handDrums(ev,hits,{x,sr}).forEach(k=>r[hits[k].w]=(r[hits[k].w]||0)+1); return JSON.stringify(r); };
  ok(go(true)==='{"conga":8}'&&go(false)==='{}','a conga between the snares goes, and nothing of the snare: '+go(true)+' '+go(false)); }
// toms that were written as a snare: one low note that falls as it rings. Not a bass note under a hi-hat, and not a tom's ring under the next hi-hat
{ const x=new Float32Array(40*sr), hits=[], put=(t,a,tau,f)=>{ let ph=0; for(let k=0;k<.9*sr;k++){ ph+=2*Math.PI*f(k/sr)/sr; x[Math.floor(t*sr)+k]+=a*Math.sin(ph)*Math.exp(-k/(tau*sr)); } }, noise=(t,a,tau)=>{ for(let k=0;k<.3*sr;k++) x[Math.floor(t*sr)+k]+=a*rnd()*Math.exp(-k/(tau*sr)); };
  for(let b=0;b<9;b++){ const t=1+b*4; [0,2].forEach(q=>{ put(t+q,.5,.08,s=>52+60*Math.exp(-s/.02)); hits.push({t:t+q,d:0,w:'kick'}); }); [1,3].forEach(q=>{ put(t+q,.35,.04,()=>200); noise(t+q,.15,.05); hits.push({t:t+q,d:1,w:'snare'}); }); }
  [[8.5,137],[8.75,137],[20.5,99],[24.5,137]].forEach(([t,f])=>{ put(t,.4,.2,s=>f*(.88+.12*Math.exp(-s/.06))); noise(t,.02,.01); hits.push({t,d:t===24.5?4:1,w:'tom'+f}); });
  hits.push({t:20.75,d:2,w:'hat over the ring'}); noise(20.75,.1,.02); put(28.5,.2,.6,()=>98); noise(28.5,.1,.02); hits.push({t:28.5,d:2,w:'hat over a bass note'});
  hits.sort((a,b)=>a.t-b.t); const ev=hits.map(h=>({t:Math.round(h.t*W.SR/W.HOP)})); hits.forEach((h,k)=>h.t=ev[k].t*W.HOP/W.SR); const P=hits.map(h=>{ const p=[0,0,0,0,0,0,0,0,0]; p[h.d]=.9; if(h.d===0) p[0]=1; if(h.w==='tom137') p[4]=.2; if(h.w==='tom99') p[6]=.3; if(h.d===2) p[6]=.12; return p; });
  const r=W.lowToms(ev,hits,P,{x,sr},[.5,.5,.5,.5,.6,.8,.5,.5,.5]).map(o=>hits[o[0]].w+'>'+o[1]).sort().join(' '); ok(r==='tom137>4 tom137>4 tom99>6','toms written as a snare are toms again, and nothing else is: '+r); }
console.log(bad?bad+' FAILED':'all passed'); process.exit(bad?1:0);
