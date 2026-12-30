// pictures of the riders: smaller, with a browner skin (only where skin is), hands found by the bones
import {createRequire} from "module"; import fs from "fs"; const sharp=createRequire(new URL("../../gt/lib.mjs",import.meta.url))("sharp");
export {sharp};
export function tga(f){ const b=fs.readFileSync(f),w=b.readUInt16LE(12),h=b.readUInt16LE(14),bp=b[16]/8,o=18+b[0],up=!(b[17]&32),d=Buffer.alloc(w*h*3); if(b[2]!==2)throw new Error("tga kind "+b[2]); for(let y=0;y<h;y++){const r=up?h-1-y:y;for(let x=0;x<w;x++){const i=o+(y*w+x)*bp,j=(r*w+x)*3;d[j]=b[i+2];d[j+1]=b[i+1];d[j+2]=b[i];}} return {d,w,h}; }
export async function skinPics(dir,r,o={}){ const F=fs.readdirSync(dir),res={}; const tint=o.tint||[.85,.775,.70];
 for(const k of ["body","head"]){ const f=F.find(n=>n.endsWith(k+"_color.tga")),{d,w,h}=tga(dir+f); const mask=new Uint8Array(w*h);
  if(k==="body"){ const n=r.mat.length; for(let i=0;i<n;i+=3){ if(r.mat[i]!=="body"||Math.max(r.hand[i],r.hand[i+1],r.hand[i+2])<.25)continue; const u=[0,1,2].map(j=>r.uv[(i+j)*2]*w),v=[0,1,2].map(j=>r.uv[(i+j)*2+1]*h); const x0=Math.max(0,Math.floor(Math.min(...u))-3),x1=Math.min(w-1,Math.ceil(Math.max(...u))+3),y0=Math.max(0,Math.floor(Math.min(...v))-3),y1=Math.min(h-1,Math.ceil(Math.max(...v))+3); for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)mask[y*w+x]=1; } } else mask.fill(1);
  for(let i=0;i<w*h;i++){ if(!mask[i])continue; const R=d[i*3],G=d[i*3+1],B=d[i*3+2]; const sk=Math.max(0,Math.min(1,((R-B)-18)/22))*(R>70?1:R/70)*(R>G?1:0)*(B>R*.88?0:1); for(let q=0;q<3;q++)d[i*3+q]*=1-sk*(1-tint[q]); }
  if(k==="head"&&o.eyes!==0)for(let i=0;i<w*h;i++){const R=d[i*3],G=d[i*3+1],B=d[i*3+2],l=(R+G+B)/3;if(B>R+3&&l>25&&l<165){d[i*3]=l*.5;d[i*3+1]=l*.36;d[i*3+2]=l*.27;}}
  if(k==="head"&&o.hair)for(let y=0;y<h*.45;y++)for(let x=0;x<w;x++){const i=(y*w+x)*3,l=(d[i]+d[i+1]+d[i+2])/3,q=Math.max(0,Math.min(1,(150-l)/45));for(let c=0;c<3;c++)d[i+c]*=1-q*[.62,.55,.45][c];}
  if(o.recolour&&k==="body")o.recolour(d,w,h,k); if(o.recolourHead&&k==="head")o.recolourHead(d,w,h);
  res[k]={d,w,h}; } return res; }
export const webp=(p,size,q=82)=>sharp(p.d,{raw:{width:p.w,height:p.h,channels:3}}).resize(size,size).webp({quality:q}).toBuffer();
