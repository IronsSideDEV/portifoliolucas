import {lazy,Suspense,useLayoutEffect,useRef,useState} from "react";
import gsap from "gsap";
const Desk3D=lazy(()=>import("./Desk3D")),Phone3D=lazy(()=>import("./Phone3D"));
export default function Intro(){
 const [kind,set]=useState<"desk"|"mob"|null>(null),[msg,setMsg]=useState("");
 const root=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{if(location.search.includes("intro")||!sessionStorage.getItem("intro2")){document.documentElement.style.overflow="hidden";set(matchMedia("(max-width:800px), (orientation:portrait)").matches?"mob":"desk")}},[]);
 const done=()=>{sessionStorage.setItem("intro2","1");document.documentElement.style.overflow="";set(null)};
 // o site está por baixo: a câmera termina na tela e dissolve nele
 const leave=()=>{const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;gsap.timeline({onComplete:done}).to(root.current,{opacity:0,duration:calm?.3:.6}).fromTo(".home .st",{scale:calm||kind==="mob"?1:1.18},{scale:1,duration:calm?.3:.95,ease:"power3.out",clearProps:"transform"},0)};
 if(!kind)return null;
 return <div ref={root} className={"in in-"+kind} data-lenis-prevent>
  <Suspense fallback={null}>{kind==="desk"
   ?<Desk3D onHit={k=>setMsg("Tecla "+k+" reconhecida!")} onDone={leave} onFail={done}/>
   :<Phone3D onHit={()=>{}} onDone={leave} onFail={done}/>}</Suspense>
  {msg&&<div className="in-toast">✓ {msg}</div>}
  <button className="in-skip" onClick={done}>Pular introdução</button>
 </div>
}
