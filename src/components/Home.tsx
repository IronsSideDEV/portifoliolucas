import {useEffect,useRef,useState,type CSSProperties as C} from "react";
import {contacts} from "../data/config";
import {projects,type Project} from "../data/projects";
import Icon from "./Icon";
import Fx from "./Fx";
import Storm from "./Storm";
import Hero3D from "./Hero3D";
import LiquidPortrait from "./LiquidPortrait";
const at=(x:number,y:number,w?:number,h?:number)=>({left:x,top:y,width:w,height:h}) as C;
const goTo=(id:string)=>document.getElementById(id)?.scrollIntoView({behavior:"smooth"});
const side=[["inicio","Início"],["projetos","Projetos"],["tecnologias","Tecnologias"],["sobre","Sobre Mim"],["experimentos","Experimentos"],["contato","Contato"]];
export default function Home({open,launch}:{open:(p:Project)=>void;launch:(o:{x:number;y:number})=>void}){
 // "Projetos" abre a experiência holográfica (de onde o visitante clicou); as outras seções continuam rolando
 const last=useRef({x:0,y:0});
 useEffect(()=>{const f=(e:PointerEvent)=>{last.current={x:e.clientX,y:e.clientY}};addEventListener("pointerdown",f,true);return()=>removeEventListener("pointerdown",f,true)},[]);
 const at0=()=>({x:last.current.x||innerWidth/2,y:last.current.y||innerHeight/2});
 const go=(id:string)=>id==="projetos"?launch(at0()):goTo(id==="sobre"&&matchMedia("(max-width: 800px)").matches?"retrato":id);
 const [q,setQ]=useState(""),[bell,setBell]=useState(false),[light,setLight]=useState(false);
 useEffect(()=>{if(!matchMedia("(hover: none)").matches)return;
  const io=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle("flat",e.isIntersecting)),{rootMargin:"-25% 0px -25%"});
  document.querySelectorAll(".pc").forEach(c=>io.observe(c));return()=>io.disconnect()},[]);
 useEffect(()=>{const fit=()=>document.documentElement.style.setProperty("--s",String(matchMedia("(min-width: 1024px) and (hover: hover)").matches?Math.min(innerWidth*.91/1600,innerHeight*.87/900):Math.min(innerWidth/1600,innerHeight/900)));fit();addEventListener("resize",fit);
  const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key==="k"){e.preventDefault();document.getElementById("q")?.focus()}};addEventListener("keydown",k);
  return()=>{removeEventListener("resize",fit);removeEventListener("keydown",k)}},[]);
 const found=q?projects.filter(p=>(p.name+p.category+p.tech.join()).toLowerCase().includes(q.toLowerCase())):[];
 const ext:[string,string,string][]=[["GitHub","GH",contacts.github],["LinkedIn","in",contacts.linkedin],["WhatsApp","✆",contacts.whatsapp&&"https://wa.me/"+contacts.whatsapp],["E-mail","✉",contacts.email&&"mailto:"+contacts.email]];
 return <section id="inicio" className={"home"+(light?" light":"")}><div className="st">
  <img className="scenebg" src="/img/bg.jpg" alt=""/>
  <Hero3D/>
  <Storm/>
  <Fx/>
  <nav className="g sb" style={at(40,25,176,460)}><img src="/img/ref-logo.png" alt="Lucas"/>{side.map(([id,l],i)=><button key={id} className={i?"":"on"} style={at(10,113+i*46,154,42)} onClick={()=>go(id)}><Icon n={id}/>{l}</button>)}
   <div className="theme" style={at(20,405,134,40)}><button aria-label="Mais claro" onClick={()=>setLight(true)}>☼</button><button aria-label="Mais escuro" onClick={()=>setLight(false)}>☾</button></div></nav>
  <div className="g search" style={at(438,22,480,36)}>⌕<input id="q" value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar projetos, tecnologias..." aria-label="Buscar"/><kbd>⌘ K</kbd>
   {q&&<div className="g drop">{found.length?found.map(p=><button key={p.name} onClick={()=>{setQ("");open(p)}}>{p.name}</button>):<span>Nada encontrado</span>}</div>}</div>
  <button className="g round" style={at(1438,22,40,40)} aria-label="Notificações" aria-expanded={bell} onClick={()=>setBell(!bell)}>🔔</button>
  <button className="g round" style={at(1490,22,40,40)} aria-label="Sobre mim" onClick={()=>go("sobre")}>◎</button>
  {bell&&<div className="g note" style={at(1270,70,260)}>Disponível para novos projetos.</div>}
  <span className="g tag" style={at(272,91,178,27)}>● Bem-vindo ao meu portfólio!</span>
  <h1 className="name" data-t="Lucas" style={at(270,118)}>Lucas</h1>
  <p className="role" style={at(272,214)}>Desenvolvedor <b>•</b> Experiências Digitais</p>
  <p className="lead" style={at(272,261,420)}>Transformando ideias em soluções digitais, <br/>com foco em performance, design e inovação.</p>
  <button className="cta1" style={at(272,330,183,44)} onClick={()=>go("projetos")}>➤ Explorar Projetos →</button>
  <button className="g pillb" style={at(473,330,159,44)} onClick={()=>go("sobre")}>▷ Conhecer mais</button>
  <div id="retrato" className="hero-photo"><LiquidPortrait src="/img/lucas.webp" srcBw="/img/lucas-pb.webp" alt="Retrato do Lucas em preto e branco. Ao arrastar o dedo ou passar o cursor sobre a foto, a versão colorida aparece em uma lente líquida."/></div>
  <div id="projetos" className="g panel hlaunch" style={at(270,408,1154,231)}><h2>Projetos</h2><small>Conheça alguns dos meus projetos em destaque.</small>
   <svg className="bc" viewBox="0 0 1154 231" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46H230L272 88H470"/><path d="M0 188H300L342 146H480"/><path d="M330 0V52L372 94"/><path d="M1154 52H930L888 94H690"/><path d="M1154 184H850L808 142H670"/><path d="M820 231V190L780 150"/><circle cx="470" cy="88" r="4"/><circle cx="480" cy="146" r="4"/><circle cx="690" cy="94" r="4"/><circle cx="670" cy="142" r="4"/></svg>
   <button className="holo-cta" onClick={e=>{e.stopPropagation();launch({x:e.clientX||at0().x,y:e.clientY||at0().y})}}><span className="hc-ring" aria-hidden="true"/><span className="hc-t"><b>Inicializar projetos</b><em>Entrar no sistema e carregar meus projetos</em></span><i aria-hidden="true">▸</i></button>
  </div>
  <div className="g panel" style={at(270,661,635,141)}><h2>Tecnologias</h2><small>Ferramentas e tecnologias com que trabalho.</small></div>
  {["react","ts","js","py","term","atom","supa","Bun","+"].map((t,k)=><button className="tk" key={t} title={["React","TypeScript","JavaScript","Python","Scripts","Electron","Supabase","Bun","Ver todas"][k]} style={at([285,354,422,490,562,629,696,763,828][k],723,57,57)} onClick={()=>go("tecnologias")}>{k<7?<img src={`/img/ref-${t}.png`} alt=""/>:t}</button>)}
  <div className="g panel" style={at(932,662,492,139)}><h2>Vamos trabalhar juntos?</h2><small>Tem uma ideia? Vamos transformar em realidade.</small></div>
  <img alt="" src="/img/ref-mail.jpg" style={{...at(1276,682,130,110),mixBlendMode:"lighten"}}/>
  <button className="cta1" style={at(962,751,162,35)} onClick={()=>go("contato")}>➤ Entrar em contato →</button>
  <span className="status" style={at(52,857)}><b>●</b> Online • Disponível para novos projetos</span>
  <div className="g mac" style={at(638,832,324,56)}>{([["inicio","inicio","Início"],["projetos","projetos","Projetos"],["contato","contato","Contato"],["sobre","sobre","Sobre mim"],["experimentos","experimentos","Experimentos"]]).map(([ic,id,l],i)=><button key={id} className={i?"":"on"} title={l} aria-label={l} onClick={()=>go(id)}><Icon n={ic}/></button>)}</div>
  <div className="socials" style={at(1432,850)}>{ext.map(([n,t,u])=><a key={n} title={n} aria-label={n} href={u||"#contato"} {...(u?{target:"_blank",rel:"noopener"}:{})}>{t}</a>)}</div>
 </div></section>
}
