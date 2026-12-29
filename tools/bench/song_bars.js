// node song_bars.js HITS OUT PART OF   (beats and bars of every song, from its hits)
const fs=require('fs'),vm=require('vm'); const h=fs.readFileSync(require('path').join(__dirname,'../../index.html'),'utf8'); const a=h.indexOf('<script id="dsp"'),b=h.indexOf('>',a)+1,c=h.indexOf('</script>',b);
const ctx={self:{},console,Float64Array,Uint8Array,Int32Array,Float32Array,Math}; vm.createContext(ctx); vm.runInContext(h.slice(b,c)+';this.TB=trackBars;',ctx);
const D=JSON.parse(fs.readFileSync(process.argv[2])), k=+process.argv[4], n=+process.argv[5], out={};
D.forEach((H,i)=>{ if(i%n!==k||H.length<8) return; const r=ctx.TB(H.map(x=>({t:x[0],d:x[1]})),H[H.length-1][0]+1); out[i]=r?[r.beats.map(x=>+x.toFixed(3)),r.down]:null; });
fs.writeFileSync(process.argv[3]+'-'+k+'.json',JSON.stringify(out));
