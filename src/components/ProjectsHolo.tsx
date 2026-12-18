import {useEffect,useLayoutEffect,useRef,useState} from "react";
import gsap from "gsap";
import {projects,type Project} from "../data/projects";
import {createProjectsScene,type Boot,type SceneAPI} from "./projectsScene";

// ordem da referência: Pizzaria, Cléo, HC, Pronto-Socorro (dados reais de projects.ts; o que sobrar entra depois)
const ORDER=["Pizzaria Al Capone","Cléo Modas","HC Equipamentos","Pronto-Socorro Mecânico 24h"];
const list:Project[]=[...ORDER.map(n=>projects.find(p=>p.name===n)).filter(Boolean) as Project[],...projects.filter(p=>!ORDER.includes(p.name))].slice(0,4);
const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const portraitQ="(max-width: 800px), (orientation: portrait)";

export default function ProjectsHolo({origin,onClose}:{origin:{x:number;y:number}|null;onClose:()=>void}){
 const root=useRef<HTMLDivElement>(null),cv=useRef<HTMLCanvasElement>(null),panel=useRef<HTMLDivElement>(null),path=useRef<SVGPathElement>(null),dot=useRef<SVGCircleElement>(null),closeBtn=useRef<HTMLButtonElement>(null);
 const api=useRef<SceneAPI|null>(null),selRef=useRef<number|null>(null),opener=useRef<Element|null>(document.activeElement);
 const [sel,setSel]=useState<number|null>(null),[boot,setBoot]=useState<Boot>({msg:"INICIALIZANDO SISTEMA…",pct:2,count:0}),[ready,setReady]=useState(false),[failed,setFailed]=useState(false),[hud,setHud]=useState(true);
 selRef.current=sel;
 const touch=matchMedia("(hover: none)").matches;

 const close=()=>{if(calm()){onClose();return}gsap.to(root.current,{opacity:0,scale:1.03,duration:.4,ease:"power2.in",onComplete:onClose})};

 // abertura cinematográfica: o overlay "abre" a partir do ponto clicado
 useLayoutEffect(()=>{
  document.documentElement.style.overflow="hidden";document.documentElement.dataset.holo="1";
  const el=root.current!,x=origin?.x??innerWidth/2,y=origin?.y??innerHeight/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y))+40;
  if(!calm())gsap.fromTo(el,{clipPath:`circle(0px at ${x}px ${y}px)`},{clipPath:`circle(${R}px at ${x}px ${y}px)`,duration:.95,ease:"power3.inOut",clearProps:"clipPath"});
  return()=>{document.documentElement.style.overflow="";delete document.documentElement.dataset.holo;(opener.current as HTMLElement|null)?.focus?.()};
 },[]);

 // cena 3D
 useEffect(()=>{
  let alive=true;closeBtn.current?.focus();
  createProjectsScene({canvas:cv.current!,projects:list,reduced:calm(),onBoot:b=>alive&&setBoot(b),onReady:()=>{if(alive){setReady(true);setTimeout(()=>alive&&setHud(false),2200)}},onSelect:i=>alive&&setSel(i),onHover:()=>{}})
   .then(a=>{if(!alive){a.dispose();return}api.current=a;if(import.meta.env.DEV)(window as any).__holo=a.debug;if(selRef.current!==null)a.select(selRef.current)})
   .catch(()=>{if(alive){setFailed(true);setReady(true);setHud(false)}});
  const key=(e:KeyboardEvent)=>{
   if(e.key==="Escape"){e.preventDefault();close();return}
   if(e.key==="Tab"){const f=[...root.current!.querySelectorAll<HTMLElement>("button,a[href],[tabindex]:not([tabindex='-1'])")].filter(n=>!n.hasAttribute("disabled")&&n.offsetParent!==null);if(!f.length)return;
    const a=f[0],b=f[f.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}}
  };
  addEventListener("keydown",key);
  return()=>{alive=false;removeEventListener("keydown",key);api.current?.dispose();api.current=null};
 },[]);

 useEffect(()=>{api.current?.select(sel)},[sel]);

 // painel: "projetado" pelo próprio celular (a animação nasce no ponto do aparelho)
 useLayoutEffect(()=>{
  const el=panel.current;if(!el||sel===null||calm())return;
  const a=api.current?.anchors[sel],cr=cv.current!.getBoundingClientRect(),pr=el.getBoundingClientRect();
  const ox=a?cr.left+a.x-pr.left:0,oy=a?cr.top+a.y-pr.top:pr.height/2;
  gsap.fromTo(el,{opacity:0,scale:.18,clipPath:"inset(46% 46% 46% 46% round 26px)",transformOrigin:`${ox}px ${oy}px`,filter:"brightness(2.4) blur(8px)"},{opacity:1,scale:1,clipPath:"inset(0% 0% 0% 0% round 26px)",filter:"brightness(1) blur(0px)",duration:.85,ease:"expo.out",clearProps:"filter,clipPath,transform,opacity"});
  gsap.from(el.querySelectorAll(".hp-i"),{opacity:0,y:16,duration:.55,stagger:.06,delay:.3,ease:"power2.out"});
  gsap.fromTo(el.querySelector(".hp-scan"),{yPercent:-120},{yPercent:900,duration:1.2,ease:"power1.inOut"});
  if(path.current)gsap.fromTo(path.current,{strokeDashoffset:1},{strokeDashoffset:0,duration:.7,ease:"power2.out"});
 },[sel]);

 // linha de conexão holográfica: do celular selecionado até o painel
 useEffect(()=>{
  let raf=0;
  const tick=()=>{raf=requestAnimationFrame(tick);const p=path.current,d=dot.current,pn=panel.current,a=selRef.current!==null?api.current?.anchors[selRef.current]:null;
   if(!p||!d)return;if(!a||!a.v||!pn){p.setAttribute("d","");d.setAttribute("r","0");return}
   const cr=cv.current!.getBoundingClientRect(),pr=pn.getBoundingClientRect(),sx=cr.left+a.x,sy=cr.top+a.y;
   if(pr.width<2){p.setAttribute("d","");return}
   let dd:string;
   if(matchMedia(portraitQ).matches){const ex=pr.left+pr.width/2,ey=pr.top,m=(sy+ey)/2;dd=`M${sx} ${sy}L${sx} ${m}L${ex} ${m}L${ex} ${ey}`}
   else{const ex=pr.left,ey=pr.top+46,dy=sy-ey,dx=ex-sx;dd=dy>0&&dx>dy?`M${sx} ${sy}L${sx+dy} ${ey}L${ex} ${ey}`:`M${sx} ${sy}L${sx+dx/2} ${sy}L${sx+dx/2} ${ey}L${ex} ${ey}`}
   p.setAttribute("d",dd);d.setAttribute("cx",String(sx));d.setAttribute("cy",String(sy));d.setAttribute("r","4.5")};
  tick();return()=>cancelAnimationFrame(raf);
 },[]);

 const p=sel!==null?list[sel]:null;
 return <div ref={root} className="pholo" role="dialog" aria-modal="true" aria-label="Meus Projetos" data-lenis-prevent>
  <canvas ref={cv} className="ph-cv" aria-hidden="true"/>
  <svg className="ph-link" aria-hidden="true"><path ref={path} pathLength={1} strokeDasharray="1"/><circle ref={dot} r="0"/></svg>
  <header className="ph-title ph-glass">
   <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden="true"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h4l2 2.2H18.5A2.5 2.5 0 0 1 21 8.7v8.8A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" fill="url(#phg)"/><defs><linearGradient id="phg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c9a0ff"/><stop offset="1" stopColor="#6d28ff"/></linearGradient></defs></svg>
   <div><h2>Meus <b>Projetos</b></h2><p>Conheça alguns dos meus projetos em destaque.</p></div>
  </header>
  <button ref={closeBtn} className="ph-close ph-glass" onClick={close} aria-label="Fechar projetos">✕</button>
  {!ready&&!failed&&<button className="ph-skip ph-glass" onClick={()=>api.current?.skip()}>Pular animação</button>}
  {hud&&<div className="ph-boot" role="status" aria-live="polite"><span>{">"} {boot.msg}</span><i><b style={{width:boot.pct+"%"}}/></i><em>PROJETOS {String(boot.count).padStart(2,"0")}/{String(list.length).padStart(2,"0")}</em></div>}
  <div className="ph-wrap" aria-live="polite">
   {p&&<aside ref={panel} key={sel} className="hpan ph-glass" aria-label={"Detalhes: "+p.name}>
    <span className="hp-scan" aria-hidden="true"/>
    <button className="hp-x" onClick={()=>setSel(null)} aria-label="Fechar detalhes">✕</button>
    <small className="hp-i">{p.category}</small><h3 className="hp-i">{p.name}</h3>
    {p.images[0]&&<img className="hp-i hp-img" src={p.images[0]} alt={"Tela do projeto "+p.name}/>}
    <p className="hp-i">{p.description}</p>
    <h4 className="hp-i">Funcionalidades</h4><ul className="hp-i">{p.features.map(f=><li key={f}>{f}</li>)}</ul>
    {p.tech.length>0&&<><h4 className="hp-i">Tecnologias</h4><div className="hp-chips hp-i">{p.tech.map(t=><span key={t}>{t}</span>)}</div></>}
    <a className="hp-btn hp-i" href={p.url} target="_blank" rel="noopener">Ver projeto <span aria-hidden="true">↗</span></a>
   </aside>}
  </div>
  <nav className="ph-tabs" aria-label="Projetos">{list.map((q,i)=><button key={q.name} className="ph-glass" aria-pressed={sel===i} onClick={()=>setSel(i)}>{q.name}</button>)}</nav>
  {ready&&sel===null&&<div className="ph-hint ph-glass"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="6" fill="none" stroke="#d9c2ff" strokeWidth="1.6"/><path d="M12 6.5v4" stroke="#d9c2ff" strokeWidth="1.6" strokeLinecap="round"/></svg>{touch?"Toque":"Clique"} em um projeto para saber mais</div>}
 </div>
}
