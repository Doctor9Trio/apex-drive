import { NodeIO } from "@gltf-transform/core"; import { ALL_EXTENSIONS } from "@gltf-transform/extensions"; import path from "path"; import {fileURLToPath} from "url";
const D=path.join(path.dirname(fileURLToPath(import.meta.url)),"../dl");
export const CARS={ scorpio:{f:"scorpio_a",L:4.456},thar:{f:"jeep_c",L:3.985},fortuner:{f:"fort_a",L:4.795},gclass:{f:"g_a",L:4.82},x5:{f:"bmw_c",L:4.938},rs5:{f:"audi_b",L:4.723},auto:{f:"auto_b",L:2.75},ambassador:{f:"amb",L:4.325},q7:{f:"audi_a",L:5.05} };
// every triangle in world space, by material: {mat, pos, nor, uv, node}
export async function load(f){ const io=new NodeIO().registerExtensions(ALL_EXTENSIONS), doc=await io.read(D+"/"+f+".glb"), out=[], ex=v=>v?v.getExtension("KHR_materials_pbrSpecularGlossiness"):null;
 for(const n of doc.getRoot().listNodes()){ const me=n.getMesh(); if(!me)continue; const M=n.getWorldMatrix(), det=M[0]*(M[5]*M[10]-M[9]*M[6])-M[4]*(M[1]*M[10]-M[9]*M[2])+M[8]*(M[1]*M[6]-M[5]*M[2]);
  let anc=[],q=n; while(q){anc.push(q.getName()); q=q.getParentNode?.();}
  for(const p of me.listPrimitives()){ if(p.getMode()!==4)continue; const P=p.getAttribute("POSITION"),NN=p.getAttribute("NORMAL"),U=p.getAttribute("TEXCOORD_0"),I=p.getIndices(),c=I?I.getCount():P.getCount(); const pos=new Float32Array(c*3),nor=new Float32Array(c*3),uv=new Float32Array(c*2),a=[0,0,0],b=[0,0,0],u=[0,0];
   for(let i=0;i<c;i++){ const j0=det<0?[0,2,1][i%3]+i-i%3:i, j=I?I.getScalar(j0):j0; P.getElement(j,a); for(let k=0;k<3;k++)pos[i*3+k]=M[k]*a[0]+M[4+k]*a[1]+M[8+k]*a[2]+M[12+k]; if(NN){NN.getElement(j,b); /* ok for uniform scale */ const v=[0,1,2].map(k=>M[k]*b[0]+M[4+k]*b[1]+M[8+k]*b[2]),l=Math.hypot(...v)||1; for(let k=0;k<3;k++)nor[i*3+k]=v[k]/l;} if(U){U.getElement(j,u);uv[i*2]=u[0];uv[i*2+1]=u[1];} }
   out.push({mat:p.getMaterial(),pos,nor,uv,hasUV:!!U,hasN:!!NN,node:anc.join("/")}); } }
 return {out,doc,ex}; }
export function norm(out,L,turn){ // x forward, y up, on the ground, metres
 let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]; for(const o of out)for(let i=0;i<o.pos.length;i++){const k=i%3;lo[k]=Math.min(lo[k],o.pos[i]);hi[k]=Math.max(hi[k],o.pos[i]);}
 const sx=hi[0]-lo[0],sz=hi[2]-lo[2],alongZ=sz>sx,s=L/Math.max(sx,sz),c=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2]; const R=(x,y,z)=>{ let X=alongZ?z:x,Z=alongZ?-x:z; if(turn){X=-X;Z=-Z;} return [X,y,Z]; };
 for(const o of out)for(let i=0;i<o.pos.length;i+=3){ const p=R((o.pos[i]-c[0])*s,(o.pos[i+1]-c[1])*s,(o.pos[i+2]-c[2])*s),n=R(o.nor[i],o.nor[i+1],o.nor[i+2]); o.pos.set(p,i);o.nor.set(n,i); }
 return [L,(hi[1]-lo[1])*s,Math.min(sx,sz)*s]; }
export function pieces(o){ // connected pieces of a triangle list
 const n=o.pos.length/3,id=new Map(),v=new Int32Array(n); for(let i=0;i<n;i++){const k=Math.round(o.pos[i*3]*5e3)+","+Math.round(o.pos[i*3+1]*5e3)+","+Math.round(o.pos[i*3+2]*5e3); let j=id.get(k); if(j===undefined)id.set(k,j=id.size); v[i]=j;}
 const P=new Int32Array(id.size).map((_,i)=>i),f=a=>{while(P[a]!==a)a=P[a]=P[P[a]];return a;}; for(let i=0;i<n;i+=3){P[f(v[i])]=f(v[i+1]);P[f(v[i+1])]=f(v[i+2]);}
 const by=new Map(); for(let i=0;i<n;i+=3){const r=f(v[i]);(by.get(r)||by.set(r,[]).get(r)).push(i);} return [...by.values()].map(t=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const i of t)for(let j=0;j<9;j++){const k=j%3,q=o.pos[i*3+j];lo[k]=Math.min(lo[k],q);hi[k]=Math.max(hi[k],q);}return{t,lo,hi};}); }
