import {useEffect,useRef,useState} from "react";
import * as T from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import gsap from "gsap";
import {loadHands} from "./hands";
const S=6;gsap.ticker.lagSmoothing(0);
// cada item: [code, legenda, largura]
const row=(s:string,p="Key")=>[...s].map(c=>[p+c,c,1] as [string,string,number]);
const ROWS:[string,string,number][][]=[
 [["Escape","Esc",1],...row("1234567890","Digit"),["Minus","-",1],["Equal","=",1],["Backspace","⌫",2]],
 [["Tab","Tab",1.5],...row("QWERTYUIOP"),["BracketLeft","[",1],["BracketRight","]",1],["Backslash","\\",1.5]],
 [["CapsLock","Caps",1.75],...row("ASDFGHJKL"),["Semicolon","Ç",1],["Quote","´",1],["Enter","Enter",2.25]],
 [["ShiftLeft","Shift",2.25],...row("ZXCVBNM"),["Comma",",",1],["Period",".",1],["Slash","/",1],["ShiftRight","Shift",2.75]],
 [["ControlLeft","Ctrl",1.5],["MetaLeft","◆",1.25],["AltLeft","Alt",1.25],["Space","",6.25],["AltRight","Alt",1.25],["ArrowLeft","◀",1.15],["ArrowDown","▼",1.15],["ArrowRight","▶",1.2]]];
const U=.62;
const tex=(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void)=>{const cv=document.createElement("canvas");cv.width=w;cv.height=h;draw(cv.getContext("2d")!);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};

export default function Desk3D({onHit,onDone,onFail}:{onHit:(k:string)=>void;onDone:()=>void;onFail:()=>void}){
 const box=useRef<HTMLDivElement>(null),[loading,setLoading]=useState(true);
 useEffect(()=>{
  const el=box.current!;let r:T.WebGLRenderer;try{r=new T.WebGLRenderer({antialias:true})}catch{onFail();return}
  r.setPixelRatio(Math.min(devicePixelRatio,1.5));r.toneMapping=T.ACESFilmicToneMapping;el.appendChild(r.domElement);
  const scene=new T.Scene();scene.background=new T.Color("#05030f");const cam=new T.PerspectiveCamera(38,1,.1,100),look=new T.Vector3(0,1.1,-1);
  scene.add(new T.HemisphereLight("#b9a8ff","#0a0420",1.1));
  const sun=new T.DirectionalLight("#ffffff",1.3);sun.position.set(-2,8,4);scene.add(sun);
  for(const[c,x,y,z]of[["#a42cff",-7,2.5,0],["#1f74ff",7,2.5,0],["#8b5cff",0,2,-2.5]] as const){const l=new T.PointLight(c,45);l.position.set(x,y,z);scene.add(l)}
  const std=(color:string,o:T.MeshStandardMaterialParameters={})=>new T.MeshStandardMaterial({color,roughness:.35,metalness:.5,...o});
  const add=(g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0,p:T.Object3D=scene)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
  const glow=(c:string)=>new T.MeshBasicMaterial({color:c,toneMapped:false});
  // mesa, corpo do teclado e faixas de led
  add(new T.PlaneGeometry(60,40),std("#0b0720",{roughness:.25}),0,-.5,0).rotation.x=-Math.PI/2;
  add(new RoundedBoxGeometry(10,.4,3.9,4,.18),std("#17142b"),0,-.05,0);
  add(new T.BoxGeometry(9.7,.06,.05),glow("#a93cff"),0,.02,1.97);
  for(const s of[-1,1])add(new T.BoxGeometry(.05,.06,3.6),glow(s<0?"#a93cff":"#2f86ff"),s*5.02,.02,0);
  // teclas
  type Key={g:T.Group;cap:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;led:T.MeshBasicMaterial;label:string;x:number;z:number;hit:number};
  const keys:Record<string,Key>={},caps:T.Mesh[]=[];
  ROWS.forEach((rw,ri)=>{let u=0;for(const[code,label,w]of rw){
   const x=(u+w/2-7.5)*U,z=(ri-2)*U;u+=w;const g=new T.Group();g.position.set(x,.3,z);scene.add(g);
   const led=glow("#7b3cff");add(new T.BoxGeometry(w*U-.02,.03,U-.02),led,x,.165,z);
   const cap=add(new RoundedBoxGeometry(w*U-.09,.24,U-.09,3,.07),std("#1c1838",{emissive:"#8b3cff",emissiveIntensity:0}),0,0,0,g) as Key["cap"];cap.userData.code=code;caps.push(cap);
   const t=tex(Math.round(128*w),128,c=>{c.fillStyle="#e9e0ff";c.shadowColor="#a65cff";c.shadowBlur=14;c.textAlign="center";c.textBaseline="middle";c.font=`600 ${label.length>1?38:58}px system-ui`;c.fillText(label,64*w,66)});
   add(new T.PlaneGeometry(w*U-.12,U-.12),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),0,.123,0,g).rotation.x=-Math.PI/2;
   keys[code]={g,cap,led,label:label||"Espaço",x,z,hit:0}}});
  // monitor com a mensagem
  const screen=new T.Group();screen.position.set(0,2.55,-3.3);screen.rotation.x=-.16;scene.add(screen);
  add(new RoundedBoxGeometry(8.3,4.8,.18,4,.09),std("#23203a",{metalness:.9}),0,0,-.1,screen);
  add(new RoundedBoxGeometry(1.6,.5,.3,3,.1),std("#23203a"),0,-2.55,-.2,screen);
  const scr=tex(1600,900,c=>{const g=c.createLinearGradient(0,0,1600,900);g.addColorStop(0,"#2a0a66");g.addColorStop(.5,"#07051c");g.addColorStop(1,"#08246e");c.fillStyle=g;c.fillRect(0,0,1600,900);
   c.textAlign="center";c.fillStyle="#a75bff";c.font="800 120px system-ui";c.fillText("</>",800,230);c.fillStyle="#fff";c.font="800 108px system-ui";c.fillText("Pronto para explorar?",800,430);
   c.fillStyle="#cfc7f2";c.font="44px system-ui";c.fillText("Uma experiência digital criada por Lucas.",800,530);
   c.strokeStyle="#a86bff";c.lineWidth=4;c.beginPath();c.roundRect(350,625,900,110,55);c.stroke();c.fillStyle="#fff";c.font="600 44px system-ui";c.fillText("Toque ou pressione qualquer tecla.",800,695)});
  add(new T.PlaneGeometry(8,4.5),new T.MeshBasicMaterial({map:scr,toneMapped:false}),0,0,0,screen);
  // mãos do modelo 3D: os ossos dos dedos vêm colapsados, então cada mão é uma peça rígida com o pivô na ponta do indicador
  const left=new T.Group(),right=new T.Group();left.visible=right.visible=false;scene.add(left,right);
  let ready=false,dead=false;
  loadHands(S,(l,r2)=>{if(dead)return;left.add(l);right.add(r2);left.visible=right.visible=true;ready=true;setLoading(false)},()=>{if(!dead)onFail()});
  const home=(h:T.Group,c:string)=>new T.Vector3(keys[c].x,.62,keys[c].z),lh=home(left,"KeyF"),rh=home(right,"KeyJ");left.position.copy(lh);right.position.copy(rh);
  const size=()=>{const w=el.clientWidth,h=el.clientHeight;r.setSize(w,h);cam.aspect=w/h;const d=Math.max(1,1.6/cam.aspect);cam.position.set(0,11.2*d,5.4*d);cam.updateProjectionMatrix()};size();
  let busy=false,tl:gsap.core.Timeline|undefined;
  const press=(code:string)=>{
   const k=keys[code];if(!k||busy||!ready)return;busy=true;
   const isLeft=k.x<-.05,h=isLeft?left:right,other=isLeft?right:left,o=isLeft?rh:lh,top=.3+.13;
   const n=screen.getWorldDirection(new T.Vector3()),dist=(4.5/2)/Math.tan(T.MathUtils.degToRad(19))*.72,end=screen.position.clone().addScaledVector(n,dist);
   tl=gsap.timeline({onComplete:onDone});
   tl
    .to(h.position,{x:k.x,z:k.z,duration:.55,ease:"power2.inOut"}).to(h.position,{y:1.15,duration:.3,ease:"power2.out"},0)
    .to(other.position,{x:o.x+(isLeft?.5:-.5),y:.75,z:o.z+.6,duration:.5},0)
    .to(h.position,{y:top-.05,duration:.16,ease:"power3.in"},.55)
    .add(()=>{k.hit=1;onHit(k.label);navigator.vibrate?.(20)},.71)
    .to(k.g.position,{y:.2,duration:.08},.7).to(h.position,{y:top-.14,duration:.08},.71)
    .to(k.g.position,{y:.3,duration:.2},1.15).to(h.position,{y:.9,duration:.35},1.15)
    .to(cam.position,{x:end.x,y:end.y,z:end.z,duration:1.3,ease:"power3.in"},1.4)
    .to(look,{x:0,y:screen.position.y,z:screen.position.z,duration:.9,ease:"power2.inOut"},1.4);
  };
  const key=(e:KeyboardEvent)=>{if(e.key==="Tab"||(e.target as HTMLElement).closest?.(".in-skip"))return;if(e.key==="Escape")return onDone();e.preventDefault();if(!e.repeat)press(keys[e.code]?e.code:"Space")};
  const ray=new T.Raycaster(),click=(e:PointerEvent)=>{const b=r.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),cam);press(ray.intersectObjects(caps)[0]?.object.userData.code??"Enter")};
  addEventListener("keydown",key);r.domElement.addEventListener("pointerdown",click);addEventListener("resize",size);
  r.setAnimationLoop(t=>{
   Object.values(keys).forEach(k=>{k.led.color.setHSL(.72+Math.sin(t/900+k.x*.55+k.z*.4)*.09,1,.42+k.hit*.45);k.cap.material.emissiveIntensity=k.hit*1.6;if(k.hit&&tl&&tl.time()>1.2)k.hit=Math.max(0,k.hit-.04)});
   if(!busy){left.position.y=lh.y+Math.sin(t/520)*.05;right.position.y=rh.y+Math.sin(t/520+2)*.05}
   cam.lookAt(look);r.render(scene,cam)});
  return()=>{dead=true;tl?.kill();r.setAnimationLoop(null);removeEventListener("keydown",key);removeEventListener("resize",size);r.dispose();r.domElement.remove()};
 },[]);
 return <div ref={box} style={{position:"absolute",inset:0}}>{loading&&<p className="in-load">Preparando o teclado…</p>}</div>
}
