// A stroke of a fill that was not written, or as an unsure snare, and rings on one of the song's toms (missedToms in the worker).   node test/missed-toms.js
const h=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8'), cut=(a,b)=>h.slice(h.indexOf(a),h.indexOf(b,h.indexOf(a))), HOP=1, SR=44100;
eval(cut('function missedToms(','\nfunction analyze(')+';global.missedToms=missedToms;'); let bad=0; const ok=(c,n,x)=>{ console.log((c?'ok   ':'FAIL ')+n, x===undefined?'':JSON.stringify(x)); if(!c) bad++; };
const sr=SR/8, L=new Float32Array(sr*40|0), ev=[], hits=[], P=[]; let r=7; const rnd=()=>(r=r*16807%2147483647)/2147483647-.5;
const add=(t,f,d,p)=>{ let ph=0; for(let i=0;i<sr*.25;i++){ const u=i/sr; ph+=2*Math.PI*f*(1-.06*(1-Math.exp(-u/.05)))/sr; L[(t*sr|0)+i]+=(Math.sin(ph)*.3+rnd()*.02)*Math.exp(-u/.05); } ev.push({t:t*SR}); if(d) hits.push({t:ev[ev.length-1].t/SR,d}); const q=[0,0,0,0,0,0,0,0,0,0]; Object.keys(p).forEach(k=>q[k]=p[k]); P.push(q); return ev.length-1; };
for(let k=0;k<20;k++) add(1+k,205,1,{1:.95});
const want={}; [22,26,30].forEach((t,k)=>{ want[add(t,150,0,{1:.22,4:.03})]=4; add(t+.24,160,4,{4:.9}); add(t+.48,125,5,{5:.8}); add(t+.72,80,6,{6:.9}); });
want[add(33,80,1,{1:.5,6:.04})]=6; add(33.3,160,4,{4:.9});
const sure=add(35,128,1,{1:.96}), far=add(38.5,160,0,{1:.2}), faint=add(33.6,160,0,{1:.05}); add(35.3,125,5,{5:.8});
const out=missedToms(ev,hits,P,{sr,ch:[L,L]}), got={}; out.forEach(o=>got[o[0]]=o[1]);
ok(JSON.stringify(got)===JSON.stringify(want),'the missing strokes, each on its tom',[got,want]); ok(!(sure in got),'a sure snare stays a snare'); ok(!(far in got),'nothing far from a fill'); ok(!(faint in got),'nothing the model did not hear'); process.exit(bad?1:0);
