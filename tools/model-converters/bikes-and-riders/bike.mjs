// loads a bike and gives its pieces in the game frame: metres, x forward, y up, z right, wheels on y = 0
import {load,pieces} from "../../gt/lib.mjs";
export const B={ xs1:{turn:1,wb:1.39,tyre:/acmat_4$/},vino:{turn:1,wb:1.26,tyre:/^Tire$/},pulsar:{turn:-1,wb:1.33,tyre:/^caucho$/},rx115:{turn:-1,wb:1.24,tyre:/^caucho$/} };
export async function bike(id){ const C=B[id],{out}=await load("../bikes/dl/"+id); const L=[];
 for(const o of out){ for(let i=0;i<o.pos.length;i+=3)for(const a of [o.pos,o.nor]){const x=a[i],z=a[i+2];a[i]=C.turn*z;a[i+2]=-C.turn*x;} }
 const ty=[]; for(const o of out)if(C.tyre.test(o.mat.getName()))for(const p of pieces(o)){const d=p.hi[0]-p.lo[0],e=p.hi[1]-p.lo[1];if(Math.abs(d-e)<.06*d)ty.push({x:(p.lo[0]+p.hi[0])/2,y:(p.lo[1]+p.hi[1])/2,z:(p.lo[2]+p.hi[2])/2,r:(d+e)/4,w:p.hi[2]-p.lo[2]});}
 ty.sort((a,b)=>b.r-a.r); const f=ty.filter(t=>t.x>ty[0].x+ty[0].r||t.x>ty.slice().sort((a,b)=>a.x-b.x)[0].x+ty[0].r)[0], r=ty.filter(t=>t.x<f.x-f.r)[0];
 const k=C.wb/(f.x-r.x),LF=C.wb*(id==="vino"?.52:.5),x0=f.x-LF/k,y0=Math.min(f.y-f.r,r.y-r.r),z0=(f.z+r.z)/2;
 for(const o of out)for(let i=0;i<o.pos.length;i+=3){o.pos[i]=(o.pos[i]-x0)*k;o.pos[i+1]=(o.pos[i+1]-y0)*k;o.pos[i+2]=(o.pos[i+2]-z0)*k;}
 const wh=[f,r].map(t=>({x:(t.x-x0)*k,y:(t.y-y0)*k,z:0,r:t.r*k,w:t.w*k}));
 for(const [g,o] of out.entries()){const n=o.pos.length/9; for(const p of pieces(o))L.push({o,g,mat:o.mat.getName(),node:o.node.split("/").slice(0,3).join("/"),...p});}
 return {id,out,P:L,wheels:wh,LF,LR:C.wb-LF}; }
if(process.argv[1].endsWith("bike.mjs")){ const b=await bike(process.argv[2]); console.log(b.wheels,b.LF,b.LR); let lo=[9,9,9],hi=[-9,-9,-9];for(const p of b.P)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.lo[k]);hi[k]=Math.max(hi[k],p.hi[k]);}console.log("box",lo,hi);
 if(process.argv[3])for(const p of b.P)if(p.hi[0]>+process.argv[3])console.log(p.g,p.mat,p.t.length,p.lo.map(v=>v.toFixed(2)).join(" "),"|",p.hi.map(v=>v.toFixed(2)).join(" ")); }
