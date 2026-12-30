// The song model (songNet) and what is written from it (writeHits), with the weights that ship: node test/song.js
// test/data/song-ref.json: made-up attacks and what the training code answers on them (tools/bench/seq.py reference; again after every new model)
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),html=fs.readFileSync(root+'/index.html','utf8'); let a=html.indexOf('<script id="dsp"'); a=html.indexOf('>',a)+1; const src=html.slice(a,html.indexOf('</script>',a));
const load=s=>new Function('self',s.replace("'use strict';",'')+';return {songNet:songNet, writeHits:writeHits, MODEL:MODEL, K:SR/HOP};')({}); const fast=load(src), plain=load(src.replace('new WebAssembly.Instance','new WebAssembly.None'));
const ref=JSON.parse(fs.readFileSync(__dirname+'/data/song-ref.json','utf8')), apps=JSON.parse(fs.readFileSync(root+'/models/htd/hits.json','utf8')); let bad=0; const ok=(x,t)=>{ console.log((x?'ok   ':'FAIL ')+t); if(!x) bad++; };
const far=(A,B)=>{ let e=0; A.forEach((v,i)=>v.forEach((p,c)=>{ e=Math.max(e,Math.abs(p-B[i][c])); })); return e; }, B={beats:ref.beats,down:ref.down};
for(const [w,M] of [['the apps',apps],['the site',fast.MODEL]]) for(const [h,m] of [['fast',fast],['plain',plain]]){
  const e=far(m.songNet(ref.E,ref.R,ref.T,B,M.song),ref.P), e0=far(m.songNet(ref.E,ref.R,ref.T,null,M.song),ref.nobeats); ok(e<2e-3 && e0<2e-3, w+', '+h+': as the training code, '+e.toExponential(1)+', without beats '+e0.toExponential(1)); }
// a longer song: every attack hears 80 on each side, so what happens far away changes nothing, and blocks of 64 make no seams
{ const n=400, T=[],E=[],R=[],b=[]; for(let i=0;i<n;i++){ T.push(+(i*.25+.2).toFixed(3)); E.push(ref.E[i%7]); R.push(ref.R[i%7]); } for(let t=.2;t<101;t+=.5) b.push(t); const P=fast.songNet(E,R,T,{beats:b,down:0},apps.song), E2=E.map((v,i)=>i>390?v.map(x=>x*3):v), Q=fast.songNet(E2,R,T,{beats:b,down:0},apps.song);
  const reach=80*Object.keys(apps.song).filter(k=>/n1.bias$/.test(k)).length; ok(far(P.slice(0,390-reach),Q.slice(0,390-reach))<1e-6 && far(P.slice(380),Q.slice(380))>1e-4, 'only what is near is heard'); }
// what is written
const N=apps.second, K=fast.K, ev=(n,f)=>Array.from({length:n},(_,i)=>({t:(.5+i*.25)*K,vs:[1,1,1,1],ax:new Array(30).fill(0),x:[],p:f(i)})), beats=Array.from({length:120},(_,i)=>.5+i*.5), put=(n,f)=>{ const e=ev(n,f); return fast.writeHits(e,e.map(x=>x.p),{beats,down:0},N).map(h=>({i:Math.round((h.t-.5)/.25),d:h.d})); }, z=o=>{ const p=[.02,.02,.02,.02,.02,.02,.02,.02,.02]; for(const k in o) p[k]=o[k]; return p; }, count=(H,...d)=>H.filter(h=>d.includes(h.d)).length;
let H=put(64,i=>z({2:.9,0:i%8===0?.95:.02,1:i%8===4?.95:.02})); ok(count(H,2)===64&&count(H,0)===8&&count(H,1)===8&&H.length===80,'a plain beat is written as it is');
H=put(64,i=>z(i%5===3?{2:.3,7:.7}:{2:.85,7:.2})); ok(count(H,7)===0&&count(H,2)===64,'one hand, one cymbal: a stroke here and there that sounds like the ride stays on the hi-hat');
H=put(64,i=>z(i<32?{2:.9,7:.05}:{2:.05,7:.9})); ok(count(H,2)===32&&count(H,7)===32,'a real change to the ride is written');
H=put(64,()=>z({2:.2,3:.9})); ok(count(H,3)===0&&count(H,2)===64,'a hi-hat that rings at every stroke is this song\'s usual one'); H=put(64,i=>z(i%4===3?{3:.9}:{2:.9})); ok(count(H,3)===16&&count(H,2)===48,'open ones among closed ones stay open');
H=put(128,i=>z((i*7919+(i>>2)*31)%5<3?{3:.9}:{2:.9})); ok(count(H,3)<8&&count(H,2)>120,'a loose hi-hat, heard now open and now closed, is written as one: '+count(H,3)+' open');
H=put(16,i=>z(i>11?{4:.4,5:.35,6:.35}:{2:.9})); ok(count(H,4,5,6)===4,'surely a tom, but not surely which: one of them is written'); H=put(16,()=>z({0:.95,4:.3,5:.3,6:.3})); ok(count(H,4,5,6)===0,'on a kick more is asked for');
console.log(bad?bad+' failed':'all passed'); process.exit(bad?1:0);
