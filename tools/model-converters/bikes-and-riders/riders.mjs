import {fileURLToPath} from "url"; import path from "path"; const A=path.join(path.dirname(fileURLToPath(import.meta.url)),"../rbx/repo/Assets/Avatars/");
export const MAN=(n,g="Adults")=>({fbx:A+`${g}/${n}/Export/${n}.fbx`,tex:A+`${g}/${n}/Textures/`});
// where each rider sits: right-hand side values, mirrored for the left
export const SEAT={ xs1:{hip:[-.245,.892],tilt:5,lean:14,shrug:9,foot:[-.2,.375,.185],knee:[1,.45,.3],pitch:-6,grip:{p:[.262,1.052,.335],a:[.5,.2,1],down:24}},
 vino:{hip:[-.215,.868],tilt:3,lean:12,shrug:9,foot:[.1,.415,.115],knee:[1,.6,.22],pitch:0,toe:8,grip:{p:[.262,1.035,.262],a:[.33,.03,1],down:22}},
 pulsar:{hip:[-.19,.985],tilt:6,lean:20,shrug:10,foot:[-.16,.41,.18],knee:[1,.45,.3],pitch:-6,grip:{p:[.29,1.005,.33],a:[.45,.2,1],down:22}} };
Object.assign(SEAT,{ xs1b:{hip:[-.19,.892],tilt:4,lean:9,shrug:4,foot:[-.2,.375,.185],knee:[1,.45,.3],pitch:-6,grip:{p:[.262,1.052,.335],a:[.5,.2,1],down:24}},
 back:{hip:[-.53,.94],tilt:2,lean:7,foot:[-.4,.445,.2],knee:[1,.5,.42],pitch:-4,grip:{p:[-.235,1.0,.17],a:[-.35,0,1],down:20,up:.03,curl:[12,22,15],open:1},elbow:[-.5,-.7,.7]} });
