import * as T from "three";
import {Reflector} from "three/examples/jsm/objects/Reflector.js";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import gsap from "gsap";
import type {Project} from "../data/projects";

/* Cena "sistema inicializando": a câmera entra em velocidade de dobra (linhas de luz) e desacelera dentro de uma placa de circuito (estilo filme), a energia chega aos 4 pedestais
   e os celulares holográficos se materializam. O React controla HUD/painel; aqui só o 3D + a sequência GSAP. */
export type Boot={msg:string;pct:number;count:number};
export type Opts={canvas:HTMLCanvasElement;projects:Project[];reduced:boolean;onBoot:(b:Boot)=>void;onReady:()=>void;onSelect:(i:number|null)=>void;onHover:(i:number|null)=>void};
export type SceneAPI={select:(i:number|null)=>void;skip:()=>void;resize:()=>void;dispose:()=>void;anchors:{x:number;y:number;v:boolean}[];debug?:any};

const PW=1.2,PH=2.45,PD=.09,PURPLE="#9d6bff",BLUE="#4f8bff";
const rng=(a:number)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);

// fita luminosa achatada no plano XZ (largura real, ao contrário de linhas de 1px); aLen = distância percorrida
function ribbon(pts:T.Vector3[],w:number,ph:number){
 const n=pts.length,pos:number[]=[],len:number[]=[],side:number[]=[],phs:number[]=[],idx:number[]=[];let L=0;
 for(let i=0;i<n;i++){
  if(i)L+=pts[i].distanceTo(pts[i-1]);
  const d0=i?new T.Vector3().subVectors(pts[i],pts[i-1]).setY(0).normalize():new T.Vector3().subVectors(pts[1],pts[0]).setY(0).normalize();
  const d1=i<n-1?new T.Vector3().subVectors(pts[i+1],pts[i]).setY(0).normalize():d0;
  const n0=new T.Vector3(-d0.z,0,d0.x),m=n0.clone().add(new T.Vector3(-d1.z,0,d1.x)).normalize();
  const o=m.multiplyScalar(w*Math.min(2,1/Math.max(.35,m.dot(n0))));
  pos.push(pts[i].x+o.x,pts[i].y,pts[i].z+o.z,pts[i].x-o.x,pts[i].y,pts[i].z-o.z);len.push(L,L);side.push(1,-1);phs.push(ph,ph);
  if(i){const j=i*2;idx.push(j-2,j-1,j,j-1,j+1,j)}
 }
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("aLen",new T.Float32BufferAttribute(len,1));
 g.setAttribute("aSide",new T.Float32BufferAttribute(side,1));g.setAttribute("aPh",new T.Float32BufferAttribute(phs,1));g.setIndex(idx);return{g,L};
}
const RIB_VS="attribute float aLen,aSide,aPh;varying float vL,vS,vP,vD;varying vec2 vW;void main(){vL=aLen;vS=aSide;vP=aPh;vW=position.xz;vec4 mv=modelViewMatrix*vec4(position,1.);vD=length(mv.xyz);gl_Position=projectionMatrix*mv;}";
const RIB_FS=`uniform vec3 uCol,uCol2;uniform float uTime,uHead,uBase,uSpd,uLit,uGain,uDim;varying float vL,vS,vP,vD;varying vec2 vW;
 void main(){float edge=1.-smoothstep(.2,1.,abs(vS)),core=1.-smoothstep(0.,.4,abs(vS));
  float lit=1.-smoothstep(uHead-2.,uHead,vL);
  float ph=fract((vL-uTime*uSpd)/11.+vP),pulse=smoothstep(0.,.05,ph)*(1.-smoothstep(.05,.26,ph));
  float head=(1.-smoothstep(0.,3.,abs(vL-uHead)))*1.2;
  float a=(uBase+lit*(uLit+pulse*1.6)+head)*edge+core*.45*lit*(uLit+.25);a*=1.-smoothstep(60.,170.,vD);
  a*=uGain*mix(1.,.5+.5*smoothstep(6.,22.,length(vW-vec2(0.,3.))),uDim);
  vec3 c=mix(uCol,uCol2,fract(vP*3.7+vL*.013));c=mix(c,vec3(1.),clamp(pulse*.6+head*.55,0.,1.));gl_FragColor=vec4(c,clamp(a,0.,1.6));}`;

// nós (vias/pads) nos fins das trilhas: pontos e anéis que piscam
const PAD_VS="attribute float aSz,aK,aPh,aC;uniform float uPx;varying float vK,vPh,vC,vD,vDim;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_PointSize=clamp(aSz*uPx/max(1.,-mv.z),1.5,46.);gl_Position=projectionMatrix*mv;vK=aK;vPh=aPh;vC=aC;vDim=.4+.6*smoothstep(6.,22.,length(position.xz-vec2(0.,3.)));}";
const PAD_FS=`uniform float uTime,uGain;varying float vK,vPh,vC,vD,vDim;
 void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float core=1.-smoothstep(0.,.55,d),halo=1.-smoothstep(0.,1.,d);
  float ring=smoothstep(.5,.66,d)*(1.-smoothstep(.78,.95,d));float a=mix(core*1.1+halo*.35,ring*.95+core*.3,step(.5,vK));
  float tw=.6+.4*sin(uTime*2.2+vPh*40.);vec3 c=vC<.34?vec3(.62,.42,1.):vC<.67?vec3(.3,.55,1.):vec3(.85,.42,1.);c=mix(c,vec3(1.),core*.55);
  gl_FragColor=vec4(c,a*tw*uGain*vDim*(1.-smoothstep(80.,170.,vD)));}`;

// feixes verticais de luz que sobem dos nós (como na referência)
const SHF_VS="attribute float aPh;varying vec2 vU;varying float vPh,vD,vDim;void main(){vU=uv;vPh=aPh;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;vDim=.2+.8*smoothstep(7.,26.,length(position.xz-vec2(0.,3.)));}";
const SHF_FS=`uniform float uTime,uGain;varying vec2 vU;varying float vPh,vD,vDim;
 void main(){float side=1.-abs(vU.x-.5)*2.,a=pow(1.-vU.y,1.7)*pow(max(side,0.),1.4),fl=.6+.4*sin(uTime*1.6+vPh*30.);
  vec3 c=mix(vec3(.58,.36,1.),vec3(.38,.62,1.),fract(vPh*7.));gl_FragColor=vec4(c,a*.6*fl*uGain*vDim*(1.-smoothstep(70.,170.,vD)));}`;

// linhas de "dobra": paralelas ao eixo de voo, esticam com a velocidade e encolhem quando a câmera desacelera
const STK_VS=`attribute vec3 aP;attribute vec4 aS;uniform vec3 uCam;uniform float uStretch,uRange,uDpr,uWarp;uniform vec2 uRes;varying float vA,vH,vT,vS;
 void main(){vec2 cn=position.xy;float r=mod(aP.z-uCam.z,uRange)-uRange,len=aS.x*(.1+uStretch*1.5);
  vec3 p0=vec3(uCam.x+aP.x,abs(uCam.y+aP.y)+.1,uCam.z+r),p1=p0-vec3(0.,0.,len);
  vec4 c0=projectionMatrix*viewMatrix*vec4(p0,1.),c1=projectionMatrix*viewMatrix*vec4(p1,1.);
  vec2 d=(c1.xy/c1.w-c0.xy/c0.w)*uRes*.5;float dl=length(d);d=dl>1e-4?d/dl:vec2(1.,0.);
  vec2 pr=vec2(-d.y,d.x)*cn.y*aS.w*uDpr*mix(1.,.4,cn.x);vec4 c=mix(c0,c1,cn.x);c.xy+=pr/(uRes*.5)*c.w;
  vA=smoothstep(0.,-10.,r)*smoothstep(-uRange,-uRange*.72,r)*uWarp*(.35+.65*uStretch);vH=aS.z;vT=cn.x;vS=cn.y;gl_Position=c;}`;
const STK_FS=`varying float vA,vH,vT,vS;
 void main(){float e=1.-smoothstep(.2,1.,abs(vS)),g=pow(1.-vT,1.3);
  vec3 c=vH<.45?mix(vec3(.5,.25,1.),vec3(.72,.36,1.),vH*2.2):vH<.8?mix(vec3(.2,.45,1.),vec3(.36,.62,1.),(vH-.45)*2.8):vec3(.92,.45,1.);
  c=mix(c,vec3(1.),g*g*.3);gl_FragColor=vec4(c,e*(.2+g*1.05)*vA);}`;

// barramento de PCB: corre ao longo de Z com "jogs" de 45° e travessias de 90°, como trilhas reais
const D8=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
function busPath(rnd:()=>number,x:number,z:number,y:number,segs:number){
 const h=rnd()<.5?2:6,p=[V(x,y,z)];
 const go=(d:number,l:number)=>{const v=D8[(d+16)%8],k=v[0]&&v[1]?.7071:1;x+=v[0]*l*k;z+=v[1]*l*k;p.push(V(x,y,z))};
 for(let q=0;q<segs;q++){
  go(h,3+rnd()*13);const r=rnd(),sd=rnd()<.5?1:-1;
  if(r<.5)go(h+sd,3+rnd()*7);else if(r<.8)go(h+sd*2,3+rnd()*8);else{go(h+sd,3+rnd()*5);go(h+sd*2,3+rnd()*6)}
 }
 go(h,4+rnd()*14);return p;
}
// faixa paralela (offset d) com quinas em esquadro, mantendo o espaçamento nos cantos
function lane(p:T.Vector3[],d:number){
 return p.map((q,i)=>{
  const a=(i?new T.Vector3().subVectors(p[i],p[i-1]):new T.Vector3().subVectors(p[1],p[0])).setY(0).normalize();
  const b=(i<p.length-1?new T.Vector3().subVectors(p[i+1],p[i]):a.clone()).setY(0).normalize();
  const na=V(-a.z,0,a.x),m=na.clone().add(V(-b.z,0,b.x)).normalize(),k=d/Math.max(.35,m.dot(na));
  return V(q.x+m.x*k,q.y,q.z+m.z*k);
 });
}
function shaftGeo(x:number,z:number,ph:number){
 const a=new T.PlaneGeometry(.7,6.5),b=a.clone();a.translate(0,3.25,0);b.translate(0,3.25,0);b.rotateY(Math.PI/2);
 const g=mergeGeometries([a,b])!;g.translate(x,.05,z);g.setAttribute("aPh",new T.Float32BufferAttribute(new Array(g.attributes.position.count).fill(ph),1));return g;
}
const polyLen=(p:T.Vector3[])=>p.reduce((s,q,i)=>i?s+q.distanceTo(p[i-1]):0,0);
function atLen(p:T.Vector3[],s:number){let a=0;for(let i=1;i<p.length;i++){const l=p[i].distanceTo(p[i-1]);if(a+l>=s||i===p.length-1){const t=Math.min(1,(s-a)/l);return{pos:p[i-1].clone().lerp(p[i],t),dir:p[i].clone().sub(p[i-1]).normalize()}}a+=l}return{pos:p[0].clone(),dir:V(0,0,-1)}}
const distSeg=(p:T.Vector3[],x:number,z:number)=>{let m=1e9;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(a.x+dx*t-x,a.z+dz*t-z))}return m};

function rrShape(w:number,h:number,r:number){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,false);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,false);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,false);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,Math.PI*1.5,false);return s}
function rrGeo(w:number,h:number,r:number){const g=new T.ShapeGeometry(rrShape(w,h,r),10),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g}
function rrLine(w:number,h:number,r:number,z:number){const pts=rrShape(w,h,r).getPoints(10),a=new Float32Array(pts.length*3);pts.forEach((q,i)=>a.set([q.x,q.y,z],i*3));const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(a,3));return g}

// textura da tela de cada celular: dados reais do projeto (nome, categoria e imagem; sem imagem, as funcionalidades)
function screenTexture(p:Project){
 const W=480,H=980,cv=document.createElement("canvas");cv.width=W;cv.height=H;const c=cv.getContext("2d")!;
 const paint=(img?:HTMLImageElement)=>{
  c.clearRect(0,0,W,H);const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1a0f4a");g.addColorStop(.5,"#0a0622");g.addColorStop(1,"#0b1d5e");c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle="#d9ccff";c.textAlign="center";c.font="700 40px Sora,system-ui,sans-serif";
  const words=p.name.split(" "),lines:string[]=[];let cur="";for(const w of words){if(c.measureText(cur+" "+w).width>400&&cur){lines.push(cur);cur=w}else cur=cur?cur+" "+w:w}lines.push(cur);
  lines.slice(0,3).forEach((l,i)=>c.fillText(l,W/2,92+i*48));
  c.fillStyle="#a98bff";c.font="500 22px system-ui,sans-serif";c.fillText(p.category.split("·")[0].trim(),W/2,92+Math.min(3,lines.length)*48+8);
  const y0=250,h0=560;c.save();c.beginPath();c.roundRect(34,y0,W-68,h0,26);c.clip();
  if(img){const s=Math.max((W-68)/img.width,h0/img.height),dw=img.width*s,dh=img.height*s;c.drawImage(img,34+(W-68-dw)/2,y0+(h0-dh)/2,dw,dh)}
  else{c.fillStyle="#120a34";c.fillRect(34,y0,W-68,h0);c.fillStyle="#cfc2ff";c.textAlign="left";c.font="600 28px system-ui,sans-serif";p.features.slice(0,5).forEach((f,i)=>{c.fillStyle="#8b5cff";c.fillRect(66,y0+70+i*92-18,10,10);c.fillStyle="#d9ccff";c.fillText(f.length>26?f.slice(0,25)+"…":f,92,y0+70+i*92)})}
  c.restore();c.strokeStyle="#9d6bff";c.lineWidth=3;c.beginPath();c.roundRect(34,y0,W-68,h0,26);c.stroke();
  c.fillStyle="#b58cff";c.font="800 54px system-ui,sans-serif";c.textAlign="center";c.fillText("</>",W/2,900);
 };
 paint();const t=new T.CanvasTexture(cv);t.colorSpace=T.NoColorSpace;t.anisotropy=8;
 if(p.images[0]){const im=new Image();im.onload=()=>{paint(im);t.needsUpdate=true};im.src=p.images[0]}
 return t;
}

export async function createProjectsScene(o:Opts):Promise<SceneAPI>{
 const cv=o.canvas,small=matchMedia("(max-width: 800px)").matches;
 const r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:false,powerPreference:"high-performance"});
 r.setClearColor("#03020a");r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
 const scene=new T.Scene();scene.fog=new T.Fog("#03020a",60,190);
 const cam=new T.PerspectiveCamera(36,1,.3,400);
 scene.add(new T.HemisphereLight("#8a6bff","#07041a",1.1));
 const pl=(c:string,i:number,x:number,y:number,z:number)=>{const l=new T.PointLight(c,i,0,2);l.position.set(x,y,z);scene.add(l)};
 pl("#9b4dff",140,-6,5,6);pl("#3b7bff",140,6,5,6);pl("#c9a0ff",60,0,6,-2);
 const G={uTime:{value:0},uPcb:{value:0},uCeil:{value:0},uWarp:{value:1},uStretch:{value:0},uRes:{value:new T.Vector2(1,1)},uDpr:{value:1},uPx:{value:600},uCam:{value:new T.Vector3()}};
 let portrait=false,W=1,H=1,disposed=false,skipped=false;

 // ───────── circuito: voo em dobra que desacelera dentro de uma placa (estilo filme) ─────────
 const CEIL=5.4;
 const TR:[number,number][]=[[0,170],[0,136],[-3,133],[-3,106],[1,102],[1,82],[0,81],[0,58],[-1.2,56.8],[-1.2,40],[0,38.8],[0,6]];
 const trunk=TR.map(([x,z])=>V(x,.07,z)),trunkL=polyLen(trunk);
 type RO={lit?:number;gain?:{value:number};dim?:number};
 const ribMat=(base:number,spd:number,head:number,c1=PURPLE,c2=BLUE,o:RO={})=>new T.ShaderMaterial({uniforms:{uTime:G.uTime,uHead:{value:head},uBase:{value:base},uSpd:{value:spd},uLit:{value:o.lit??.5},uGain:o.gain??{value:1},uDim:{value:o.dim??0},uCol:{value:new T.Color(c1)},uCol2:{value:new T.Color(c2)}},vertexShader:RIB_VS,fragmentShader:RIB_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
 const PAL:[string,string][]=[["#a066ff","#7a4dff"],["#4f8bff","#3a6bff"],["#c566ff","#8f5bff"]];
 const shafts:T.BufferGeometry[]=[];
 // placa densa: barramentos de 2–6 trilhas paralelas, com nós nas pontas (chão e teto)
 const pcb=(y:number,nb:number,seed:number,pd:number[],withShafts:boolean)=>{
  const rr=rng(seed),grp:T.BufferGeometry[][]=[[],[],[]];
  for(let b=0;b<nb;b++){
   const base=busPath(rr,(rr()+rr()-1)*90,rr()*210-35,y,4+Math.floor(rr()*4)),nl=2+Math.floor(rr()*4),sp=.34+rr()*.12,w=.04+rr()*.025,ph=rr(),g=Math.floor(rr()*3);
   for(let k=0;k<nl;k++){
    const pts=lane(base,(k-(nl-1)/2)*sp);grp[g].push(ribbon(pts,w,ph+k*.07).g);
    [pts[0],pts[pts.length-1]].forEach(q=>{if(rr()>.65)return;const kind=rr()<.45?1:0;pd.push(q.x,y,q.z,.2+rr()*.22,kind,rr(),rr());
     if(withShafts&&!kind&&rr()<.14&&!(Math.abs(q.x)<12&&q.z<26))shafts.push(shaftGeo(q.x,q.z,rr()))});
   }
  }
  return grp;
 };
 const floorPd:number[]=[],ceilPd:number[]=[];
 const fG=pcb(.06,small?150:270,21,floorPd,true),cG=pcb(CEIL,small?80:150,37,ceilPd,false);
 const mkBus=(grp:T.BufferGeometry[][],gain:{value:number},lit:number,dim:number)=>grp.map((a,i)=>{const m=new T.Mesh(mergeGeometries(a)!,ribMat(.16,5+i,1e6,PAL[i][0],PAL[i][1],{lit,gain,dim}));m.frustumCulled=false;scene.add(m);return m});
 const floorMeshes=mkBus(fG,G.uPcb,.3,1),ceilMeshes=mkBus(cG,G.uCeil,.26,0);
 const mkPads=(pd:number[],gain:{value:number})=>{
  const n=pd.length/7,pos=new Float32Array(n*3),at=(k:number)=>new Float32Array(n);const sz=at(0),kd=at(0),ph=at(0),cl=at(0);
  for(let i=0;i<n;i++){const o=i*7;pos.set([pd[o],pd[o+1]+.01,pd[o+2]],i*3);sz[i]=pd[o+3];kd[i]=pd[o+4];ph[i]=pd[o+5];cl[i]=pd[o+6]}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(pos,3));g.setAttribute("aSz",new T.BufferAttribute(sz,1));g.setAttribute("aK",new T.BufferAttribute(kd,1));g.setAttribute("aPh",new T.BufferAttribute(ph,1));g.setAttribute("aC",new T.BufferAttribute(cl,1));
  const m=new T.Points(g,new T.ShaderMaterial({uniforms:{uTime:G.uTime,uGain:gain,uPx:G.uPx},vertexShader:PAD_VS,fragmentShader:PAD_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.frustumCulled=false;scene.add(m);return m;
 };
 const floorPads=mkPads(floorPd,G.uPcb),ceilPads=mkPads(ceilPd,G.uCeil);
 if(shafts.length){const sm=new T.Mesh(mergeGeometries(shafts)!,new T.ShaderMaterial({uniforms:{uTime:G.uTime,uGain:G.uPcb},vertexShader:SHF_VS,fragmentShader:SHF_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));sm.frustumCulled=false;scene.add(sm)}

 // tronco principal: barramento de 3 trilhas por onde a energia corre até os pedestais
 const trunkMat=ribMat(.14,9,0,"#b98aff","#5f9bff",{lit:.6}),trunkMesh=new T.Mesh(mergeGeometries([ribbon(trunk,.11,0).g,ribbon(lane(trunk,.55),.045,.2).g,ribbon(lane(trunk,-.55),.045,.4).g])!,trunkMat);trunkMesh.frustumCulled=false;scene.add(trunkMesh);

 // linhas de dobra (instanciadas): somem quando a câmera chega
 const NS=small?700:1400,RANGE=170,sg=new T.InstancedBufferGeometry();
 sg.setAttribute("position",new T.Float32BufferAttribute([0,-1,0,0,1,0,1,-1,0,1,1,0],3));sg.setIndex([0,1,2,1,3,2]);
 {const rs=rng(77),aP=new Float32Array(NS*3),aS=new Float32Array(NS*4);
  for(let i=0;i<NS;i++){const rad=2.2+Math.pow(rs(),1.6)*(small?34:48),an=rs()*Math.PI*2;aP.set([Math.cos(an)*rad*1.45,Math.sin(an)*rad*.8,rs()*RANGE],i*3);aS.set([8+Math.pow(rs(),2)*52,0,rs(),.95+rs()*1.7],i*4)}
  sg.setAttribute("aP",new T.InstancedBufferAttribute(aP,3));sg.setAttribute("aS",new T.InstancedBufferAttribute(aS,4));sg.instanceCount=NS}
 const stk=new T.Mesh(sg,new T.ShaderMaterial({uniforms:{uCam:G.uCam,uStretch:G.uStretch,uRange:{value:RANGE},uDpr:G.uDpr,uRes:G.uRes,uWarp:G.uWarp},vertexShader:STK_VS,fragmentShader:STK_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));stk.frustumCulled=false;stk.renderOrder=1;scene.add(stk);

 // chips: placas escuras com bordas neon e pinos, fora do corredor da câmera
 {const geos:T.BufferGeometry[]=[],edges:T.BufferGeometry[]=[],dies:T.BufferGeometry[]=[],pins:number[]=[],r2=rng(5);
  for(let k=0;k<(small?26:48);k++){const w=1.5+r2()*3.2,d=1.5+r2()*3.2,h=.15+r2()*.5,x=r2()*110-55,z=r2()*190-25;
   if(distSeg(trunk,x,z)<5||(Math.abs(x)<12&&z<24))continue;
   const b=new T.BoxGeometry(w,h,d);b.translate(x,h/2,z);geos.push(b);const e=new T.EdgesGeometry(new T.BoxGeometry(w,h,d));e.translate(x,h/2,z);edges.push(e);
   const df=new T.PlaneGeometry(w*.55,d*.55);df.rotateX(-Math.PI/2);df.translate(x,h+.01,z);const col=new T.Color(r2()<.5?PURPLE:BLUE),n=df.attributes.position.count,ca=new Float32Array(n*3);for(let q=0;q<n;q++)ca.set([col.r,col.g,col.b],q*3);df.setAttribute("color",new T.BufferAttribute(ca,3));dies.push(df);
   for(let q=0;q<6;q++){const px=x-w/2+(q+.5)*w/6;pins.push(px,.03,z+d/2,px,.03,z+d/2+.35,px,.03,z-d/2,px,.03,z-d/2-.35)}}
  scene.add(new T.Mesh(mergeGeometries(geos)!,new T.MeshStandardMaterial({color:"#0b0820",metalness:.6,roughness:.4})));
  scene.add(new T.LineSegments(mergeGeometries(edges)!,new T.LineBasicMaterial({color:"#7a5cff",transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false})));
  scene.add(new T.Mesh(mergeGeometries(dies)!,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})));
  const pg=new T.BufferGeometry();pg.setAttribute("position",new T.Float32BufferAttribute(pins,3));scene.add(new T.LineSegments(pg,new T.LineBasicMaterial({color:"#9d6bff",transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})))}

 // portais (arcos) que acendem quando a energia passa
 const gates=[.1,.22,.36,.5,.66,.8].map(f=>{const s=f*trunkL,{pos,dir}=atLen(trunk,s),g=new T.Group(),m=new T.LineBasicMaterial({color:"#b98aff",transparent:true,opacity:.1,blending:T.AdditiveBlending,depthWrite:false});
  const a=[-4.2,0,4.2,0,4.2,0,4.2,CEIL,4.2,CEIL,-4.2,CEIL,-4.2,CEIL,-4.2,0],gm=new T.BufferGeometry();gm.setAttribute("position",new T.Float32BufferAttribute(a.flatMap((v,i)=>i%2?[]:[v,a[i+1],0]),3));
  g.add(new T.LineSegments(gm,m));g.position.copy(pos);g.lookAt(pos.clone().add(dir));scene.add(g);return{s,m}});

 // chão: espelhado no desktop, escuro com grade no mobile
 const gridMat=new T.ShaderMaterial({uniforms:{uTime:G.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:"varying vec3 vp;void main(){vp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vp,1.);}",
  fragmentShader:"varying vec3 vp;void main(){vec2 g=abs(fract(vp.xz/2.)-.5);float l=smoothstep(.485,.5,max(g.x,g.y));float d=length(vp.xz-vec2(0.,0.));gl_FragColor=vec4(.45,.3,1.,l*.05+smoothstep(14.,2.,d)*.05);}"});
 if(!small){const mir=new Reflector(new T.PlaneGeometry(420,420),{textureWidth:512,textureHeight:512,color:"#5a46b8",clipBias:.003});mir.rotation.x=-Math.PI/2;scene.add(mir);
  const dim=new T.Mesh(new T.PlaneGeometry(420,420),new T.MeshBasicMaterial({color:"#02010a",transparent:true,opacity:.55,depthWrite:false}));dim.rotation.x=-Math.PI/2;dim.position.y=.008;scene.add(dim)}
 else{const f=new T.Mesh(new T.PlaneGeometry(420,420),new T.MeshBasicMaterial({color:"#03020a"}));f.rotation.x=-Math.PI/2;f.position.y=-.002;scene.add(f)}
 const gp=new T.Mesh(new T.PlaneGeometry(420,420),gridMat);gp.rotation.x=-Math.PI/2;gp.position.y=.014;scene.add(gp);

 // ───────── pedestais + celulares ─────────
 const ORDER=o.projects.slice(0,4),N=ORDER.length;
 type Ph={g:T.Group;pad:T.Group;head:number;lit:number;build:number;sel:number;hov:number;seed:number;U:any;scr:any;layers:T.Object3D[];body:T.Mesh;pu:any;branch:T.Mesh|null;bl:number;ripple:T.Mesh;x:number;z:number;ry:number};
 const BODY_VS="varying vec3 vN,vV;varying vec2 vUv;varying float vL,vWY;uniform float uH;void main(){vUv=uv;vL=position.y/uH+.5;vec4 wp=modelMatrix*vec4(position,1.);vWY=wp.y;vN=normalize(normalMatrix*normal);vec4 mv=viewMatrix*wp;vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";
 const BODY_FS=`uniform vec3 uColor;uniform float uTime,uProg,uBase,uSel,uA;varying vec3 vN,vV;varying float vL,vWY;
  void main(){if(vL>uProg)discard;float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);float band=smoothstep(.05,0.,abs(vL-uProg))*(1.-step(.999,uProg));float sc=.5+.5*sin(vWY*110.-uTime*5.);
   float a=((uBase+f*.85)*(.7+.3*sc)+band*1.4+uSel*.45*(f+.25))*uA;vec3 c=mix(uColor,vec3(.92,.82,1.),f*.4+band*.8+uSel*.4);gl_FragColor=vec4(c,clamp(a,0.,1.));}`;
 const LINE_VS="varying float vL;uniform float uH;void main(){vL=position.y/uH+.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
 const LINE_FS="uniform vec3 uColor;uniform float uProg,uA,uSel;varying float vL;void main(){if(vL>uProg)discard;float band=smoothstep(.05,0.,abs(vL-uProg))*(1.-step(.999,uProg));float a=(.6+band*1.3+uSel*.7)*uA;gl_FragColor=vec4(mix(uColor,vec3(1.),band*.7+uSel*.45),clamp(a,0.,1.));}";
 const SCR_FS=`uniform sampler2D uMap;uniform float uTime,uProg,uReveal,uSel;varying vec2 vUv;varying float vL;
  void main(){if(vL>uProg)discard;float gl=step(.97,fract(sin(floor(vUv.y*60.+uTime*9.))*43758.5))*(1.-uReveal)*.025;
   vec3 t=vec3(texture2D(uMap,vUv+vec2(gl,0.)).r,texture2D(uMap,vUv).g,texture2D(uMap,vUv-vec2(gl,0.)).b);float sc=1.-.05*(1.-uReveal)*(.5+.5*sin(vUv.y*260.-uTime*4.));
   float band=smoothstep(.05,0.,abs(vL-uProg))*(1.-step(.999,uProg)),sh=pow(max(0.,sin((vUv.x*.8+vUv.y*.6)*6.-uTime*.8)),14.)*.07*uReveal;
   vec3 c=t*sc*(.7+.3*uReveal)+vec3(.25,.12,.6)*(1.-uReveal)*.45+vec3(.5,.4,1.)*sh+uSel*.06+band*vec3(.7,.5,1.);
   gl_FragColor=vec4(c,mix(.25,1.,uReveal));}`;
 const padRingVS="varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
 const PADS_X=[-4.5,-1.5,1.5,4.5];
 const phones:Ph[]=ORDER.map((p,i)=>{
  const pu={uLit:{value:0}},U:any={uTime:G.uTime,uProg:{value:0},uA:{value:0},uSel:{value:0},uH:{value:PH},uColor:{value:new T.Color(PURPLE)}};
  const g=new T.Group(),pad=new T.Group();
  // pedestal: discos escuros + anéis neon (como na referência) + feixe
  const disc=(rr:number,y:number,h:number)=>{const m=new T.Mesh(new T.CylinderGeometry(rr*.92,rr,h,56),new T.MeshStandardMaterial({color:"#0a0620",metalness:.85,roughness:.22}));m.position.y=y;pad.add(m)};
  disc(1.15,.04,.08);disc(.92,.11,.07);
  const rm=new T.ShaderMaterial({uniforms:{uLit:pu.uLit,uTime:G.uTime},vertexShader:padRingVS,fragmentShader:"uniform float uLit;varying vec2 v;void main(){gl_FragColor=vec4(mix(vec3(.45,.3,1.),vec3(.8,.9,1.),uLit*.5),.1+uLit*.9);}",transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  [[1.12,1.17,.085],[.9,.94,.15],[.62,.66,.17],[1.5,1.52,.05]].forEach(([a,b,y],k)=>{const m=new T.Mesh(new T.RingGeometry(a,b,72),rm);m.rotation.x=-Math.PI/2;m.position.y=y;m.userData.k=k;pad.add(m)});
  const beam=new T.Mesh(new T.CylinderGeometry(.5,.95,1.5,40,1,true),new T.ShaderMaterial({uniforms:{uLit:pu.uLit,uTime:G.uTime},vertexShader:"varying float vy;varying vec2 vu;void main(){vy=position.y;vu=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:"uniform float uLit,uTime;varying float vy;varying vec2 vu;void main(){float a=smoothstep(-.75,.75,-vy)*.5*uLit*(.75+.25*sin(vu.x*60.+uTime*3.));gl_FragColor=vec4(.6,.4,1.,a);}",transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));beam.position.y=.85;pad.add(beam);
  scene.add(pad);
  // celular
  const body=new T.Mesh(new RoundedBoxGeometry(PW,PH,PD,4,.09),new T.ShaderMaterial({uniforms:{...U,uBase:{value:.1}},vertexShader:BODY_VS,fragmentShader:BODY_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));g.add(body);
  const lineMat=()=>new T.ShaderMaterial({uniforms:{...U},vertexShader:LINE_VS,fragmentShader:LINE_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  g.add(new T.LineLoop(rrLine(PW,PH,.1,PD/2+.002),lineMat()),new T.LineLoop(rrLine(PW,PH,.1,-PD/2-.002),lineMat()));
  const scrU:any={...U,uMap:{value:screenTexture(p)},uReveal:{value:0}};
  const scr=new T.Mesh(rrGeo(PW-.1,PH-.14,.07),new T.ShaderMaterial({uniforms:scrU,vertexShader:BODY_VS,fragmentShader:SCR_FS,transparent:true,depthWrite:false}));scr.position.z=PD/2+.004;scr.renderOrder=2;g.add(scr);
  const pill=new T.Mesh(new T.CapsuleGeometry(.035,.2,4,8),new T.MeshBasicMaterial({color:"#05030f"}));pill.rotation.z=Math.PI/2;pill.position.set(0,PH/2-.14,PD/2+.008);g.add(pill);
  // camadas de vidro que "se encaixam" durante a construção
  const layers:T.Object3D[]=[];
  [[.22,1.05,0],[.12,1.1,0],[-.12,1.05,.05]].forEach(([z,s,b],k)=>{const gm=new T.Group(),ln=new T.LineLoop(rrLine(PW*s,PH*s,.11,0),lineMat());ln.renderOrder=3;gm.add(ln);
   if(b>0)gm.add(new T.Mesh(rrGeo(PW*s,PH*s,.11),new T.ShaderMaterial({uniforms:{...U,uBase:{value:b}},vertexShader:BODY_VS,fragmentShader:BODY_FS,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})));
   gm.userData.z=z;gm.userData.k=k;g.add(gm);layers.push(gm)});
  const ripple=new T.Mesh(new T.RingGeometry(.12,.15,40),new T.MeshBasicMaterial({color:"#d9c2ff",transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));ripple.position.z=PD/2+.03;g.add(ripple);
  scene.add(g);
  return{g,pad,head:0,lit:0,build:0,sel:0,hov:0,seed:i*1.7,U,scr:scrU,layers,body,pu,branch:null,bl:0,ripple,x:PADS_X[i],z:0,ry:0};
 });
 let branchMats:T.ShaderMaterial[]=[],branchMeshes:T.Mesh[]=[],branchLens:number[]=[];
 const baseY=1.78;
 // disposição (desktop em arco, mobile 2×2 vertical) + caminhos dos ramos até cada pedestal
 const layout=()=>{
  portrait=W/H<1;branchMeshes.forEach(m=>{scene.remove(m);m.geometry.dispose()});branchMeshes=[];branchMats=[];branchLens=[];
  const pos=portrait?[[-1.75,-4.6],[1.75,-4.6],[-1.75,1.5],[1.75,1.5]]:[[-4.05,-.5],[-1.35,.5],[1.35,.5],[4.05,-.5]];
  phones.forEach((ph,i)=>{const[x,z]=pos[i];ph.x=x;ph.z=z;ph.ry=-x*(portrait?.05:.035);ph.pad.position.set(x,0,z);ph.pad.scale.setScalar(portrait?.9:1);
   const pts=[V(0,.03,6),V(0,.03,5)],ze=z+(portrait?.95:1.1);
   if(portrait&&z<0){pts.push(V(x>0?3.4:-3.4,.03,5-3.4),V(x>0?3.4:-3.4,.03,z),V(x>0?2.9:-2.9,.03,z))}
   else{const zz=Math.max(5-Math.abs(x),ze);pts.push(V(x,.03,zz));if(zz>ze)pts.push(V(x,.03,ze))}
   const rb=ribbon(pts,.07,.3+i*.17),m=ribMat(.12,8,ph.head>0?ph.head:0,"#c4a0ff","#6aa0ff"),mesh=new T.Mesh(rb.g,m);mesh.frustumCulled=false;scene.add(mesh);branchMeshes.push(mesh);branchMats.push(m);branchLens.push(rb.L);ph.bl=rb.L;if(ph.lit>.9)m.uniforms.uHead.value=1e5});
 };

 // ───────── mão 3D (a mesma do celular da intro) ─────────
 const hand=new T.Group(),handModel=new T.Group();handModel.rotation.y=-Math.PI/2;hand.add(handModel);hand.visible=false;scene.add(hand);
 const HS=2.6,TIP=V(-.091,.168,-.037);let handReady=false;const H_={u:0,v:0,lift:.5,out:1,tx:0,ty:0,tz:0};
 new GLTFLoader().load("/models/hands-phone.glb",gl=>{if(disposed)return;const tap=gl.scene.getObjectByName("Tap");if(!tap)return;tap.parent?.remove(tap);
  tap.traverse(m=>{const mm=m as T.Mesh;if(mm.isMesh){mm.frustumCulled=false;const mt=mm.material as T.MeshStandardMaterial;mt.roughness=Math.max(mt.roughness,.55);mt.metalness=Math.min(mt.metalness,.15)}});
  tap.position.copy(TIP).negate();handModel.add(tap);hand.scale.setScalar(HS);handReady=true},undefined,()=>{});

 // ───────── câmera ─────────
 const S={cam:0,trunk:0,shift:0,zoom:0,ready:0,hint:0,v:0};
 let curve=new T.CatmullRomCurve3([V(0,2,10),V(0,2,9)]),finalPos=V(0,2.9,12.2),stageTarget=V(0,1.45,0),fov=36;
 const buildCam=()=>{
  fov=portrait?42:36;cam.fov=fov;const tan=Math.tan(T.MathUtils.degToRad(fov/2)),asp=W/H;
  const dist=portrait?Math.max(14,2.7/(tan*asp)):Math.max(10.4,5.7/(tan*asp));
  finalPos=portrait?V(0,7.8,dist):V(0,2.9,dist);stageTarget=portrait?V(0,.9,-1.5):V(0,1.45,0);
  curve=new T.CatmullRomCurve3([V(0,2.7,162),V(0,2.3,130),V(-3,2,104),V(1,1.9,80),V(0,1.8,56),V(-1,1.8,38),V(0,2,Math.max(dist+8,22)),finalPos.clone()],false,"centripetal");
  cam.updateProjectionMatrix();
 };
 const ptr={x:0,y:0};
 const tmpP=V(0,0,0),tmpL=V(0,0,0);
 const applyCam=(t:number)=>{
  const u=S.cam;curve.getPointAt(Math.min(1,Math.max(0,u)),tmpP);curve.getPointAt(Math.min(1,u+.03),tmpL);tmpL.y=tmpP.y*.8;
  const w=T.MathUtils.smoothstep(u,.78,1);tmpL.lerp(stageTarget,w);
  cam.position.copy(tmpP);cam.position.z+=S.zoom*(portrait?2.2:3.2);
  if(u>=.999){cam.position.x+=ptr.x*.45;cam.position.y+=ptr.y*-.18+Math.sin(t*.4)*.04}
  cam.lookAt(tmpL);
  const wp=G.uWarp.value;cam.rotateZ(Math.sin(t*1.1)*.025*S.v*wp);cam.fov=fov+S.v*13*wp;
  const ox=portrait?0:S.shift*W*.17,oy=portrait?S.shift*H*.17:0;cam.setViewOffset(W,H,ox,oy,W,H);cam.updateProjectionMatrix();
 };

 // ───────── interação ─────────
 const ray=new T.Raycaster(),mv=new T.Vector2();let hover=-1,selected=-1,downAt:[number,number]|null=null;
 const pick=(e:PointerEvent)=>{const b=cv.getBoundingClientRect();mv.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(mv,cam);
  const hits=ray.intersectObjects(phones.filter(p=>p.build>.85).map(p=>p.body),false);return hits.length?phones.findIndex(p=>p.body===hits[0].object):-1};
 cv.style.touchAction="pan-y";
 cv.addEventListener("pointermove",e=>{ptr.x=e.clientX/innerWidth-.5;ptr.y=e.clientY/innerHeight-.5;const i=pick(e);if(i!==hover){hover=i;cv.style.cursor=i>=0?"pointer":"default";o.onHover(i>=0?i:null)}});
 cv.addEventListener("pointerdown",e=>{downAt=[e.clientX,e.clientY]});
 cv.addEventListener("pointerup",e=>{if(!downAt)return;const moved=Math.hypot(e.clientX-downAt[0],e.clientY-downAt[1]);downAt=null;if(moved>10)return;const i=pick(e);if(i>=0)o.onSelect(i);else if(selected>=0)o.onSelect(null)});
 const phoneTarget=(i:number)=>{const ph=phones[i];return V(ph.x,baseY+(selected===i?.1:0),ph.z+(selected===i?.7:0)+PD/2+.03)};
 const moveHand=(i:number,tap:boolean)=>{if(!handReady)return;const t=phoneTarget(i);hand.visible=true;
  gsap.killTweensOf(H_);gsap.to(H_,{tx:t.x+.15,ty:t.y-.1,tz:t.z,out:0,lift:.45,duration:.55,ease:"power3.out",onComplete:()=>{if(!tap)return;
   gsap.to(H_,{lift:0,duration:.12,ease:"power2.in",onComplete:()=>{ripple(i);gsap.to(H_,{lift:.5,out:.55,duration:.6,delay:.25,ease:"power2.out"})}})}})};
 const ripple=(i:number)=>{const m=phones[i].ripple,mt=m.material as T.MeshBasicMaterial;m.position.set(.15,-.1,PD/2+.03);gsap.fromTo(mt,{opacity:.95},{opacity:0,duration:.8,ease:"power2.out"});gsap.fromTo(m.scale,{x:.5,y:.5},{x:3.4,y:3.4,duration:.8,ease:"power2.out"})};
 const selectImpl=(i:number|null)=>{
  const prev=selected;selected=i===null?-1:i;
  phones.forEach((p,k)=>gsap.to(p,{sel:k===selected?1:0,duration:.6,ease:"power2.out"}));
  gsap.to(S,{shift:selected>=0?1:0,zoom:selected>=0?1:0,duration:1.1,ease:"power3.inOut"});
  if(selected>=0){const ph=phones[selected];(ph.pu.uLit as any).value=1;moveHand(selected,true);}
  else if(prev>=0&&handReady)gsap.to(H_,{out:1,duration:.8,ease:"power2.in"});
 };

 // ───────── sequência (GSAP) ─────────
 const tl=gsap.timeline({paused:true});let count=0;
 const boot=(msg:string,pct:number)=>o.onBoot({msg,pct,count});
 const padHit=(i:number)=>{const ph=phones[i];count++;boot("CARREGANDO PROJETO 0"+count+"/0"+N+" · "+ORDER[i].name.toUpperCase(),55+count*10);
  if(skipped){ph.lit=1;ph.build=1;return}
  gsap.to(ph,{lit:1,duration:.5});gsap.to(ph,{build:1,duration:1.9,ease:"power1.inOut"});
  gsap.fromTo(ph.pu.uLit,{value:1.6},{value:1,duration:.8})};
 const start=()=>{
  tl.call(()=>boot("INICIALIZANDO SISTEMA…",4),undefined,0).call(()=>boot("ALOCANDO CIRCUITOS…",18),undefined,1.2).call(()=>boot("ENERGIZANDO NÓS DE REDE…",38),undefined,2.8)
   .to(S,{cam:1,duration:7.2,ease:"power2.out"},0).to(S,{trunk:trunkL,duration:4.2,ease:"power2.out"},.2).to(G.uPcb,{value:1,duration:2.4,ease:"power1.inOut"},.3);
  phones.forEach((ph,i)=>tl.to(ph,{head:()=>ph.bl,duration:.95,ease:"power2.in",onComplete:()=>padHit(i)},3.9+i*.2));
  tl.call(()=>{boot("SISTEMA PRONTO",100);o.onReady();if(handReady){hand.visible=true;H_.tx=-1.5;H_.ty=baseY-.1;H_.tz=PD/2+.03+.5;gsap.to(H_,{out:.5,duration:1,ease:"power3.out"});S.hint=1}},undefined,7.2);
  tl.play(0);
 };

 // ───────── laço de render ─────────
 const anchors=phones.map(()=>({x:0,y:0,v:false}));
 const p3=V(0,0,0),hv=V(0,0,0),Rv=V(0,0,0);
 let last=0,lastZ=NaN;
 r.setAnimationLoop(now=>{
  if(disposed)return;const t=now/1000,dt=Math.min(.05,t-last);last=t;G.uTime.value=t;
  trunkMat.uniforms.uHead.value=S.trunk;
  gates.forEach(gt=>{gt.m.opacity=S.trunk>gt.s?Math.max(.14,1-(S.trunk-gt.s)/30):.07});
  branchMats.forEach((m,i)=>{m.uniforms.uHead.value=phones[i].lit>.9?1e5:phones[i].head});
  applyCam(t);
  // velocidade da câmera → esticar/encolher as linhas de dobra; teto e linhas somem ao chegar no palco
  if(Number.isNaN(lastZ))lastZ=cam.position.z;
  {const sp=Math.abs(cam.position.z-lastZ)/Math.max(dt,1e-3);lastZ=cam.position.z;S.v+=(Math.min(1,sp/46)-S.v)*Math.min(1,dt*5);
   G.uStretch.value=S.v;G.uWarp.value=1-T.MathUtils.smoothstep(S.cam,.5,.92);G.uCam.value.copy(cam.position);
   G.uCeil.value=G.uPcb.value*(1-T.MathUtils.smoothstep(S.cam,.5,.8));const cv_=G.uCeil.value>.003;ceilMeshes.forEach(m=>m.visible=cv_);ceilPads.visible=cv_;stk.visible=G.uWarp.value>.003}
  phones.forEach((ph,i)=>{
   const b=ph.build,e=T.MathUtils.smoothstep(b,0,1),hv_=i===hover&&b>.85?1:0;ph.hov+=(hv_-ph.hov)*Math.min(1,dt*10);
   const prog=T.MathUtils.clamp(b/.7,0,1),aA=T.MathUtils.clamp((b-.3)/.4,0,1),rev=T.MathUtils.clamp((b-.7)/.3,0,1),sp=T.MathUtils.clamp((b-.3)/.55,0,1);
   ph.U.uProg.value=prog;ph.U.uA.value=Math.min(1,.25+b*1.2)*(b>0?1:0);ph.U.uSel.value=ph.sel+ph.hov*.45;
   ph.scr.uProg.value=sp;ph.scr.uReveal.value=rev;ph.scr.uSel.value=ph.U.uSel.value;
   ph.layers.forEach(l=>{const k=l.userData.k;l.position.z=l.userData.z+(1-e)*(1.1+k*.5);l.visible=b>.02;l.scale.setScalar(1)});
   const sel=ph.sel;ph.g.visible=b>.001;
   ph.g.position.set(ph.x,baseY+(b<1?(1-e)*-.5:0)+Math.sin(t*.9+ph.seed)*.07+sel*.1,ph.z+sel*.7+ph.hov*.12);
   ph.g.rotation.y=ph.ry*(1-sel*.6)+Math.sin(t*.5+ph.seed)*.02;ph.g.scale.setScalar((1+sel*.1+ph.hov*.03)*(portrait?.95:1.12));
   ph.pad.children.forEach(c=>{if(c.userData.k!==undefined)c.rotation.z=t*(c.userData.k%2?-.3:.4)});
   // âncora (canto superior direito) em pixels CSS para a linha de conexão
   p3.set(PW*.42,PH*.46,PD/2);ph.g.localToWorld(p3);p3.project(cam);anchors[i].x=(p3.x*.5+.5)*W;anchors[i].y=(-p3.y*.5+.5)*H;anchors[i].v=b>.9&&p3.z<1;
  });
  if(hand.visible&&handReady){
   if(S.hint&&selected<0){const i=1<N?1:0,t0=phoneTarget(i);H_.tx=t0.x+.15+Math.sin(t*.8)*.05;H_.ty=t0.y-.1;H_.tz=t0.z+.2+Math.max(0,Math.sin(t*1.7))*.08}
   hand.position.set(H_.tx,H_.ty,H_.tz+H_.lift);
   hand.position.addScaledVector(Rv.set(.22,-.3,.1),HS*H_.out);hand.rotation.y=0;
  }
  r.render(scene,cam);
 });
 const resize=()=>{const b=cv.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);const pr=Math.min(devicePixelRatio,small?1.5:1.75);r.setPixelRatio(pr);r.setSize(W,H,false);G.uRes.value.set(W*pr,H*pr);G.uDpr.value=pr;cam.aspect=W/H;const was=portrait;portrait=W/H<1;buildCam();G.uPx.value=H*pr/(2*Math.tan(T.MathUtils.degToRad(fov/2)));if(was!==portrait||!branchMeshes.length)layout()};
 const ro=new ResizeObserver(resize);ro.observe(cv);resize();
 start();
 if(o.reduced)requestAnimationFrame(()=>api.skip());
 const api:SceneAPI={anchors,
  select:selectImpl,
  skip:()=>{if(skipped)return;skipped=true;tl.progress(1,false);phones.forEach(ph=>{ph.head=ph.bl;ph.lit=1;ph.build=1;(ph.pu.uLit as any).value=1});S.cam=1;S.trunk=trunkL;G.uPcb.value=1;gsap.killTweensOf([phones,G.uPcb]);boot("SISTEMA PRONTO",100)},
  resize,
  dispose:()=>{disposed=true;tl.kill();gsap.killTweensOf([S,H_,G.uPcb,...phones]);r.setAnimationLoop(null);ro.disconnect();
   scene.traverse(x=>{const m=x as any;m.geometry?.dispose();const mt=m.material;(Array.isArray(mt)?mt:mt?[mt]:[]).forEach((q:any)=>{q.map?.dispose?.();for(const k in q.uniforms||{}){const v=q.uniforms[k].value;if(v&&v.isTexture)v.dispose()}q.dispose?.()})});r.dispose()},
  debug:import.meta.env.DEV?{tl,S,phones,cam,select:selectImpl,skip:()=>api.skip()}:undefined};
 return api;
}
