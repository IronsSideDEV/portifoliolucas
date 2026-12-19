/* Efeito "multiplayer": ao rolar, cada seção é MONTADA por cursores fantasmas, como num editor de design colaborativo.
   - o cursor de texto digita o título (com moldura de seleção e etiqueta de tamanho);
   - uma moldura azul com alças é arrastada até cobrir o bloco (caixa cinza) e o conteúdo surge dentro dela.
   Custo mínimo: só roda uma vez por seção, só mexe em transform/opacity e remove os elementos ao terminar.
   Sem JS ou com "reduzir movimento": a seção aparece normal (nada fica escondido). */

const COLORS=["#22d3ee","#facc15","#4ade80","#f472b6","#a78bfa","#fb923c"];
const ARROW='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 3v16.2l4.3-3.9 2.7 6.2 2.6-1.1-2.7-6.1 5.7-.1z" fill="currentColor" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const ease=(t:number)=>1-Math.pow(1-t,3);
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
let colorIdx=Math.floor(Math.random()*COLORS.length);
const nextColor=()=>COLORS[colorIdx++%COLORS.length];
const mk=(cls:string,html="")=>{const e=document.createElement("div");e.className=cls;if(html)e.innerHTML=html;return e};

function frame(withCursor:boolean,color:string){
 const f=mk("bld-f"),lab=mk("bld-l");
 for(const k of["tl","tr","bl","br"])f.appendChild(mk("bld-h "+k));
 f.appendChild(lab);
 if(withCursor){const c=mk("bld-c",ARROW);c.style.color=color;f.appendChild(c)}
 return{f,lab};
}

function run(sec:HTMLElement,live:{raf:number;ov:HTMLElement|null;h2:HTMLElement|null}){
 const h2=sec.querySelector(":scope>h2") as HTMLElement|null;
 const blocks=[...sec.children].filter(c=>c!==h2&&!(c as HTMLElement).classList.contains("bld-ov")) as HTMLElement[];
 const ov=mk("bld-ov");sec.appendChild(ov);live.ov=ov;live.h2=h2;
 const base=sec.getBoundingClientRect();
 const rel=(r:DOMRect)=>({x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height});

 // título: moldura ao redor do texto + cursor de texto que "digita"
 let head:{rect:ReturnType<typeof rel>;f:HTMLElement;lab:HTMLElement;ib:HTMLElement;n:number}|null=null;
 if(h2){
  const rg=document.createRange();rg.selectNodeContents(h2);
  const rect=rel(rg.getBoundingClientRect());
  const{f,lab}=frame(false,"");const ib=mk("bld-ib");ib.style.setProperty("--cc",nextColor());
  Object.assign(f.style,{left:rect.x-6+"px",top:rect.y-4+"px",width:rect.w+12+"px",height:rect.h+8+"px"});
  lab.textContent=Math.round(rect.w)+" × "+Math.round(rect.h);ib.style.height=rect.h*.8+"px";ib.style.top=rect.y+rect.h*.1+"px";
  ov.append(f,ib);h2.style.clipPath="inset(-10px 100% -10px -10px)";
  head={rect,f,lab,ib,n:Math.max(1,(h2.textContent||"").length)};
 }
 // blocos: moldura arrastada pelo cursor, com caixa cinza no lugar do conteúdo
 const items=blocks.map((b,i)=>{
  const r=rel(b.getBoundingClientRect()),col=nextColor(),{f,lab}=frame(true,col);
  f.style.left=r.x+"px";f.style.top=r.y+"px";f.style.width="0px";f.style.height="0px";ov.appendChild(f);
  return{r,f,lab,at:260+i*170};
 });
 const T=900,total=Math.max(700,...items.map(i=>i.at+T))+(head?0:0);
 // cursores fantasmas ao redor passam a "olhar" para este bloco
 const first=blocks[0]?.getBoundingClientRect();
 if(first)dispatchEvent(new CustomEvent("ghost:focus",{detail:{x:first.right,y:first.bottom}}));

 sec.dataset.b="1";
 const t0=performance.now();let revealed=false,done=false;
 const tick=(now:number)=>{
  const t=now-t0;
  if(head){
   const p=clamp(t/520),q=Math.floor(p*head.n)/head.n+(p>=1?0:0);
   const k=p>=1?1:q;h2!.style.clipPath="inset(-10px "+(100-k*100)+"% -10px -10px)";
   head.ib.style.left=head.rect.x+head.rect.w*k+2+"px";
  }
  for(const it of items){
   const p=ease(clamp((t-it.at)/T));
   it.f.style.width=it.r.w*p+"px";it.f.style.height=it.r.h*p+"px";
   it.lab.textContent=Math.round(it.r.w*p)+" × "+Math.round(it.r.h*p);
  }
  if(!revealed&&t>=total-120){revealed=true;sec.dataset.b="2"}     // o conteúdo surge dentro das molduras
  if(t>=total+700&&!done){done=true;ov.classList.add("out");if(head)head.ib.remove()}
  if(t>=total+1250){finish();return}
  live.raf=requestAnimationFrame(tick);
 };
 const finish=()=>{ov.remove();live.ov=null;if(h2)h2.style.clipPath="";sec.dataset.b="done"};
 live.raf=requestAnimationFrame(tick);
}

/** Observa a seção; devolve a função de limpeza. */
export function watchBuild(sec:HTMLElement){
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return()=>{};
 if(sec.getBoundingClientRect().top<innerHeight*.85)return()=>{};   // já está na tela (ou acima): não esconde nada
 sec.dataset.b="0";
 const live={raf:0,ov:null as HTMLElement|null,h2:null as HTMLElement|null};
 const io=new IntersectionObserver(([e])=>{if(e.isIntersecting){io.disconnect();run(sec,live)}},{threshold:.12});io.observe(sec);
 return()=>{io.disconnect();cancelAnimationFrame(live.raf);live.ov?.remove();if(live.h2)live.h2.style.clipPath="";delete sec.dataset.b};
}
