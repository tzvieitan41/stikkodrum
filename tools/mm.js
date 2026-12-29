// node tools/mm.js: writes mm.wat and mm.b64 (needs the npm package wabt), the program behind MM in index.html: mm(a, b, c, m, k, n): C[m][n] = A[m][k] * B[k][n] in 32-bit floats; m a multiple of 4, n of 8. It checks and times it too.
const L=[]; const w=s=>L.push(s);
w(`(module (memory (export "mem") 1)
 (func (export "mm") (param $a i32) (param $b i32) (param $c i32) (param $m i32) (param $k i32) (param $n i32)
  (local $i i32) (local $j i32) (local $p i32) (local $pa i32) (local $pb i32) (local $pc i32) (local $sb i32) (local $sa i32)
  (local $x v128) (local $y v128) (local $s v128) ${[...Array(8)].map((_,i)=>`(local $r${i} v128)`).join(' ')}
  (local.set $sb (i32.shl (local.get $n) (i32.const 2))) (local.set $sa (i32.shl (local.get $k) (i32.const 2)))
  (loop $J
   (local.set $i (i32.const 0))
   (loop $I
    ${[...Array(8)].map((_,i)=>`(local.set $r${i} (v128.const f32x4 0 0 0 0))`).join(' ')}
    (local.set $pa (i32.add (local.get $a) (i32.mul (local.get $i) (local.get $sa))))
    (local.set $pb (i32.add (local.get $b) (i32.shl (local.get $j) (i32.const 2))))
    (local.set $p (local.get $k))
    (loop $P
     (local.set $x (v128.load (local.get $pb))) (local.set $y (v128.load offset=16 (local.get $pb)))`);
for(let r=0;r<4;r++){ let ad='(local.get $pa)'; for(let q=0;q<r;q++) ad=`(i32.add ${ad} (local.get $sa))`;
 w(`     (local.set $s (v128.load32_splat ${ad})) (local.set $r${2*r} (f32x4.add (local.get $r${2*r}) (f32x4.mul (local.get $s) (local.get $x)))) (local.set $r${2*r+1} (f32x4.add (local.get $r${2*r+1}) (f32x4.mul (local.get $s) (local.get $y))))`); }
w(`     (local.set $pa (i32.add (local.get $pa) (i32.const 4))) (local.set $pb (i32.add (local.get $pb) (local.get $sb)))
     (br_if $P (local.tee $p (i32.sub (local.get $p) (i32.const 1)))))
    (local.set $pc (i32.add (local.get $c) (i32.add (i32.mul (local.get $i) (local.get $sb)) (i32.shl (local.get $j) (i32.const 2)))))`);
for(let r=0;r<4;r++) w(`    (v128.store (local.get $pc) (local.get $r${2*r})) (v128.store offset=16 (local.get $pc) (local.get $r${2*r+1}))${r<3?' (local.set $pc (i32.add (local.get $pc) (local.get $sb)))':''}`);
w(`    (br_if $I (i32.lt_u (local.tee $i (i32.add (local.get $i) (i32.const 4))) (local.get $m))))
   (br_if $J (i32.lt_u (local.tee $j (i32.add (local.get $j) (i32.const 8))) (local.get $n))))))`);
require('fs').writeFileSync('mm.wat',L.join('\n'));
require('wabt')().then(W=>{ const m=W.parseWat('mm.wat',L.join('\n'),{simd:true}); const b=m.toBinary({}).buffer; require('fs').writeFileSync('mm.b64',Buffer.from(b).toString('base64')); console.log(b.length,'bytes');
 const I=new WebAssembly.Instance(new WebAssembly.Module(b)); I.exports.mem.grow(200); const F=new Float32Array(I.exports.mem.buffer);
 const t=(m,k,n)=>{ const A=0,B=m*k,C=B+k*n; for(let i=0;i<C;i++) F[i]=Math.random()-.5; I.exports.mm(0,4*B,4*C,m,k,n); let e=0; for(let i=0;i<m;i++) for(let j=0;j<n;j++){ let s=0; for(let p=0;p<k;p++) s+=F[i*k+p]*F[B+p*n+j]; e=Math.max(e,Math.abs(s-F[C+i*n+j])); } const T=performance.now(); let r=0; while(performance.now()-T<300){ I.exports.mm(0,4*B,4*C,m,k,n); r++; } console.log(m,k,n,'error',e.toExponential(1),(r*m*k*n/((performance.now()-T)*1e6)).toFixed(1),'GMAC/s'); };
 t(16,27,576); t(24,144,288); t(24,216,72); t(64,1728,8); t(64,1728,16); t(288,96,96); });
