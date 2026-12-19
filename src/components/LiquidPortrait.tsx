import {useEffect,useRef} from "react";

/* Retrato "lente líquida": a foto nasce em preto e branco; uma lente orgânica segue o cursor (ou o dedo) e revela a versão colorida.
   Como no vídeo de referência: a lente fica ATRÁS do cursor com inércia, deixa um rastro que persiste ~1s e encolhe até sumir.
   - Three.js é carregado sob demanda (import dinâmico) só quando a foto chega perto da tela.
   - Sem WebGL: cai num fallback em CSS (máscara radial). Sem JS: a foto continua em preto e branco.
   - Mobile: arrastar na foto revela; rolar a página também "pinta" a foto (pointer coarse). Rolagem vertical nunca é bloqueada. */

const N=32; // pontos da lente (cabeça + rastro)

const VS="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";
const FS=`precision highp float;
uniform sampler2D uTex;uniform float uAspect,uTime,uMot,uVel;uniform vec2 uHead;uniform int uCount;uniform vec4 uP[${N}];uniform vec4 uDrop;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
vec2 wob(vec2 p,float t){return vec2(nz(p*6.+vec2(t*.85,0.))-.5,nz(p*6.+vec2(0.,t*.75)+17.)-.5);}
// campo de metaballs (núcleo de suporte finito): F>=T é "dentro da lente"; G é o gradiente (aponta p/ o centro)
void field(vec2 p,out float F,out vec2 G){F=0.;G=vec2(0.);
 for(int i=0;i<${N};i++){if(i>=uCount)break;vec4 q=uP[i];vec2 d=p-q.xy;float R=q.z*1.84,x=dot(d,d)/(R*R);
  if(x<1.){float a=1.-x;F+=a*a*a*q.w;G+=-6.*a*a*d/(R*R)*q.w;}}}
vec3 bw(vec3 c){float g=dot(c,vec3(.2126,.7152,.0722));g=(g-.5)*1.132+.5;return vec3(g*1.06);}
void main(){
 vec2 uv=vUv,p=vec2(uv.x*uAspect,uv.y);float t=uTime;
 vec3 base=texture2D(uTex,uv).rgb;vec3 outc=bw(base);
 if(uCount>0||uDrop.w>0.){
  const float T=.35;
  // borda irregular e viva (o "líquido"): perturba o ponto onde o campo é medido
  float F;vec2 G;field(p+(wob(p,t)*.028+wob(p*2.3,t*1.7)*.007)*uMot,F,G);
  float m=smoothstep(T-.05,T+.05,F);
  float rim=exp(-pow((F-T)/.24,2.));                       // menisco: só na borda
  vec2 gn=G/(length(G)+1e-3);
  vec2 disp=gn*rim*.0048;                                // refração: a borda amplia o que está dentro, como uma gota
  disp+=(wob(p*1.4,t*.7)*.0036)*m*uMot;                    // ondulação suave dentro da lente
  {vec2 hd=p-uHead;float hl=length(hd);disp+=hd/(hl+1e-3)*sin(hl*58.-t*10.)*exp(-hl*hl*55.)*clamp(uVel,0.,1.)*.0038*m*uMot;}   // ondas que nascem do movimento
  if(uDrop.w>0.){vec2 dd=p-uDrop.xy;float dl=length(dd),w=dl-uDrop.z*.55;disp+=dd/(dl+1e-3)*sin(w*46.)*exp(-w*w*70.)*exp(-uDrop.z*2.2)*uDrop.w*.0042*m*uMot;}
  vec2 suv=uv+disp*vec2(1./uAspect,1.);
  float ca=rim*.0006*uMot;
  vec3 col=vec3(texture2D(uTex,suv+vec2(ca,0.)).r,texture2D(uTex,suv).g,texture2D(uTex,suv-vec2(ca,0.)).b);
  outc=mix(outc,col,m);
  outc*=1.-smoothstep(T-.30,T-.02,F)*(1.-m)*.2;            // sombra suave ao redor, como no vídeo
  float edge=smoothstep(T-.02,T+.01,F)*(1.-smoothstep(T+.01,T+.075,F));
  outc+=vec3(.82,.88,1.)*edge*.085;                        // fio de luz do menisco
  float band=smoothstep(T-.02,T+.02,F)*(1.-smoothstep(T+.02,T+.17,F));vec2 nrm=-gn;
  outc*=1.-band*.10;                                       // volume: menisco levemente mais escuro por dentro
  outc+=vec3(1.)*pow(clamp(dot(nrm,normalize(vec2(-.55,.75))),0.,1.),5.)*band*.42;      // reflexo de luz no menisco
  outc+=vec3(.55,.7,1.)*pow(clamp(dot(nrm,normalize(vec2(.55,-.75))),0.,1.),4.)*band*.10;  // cáustica do lado oposto
 }
 gl_FragColor=vec4(outc,1.);}`;

type Pt={x:number;y:number;l:number};

export default function LiquidPortrait({src,srcBw,alt,w=770,h=1300}:{src:string;srcBw:string;alt:string;w?:number;h?:number}){
 const wrap=useRef<HTMLDivElement>(null),cv=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=wrap.current!,canvas=cv.current!;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches,coarse=matchMedia("(pointer: coarse)").matches;
  let disposed=false,cleanup=()=>{};

  // ───── fallback em CSS (sem WebGL): máscara radial colorida seguindo o ponteiro ─────
  const fallback=()=>{
   if(disposed)return;el.classList.add("lp-fb");
   const set=(e:PointerEvent)=>{const b=el.getBoundingClientRect();el.style.setProperty("--lx",e.clientX-b.left+"px");el.style.setProperty("--ly",e.clientY-b.top+"px");el.style.setProperty("--lr",b.width*.2+"px");el.classList.add("lp-used")};
   const off=()=>el.style.setProperty("--lr","0px");
   const ev:[string,any][]=[["pointermove",set],["pointerdown",set],["pointerleave",off],["pointerup",off],["pointercancel",off]];
   ev.forEach(([k,f])=>el.addEventListener(k,f));cleanup=()=>ev.forEach(([k,f])=>el.removeEventListener(k,f));
  };

  const boot=async()=>{
   let T:typeof import("three");
   try{T=await import("three")}catch{return fallback()}
   if(disposed)return;
   const ci=new Image();ci.decoding="async";ci.src=src;
   await new Promise<void>(r=>{ci.addEventListener("load",()=>r(),{once:true});ci.addEventListener("error",()=>r(),{once:true})});
   if(disposed)return;
   if(!ci.naturalWidth)return fallback();
   let r:import("three").WebGLRenderer;
   try{r=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:"high-performance"})}catch{return fallback()}
   if(!r.getContext())return fallback();

   const tex=new T.Texture(ci);tex.colorSpace=T.NoColorSpace;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
   const P=Array.from({length:N},()=>new T.Vector4());
   const U={uTex:{value:tex},uAspect:{value:w/h},uTime:{value:0},uMot:{value:reduce?0:1},uCount:{value:0},uP:{value:P},uDrop:{value:new T.Vector4()},uHead:{value:new T.Vector2()},uVel:{value:0}};
   const mat=new T.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false});
   const geo=new T.PlaneGeometry(2,2),sc=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);sc.add(new T.Mesh(geo,mat));

   // ───── simulação da lente (unidades: altura da foto = 1) ─────
   const trail:Pt[]=[];
   let sv=0,W=1,H=1,A=w/h,hx=0,hy=0,vx=0,vy=0,tx=0,ty=0,ex=0,ey=0,act=0,hover=false,touching=false,virt=0,hasHead=false,hasEmit=false,raf=0,last=0,vis=true;
   let dropX=0,dropY=0,dropT=9;
   const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v)),ease=(v:number)=>1-Math.pow(1-v,3);
   const radius=()=>.17*A;                                   // raio ≈ 17% da largura da foto
   const toLocal=(cx:number,cy:number)=>{const b=el.getBoundingClientRect();tx=(cx-b.left)/b.height;ty=1-(cy-b.top)/b.height};
   const draw=()=>{r.render(sc,cam)};
   const size=()=>{const b=el.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);A=W/H;U.uAspect.value=A;r.setPixelRatio(Math.min(devicePixelRatio||1,coarse?1.5:2));r.setSize(W,H,false);draw()};

   const frame=(now:number)=>{
    raf=0;if(disposed||!vis)return;
    const dt=clamp((now-last)/1000||.016,.001,.05);last=now;
    const on=hover||now<virt,R=radius();
    act=clamp(act+(on?(1-act)*Math.min(1,dt*12):-dt/.5),0,1);
    if(on){
     if(!hasHead||act<.02){hx=tx;hy=ty;vx=vy=0;hasHead=true}
     const K=reduce?700:150,D=2*Math.sqrt(K)*.82;            // mola: a lente vem atrás do cursor, com inércia
     vx+=((tx-hx)*K-vx*D)*dt;vy+=((ty-hy)*K-vy*D)*dt;hx+=vx*dt;hy+=vy*dt;
    }
    sv+=(clamp(Math.hypot(vx,vy)/.9,0,1)-sv)*Math.min(1,dt*8);U.uVel.value=on?sv:sv*act;U.uHead.value.set(hx,hy);
    // rastro: solta pontos ao longo do caminho; cada um vive ~1,3s e encolhe até sumir
    if(act>.05){
     const sp=R*.26;
     if(!hasEmit){trail.push({x:hx,y:hy,l:1});ex=hx;ey=hy;hasEmit=true}
     else{const dx=hx-ex,dy=hy-ey,d=Math.hypot(dx,dy);if(d>sp){const n=Math.min(4,Math.floor(d/sp));for(let k=1;k<=n;k++){ex+=dx/d*sp;ey+=dy/d*sp;trail.push({x:ex,y:ey,l:1})}}}
     while(trail.length>N-1)trail.shift();
    }else hasEmit=false;
    const life=reduce?.5:1.3;
    for(let i=trail.length-1;i>=0;i--){trail[i].l-=dt/life;if(trail[i].l<=0)trail.splice(i,1)}
    let c=0;
    if(act>.01){P[c++].set(hx,hy,R*ease(act),1)}
    for(let i=trail.length-1;i>=0&&c<N;i--){const p=trail[i];P[c++].set(p.x,p.y,R*.95*Math.pow(p.l,.65),Math.min(1,p.l*3))}
    U.uCount.value=c;
    dropT+=dt;U.uDrop.value.set(dropX,dropY,dropT,dropT<2?1:0);
    U.uTime.value=(now/1000)%1000;
    draw();
    if(c>0||on||dropT<2)raf=requestAnimationFrame(frame);else last=0;   // ocioso: para o loop (economiza bateria)
   };
   const wake=()=>{if(!raf&&!disposed&&vis){last=performance.now();raf=requestAnimationFrame(frame)}};
   const used=()=>el.classList.add("lp-used");

   // ───── entrada: mouse/caneta (hover) e toque (arrastar) ─────
   const fine=(e:PointerEvent)=>e.pointerType==="mouse"||e.pointerType==="pen";
   const down=(e:PointerEvent)=>{toLocal(e.clientX,e.clientY);hover=true;touching=!fine(e);dropX=tx;dropY=ty;dropT=0;used();wake()};
   const move=(e:PointerEvent)=>{toLocal(e.clientX,e.clientY);if(fine(e))hover=true;used();wake()};
   const leave=(e:PointerEvent)=>{if(fine(e)){hover=false;wake()}};
   const up=(e:PointerEvent)=>{if(!fine(e)){hover=false;touching=false;wake()}};
   const ev:[string,any][]=[["pointerdown",down],["pointermove",move],["pointerenter",move],["pointerleave",leave],["pointerup",up],["pointercancel",up]];
   ev.forEach(([k,f])=>el.addEventListener(k,f,{passive:true}));
   // mobile: rolar a página também passeia a lente pela foto (o dedo na tela rola, não revela)
   const onScroll=()=>{
    if(!coarse||reduce||touching||!vis)return;
    const b=el.getBoundingClientRect(),vh=innerHeight;if(b.bottom<0||b.top>vh)return;
    const p=clamp((vh-b.top)/(vh+b.height),0,1);
    tx=A*(.5+.28*Math.sin(p*7));ty=1-clamp(p*.9+.05,0,1);virt=performance.now()+260;wake();
   };
   if(coarse&&!reduce)addEventListener("scroll",onScroll,{passive:true});

   const ro=new ResizeObserver(size);ro.observe(el);
   const io=new IntersectionObserver(es=>{vis=es[0].isIntersecting;if(vis){wake();draw()}});io.observe(el);
   size();el.classList.add("lp-gl");

   cleanup=()=>{
    cancelAnimationFrame(raf);ro.disconnect();io.disconnect();removeEventListener("scroll",onScroll);
    ev.forEach(([k,f])=>el.removeEventListener(k,f));
    geo.dispose();mat.dispose();tex.dispose();r.dispose();r.forceContextLoss();
   };
  };

  const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){io.disconnect();boot()}},{rootMargin:"300px"});io.observe(el);
  return()=>{disposed=true;io.disconnect();cleanup()};
 },[src,srcBw,w,h]);

 return <div ref={wrap} className="lp" style={{aspectRatio:w+"/"+h}}>
  <img className="lp-img" src={srcBw} alt={alt} width={w} height={h} decoding="async" loading="lazy" draggable={false}/>
  <div className="lp-col" style={{backgroundImage:"url("+src+")"}} aria-hidden="true"/>
  <canvas ref={cv} className="lp-cv" aria-hidden="true"/>
  <span className="lp-hint" aria-hidden="true"><b className="h-fine">Passe o cursor sobre a foto</b><b className="h-coarse">Arraste o dedo sobre a foto</b></span>
 </div>
}
