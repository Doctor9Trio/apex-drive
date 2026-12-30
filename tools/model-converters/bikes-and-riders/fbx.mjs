// read a Rocketbox person: vertices in metres (x forward, y up, z right), bones, weights
globalThis.window=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}})};
import * as T from "three"; import {FBXLoader} from "three/examples/jsm/loaders/FBXLoader.js"; import fs from "fs";
export function person(file){ const b=fs.readFileSync(file); const g=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),""); g.updateMatrixWorld(true);
 const bones=[],id=new Map(); g.traverse(o=>{if(o.isBone&&!id.has(o)){id.set(o,bones.length);bones.push({name:o.name,o});}}); for(const x of bones)x.parent=x.o.parent&&id.has(x.o.parent)?id.get(x.o.parent):-1;
 const P=[],N=[],U=[],M=[],J=[],W=[],mats=[]; let inv=null;
 g.traverse(m=>{ if(!m.isSkinnedMesh)return; const G=m.geometry.index?m.geometry.toNonIndexed():m.geometry,p=G.attributes.position,n=G.attributes.normal,u=G.attributes.uv,si=G.attributes.skinIndex,sw=G.attributes.skinWeight,ml=[].concat(m.material); const B=m.bindMatrix,NM=new T.Matrix3().getNormalMatrix(B),v=new T.Vector3();
  m.skeleton.bones.forEach((q,i)=>{const e=bones[id.get(q)];e.bind=new T.Matrix4().copy(m.skeleton.boneInverses[i]).invert();});
  const groups=G.groups.length?G.groups:[{start:0,count:p.count,materialIndex:0}];
  for(const gr of groups){ const mt=ml[gr.materialIndex]||ml[0]; let mi=mats.indexOf(mt.name);if(mi<0)mi=mats.push(mt.name)-1; for(let i=gr.start;i<gr.start+gr.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(B);P.push(v.x,v.y,v.z); v.fromBufferAttribute(n,i).applyMatrix3(NM).normalize();N.push(v.x,v.y,v.z);U.push(u.getX(i),1-u.getY(i));M.push(mi);const j=[],w=[];for(let k=0;k<4;k++){j.push(id.get(m.skeleton.bones[si.getComponent(i,k)]));w.push(sw.getComponent(i,k));}J.push(j);W.push(w);} } });
 for(const x of bones){ x.p=x.bind?new T.Vector3().setFromMatrixPosition(x.bind):null; }
 return {P,N,U,M,J,W,mats,bones}; }
if(process.argv[1].endsWith("fbx.mjs")){ const r=person(process.argv[2]); console.log("verts",r.P.length/3,"mats",r.mats); let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];r.P.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);});console.log(lo,hi); for(const b of r.bones)console.log(b.name,b.parent>=0?r.bones[b.parent].name:"-",b.p?b.p.toArray().map(v=>v.toFixed(2)).join():"nobind"); }
