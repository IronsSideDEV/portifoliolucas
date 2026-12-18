import {useEffect,useRef,useState} from "react";
// [nome, categoria, descrição]
const K:[string,string,string][]=[
["React","FRONT-END","Interfaces em componentes; uma das que mais uso."],["TS","LINGUAGEM","TypeScript: JavaScript com tipos."],["JS","LINGUAGEM","JavaScript, uma das que mais uso."],["HTML5","WEB","Estrutura das páginas."],
["CSS3","WEB","Estilo, layout e animações."],["Bun","RUNTIME","Runtime e pacotes para projetos web."],["Python","LINGUAGEM","Scripts e aplicações desktop."],["PySide6","DESKTOP","Interfaces desktop em Python."],
["Electron","DESKTOP","Apps desktop com tecnologias web."],["Supabase","BACKEND","Banco de dados e backend."],["Telegram","BOTS","Bots para Telegram."],["Auto","AUTOMAÇÃO","Automações e integrações entre sistemas."]];
const full=(n:string)=>n==="TS"?"TypeScript":n==="JS"?"JavaScript":n==="Auto"?"Automações":n;
const reduced=()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;

// painel holográfico: remonta a cada tecla (key) e "digita" a descrição
function Panel({i}:{i:number}){
 const [n,setN]=useState(0),d=K[i][2];
 useEffect(()=>{if(reduced()){setN(d.length);return}const t=setInterval(()=>setN(v=>{if(v>=d.length){clearInterval(t);return v}return v+1}),22);return()=>clearInterval(t)},[d]);
 return <div className="holo-panel" aria-live="polite">
  <div className="hp-top"><span>SYS//{K[i][1]}</span><span>{String(i+1).padStart(2,"0")}/{K.length}</span></div>
  <h3 data-t={full(K[i][0])}>{full(K[i][0])}</h3>
  <p>{d.slice(0,n)}<i className="hp-cur"/></p>
  <div className="hp-bar" aria-hidden="true">{Array.from({length:14},(_,k)=><b key={k} style={{animationDelay:-k*.17+"s"}}/>)}</div>
  <small>Passe o mouse ou toque em uma tecla.</small>
 </div>
}

export default function Keys(){
 const box=useRef<HTMLDivElement>(null),wrap=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null),line=useRef<SVGPathElement>(null),dotK=useRef<SVGCircleElement>(null),dotP=useRef<SVGCircleElement>(null);
 const [sel,setSel]=useState(0);const press=useRef<(i:number)=>void>(()=>{});const selRef=useRef(0);
 useEffect(()=>{let stop=()=>{},dead=false;
  const start=async()=>{
   const T=await import("three"),{RoundedBoxGeometry}=await import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),{FontLoader}=await import("three/examples/jsm/loaders/FontLoader.js"),{TextGeometry}=await import("three/examples/jsm/geometries/TextGeometry.js");
   const font=new FontLoader().parse((await import("three/examples/fonts/helvetiker_bold.typeface.json")).default as any);
   if(dead)return;const el=box.current!;let r:InstanceType<typeof T.WebGLRenderer>;
   try{r=new T.WebGLRenderer({antialias:true,alpha:true})}catch{return}
   r.setPixelRatio(Math.min(devicePixelRatio,2));el.appendChild(r.domElement);r.domElement.style.touchAction="pan-y";
   const still=reduced();
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,100),board=new T.Group();scene.add(board,new T.HemisphereLight("#d8c8ff","#1a0838",1.5));
   const sun=new T.DirectionalLight("#ffffff",1.7);sun.position.set(-4,8,5);scene.add(sun);
   for(const[c,x]of[["#b13cff",-5],["#8a4bff",5]] as const){const l=new T.PointLight(c,60);l.position.set(x,1.5,2);scene.add(l)}
   const ADD={transparent:true,depthWrite:false,blending:T.AdditiveBlending} as const;
   // ----- shader holográfico (fresnel + linhas + glitch + faixa de varredura) -----
   const VS=`uniform float uTime,uGlitch;varying vec3 vN,vV;varying float vY;
    float h(float n){return fract(sin(n)*43758.5453);}
    void main(){vec4 wp=modelMatrix*vec4(position,1.);float b=floor(wp.y*18.+uTime*2.);float g=step(.78,h(b+floor(uTime*14.)))*uGlitch;wp.x+=g*(h(b*3.1)-.5)*.6;
     vN=normalize(normalMatrix*normal);vec4 mv=viewMatrix*wp;vV=normalize(-mv.xyz);vY=wp.y;gl_Position=projectionMatrix*mv;}`;
   const FS=`uniform vec3 uColor;uniform float uTime,uFlicker,uBase,uScan;varying vec3 vN,vV;varying float vY;
    void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);float sc=.5+.5*sin(vY*90.-uTime*5.);float band=smoothstep(.22,0.,abs(vY-uScan));
     float a=(uBase+f*.7)*(.65+.35*sc)*uFlicker+band*.8;vec3 c=mix(uColor,vec3(1.,.9,1.),f*.35+band*.6);gl_FragColor=vec4(c,clamp(a,0.,1.));}`;
   const U={uTime:{value:0},uGlitch:{value:0},uFlicker:{value:1},uScan:{value:0}};
   const holoMat=(base:number,col:string)=>new T.ShaderMaterial({uniforms:{...U,uColor:{value:new T.Color(col)},uBase:{value:base}},vertexShader:VS,fragmentShader:FS,side:T.DoubleSide,...ADD});

   // ----- placa + teclas (formato original, em neon roxo) -----
   const mk=(w:number,h:number,d:number,m:any,y:number)=>{const o=new T.Mesh(new RoundedBoxGeometry(w,h,d,5,Math.min(.18,h/2)),m);o.position.y=y;board.add(o);return o};
   mk(5.6,.45,4.3,new T.MeshStandardMaterial({color:"#150a36",metalness:.8,roughness:.3}),-.35);
   mk(5.75,.08,4.45,new T.MeshBasicMaterial({color:"#9a4bff"}),-.55);
   const keys=K.map(([n],i)=>{
    const g=mk(1.12,.55,1.12,new T.MeshPhysicalMaterial({color:"#5a1fd0",roughness:.28,clearcoat:1,emissive:"#9a3cff",emissiveIntensity:.16}),.12);
    g.position.x=(i%4-1.5)*1.28;g.position.z=(Math.floor(i/4)-1)*1.28;g.userData.i=i;
    const cv=document.createElement("canvas");cv.width=cv.height=256;const x=cv.getContext("2d")!;x.textAlign="center";x.textBaseline="middle";
    x.font=`800 ${n.length>5?52:n.length>3?70:104}px Sora,system-ui`;x.shadowColor="#c88bff";x.shadowBlur=14;x.fillStyle="#fff";x.fillText(n,128,132);x.shadowBlur=0;x.fillText(n,128,132);
    const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
    const top=new T.Mesh(new T.PlaneGeometry(.95,.95),new T.MeshBasicMaterial({map:t,transparent:true}));top.rotation.x=-Math.PI/2;top.position.y=.281;g.add(top);return g});

   // ----- projetor sob a placa: grade, anéis e feixe -----
   const floor=new T.Mesh(new T.PlaneGeometry(11,11),new T.ShaderMaterial({uniforms:{uTime:U.uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:"varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float uTime;varying vec2 v;void main(){float r=length(v);vec2 g=abs(fract(v*1.1)-.5);float l=smoothstep(.47,.5,max(g.x,g.y));float rr=smoothstep(.46,.5,abs(fract(r*.9-uTime*.12)-.5));float a=(l*.25+rr*.16)*smoothstep(4.6,1.2,r);gl_FragColor=vec4(.66,.24,1.,a);}"}));
   floor.rotation.x=-Math.PI/2;floor.position.y=-.95;board.add(floor);
   const ringM=(o:number)=>new T.MeshBasicMaterial({color:"#c98bff",opacity:o,side:T.DoubleSide,...ADD});
   const rings=[[3.35,3.41,.85],[3.8,3.83,.45],[4.2,4.22,.28]].map(([a,b,o])=>{const m=new T.Mesh(new T.RingGeometry(a,b,96),ringM(o));m.rotation.x=-Math.PI/2;m.position.y=-.93;board.add(m);return m});
   const tick=new T.Mesh(new T.RingGeometry(3.6,3.7,64,1,0,4.2),ringM(.75));tick.rotation.x=-Math.PI/2;tick.position.y=-.92;board.add(tick);

   // ----- holograma projetado pela tecla escolhida -----
   const hg=new T.Group();hg.visible=false;board.add(hg);   // segue a tecla
   const beam=new T.Mesh(new T.CylinderGeometry(1.15,.38,1.7,40,1,true),new T.ShaderMaterial({uniforms:{uTime:U.uTime,uK:{value:0}},side:T.DoubleSide,...ADD,
    vertexShader:"varying float vy;varying vec2 vu;void main(){vy=position.y;vu=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float uTime,uK;varying float vy;varying vec2 vu;void main(){float a=smoothstep(.9,-.9,vy)*.42*(.7+.3*sin(vu.x*80.+uTime*3.));a*=.65+.35*sin(vy*9.-uTime*4.);gl_FragColor=vec4(.78,.45,1.,a*uK);}"}));beam.position.y=1.25;hg.add(beam);
   const emit=[.46,.72].map((rr,i)=>{const m=new T.Mesh(new T.RingGeometry(rr,rr+.05,48),ringM(.95));m.rotation.x=-Math.PI/2;m.position.y=.42+i*.03;hg.add(m);return m});
   const plat=new T.Group();plat.position.y=2.1;hg.add(plat);   // plataforma do holograma (como na referência)
   const pr=[[.95,1.0,.95],[1.35,1.38,.6],[1.75,1.77,.35]].map(([a,b,o])=>{const m=new T.Mesh(new T.RingGeometry(a,b,64),ringM(o));m.rotation.x=-Math.PI/2;plat.add(m);return m});
   const disc=new T.Mesh(new T.CircleGeometry(.95,48),new T.MeshBasicMaterial({color:"#a45cff",opacity:.28,side:T.DoubleSide,...ADD}));disc.rotation.x=-Math.PI/2;plat.add(disc);
   const cone=new T.Mesh(new T.CylinderGeometry(.9,1.3,1.5,40,1,true),new T.MeshBasicMaterial({color:"#b46bff",opacity:.12,side:T.DoubleSide,...ADD}));cone.position.y=.75;plat.add(cone);
   const objs:(import("three").Group|undefined)[]=[];
   const build=(i:number)=>{const g=new T.Group(),n=K[i][0];
    const geo=new TextGeometry(n,{font,size:1,depth:.28,curveSegments:6,bevelEnabled:true,bevelThickness:.03,bevelSize:.025,bevelSegments:2});geo.computeBoundingBox();const bb=geo.boundingBox!,w=bb.max.x-bb.min.x;
    geo.translate(-(bb.min.x+bb.max.x)/2,-(bb.min.y+bb.max.y)/2,-.14);const s=Math.min(1.25,3.1/w);
    const fill=new T.Mesh(geo,holoMat(.5,"#c98bff")),wire=new T.Mesh(geo,new T.MeshBasicMaterial({color:"#e3c4ff",wireframe:true,opacity:.07,...ADD}));
    const t=new T.Group();t.add(fill,wire);t.scale.setScalar(s);t.position.y=1.05;g.add(t);
    // órbitas de dados em volta do texto
    for(let k=0;k<2;k++){const o=new T.Mesh(new T.TorusGeometry(1.9+k*.25,.012,6,96),new T.MeshBasicMaterial({color:"#d9a6ff",opacity:.55,...ADD}));o.rotation.set(1.35+k*.3,k*.9,k*1.1);o.position.y=1.05;o.userData.o=k;g.add(o)}
    for(let k=0;k<3;k++){const m=new T.Mesh(new T.OctahedronGeometry(.1+.03*k),new T.MeshBasicMaterial({color:"#f0d4ff",wireframe:true,opacity:.9,...ADD}));m.userData.s=k;g.add(m)}
    plat.add(g);g.position.y=0;return g};
   const showObj=(i:number)=>{objs.forEach(o=>o&&(o.visible=false));if(!objs[i])objs[i]=build(i);objs[i]!.visible=true};

   // partículas
   const NP=140,pp=new Float32Array(NP*3),pv=new Float32Array(NP);for(let i=0;i<NP;i++){const a=Math.random()*6.283,rd=Math.sqrt(Math.random())*3.6;pp[i*3]=Math.cos(a)*rd;pp[i*3+1]=-.9+Math.random()*4;pp[i*3+2]=Math.sin(a)*rd;pv[i]=.15+Math.random()*.4}
   const pg=new T.BufferGeometry();pg.setAttribute("position",new T.BufferAttribute(pp,3));
   const dc=document.createElement("canvas");dc.width=dc.height=32;const dx=dc.getContext("2d")!,gr=dx.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,"#fff");gr.addColorStop(1,"#fff0");dx.fillStyle=gr;dx.fillRect(0,0,32,32);
   board.add(new T.Points(pg,new T.PointsMaterial({color:"#cf8bff",size:.11,map:new T.CanvasTexture(dc),opacity:.8,...ADD})));

   let hover=-1,flickAt=0,selAt=-9;const act=K.map(()=>0);
   press.current=i=>{if(i===selRef.current&&performance.now()-selAt<300)return;selRef.current=i;setSel(i);selAt=performance.now();U.uGlitch.value=1;showObj(i);hg.visible=true;hg.position.set(keys[i].position.x,0,keys[i].position.z)};
   press.current(0);
   const ray=new T.Raycaster(),m=new T.Vector2(9,9);
   const pick=(e:PointerEvent)=>{const b=r.domElement.getBoundingClientRect();m.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);ray.setFromCamera(m,cam);return ray.intersectObjects(keys)[0]?.object.userData.i??-1};
   r.domElement.onpointermove=e=>{const i=pick(e);if(i!==hover){hover=i;if(i>=0)press.current(i)}r.domElement.style.cursor=i>=0?"pointer":"default"};
   r.domElement.onpointerdown=e=>{const i=pick(e);if(i>=0){hover=i;press.current(i)}};
   const size=()=>{const w=el.clientWidth,h=el.clientHeight;r.setSize(w,h);cam.aspect=w/h;const d=Math.max(12.2,13.5/cam.aspect);cam.position.set(0,1+d*.72,d*.7);cam.lookAt(0,1.1,0);cam.updateProjectionMatrix()};
   const ro=new ResizeObserver(size);ro.observe(el);let seen=true;const io=new IntersectionObserver(([e])=>seen=e.isIntersecting);io.observe(el);

   // linha do painel até o holograma
   const v3=new T.Vector3(),link=()=>{const w=wrap.current,p=panel.current,L=line.current,a=dotK.current,b=dotP.current;if(!w||!p||!L||!a||!b)return;
    const wr=w.getBoundingClientRect(),er=el.getBoundingClientRect(),pr2=p.getBoundingClientRect();
    plat.getWorldPosition(v3);v3.y+=1.05;v3.project(cam);
    const kx=er.left-wr.left+(v3.x*.5+.5)*er.width,ky=er.top-wr.top+(-v3.y*.5+.5)*er.height;
    const wide=pr2.right<er.left+8,px=wide?pr2.right-wr.left:pr2.left-wr.left+pr2.width/2,py=wide?pr2.top-wr.top+pr2.height/2:pr2.bottom-wr.top;
    const mx=wide?px+(kx-px)*.45:px,my=wide?py:py+(ky-py)*.5;
    L.setAttribute("d",`M${px} ${py}L${mx} ${my}L${kx} ${ky}`);a.setAttribute("cx",String(kx));a.setAttribute("cy",String(ky));b.setAttribute("cx",String(px));b.setAttribute("cy",String(py))};

   let last=performance.now();
   r.setAnimationLoop(t=>{if(!seen)return;const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;
    const bb=el.getBoundingClientRect(),p=Math.max(-1,Math.min(1,(bb.top+bb.height/2-innerHeight/2)/innerHeight));
    U.uTime.value=t/1000;U.uGlitch.value=Math.max(0,U.uGlitch.value-dt*2.8);
    if(!still&&now>flickAt){U.uFlicker.value=.6+Math.random()*.2;flickAt=now+2000+Math.random()*3500}else U.uFlicker.value+=(1-U.uFlicker.value)*Math.min(1,dt*14);
    board.rotation.y=still?-.35:-.35+p*1.6+Math.sin(t/2600)*.12;board.rotation.z=still?0:Math.sin(t/1900)*.04;board.position.y=still?0:Math.sin(t/900)*.08;
    rings.forEach((m,i)=>m.rotation.z=t/1000*(i%2?-.12:.1)*(i+1));tick.rotation.z=-t/900;
    keys.forEach((k,i)=>{const on=i===selRef.current?1:i===hover?.5:0;act[i]+=(on-act[i])*Math.min(1,dt*12);k.position.y=.12+act[i]*.22;(k.material as any).emissiveIntensity=.16+act[i]*.9});
    // holograma: surge da tecla (feixe sobe, plataforma abre, texto materializa)
    const a=Math.min(1,(now-selAt)/650),e=1-Math.pow(1-a,3),k=keys[selRef.current];hg.position.y=k.position.y-.12;
    (beam.material as any).uniforms.uK.value=Math.min(1,a*2.2)*(a<1?.6+.4*Math.random():1);beam.scale.y=.2+e*.8;beam.position.y=.45+beam.scale.y*.85;
    emit.forEach((m,i)=>{m.rotation.z=t/700*(i?-1:1);(m.material as any).opacity=.5+.45*Math.abs(Math.sin(t/300+i))});
    plat.scale.setScalar(.2+e*.8);plat.position.y=.9+e*1.2+(still?0:Math.sin(t/800)*.05);pr.forEach((m,i)=>m.rotation.z=t/1000*(i%2?-.4:.5));
    const o=objs[selRef.current];if(o){o.children.forEach(c=>{const u=c.userData;if(u.o!==undefined)c.rotation.z=t/1000*(u.o?-.5:.4);
      else if(u.s!==undefined){const an=t/1000*(1.1+u.s*.3)+u.s*2.1,R=2+u.s*.18;c.position.set(Math.cos(an)*R,1.05+Math.sin(an*1.3)*.7,Math.sin(an)*R);c.rotation.x=t/500;c.rotation.y=t/420}
      else if(c.children.length){c.rotation.y=-board.rotation.y+(still?0:Math.sin(t/1400)*.3);c.position.y=1.05+(still?0:Math.sin(t/700)*.08)}});
     U.uScan.value=plat.position.y+(.5+.5*Math.sin(t/900))*1.6;(o.children[0] as any).visible=true}
    const pos=pg.attributes.position as any;for(let i=0;i<NP;i++){let y=pos.getY(i)+pv[i]*dt*(still?0:1);if(y>3.2)y=-.9;pos.setY(i,y)}pos.needsUpdate=true;
    r.render(scene,cam);link()});
   stop=()=>{r.setAnimationLoop(null);ro.disconnect();io.disconnect();scene.traverse(o=>{const x=o as any;x.geometry?.dispose();x.material?.dispose?.()});r.dispose();r.domElement.remove()};
  };
  const lazy=new IntersectionObserver(([e])=>{if(e.isIntersecting){lazy.disconnect();start()}},{rootMargin:"300px"});lazy.observe(box.current!);
  return()=>{dead=true;lazy.disconnect();stop()};
 },[]);
 return <div className="kb holo" ref={wrap}>
  <svg className="holo-link" aria-hidden="true"><path ref={line}/><circle ref={dotK} r="4"/><circle ref={dotP} r="3"/></svg>
  <div ref={panel} className="holo-wrap"><Panel key={sel} i={sel}/></div>
  <div ref={box} className="kb-3d" aria-hidden="true"/>
  <div className="chips">{K.map((k,i)=><button key={k[0]} aria-pressed={i===sel} onClick={()=>{setSel(i);press.current(i)}}>{k[0]}</button>)}</div>
 </div>
}
