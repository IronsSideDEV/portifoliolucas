import {useEffect,useRef} from "react";
type P=[number,number];
type Seg={pts:P[];w:number;at:number};
// cantos da tela do notebook na arte (1600x900)
const TL0:P=[986,163],TR0:P=[1163,129],BR0:P=[1172,274],BL0:P=[990,298];   // fallback: arte original. Com o Hero3D ativo os cantos vêm do notebook 3D (window.__heroQuad)
const CODE=["const dev = {","  nome: 'Lucas',","  stack: ['React', 'TS'],","  foco: 'experiências',","};","","function criar(ideia) {","  const app = design(ideia);","  return publicar(app);","}","","bun run dev","✓ pronto em 214ms"];
const rnd=(a:number,b:number)=>a+Math.random()*(b-a);
function jag(a:P,b:P,d:number):P[]{ if(d<7)return[a,b]; const m:P=[(a[0]+b[0])/2+rnd(-.5,.5)*d*.55,(a[1]+b[1])/2+rnd(-.5,.5)*d*.55];
 return[...jag(a,m,d/2),...jag(m,b,d/2).slice(1)] }
function tree(a:P,b:P,w:number,depth:number,at:number,out:Seg[]){
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]),pts=jag(a,b,len*.6);out.push({pts,w,at});
 if(depth<1)return;
 for(let i=0,n=2+Math.floor(rnd(0,depth+1));i<n;i++){
  const k=Math.floor(rnd(.15,.85)*(pts.length-1)),s=pts[k],ang=Math.atan2(b[1]-a[1],b[0]-a[0])+rnd(.35,1.1)*(Math.random()<.5?-1:1),l=len*rnd(.2,.45);
  tree(s,[s[0]+Math.cos(ang)*l,s[1]+Math.sin(ang)*l],w*.45,depth-1,at+(1-at)*k/pts.length,out);
 }
}
const strikes:[P,P][]=[[[760,-10],[930,250]],[[1520,-10],[1340,235]],[[1170,-10],[1120,105]],[[680,200],[935,290]],[[1600,270],[1330,330]],[[880,-10],[800,210]]];
export default function Storm(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const cv=ref.current!,c=cv.getContext("2d")!,still=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let live:{segs:Seg[];t:number}[]=[],next=0,raf=0,seen=true,last=-1;
  const total=CODE.join("\n").length;
  const screen=(now:number)=>{
   const W=260,H=190,n=still?total:Math.floor(now/55)%(total+40);
   const[TL,TR,BR,BL]=((window as any).__heroQuad?.()||[TL0,TR0,BR0,BL0]) as P[];
   c.save();c.beginPath();[TL,TR,BR,BL].forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.clip();
   const g=c.createLinearGradient(...TL,...BR);g.addColorStop(0,"#1a0b45");g.addColorStop(1,"#060a2c");c.fillStyle=g;c.fill();
   c.transform((TR[0]-TL[0])/W,(TR[1]-TL[1])/W,(BL[0]-TL[0])/H,(BL[1]-TL[1])/H,TL[0],TL[1]);
   c.font="600 13px ui-monospace,Menlo,Consolas,monospace";c.textBaseline="top";
   const lines=CODE.join("\n").slice(0,n).split("\n"),first=Math.max(0,lines.length-10);
   lines.slice(first).forEach((l,i)=>{const y=12+i*17;c.fillStyle="#6b5fb5";c.fillText(String(first+i+1).padStart(2),6,y);
    let x=30;l.split(/('[^']*'|\b(?:const|function|return|bun)\b)/).forEach(t=>{c.fillStyle=/^'/.test(t)?"#7ee6ff":/^(const|function|return|bun)$/.test(t)?"#d58bff":/✓/.test(t)?"#5dffa1":"#eee9ff";c.fillText(t,x,y);x+=c.measureText(t).width});
    if(i===lines.length-first-1&&now%900<500){c.fillStyle="#fff";c.fillRect(x+1,y,7,14)}});
   c.restore();
  };
  const draw=(now:number)=>{
   if(!still)raf=requestAnimationFrame(draw); if(!seen||now-last<30)return; last=now;
   c.clearRect(0,0,1600,900);
   if(!still&&now>next){const[a,b]=strikes[Math.floor(rnd(0,strikes.length))],segs:Seg[]=[];tree(a,[b[0]+rnd(-30,30),b[1]+rnd(-25,25)],6,3,0,segs);live.push({segs,t:now});next=now+rnd(300,900)}
   live=live.filter(s=>now-s.t<900);
   c.save();c.globalCompositeOperation="lighter";c.lineCap=c.lineJoin="round";
   for(const s of live){
    const age=now-s.t,grow=Math.min(1,age/110),a=age<260?1:Math.max(0,1-(age-260)/640)*(Math.random()<.15?.45:1);
    for(const g of s.segs){
     const n=Math.floor(g.pts.length*Math.max(0,(grow-g.at)/(1-g.at+.01)));if(n<2)continue;
     c.beginPath();g.pts.slice(0,n).forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));
     for(const[m,col,o]of[[7,"#6a12ff",.12],[3,"#a43cff",.3],[1.2,"#d9a8ff",.85],[.45,"#fff",1]] as const){c.globalAlpha=a*o;c.strokeStyle=col;c.lineWidth=g.w*m;c.stroke()}
    }
    const e=s.segs[0].pts[s.segs[0].pts.length-1];
    if(grow===1){const r=c.createRadialGradient(...e,0,...e,70);r.addColorStop(0,"#c77dff");r.addColorStop(1,"#c77dff00");c.globalAlpha=a*.7;c.fillStyle=r;c.fillRect(e[0]-70,e[1]-70,140,140)}
   }
   c.restore();screen(now);
  };
  // toque no banner chama um raio até o dedo
  const tap=(ev:PointerEvent)=>{const b=cv.getBoundingClientRect(),x=(ev.clientX-b.left)*1600/b.width,y=(ev.clientY-b.top)*900/b.height;
   if(still||y<0||y>400||x<0||x>1600)return;const now=performance.now();
   for(const dx of [-260,40,300]){const segs:Seg[]=[];tree([x+dx,-10],[x,y],6,3,0,segs);live.push({segs,t:now})}navigator.vibrate?.(25)};
  addEventListener("pointerdown",tap);
  const io=new IntersectionObserver(([e])=>seen=e.isIntersecting);io.observe(cv);
  raf=requestAnimationFrame(draw);
  return()=>{removeEventListener("pointerdown",tap);cancelAnimationFrame(raf);io.disconnect()};
 },[]);
 return <canvas ref={ref} className="storm" width={1600} height={900} aria-hidden="true"/>
}
