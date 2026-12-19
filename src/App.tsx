import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {AnimatePresence,LazyMotion,domAnimation,m,MotionConfig} from "framer-motion";
import Lenis from "lenis";
import {contacts,nav} from "./data/config";
import {projects,type Project} from "./data/projects";
import Intro from "./components/Intro";
import Keys from "./components/Keys";
import Notebook from "./components/Notebook";
import Home from "./components/Home";
import Icon from "./components/Icon";
import LiquidPortrait from "./components/LiquidPortrait";
import {watchBuild} from "./components/build";
const ProjectsHolo=lazy(()=>import("./components/ProjectsHolo"));
const Ghosts=lazy(()=>import("./components/Ghosts"));

const S=({id,title,children}:{id:string;title:string;children:ReactNode})=>{
 const ref=useRef<HTMLElement>(null);
 useEffect(()=>ref.current?watchBuild(ref.current):undefined,[]);
 return <section ref={ref} id={id}><h2>{title}</h2>{children}</section>;
};

function Window({p,close}:{p:Project;close:()=>void}){
 useEffect(()=>{const k=(e:KeyboardEvent)=>e.key==="Escape"&&close();addEventListener("keydown",k);document.body.style.overflow="hidden";return()=>{removeEventListener("keydown",k);document.body.style.overflow=""}},[close]);
 return <m.div className="overlay" onClick={close} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
  <m.div className="glass window" role="dialog" aria-modal="true" aria-label={p.name} data-lenis-prevent onClick={e=>e.stopPropagation()} initial={{scale:.85,y:40}} animate={{scale:1,y:0}} exit={{scale:.9}}>
   <button className="x" autoFocus onClick={close} aria-label="Fechar">✕</button>
   <small>{p.category}</small><h3>{p.name}</h3><p>{p.description}</p>
   <h4>Problema que resolve</h4><p>{p.problem}</p>
   <h4>Funcionalidades</h4><ul>{p.features.map(f=><li key={f}>{f}</li>)}</ul>
   {p.tech.length>0&&<><h4>Tecnologias</h4><div className="chips">{p.tech.map(t=><span key={t}>{t}</span>)}</div></>}
   {p.images.map(i=><img key={i} src={i} alt={"Tela do projeto "+p.name} loading="lazy"/>)}
   <a className="btn" href={p.url} target="_blank" rel="noopener">Acessar o projeto ↗</a>
  </m.div></m.div>
}

export default function App(){
 const [open,setOpen]=useState<Project|null>(null),[active,setActive]=useState("inicio");
 const [holo,setHolo]=useState<{x:number;y:number}|null>(null),[ghosts,setGhosts]=useState(false);
 useEffect(()=>{const ric=(window as any).requestIdleCallback as undefined|((f:()=>void,o?:object)=>number);const id=ric?ric(()=>setGhosts(true),{timeout:4000}):setTimeout(()=>setGhosts(true),2500);return()=>{(window as any).cancelIdleCallback?.(id);clearTimeout(id as number)}},[]);
 useEffect(()=>{
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lenis=reduce?null:new Lenis({autoRaf:true,anchors:true});
  const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&setActive(e.target.id)),{rootMargin:"-45% 0px -50%"});
  document.querySelectorAll("section").forEach(s=>io.observe(s));
  // mouse: um único rAF por frame; brilho do cursor por transform e posição normalizada em window (lida pelo Hero3D)
  const glow=document.querySelector<HTMLElement>(".cursor");let mx=-500,my=-500,pend=0;
  const flush=()=>{pend=0;if(glow)glow.style.transform="translate3d("+(mx-200)+"px,"+(my-200)+"px,0)"};
  const move=(e:PointerEvent)=>{mx=e.clientX;my=e.clientY;(window as any).__px=mx/innerWidth-.5;if(!pend)pend=requestAnimationFrame(flush)};
  addEventListener("pointermove",move,{passive:true});
  const sc=()=>document.body.classList.toggle("scrolled",scrollY>innerHeight*.5);addEventListener("scroll",sc,{passive:true});
  return()=>{lenis?.destroy();io.disconnect();removeEventListener("pointermove",move);removeEventListener("scroll",sc);cancelAnimationFrame(pend)}
 },[]);
 const links=(cls:string)=><nav className={"glass "+cls} aria-label={cls}>{cls==="side"&&<b className="logo">&lt;/&gt;</b>}{nav.map(([id,l])=><a key={id} aria-label={l} title={l} href={"#"+id} className={active===id?"on":""} onClick={id==="projetos"?(e=>{e.preventDefault();e.stopPropagation();setHolo({x:e.clientX||innerWidth/2,y:e.clientY||innerHeight/2})}):undefined}><Icon n={id}/><span>{l}</span></a>)}</nav>;
 const cs=[["WhatsApp",contacts.whatsapp&&"https://wa.me/"+contacts.whatsapp],["GitHub",contacts.github],["LinkedIn",contacts.linkedin],["E-mail",contacts.email&&"mailto:"+contacts.email]];
 return <LazyMotion features={domAnimation}><MotionConfig reducedMotion="user">
  <Intro/><Notebook/>
  <div id="siteclip">
  <div className="bg" aria-hidden="true"><div className="aura"/>{Array.from({length:30},(_,i)=><i key={i} style={{left:(i*37)%100+"%",animationDelay:-i*1.3+"s",animationDuration:9+i%7*2+"s"}}/>)}<div className="cursor"/></div>
  {ghosts&&<Suspense fallback={null}><Ghosts/></Suspense>}
  {links("dock")}
  <main>
   <Home open={setOpen} launch={setHolo}/>
   <S id="sobre" title="Sobre mim"><div className="glass about"><LiquidPortrait src="/img/lucas.webp" srcBw="/img/lucas-pb.webp" alt="Retrato do Lucas em preto e branco. Ao passar o cursor ou arrastar o dedo sobre a foto, a versão colorida aparece em uma lente líquida."/><div className="about-t"><h3>Prazer, eu sou o Lucas.</h3><p>Tenho interesse por desenvolvimento, tecnologia, sistemas e experiências digitais. Trabalho principalmente com React e JavaScript, e também com aplicações desktop, banco de dados e automações.</p></div></div></S>
   <S id="tecnologias" title="Tecnologias"><Keys/></S>
   <S id="experimentos" title="Experimentos"><div className="glass exp"><img src="/img/bot.webp" alt="Painel do bot de WhatsApp" loading="lazy"/><div><h3>Bot de WhatsApp</h3><p>Painel para conectar o WhatsApp, escolher o grupo de destino, cadastrar produtos e controlar o envio automático, com área de atendimento.</p></div></div></S>
   <S id="contato" title="Contato"><div className="glass cta"><h3>Tem uma ideia? Vamos transformar em realidade.</h3><div className="chips">{cs.map(([n,u])=>u?<a className="btn" key={n} href={u} target="_blank" rel="noopener">{n}</a>:<span key={n}>{n}: em breve</span>)}</div></div></S>
  </main>
  </div>
  {holo&&<Suspense fallback={null}><ProjectsHolo origin={holo} onClose={()=>setHolo(null)}/></Suspense>}
  <AnimatePresence>{open&&<Window p={open} close={()=>setOpen(null)}/>}</AnimatePresence>
 </MotionConfig></LazyMotion>
}
