const lowerBody=y=>(v,dom)=>/Thigh|Calf|Pelvis|Spine/.test(dom(v))&&v.p[1]<y&&v.p[1]>.12;
const pants={m:v=>v.suv[1]<.427&&(v.suv[0]<.32||v.suv[0]>.68),f:v=>v.suv[1]>.6&&(v.suv[0]<.31||v.suv[0]>.69),g:v=>v.suv[1]>.54&&(v.suv[0]<.31||v.suv[0]>.69)};
// trousers under a long shirt are drawn in a little so that they never come through it
const tuck=(k,y0,y1,d)=>(v,dom,sm)=>{if(v.m!="body"||!pants[k](v))return;const w=d*sm(y0,y1,v.p[1]);v.p[0]-=v.n[0]*w;v.p[2]-=v.n[2]*w};
const neck=(v,dom,sm)=>{if(v.m!="head")return;const w=.25*(1-sm(1.50,1.54,v.p[1]));v.p[0]*=1-w;v.p[2]=v.p[2]*(1-w)-.012*w};
const all=(...f)=>(v,d,s)=>f.forEach(g=>g(v,d,s));
const slimAnkle=(v)=>{if(v.m!="body"||!pants.f(v)||v.p[1]>.2)return;v.p[0]-=v.n[0]*.02;v.p[2]-=v.n[2]*.02};
export const PEOPLE={
 man1:{body:"Business_Male_06",walk:"m_walk_neutral_02",idle:"m_idle_neutral_03"},
 man2:{body:"Male_Adult_15",head:"Medical_Male_01",cutHead:1.46,shape:all(neck,tuck("m",.42,.62,.028)),walk:"m_walk_neutral_01",idle:"m_idle_neutral_03"},
 man3:{body:"Male_Adult_15",head:"Business_Male_04",cutHead:1.46,shape:all(neck,tuck("m",.42,.62,.028)),walk:"m_walk_slow_01",idle:"m_idle_neutral_03",turban:{y:1.70,k:1,tail:.42},drop:t=>t.m=="head"&&t.v.every(v=>v.p[1]>1.725)},
 man4:{body:"Male_Adult_14",walk:"m_walk_stroll_01",idle:"m_idle_neutral_03",talk:"m_gestic_talk_neutral_01",verts:1420,tris:2400},
 man5:{body:"Male_Adult_15",shape:tuck("m",.42,.62,.028),walk:"m_walk_neutral_01",idle:"m_idle_neutral_03"},
 woman1:{arms:.13,body:"Medical_Female_01",walk:"f_walk_slow_01",idle:"f_idle_neutral_03",talk:"f_gestic_talk_neutral_01",verts:1440,tris:2500,shape:slimAnkle,hide:lowerBody(1.03),skirt:{waist:1.05,hem:.055,rings:7},strip:{sh:[.06,.17],x0:[-.15,.15],y0:1.0,x1:[-.02,.22],y1:.60,off:.021,push:1.35,cols:9,bend:1.5}},
 woman2:{both:v=>v.m=="head"&&v.p[1]<1.5,body:"Female_Adult_06",shape:tuck("f",.3,.5,.03),walk:"f_walk_neutral_01",idle:"f_idle_neutral_03"},
 woman3:{body:"Female_Adult_03",shape:tuck("g",.72,.84,.025),walk:"f_walk_neutral_02",idle:"f_idle_neutral_03",strip:{sh:[.07,.16],x0:[.0,.17],y0:.93,x1:[-.01,.18],y1:.74,off:.015,cols:6}},
 woman4:{arms:.13,both:v=>v.m=="head"&&v.p[1]<1.5,body:"Female_Adult_06",walk:"f_walk_stroll_01",idle:"f_idle_neutral_03",shape:slimAnkle,hide:lowerBody(1.0),skirt:{waist:1.02,hem:.09,rings:6,pleats:12,back:24,flare:.13,lobes:9,lobeAmp:.014,offHem:.03}},
 child1:{body:"Male_Child_02",walk:"m_walk_neutral_01",idle:"m_idle_neutral_03"},
};
