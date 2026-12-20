import {useEffect,useRef,useState} from "react";
import * as T from "three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/examples/jsm/libs/meshopt_decoder.module.js";
import gsap from "gsap";
gsap.ticker.lagSmoothing(0);

/* ───────── medidas do modelo /models/hands-phone.glb (unidades do próprio modelo) ─────────
   O GLB tem duas peças: "Hold" (mão que segura + celular) e "Tap" (mão que toca).
   A tela do celular é um plano inclinado ~6°: x = -0.0733 - 0.1083·y.  Ela olha para +X do modelo. */
const C=new T.Vector3(-0.0866,0.1225,0.0325);              // centro da tela (espaço do modelo)
const N=new T.Vector3(1,0.1083,0).normalize();             // normal da tela (para fora)
const UP=new T.Vector3(-0.1083,1,0).normalize();           // "para cima" dentro do plano da tela
const RT=new T.Vector3(0,0,-1);                            // "para a direita" dentro do plano da tela
const TIP=new T.Vector3(-0.091,0.168,-0.037);              // ponta do indicador no modelo original (tocando)
const SW=0.308,SH=0.378;                                   // tamanho da face da tela (o overlay cobre ela toda)
const HOME={u:0.085,v:-0.1};                               // onde o dedo repousa (coordenadas da tela): perto do botão
const MAX_U=SW/2-0.03,MAX_V=SH/2-0.035;                     // limites do toque na tela
const HOVER=0.06;                                          // distância do dedo à tela quando está pairando
const TAN=Math.tan(T.MathUtils.degToRad(15));              // fov vertical 30°

// projeta os 4 cantos (TL,TR,BR,BL) num matrix3d CSS que leva um retângulo w×h até esse quadrilátero
const quad=(q:number[][],w:number,h:number)=>{
 const[[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q,dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
 const aff=Math.abs(dx3)<1e-6&&Math.abs(dy3)<1e-6,den=dx1*dy2-dx2*dy1,g=aff?0:(dx3*dy2-dx2*dy3)/den,k=aff?0:(dx1*dy3-dx3*dy1)/den;
 const a=x1-x0+g*x1,b=x3-x0+k*x3,d=y1-y0+g*y1,e=y3-y0+k*y3;
 return `matrix3d(${a/w},${d/w},0,${g/w},${b/h},${e/h},0,${k/h},0,0,1,0,${x0},${y0},0,1)`;
};
// dica bem discreta
const hintTexture=()=>{
 const cv=document.createElement("canvas");cv.width=520;cv.height=96;const c=cv.getContext("2d")!;
 c.fillStyle="#05030fb3";c.beginPath();c.roundRect(4,8,512,80,40);c.fill();c.strokeStyle="#ffffff40";c.lineWidth=2;c.stroke();
 c.fillStyle="#fff";c.font="500 34px Sora,system-ui,sans-serif";c.textAlign="center";c.textBaseline="middle";c.fillText("toque para entrar",260,50);
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t;
};
const glowTexture=(ring:boolean)=>{
 const cv=document.createElement("canvas");cv.width=cv.height=128;const x=cv.getContext("2d")!;
 const g=x.createRadialGradient(64,64,0,64,64,64);
 if(ring){g.addColorStop(0,"#b56cff00");g.addColorStop(.62,"#b56cff00");g.addColorStop(.8,"#e3c4ffee");g.addColorStop(.92,"#b56cff55");g.addColorStop(1,"#7b2cff00")}
 else{g.addColorStop(0,"#fff");g.addColorStop(.3,"#b56cffcc");g.addColorStop(1,"#7b2cff00")}
 x.fillStyle=g;x.fillRect(0,0,128,128);return new T.CanvasTexture(cv);
};

export default function Phone3D({onHit,onDone,onFail}:{onHit:()=>void;onDone:()=>void;onFail:()=>void}){
 const box=useRef<HTMLDivElement>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{
  const el=box.current!;let r:T.WebGLRenderer;
  try{r=new T.WebGLRenderer({antialias:true,alpha:true})}catch{onFail();return}
  r.setPixelRatio(Math.min(devicePixelRatio,1.5));r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;el.appendChild(r.domElement);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.01,20);
  {const bc=document.createElement("canvas");bc.width=256;bc.height=512;const c=bc.getContext("2d")!,g=c.createRadialGradient(128,205,0,128,205,235);g.addColorStop(0,"#27115f");g.addColorStop(1,"#05030f");c.fillStyle=g;c.fillRect(0,0,256,512);const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;scene.background=bt}
  scene.add(new T.HemisphereLight("#e6dcff","#1a0b3d",1.5));
  const sun=new T.DirectionalLight("#ffffff",1.6);sun.position.set(.4,.8,2);scene.add(sun);
  for(const[c,x,y]of[["#b13cff",-1.2,.3],["#2478ff",1.2,-.4]] as const){const l=new T.PointLight(c,2.2);l.position.set(x,y,.8);scene.add(l)}

  // rig fica no centro da tela: é ele que balança de leve e é para onde a câmera olha
  const rig=new T.Group();scene.add(rig);
  const model=new T.Group();model.rotation.y=-Math.PI/2;                 // tela do modelo (+X) passa a olhar para a câmera (+Z)
  model.position.copy(C).applyQuaternion(model.quaternion).negate();rig.add(model);

  // overlay da tela (a tela do GLB é preta) + brilho + onda do toque
  const screenG=new T.Group();screenG.position.copy(C).addScaledVector(N,.0015);
  screenG.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(RT,UP,N));model.add(screenG);
  // "buraco" na tela: escreve alfa 0 no canvas, então o site de verdade (por baixo) aparece ali; mãos/dedo na frente continuam cobrindo
  const rrect=(w:number,h:number,r:number)=>{const sh=new T.Shape(),x=-w/2,y=-h/2;sh.moveTo(x+r,y);sh.lineTo(x+w-r,y);sh.quadraticCurveTo(x+w,y,x+w,y+r);sh.lineTo(x+w,y+h-r);sh.quadraticCurveTo(x+w,y+h,x+w-r,y+h);sh.lineTo(x+r,y+h);sh.quadraticCurveTo(x,y+h,x,y+h-r);sh.lineTo(x,y+r);sh.quadraticCurveTo(x,y,x+r,y);return new T.ShapeGeometry(sh,8)};
  const hole=new T.Mesh(rrect(SW,SH,.03),new T.MeshBasicMaterial({color:0x000000,opacity:0,blending:T.NoBlending}));screenG.add(hole);
  const fx=(tex:T.Texture)=>new T.MeshBasicMaterial({map:tex,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const glow=new T.Mesh(new T.PlaneGeometry(.12,.12),fx(glowTexture(false))),ring=new T.Mesh(new T.PlaneGeometry(.12,.12),fx(glowTexture(true)));
  glow.position.z=ring.position.z=.001;screenG.add(glow,ring);
  const hintMat=new T.MeshBasicMaterial({map:hintTexture(),transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const hint=new T.Mesh(new T.PlaneGeometry(.16,.16*96/520),hintMat);hint.position.set(-.02,-SH/2-.05,.002);screenG.add(hint);

  // dedo: pivô na ponta do indicador. s.u/s.v = posição na tela, s.lift = distância até a tela, s.out = saída da mão
  const tapG=new T.Group();model.add(tapG);
  const s={u:HOME.u,v:HOME.v,lift:HOVER,out:0},aim={u:HOME.u,v:HOME.v};
  let ready=false,dead=false,state:"idle"|"pressed"|"leaving"="idle",contactAt=0,released=false;
  let tl:gsap.core.Timeline|undefined,hold:T.Object3D|undefined,dist=1.5,lookY=-.03;
  const zoom={k:0};let zoomEnd={z:1,y:0};
  const clip=document.getElementById("siteclip"),inEl=el.closest(".in") as HTMLElement|null;
  const baseH=()=>innerWidth*SH/SW;
  const P:number[][]=[[0,0],[0,0],[0,0],[0,0]],v3=new T.Vector3();
  // o SITE de verdade vira a tela do celular: #siteclip é deformado (matrix3d) para ficar exatamente sobre a tela 3D
  const place=(blend:number)=>{
   if(!clip)return;const cw=r.domElement.clientWidth,ch=r.domElement.clientHeight,w=innerWidth,h0=baseH(),h=h0+(innerHeight-h0)*blend;
   rig.updateMatrixWorld(true);cam.updateMatrixWorld(true);
   [[-1,1],[1,1],[1,-1],[-1,-1]].forEach(([sx,sy],i)=>{v3.set(sx*SW/2,sy*SH/2,0);screenG.localToWorld(v3);v3.project(cam);P[i]=[(v3.x*.5+.5)*cw,(-v3.y*.5+.5)*ch]});
   const R=[[0,0],[w,0],[w,h],[0,h]],q=P.map((p,i)=>[p[0]+(R[i][0]-p[0])*blend,p[1]+(R[i][1]-p[1])*blend]);
   clip.style.width=w+"px";clip.style.height=h+"px";clip.style.transform=blend>=1?"none":quad(q,w,h);
   // o buraco acompanha o crescimento do site para baixo
   const f=(1+blend*(innerHeight/(1.04*h0)-1))*(1+blend*.1);hole.scale.set(1+blend*.14,f,1);hole.position.y=-(f-1)*SH/2+blend*.03;
  };
  let live=false;
  const goLive=()=>{live=true;if(clip)Object.assign(clip.style,{position:"fixed",left:"0",top:"0",overflow:"hidden",transformOrigin:"0 0",pointerEvents:"none",zIndex:"1",willChange:"transform"})};
  const restore=()=>{clip?.removeAttribute("style")};

  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/hands-phone.glb",g=>{
   if(dead)return;
   hold=g.scene.getObjectByName("Hold")!;const tap=g.scene.getObjectByName("Tap")!;
   if(!hold||!tap){onFail();return}
   hold.parent?.remove(hold);tap.parent?.remove(tap);
   for(const o of [hold,tap])o.traverse(m=>{const mm=m as T.Mesh;if(mm.isMesh){mm.frustumCulled=false;const mt=mm.material as T.MeshStandardMaterial;mt.roughness=Math.max(mt.roughness,.55);mt.metalness=Math.min(mt.metalness,.15);if(mt.map)mt.map.anisotropy=4}});
   model.add(hold);tap.position.sub(TIP);tapG.add(tap);   // soma (não sobrescreve): o GLB compactado guarda parte da posição no próprio nó
   ready=true;setLoading(false);
  },undefined,()=>{if(!dead)onFail()});

  const size=()=>{
   const w=el.clientWidth,h=el.clientHeight,a=w/h;r.setSize(w,h);cam.aspect=a;
   // celular ocupa ~74% da largura (ou ~72% da altura em tela deitada); o corte dos braços fica sob o degradê do CSS (.in-mob::after)
   const dW=(.305/.74/a)/(2*TAN),dH=(.375/.72)/(2*TAN);dist=Math.max(dW,dH);
   const visH=2*dist*TAN;lookY=Math.max(-.4965+visH/2-.1,-.03);
   if(state!=="leaving"){cam.position.set(0,lookY,dist);cam.lookAt(0,lookY,0)}
   cam.updateProjectionMatrix();
  };size();

  // toque real → ponto da tela 3D (raio da câmera até o plano da tela)
  const ray=new T.Raycaster(),pl=new T.Plane(),hit=new T.Vector3(),nW=new T.Vector3(),pW=new T.Vector3();
  const toScreen=(e:PointerEvent)=>{
   const b=r.domElement.getBoundingClientRect();rig.updateMatrixWorld(true);
   ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),cam);
   screenG.getWorldPosition(pW);nW.set(0,0,1).transformDirection(screenG.matrixWorld);pl.setFromNormalAndCoplanarPoint(nW,pW);
   if(!ray.ray.intersectPlane(pl,hit))return null;
   screenG.worldToLocal(hit);return{u:T.MathUtils.clamp(hit.x,-MAX_U,MAX_U),v:T.MathUtils.clamp(hit.y,-MAX_V,MAX_V)};
  };

  const contact=()=>{
   contactAt=performance.now();hintMat.opacity=0;onHit();navigator.vibrate?.(25);
   glow.position.x=ring.position.x=s.u;glow.position.y=ring.position.y=s.v;
   const gm=glow.material as T.MeshBasicMaterial,rm=ring.material as T.MeshBasicMaterial;
   gsap.fromTo(gm,{opacity:1},{opacity:0,duration:.7,ease:"power2.out"});gsap.fromTo(glow.scale,{x:.5,y:.5},{x:2.2,y:2.2,duration:.7,ease:"power2.out"});
   gsap.fromTo(rm,{opacity:1},{opacity:0,duration:.8,ease:"power1.out"});gsap.fromTo(ring.scale,{x:.4,y:.4},{x:3,y:3,duration:.8,ease:"power2.out"});
  };
  const leave=()=>{
   if(state==="leaving")return;state="leaving";
   // mão sai pela lateral e a câmera mergulha na tela; o site cresce até preencher a janela, sem corte
   const end=(SW*1.04/cam.aspect)/(2*TAN);zoomEnd={z:end,y:SH/2-end*TAN};
   tl=gsap.timeline({onComplete:()=>{place(1);restore();onDone()}});
   tl.to(s,{lift:HOVER*1.6,duration:.18,ease:"power2.out"})
     .to(s,{out:1,duration:.6,ease:"power2.in"},.1)
     .to(zoom,{k:1,duration:1.05,ease:"power3.in"},.15);
  };
  const release=()=>{if(state!=="pressed"||released)return;released=true;const wait=Math.max(0,260-(performance.now()-contactAt));gsap.delayedCall(wait/1000,leave)};
  const press=(p:{u:number;v:number})=>{
   if(!ready||state!=="idle")return;state="pressed";aim.u=p.u;aim.v=p.v;
   if(matchMedia("(prefers-reduced-motion: reduce)").matches){onHit();onDone();return}
   tl=gsap.timeline();
   tl.to(s,{lift:.014,duration:.11,ease:"power2.out"}).to(s,{lift:0,duration:.07,ease:"power3.in"}).add(contact);
  };

  const down=(e:PointerEvent)=>{const p=toScreen(e);if(!p)return;if(state==="idle"){r.domElement.setPointerCapture?.(e.pointerId);press(p)}};
  const move=(e:PointerEvent)=>{if(state!=="pressed"||released)return;const p=toScreen(e);if(p){aim.u=p.u;aim.v=p.v}};
  const up=()=>release();
  const key=(e:KeyboardEvent)=>{
   if(e.key==="Tab"||(e.target as HTMLElement).closest?.(".in-skip"))return;
   if(e.key==="Escape")return onDone();e.preventDefault();
   if(state==="idle"){press({u:0,v:0});gsap.delayedCall(.35,release)}
  };
  r.domElement.style.touchAction="none";
  r.domElement.addEventListener("pointerdown",down);r.domElement.addEventListener("pointermove",move);
  r.domElement.addEventListener("pointerup",up);r.domElement.addEventListener("pointercancel",up);
  addEventListener("keydown",key);addEventListener("resize",size);

  const R=new T.Vector3(),U=new T.Vector3(),Nv=new T.Vector3();let last=0;
  r.setAnimationLoop(t=>{
   const dt=Math.min(.05,(t-last)/1000);last=t;
   // sobe/desce de leve enquanto espera; o toque quebra isso
   if(state==="idle"){s.lift=HOVER+Math.sin(t/520)*.008;hintMat.opacity=ready?.38+.22*Math.sin(t/700):0}
   // o dedo acompanha o toque real com suavização
   const k=1-Math.exp(-dt*(state==="idle"?0:24));s.u+=(aim.u-s.u)*k;s.v+=(aim.v-s.v)*k;
   R.copy(RT).multiplyScalar(s.u);U.copy(UP).multiplyScalar(s.v);Nv.copy(N).multiplyScalar(s.lift);
   tapG.position.copy(C).add(R).add(U).add(Nv);
   if(s.out){tapG.position.addScaledVector(RT,.22*s.out).addScaledVector(UP,-.3*s.out).addScaledVector(N,.1*s.out)}
   if(state!=="leaving"){rig.rotation.y=Math.sin(t/1700)*.045;rig.rotation.x=Math.sin(t/2300)*.02}else{rig.rotation.y*=.9;rig.rotation.x*=.9}
   if(state==="leaving"){const k=zoom.k;cam.position.set(0,lookY+(zoomEnd.y-lookY)*k,dist+(zoomEnd.z-dist)*k);cam.lookAt(0,cam.position.y,0);inEl?.style.setProperty("--fade",String(1-T.MathUtils.smoothstep(k,.2,.8)))}
   if(hold&&state!=="leaving")hold.position.y=Math.sin(t/900)*.002;
   if(ready){if(!live)goLive();place(state==="leaving"?T.MathUtils.smoothstep(zoom.k,.5,1):0)}
   r.render(scene,cam);if(ready&&!inEl?.classList.contains("live"))inEl?.classList.add("live");
  });
  return()=>{
   dead=true;tl?.kill();restore();gsap.killTweensOf([s,zoom,glow.scale,ring.scale,glow.material,ring.material]);r.setAnimationLoop(null);
   removeEventListener("keydown",key);removeEventListener("resize",size);
   scene.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;m.geometry.dispose();const mt=m.material as T.MeshStandardMaterial;for(const v of Object.values(mt))if(v instanceof T.Texture)v.dispose();mt.dispose()});
   r.dispose();r.forceContextLoss();r.domElement.remove();
  };
 },[]);
 return <div ref={box} style={{position:"absolute",inset:0}}>{loading&&<p className="in-load">Preparando o celular…</p>}</div>
}
