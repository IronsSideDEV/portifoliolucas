import {useEffect,useRef} from "react";

/* Cursores "multiplayer" passeando pelo site (setas coloridas, cruz e cursor de texto), como no vídeo de referência.
   Leve de propósito: poucos elementos, só `transform` (compositor), uma única rAF, pausa na intro/holograma/aba oculta
   e some com "reduzir movimento". Quando uma seção está sendo montada (build.ts), alguns cursores vão olhar para ela. */

const COLORS=["#22d3ee","#facc15","#4ade80","#f472b6","#a78bfa","#60a5fa"];
const ARROW=(c:string)=>`<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 3v16.2l4.3-3.9 2.7 6.2 2.6-1.1-2.7-6.1 5.7-.1z" fill="${c}" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
const CROSS='<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 4v16M4 12h16" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
const IBEAM=(c:string)=>`<svg viewBox="0 0 24 24" width="22" height="22"><path d="M9 4h6M12 4v16M9 20h6" stroke="${c}" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;
const rnd=(a:number,b:number)=>a+Math.random()*(b-a);

type G={x:number;y:number;vx:number;vy:number;tx:number;ty:number;next:number;look:number;e:HTMLElement};

export default function Ghosts(){
 const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=box.current!;
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const small=matchMedia("(max-width: 800px)").matches,weak=(navigator.hardwareConcurrency||8)<=4;
  const n=small?3:weak?4:6;
  const W0=el.clientWidth||innerWidth,H0=el.clientHeight||innerHeight;
  const gs:G[]=[];
  for(let i=0;i<n;i++){
   const e=document.createElement("div");e.className="ghost";
   e.innerHTML=i===n-1&&n>=4?CROSS:i===n-2&&n>=6?IBEAM(COLORS[i%COLORS.length]):ARROW(COLORS[i%COLORS.length]);
   el.appendChild(e);
   const x=rnd(40,W0-40),y=rnd(60,H0-60);
   gs.push({x,y,vx:0,vy:0,tx:x,ty:y,next:performance.now()+rnd(300,2500),look:0,e});
  }
  // uma seção está sendo montada: um cursor ocioso vai "olhar" para o canto dela
  const focus=(ev:Event)=>{
   const{x,y}=(ev as CustomEvent).detail as {x:number;y:number},b=el.getBoundingClientRect(),now=performance.now();
   const free=gs.filter(g=>g.look<now).sort((a,c)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(c.x-x,c.y-y))[0];
   if(!free)return;free.tx=Math.min(Math.max(x-b.left-rnd(10,60),20),(b.width||W0)-30);free.ty=Math.min(Math.max(y-b.top-rnd(10,50),40),(b.height||H0)-30);free.look=now+2600;free.next=now+2600;
  };
  addEventListener("ghost:focus",focus);
  let raf=0,last=performance.now();
  const loop=(now:number)=>{
   raf=requestAnimationFrame(loop);
   const d=document.documentElement.dataset;
   if(d.intro||d.holo){last=now;return}                      // não compete com a intro nem com o holograma
   const dt=Math.min(.05,(now-last)/1000);last=now;
   const W=el.clientWidth||innerWidth,H=el.clientHeight||innerHeight;
   for(const g of gs){
    if(now>g.next){g.tx=rnd(30,W-30);g.ty=rnd(50,H-40);g.next=now+rnd(1800,4600)}
    const K=g.look>now?26:9,D=2*Math.sqrt(K)*.8;            // mola: movimento suave, com leve "arrasto"
    g.vx+=((g.tx-g.x)*K-g.vx*D)*dt;g.vy+=((g.ty-g.y)*K-g.vy*D)*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;
    g.e.style.transform="translate3d("+g.x.toFixed(1)+"px,"+g.y.toFixed(1)+"px,0)";
   }
  };
  raf=requestAnimationFrame(loop);
  return()=>{cancelAnimationFrame(raf);removeEventListener("ghost:focus",focus);gs.forEach(g=>g.e.remove())};
 },[]);
 return <div ref={box} className="ghosts" aria-hidden="true"/>
}
