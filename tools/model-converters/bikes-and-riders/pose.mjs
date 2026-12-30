// a seated Rocketbox person: turns the bones so that he sits on the seat, holds the grips and stands on the pegs
import * as T from "three"; import {person} from "./fbx.mjs"; import {load,pieces} from "../../gt/lib.mjs";
const V=(x,y,z)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion();
export function sit(file,o){ // o: scale, hip [x,y], tilt, lean, look, grip {p:[x,y,z], a:[..] inward axis} (right hand side), foot [x,y,z], knee [x,y,z] direction, or reach: free hand places
 const m=person(file),s=o.scale||.95,n=m.P.length/3,conv=v=>V(v.z/100*s,v.y/100*s,-v.x/100*s);
 const P=[],N=[]; for(let i=0;i<n;i++){P.push(V(m.P[i*3+2]/100*s,m.P[i*3+1]/100*s,-m.P[i*3]/100*s));N.push(V(m.N[i*3+2],m.N[i*3+1],-m.N[i*3]));}
 const B=m.bones.map(b=>({name:b.name.replace("Bip01_",""),parent:b.parent,p:b.p?conv(b.p):V(0,.9*s,0),q:Q(),t:V(0,0,0)})),ix=n=>B.findIndex(b=>b.name===n);
 const under=B.map((_,i)=>{const r=[];for(let j=0;j<B.length;j++){let k=j;while(k>=0&&k!==i)k=B[k].parent;if(k===i)r.push(j);}return r;});
 const at=(b,p)=>p.clone().applyQuaternion(b.q).add(b.t), J=k=>at(B[k],B[k].p);
 const turn=(k,q,piv)=>{ for(const j of under[k]){const b=B[j];b.q.premultiply(q);b.t.sub(piv).applyQuaternion(q).add(piv);} };
 const move=d=>{for(const b of B)b.t.add(d);}, ax=(x,y,z,deg)=>Q().setFromAxisAngle(V(x,y,z).normalize(),deg*Math.PI/180);
 const LT=ix("L_Thigh"),RT=ix("R_Thigh"),hip=()=>J(LT).add(J(RT)).multiplyScalar(.5);
 move(V(o.hip[0],o.hip[1],0).sub(hip())); const root=ix("Pelvis"),h=hip(); turn(0,ax(0,0,1,-(o.tilt||0)),h); if(!under[0].includes(root))throw 1;
 const s1=ix("Spine1"),s2=ix("Spine2"),nk=ix("Neck"),hd=ix("Head"); turn(s1,ax(0,0,1,-o.lean*.5),J(s1)); turn(s2,ax(0,0,1,-o.lean*.5),J(s2)); const back=(o.tilt||0)+o.lean-(o.look||0); turn(nk,ax(0,0,1,back*.5),J(nk)); turn(hd,ax(0,0,1,back*.5),J(hd));
 const perp=(v,d)=>v.clone().addScaledVector(d,-v.dot(d)).normalize();
 const ik=(a,b,c,target,pole)=>{ const A=J(a),bp=perp(B[b].p.clone().sub(B[a].p),B[c].p.clone().sub(B[a].p).normalize()),l1=B[a].p.distanceTo(B[b].p),l2=B[b].p.distanceTo(B[c].p); let d=target.clone().sub(A),L=d.length(); if(L>(l1+l2)*.995){console.log("   reach too far",B[c].name,L.toFixed(3),"of",(l1+l2).toFixed(3));L=(l1+l2)*.995;} d.normalize(); target=A.clone().addScaledVector(d,L);
  const x=(l1*l1-l2*l2+L*L)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x)),pd=perp(pole,d),K=A.clone().addScaledVector(d,x).addScaledVector(pd,y); const u=K.clone().sub(A).normalize(); turn(a,Q().setFromUnitVectors(J(b).sub(A).normalize(),u),A);
  const want=perp(pd,u),have=perp(bp.clone().applyQuaternion(B[a].q),u); let an=Math.atan2(V().crossVectors(have,want).dot(u),have.dot(want)); turn(a,Q().setFromAxisAngle(u,an),A);
  turn(b,Q().setFromUnitVectors(J(c).sub(K).normalize(),target.clone().sub(K).normalize()),K); return an*57.3; };
 const face=(k,R)=>turn(k,R.clone().multiply(B[k].q.clone().invert()),J(k));
 for(const [S,sg] of [["L",-1],["R",1]]){ // legs
  const f=o.foot,a=ix(S+"_Thigh"),b=ix(S+"_Calf"),c=ix(S+"_Foot"); const k=o.knee||[1,.5,.25]; ik(a,b,c,V(f[0],f[1],sg*f[2]),V(k[0],k[1],sg*k[2])); face(c,ax(0,1,0,-sg*(o.toe||6)).multiply(ax(0,0,1,o.pitch||0)));
  // arms
  const U=ix(S+"_UpperArm"),F=ix(S+"_Forearm"),H=ix(S+"_Hand"),fb=k=>ix(S+"_Finger"+k); const g=o.grip; if(o.shrug){const cl=ix(S+"_Clavicle");turn(cl,ax(0,1,0,sg*o.shrug),J(cl));}
  const GA=V(g.a[0],g.a[1],-sg*Math.abs(g.a[2])).normalize(),GP=V(g.p[0],g.p[1],sg*g.p[2]); // towards the middle of the bar
  const an=(g.down??18)*Math.PI/180,Fd=perp(V(Math.cos(an),-Math.sin(an),0),GA),basis=(f,l)=>{const e=perp(l,f),c=V().crossVectors(f,e);return new T.Matrix4().makeBasis(f,e,c);};
  const f0=B[fb(2)].p.clone().sub(B[H].p).normalize(),l0=perp(B[fb(1)].p.clone().sub(B[fb(4)].p),f0); const M=basis(Fd,GA).multiply(basis(f0,l0).invert()),R=Q().setFromRotationMatrix(M); let N1=V().crossVectors(Fd,GA); if(N1.y>0)N1.negate();
  const wrist=GP.clone().addScaledVector(Fd,-(g.back??.082)*s).addScaledVector(N1,-(g.up??.034)); const e=o.elbow||[-.35,-1,.55]; const tw=ik(U,F,H,wrist,V(e[0],e[1],sg*e[2]));
  { // share the turn of the wrist with the forearm
   const d=J(H).sub(J(F)).normalize(),rel=R.clone().multiply(B[H].q.clone().invert()),pr=rel.x*d.x+rel.y*d.y+rel.z*d.z; let t=2*Math.atan2(pr,rel.w); if(t>Math.PI)t-=2*Math.PI;if(t<-Math.PI)t+=2*Math.PI; if(o.say)console.log("  ",S,"twist",(t*57.3)|0,"upper",tw|0); turn(F,Q().setFromAxisAngle(d,t*.5),J(F)); turn(U,Q().setFromAxisAngle(J(F).sub(J(U)).normalize(),0),J(U)); }
  face(H,R); const cx=V().crossVectors(Fd,N1).normalize(),cu=g.curl||[52,78,48]; for(const k of [1,2,3,4])[["",cu[0]],["1",cu[1]],["2",cu[2]]].forEach(([q,d])=>{const j=fb(k+q);turn(j,Q().setFromAxisAngle(cx,d*Math.PI/180),J(j));});
  const th=fb(0),t1=fb("01"),t2=fb("02"); const aim=(j,c,v)=>turn(j,Q().setFromUnitVectors(J(c).sub(J(j)).normalize(),v.clone().normalize()),J(j)); if(!g.open){aim(th,t1,Fd.clone().multiplyScalar(.55).addScaledVector(N1,.75).addScaledVector(GA,.55)); aim(t1,t2,Fd.clone().multiplyScalar(1).addScaledVector(N1,.45).addScaledVector(GA,-.05)); turn(t2,Q().setFromAxisAngle(cx,-15*Math.PI/180),J(t2));}
 }
 const out={pos:[],nor:[],uv:[],mat:[],mats:m.mats,hand:[],head:[]}; const isH=B.map(b=>/Hand|Finger/.test(b.name)),isF=B.map(b=>(o.short?/Forearm|UpperArm/:/Forearm/).test(b.name)),hs=new Set(under[hd]); const v=V(),t=V();
 for(let i=0;i<n;i++){ let p=V(),q=V(),hw=0,fw=0,dw=0,tot=0; for(let k=0;k<4;k++){const w=m.W[i][k];if(!w)continue;tot+=w;const b=B[m.J[i][k]];p.addScaledVector(at(b,P[i]),w);q.addScaledVector(t.copy(N[i]).applyQuaternion(b.q),w);if(isH[m.J[i][k]])hw+=w;if(isF[m.J[i][k]])fw+=w;if(hs.has(m.J[i][k]))dw+=w;} p.multiplyScalar(1/tot);q.normalize(); out.pos.push(p.x,p.y,p.z);out.nor.push(q.x,q.y,q.z);out.uv.push(m.U[i*2],m.U[i*2+1]);out.mat.push(m.mats[m.M[i]].replace(/.*_/,""));out.hand.push(hw+fw*.5);out.head.push(dw); }
 // place a thing that was made for the upright head
 out.onHead=p=>at(B[hd],p); out.turnHead=n=>n.clone().applyQuaternion(B[hd].q); out.headBox=(()=>{const lo=V(9,9,9),hi=V(-9,-9,-9);for(let i=0;i<n;i++)if(out.head[i]>.9){lo.min(P[i]);hi.max(P[i]);}return{lo,hi};})(); out.bones=B.map(b=>[b.name,at(b,b.p)]); return out; }
// helmets: triangles for the upright head, then turned with it
export async function helmet(kind,r,o={}){ const {out}=await load("../bikes/dl/"+(kind==="open"?"helmo":"helmm")); const L=[]; const tz=kind==="open"?1:-1; const parts=[];
 for(const q of out){ const nd=q.node; if(kind!=="open"&&/^Pattern_LP|^BottomStr/.test(nd))continue; for(const p of pieces(q)){ if(kind==="open"&&p.t.length<600)continue; parts.push({q,p,nd}); } }
 let lo=[9,9,9],hi=[-9,-9,-9]; for(const {p} of parts)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.lo[k]);hi[k]=Math.max(hi[k],p.hi[k]);} const W=o.w||.25,k=W/(hi[0]-lo[0]),c=[(lo[0]+hi[0])/2,hi[1],(lo[2]+hi[2])/2]; const top=r.headBox.hi.y+(o.top??.022),cx=(r.headBox.lo.x+r.headBox.hi.x)/2+(o.x||0);
 for(const {q,p,nd} of parts){ const e={node:nd,pos:[],nor:[],uv:[]}; for(const t of p.t)for(let j=t;j<t+3;j++){ const x=(q.pos[j*3]-c[0])*k,y=(q.pos[j*3+1]-c[1])*k,z=(q.pos[j*3+2]-c[2])*k; const P=r.onHead(V(tz*z+cx,y+top,-tz*x)),N=r.turnHead(V(tz*q.nor[j*3+2],q.nor[j*3+1],-tz*q.nor[j*3])); e.pos.push(P.x,P.y,P.z);e.nor.push(N.x,N.y,N.z);e.uv.push(q.uv[j*2],q.uv[j*2+1]); } L.push(e); } return L; }
