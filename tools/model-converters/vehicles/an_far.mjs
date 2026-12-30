import fs from "fs"; import {MeshoptSimplifier as S} from "meshoptimizer"; await S.ready;
const [,,p,ns,ts]=process.argv,n=+ns,b=fs.readFileSync(p+".v"),f=new Float32Array(b.buffer,b.byteOffset,n*8),ib=fs.readFileSync(p+".i"),I=new Uint32Array(ib.buffer.slice(ib.byteOffset,ib.byteOffset+ib.length));
const pos=f.slice(0,n*3),a=new Float32Array(n*5);for(let i=0;i<n;i++){for(let k=0;k<3;k++)a[i*5+k]=f[n*3+i*3+k];a[i*5+3]=f[n*6+i*2];a[i*5+4]=f[n*6+i*2+1];}
let r=S.simplifyWithAttributes(I,pos,3,a,5,[.15,.15,.15,.5,.5],null,+ts,.2,["Permissive"]);
fs.writeFileSync(p+".o",Buffer.from(new Uint32Array(r[0]).buffer));console.log(I.length/3,"->",r[0].length/3,"err",r[1].toFixed(4));
