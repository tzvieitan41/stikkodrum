// The stage: a drummer and a drum kit in real-time 3D (WebGL2, no library), seen from any side.
// Every position is worked out from the time in the song and the list of hits, so it stays right when slowed down or skipped.
// Stage3D(canvas, data): data = {kit, kitBin, man, manBin, face}. Units: metres; x = the drummer's left, y = towards him, z = up.
"use strict";
function Stage3D(V, D){
// ---------- vectors and matrices (column-major) ----------
function add(a,b){ return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]; } function sub(a,b){ return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; } function mul(a,k){ return [a[0]*k,a[1]*k,a[2]*k]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; } function len(a){ return Math.sqrt(dot(a,a)); } function unit(a){ return mul(a,1/(len(a)||1)); } function mix(a,b,k){ return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function mm(a,b){ var o=new Float32Array(16); for(var c=0;c<4;c++) for(var r=0;r<4;r++) o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return o; }
function frameOf(x,y,z,p){ return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,p[0],p[1],p[2],1]); }
var ID=frameOf([1,0,0],[0,1,0],[0,0,1],[0,0,0]);
function rotAbout(p,ax,a){ var c=Math.cos(a),s=Math.sin(a),t=1-c,x=ax[0],y=ax[1],z=ax[2], X=[t*x*x+c,t*x*y+s*z,t*x*z-s*y],Y=[t*x*y-s*z,t*y*y+c,t*y*z+s*x],Z=[t*x*z+s*y,t*y*z-s*x,t*z*z+c], q=add(add(mul(X,p[0]),mul(Y,p[1])),mul(Z,p[2])); return frameOf(X,Y,Z,sub(p,q)); }
function look(e,t){ var f=unit(sub(t,e)), r=unit(cross(f,Math.abs(f[2])>.995?[0,1,0]:[0,0,1])), u=cross(r,f); return new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot(r,e),-dot(u,e),dot(f,e),1]); }
function persp(fy,as,n,f){ var t=1/Math.tan(fy/2); return new Float32Array([t/as,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]); }
function at(M,p){ return [M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12],M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13],M[2]*p[0]+M[6]*p[1]+M[10]*p[2]+M[14]]; }
function mat3(M){ return [[M[0],M[1],M[2]],[M[4],M[5],M[6]],[M[8],M[9],M[10]]]; }
// a turn is three columns; map3: the turn that takes direction a with side u to direction b with side v
function turn(ax,a){ return mat3(rotAbout([0,0,0],ax,a)); }
function r3(R,v){ return [R[0][0]*v[0]+R[1][0]*v[1]+R[2][0]*v[2],R[0][1]*v[0]+R[1][1]*v[1]+R[2][1]*v[2],R[0][2]*v[0]+R[1][2]*v[1]+R[2][2]*v[2]]; }
function r33(A,B){ return [r3(A,B[0]),r3(A,B[1]),r3(A,B[2])]; }
function swing(a,b){ var c=cross(a,b), n=len(c); return n<1e-6?mat3(ID):turn(mul(c,1/n),Math.atan2(n,dot(a,b))); }
function flat(v,n){ return unit(sub(v,mul(n,dot(v,n)))); }
function map3(a,u,b,v){ var w=cross(a,u), z=cross(b,v), o=[]; for(var c=0;c<3;c++) o.push(add(add(mul(b,a[c]),mul(v,u[c])),mul(z,w[c]))); return o; }
function hang(R,from,to){ return frameOf(R[0],R[1],R[2],sub(to,r3(R,from))); }
function ang(a,b,n){ return Math.atan2(dot(cross(a,b),n),dot(a,b)); }
function ease(x){ return x*x*(3-2*x); } function pulse(a,k){ return a?a.v*Math.exp(-a.age/k):0; }

/*PLAY*/
/*DRAW*/
}
