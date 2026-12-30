import * as S from "./shapes.mjs"; import * as M from "./mesh.mjs";
// one wheel at the origin, axle along z, outer face towards side s
export const wheel=(R,s)=>{const L=[],hw=.115,rim=R*.665,put=(k,m,o={})=>L.push({k,mesh:s>0?m:M.flip(m),...o}),at=[0,0,0];
 // tyre: rounded shoulders, bulging walls, three grooves
 const wall=[[rim-.004,.084],[rim+.014,.102],[R*.80,hw-.001],[R*.90,hw-.001],[R*.965,hw-.012],[R,hw-.034]],tread=[[R,.050],[R-.010,.047],[R-.010,.037],[R,.034]],half=[...wall,...tread],prof=[...half,...half.map(([a,b])=>[a,-b]).reverse()]; put("rubber",S.lathe(prof,36,at),{cr:32});
 // rim: outer lip, barrel, dark back
 put("alloy",S.lathe([[rim+.004,.096],[rim-.002,.103],[rim-.012,.101],[rim-.018,.090],[rim-.020,.070]],36,at),{cr:50}); put("alloyb",S.lathe([[rim-.020,.070],[rim-.028,.02],[rim-.030,-.09]],24,at),{cr:60}); put("black",S.lathe([[rim-.02,-.03],[.02,-.03]],24,at),{cr:60}); put("silver",S.lathe([[.150,.012],[.150,.022],[.075,.022]],28,at),{cr:30});
 // five double spokes with bright faces and dark sides
 const P=(r,a,z)=>[Math.cos(a)*r,Math.sin(a)*r,z]; for(let n=0;n<5;n++){const a0=n/5*2*Math.PI+.31;for(const d of [-1,1]){const rows=[],face=[];for(let i=0;i<=5;i++){const t=i/5,r=.045+t*(rim-.012-.045),c=a0+d*(.05+.20*t**1.25)*(.6+.4*t),w=(.021-.006*t+.006*t*t*t)/r/1.0,z=.078+.014*Math.sin(t*2.6)-.004*t;rows.push([P(r,c-w,z-.040),P(r,c-w,z-.004),P(r,c+w,z-.004),P(r,c+w,z-.040)]);face.push([P(r,c-w,z-.004),P(r,c-w*.72,z),P(r,c+w*.72,z),P(r,c+w,z-.004)]);}put("alloyb",S.loft(rows),{cr:40});put("alloy",S.loft(face),{cr:40});}}
 put("alloy",S.lathe([[.066,.060],[.066,.078],[.058,.086],[.036,.088]],24,at),{cr:40}); put("alloyb",S.lathe([[.036,.088],[.033,.094],[.0,.096]],20,at),{cr:40}); for(let n=0;n<5;n++){const a=n/5*2*Math.PI+.31+.628;put("chrome",S.lathe([[.008,.082],[.008,.092],[.0,.094]],6,[Math.cos(a)*.050,Math.sin(a)*.050,0]),{cr:40});}
 return L;};
