import gsap from "gsap";
import {loadWarp,WARP_N} from "../warp";

/* Túnel de circuito em frames: toca os 10 frames com crossfade + micro-zoom (parece vídeo contínuo),
   e dissolve por cima da cena 3D, que já está na posição final. onDissolve dispara quando a dissolução começa. */
export type Warp={start:()=>void;skip:()=>void;dispose:()=>void};
export type WarpHooks={onDissolve:()=>void;onDone:()=>void};
export const WARP_T={frames:1.8,dissolve:1,total:2.2};

export async function createWarp(cv:HTMLCanvasElement,h:WarpHooks):Promise<Warp>{
 const imgs=await loadWarp(),ctx=cv.getContext("2d",{alpha:false})!;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
 let W=1,H=1,dead=false;const P={t:0,z:1};
 const cover=(im:HTMLImageElement,a:number,k:number)=>{const s=Math.max(W/im.width,H/im.height)*k,w=im.width*s,d=im.height*s;ctx.globalAlpha=a;ctx.drawImage(im,(W-w)/2,(H-d)/2,w,d)};
 const draw=()=>{
  if(dead)return;ctx.globalAlpha=1;ctx.fillStyle="#03020a";ctx.fillRect(0,0,W,H);
  const i=Math.min(WARP_N-1,Math.floor(P.t)),f=P.t-i;
  cover(imgs[i],1,P.z);                                             // 48 frames ≈ 27fps: só uma mistura leve entre vizinhos
  if(i<WARP_N-1&&f>0)cover(imgs[i+1],f,P.z);
  ctx.globalAlpha=1;
 };
 const size=()=>{const dpr=Math.min(devicePixelRatio||1,2),b=cv.getBoundingClientRect();W=Math.max(1,Math.round(b.width*dpr));H=Math.max(1,Math.round(b.height*dpr));cv.width=W;cv.height=H;draw()};
 const ro=new ResizeObserver(size);ro.observe(cv);size();
 const tl=gsap.timeline({paused:true,onUpdate:draw,onComplete:()=>{if(!dead)h.onDone()}});
 tl.to(P,{t:WARP_N-1,duration:WARP_T.frames,ease:"none"},0)
   .to(P,{z:1.07,duration:WARP_T.total,ease:"power1.in"},0)
   .call(h.onDissolve,undefined,WARP_T.total-WARP_T.dissolve)
   .to(cv,{opacity:0,duration:WARP_T.dissolve,ease:"power1.inOut"},WARP_T.total-WARP_T.dissolve);
 return{start:()=>{draw();tl.play(0)},skip:()=>{tl.progress(1,false)},dispose:()=>{dead=true;tl.kill();ro.disconnect()}};
}
