import {useEffect,useRef} from "react";
/* Fundo do hero em 3D de verdade. O palco do site tem 1600x900; aqui 1 unidade = 1px nesse palco
   (câmera em z=2000, fov calculado). at()/onDesk() posicionam objetos pelo pixel onde eles devem aparecer. */
export default function Hero3D(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{let stop=()=>{},dead=false;
  (async()=>{
   const T=await import("three");const {Reflector}=await import("three/examples/jsm/objects/Reflector.js");
   if(document.documentElement.dataset.intro)await new Promise<void>(res=>{const f=()=>res();addEventListener("intro-done",f,{once:true});setTimeout(f,25000)});
   if(dead)return;const cv=ref.current!;
   const small=matchMedia("(max-width: 800px)").matches,still=matchMedia("(prefers-reduced-motion: reduce)").matches,lowEnd=small||(navigator.hardwareConcurrency||8)<=4||((navigator as any).deviceMemory||8)<=4;
   let r:InstanceType<typeof T.WebGLRenderer>;try{r=new T.WebGLRenderer({canvas:cv,antialias:!lowEnd,alpha:true,powerPreference:"high-performance"})}catch{return}
   const D=2000,DESK=-315;
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(2*Math.atan(450/D)*180/Math.PI,16/9,10,9000);cam.position.set(0,0,D);
   scene.fog=new T.Fog("#07051a",2600,5200);
   const f=(z:number)=>D/(D-z);
   const at=<O extends import("three").Object3D>(o:O,px:number,py:number,z=0)=>{const k=f(z);o.position.set((px-800)/k,(450-py)/k,z);o.scale.multiplyScalar(1/k);return o};
   const onDesk=<O extends import("three").Object3D>(o:O,px:number,py:number)=>{const z=D-(-DESK)*D/(py-450);o.position.set((px-800)*(D-z)/D,DESK,z);o.scale.multiplyScalar((D-z)/D);return o};
   const tex=(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void)=>{const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d")!);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
   const glowTex=tex(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"#fff");g.addColorStop(.25,"#c58bff");g.addColorStop(1,"#7a2cff00");c.fillStyle=g;c.fillRect(0,0,128,128)});
   const add=(o:import("three").Object3D)=>{scene.add(o);return o};

   // ambiente: sala escura com faixas de luz roxa/azul, usada nos reflexos cromados
   const pm=new T.PMREMGenerator(r),es=new T.Scene();
   es.add(new T.Mesh(new T.SphereGeometry(50,32,16),new T.MeshBasicMaterial({color:"#0b0622",side:T.BackSide})));
   for(const[c,x,y,z,w,h,k]of[["#b13cff",-30,5,10,8,34,5],["#2a6bff",30,0,12,8,34,5],["#ffffff",0,42,0,34,6,4],["#7a3cff",0,-22,25,44,5,3],["#e2b8ff",-14,18,-38,6,26,5],["#3d7bff",14,12,-38,6,26,4]] as const){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)}
   scene.environment=pm.fromScene(es,.03).texture;
   scene.add(new T.HemisphereLight("#6a5cff","#0a0620",.55));
   for(const[c,x,y,z,i]of[["#a02cff",-600,-100,500,3.2e5],["#2a6bff",750,150,450,3e5],["#d9b8ff",0,500,700,2.2e5]] as const){const l=new T.PointLight(c,i,0,2);l.position.set(x,y,z);scene.add(l)}

   // parede do fundo + painéis de luz
   const wall=add(at(new T.Mesh(new T.PlaneGeometry(1700,960),new T.MeshBasicMaterial({map:tex(512,288,c=>{const g=c.createLinearGradient(0,0,512,288);g.addColorStop(0,"#0b0724");g.addColorStop(.5,"#06041a");g.addColorStop(1,"#0a0a2e");c.fillStyle=g;c.fillRect(0,0,512,288);
    c.filter="blur(10px)";for(const[x,y,w,h,col]of[[20,0,40,80,"#5a2cff66"],[430,10,60,150,"#a02cff55"],[300,90,50,70,"#2a6bff55"],[120,40,70,120,"#22106688"],[220,20,60,90,"#1a1a5588"]] as const){c.fillStyle=col;c.fillRect(x,y,w,h)}}),fog:false})),800,450,-1500));
   const panel=(px:number,py:number,w:number,h:number,z:number,c1:string,c2:string)=>add(at(new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex(64,256,c=>{const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,c1);g.addColorStop(1,c2);c.fillStyle=g;c.fillRect(0,0,64,256)}),transparent:true,blending:T.AdditiveBlending,depthWrite:false})),px,py,z));
   panel(1580,300,48,560,-500,"#b46bff55","#3a1d9a11");panel(1405,470,88,170,-800,"#3d7bff88","#1a2a8a11");panel(24,50,22,110,-300,"#c9a0ff99","#5a2cff11");panel(70,30,12,80,-300,"#8a6bff88","#3a1d9a11");panel(1500,60,14,120,-500,"#c9a0ff77","#3a1d9a11");

   // mesa espelhada
   const deskW=4200,deskD=3200;
   let mir:any=null;if(!small){mir=new Reflector(new T.PlaneGeometry(deskW,deskD),{textureWidth:512,textureHeight:512,color:"#6a4bd0",clipBias:.003});mir.rotation.x=-Math.PI/2;mir.position.set(0,DESK,-deskD/2+400);add(mir)}
   const top=new T.Mesh(new T.PlaneGeometry(deskW,deskD),new T.MeshBasicMaterial({color:"#05030f",transparent:true,opacity:small?1:.72}));top.rotation.x=-Math.PI/2;top.position.set(0,DESK+.5,-deskD/2+400);add(top);const topMat=top.material as import("three").MeshBasicMaterial;
   const edge=new T.Mesh(new T.PlaneGeometry(deskW,10),new T.MeshBasicMaterial({color:"#9a5cff",transparent:true,opacity:small?.15:.9,blending:T.AdditiveBlending}));edge.position.set(0,DESK+.8,-1300);edge.rotation.x=-Math.PI/2;add(edge);

   // ───── ursinho cromado sobre livros ─────
   const chrome=new T.MeshStandardMaterial({color:"#15122c",metalness:1,roughness:.08,envMapIntensity:3.6});
   const ball=(rx:number,ry:number,rz:number,x:number,y:number,z:number,m:import("three").Material=chrome)=>{const o=new T.Mesh(new T.SphereGeometry(1,40,28),m);o.scale.set(rx,ry,rz);o.position.set(x,y,z);return o};
   const bear=new T.Group();
   bear.add(ball(31,35,27,0,50,0),ball(26,24,23,0,106,3),ball(10,10,5,-19,126,0),ball(10,10,5,19,126,0),ball(11,8,8,0,99,21),
    ball(15,14,17,-17,13,8),ball(15,14,17,17,13,8),ball(9.5,20,9.5,-35,55,6),ball(9.5,20,9.5,35,55,6));
   bear.children[7].rotation.z=.45;bear.children[8].rotation.z=-.45;
   bear.add(ball(3.8,3.2,3,0,102,28,new T.MeshStandardMaterial({color:"#2a1f66",metalness:1,roughness:.25,envMapIntensity:2})),
    ball(2.8,2.8,2.2,-9,110,22,new T.MeshBasicMaterial({color:"#c88bff"})),ball(2.8,2.8,2.2,9,110,22,new T.MeshBasicMaterial({color:"#c88bff"})));
   const stack=new T.Group();
   const bookMat=new T.MeshStandardMaterial({color:"#0e0d22",roughness:.45,metalness:.35,envMapIntensity:1});
   ["Code","Design","Innovation"].forEach((n,i)=>{
    const b=new T.Group(),m=new T.Mesh(new T.BoxGeometry(270,34,160),bookMat);b.add(m);
    const lab=new T.Mesh(new T.PlaneGeometry(250,28),new T.MeshBasicMaterial({map:tex(512,64,c=>{c.fillStyle="#cbb8ff";c.font="600 30px Sora,system-ui,sans-serif";c.textBaseline="middle";c.fillText(n,36,34);c.fillStyle="#7a3cff";c.fillRect(8,10,5,44)}),transparent:true}));lab.position.set(-4,0,80.5);b.add(lab);
    const rim=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(270,34,160)),new T.LineBasicMaterial({color:"#7a5cff",transparent:true,opacity:.5}));b.add(rim);
    b.position.set(i%2?10:-8,17+i*34,0);b.rotation.y=i%2?-.05:.04;stack.add(b)});
   bear.position.set(36,103,10);bear.rotation.y=.25;bear.scale.setScalar(1.3);stack.add(bear);
   add(onDesk(stack,160,768));const bl=new T.PointLight("#b13cff",9e4,0,2);bl.position.set(-420,-260,330);scene.add(bl);

   // ───── notebook flutuante + órbitas ─────
   const lap=new T.Group(),alum=new T.MeshStandardMaterial({color:"#1a2060",metalness:.85,roughness:.28,envMapIntensity:1.6}),neon=(c:string,o=.9)=>new T.LineBasicMaterial({color:c,transparent:true,opacity:o,blending:T.AdditiveBlending,depthWrite:false});
   const base=new T.Mesh(new T.BoxGeometry(270,9,175),alum);lap.add(base);
   const deck=new T.Mesh(new T.PlaneGeometry(246,150),new T.MeshBasicMaterial({map:tex(512,320,c=>{c.fillStyle="#0c0830";c.fillRect(0,0,512,320);c.fillStyle="#7d63ff";for(let y=0;y<5;y++)for(let x=0;x<14;x++)c.fillRect(24+x*34,24+y*46,28,34);c.fillStyle="#2a1f66";c.fillRect(190,262,132,44)})}));deck.rotation.x=-Math.PI/2;deck.position.set(0,5,0);lap.add(deck);
   const lid=new T.Group(),lidBody=new T.Mesh(new T.BoxGeometry(270,172,7),alum);lidBody.position.y=86;lid.add(lidBody);
   const scr=new T.Mesh(new T.PlaneGeometry(250,152),new T.MeshBasicMaterial({map:tex(512,312,c=>{const g=c.createLinearGradient(0,0,512,312);g.addColorStop(0,"#2b0a5e");g.addColorStop(.5,"#0a0620");g.addColorStop(1,"#0a2470");c.fillStyle=g;c.fillRect(0,0,512,312);c.fillStyle="#b26bff";c.font="800 120px system-ui";c.textAlign="center";c.fillText("</>",256,200)})}));scr.position.set(0,86,4);lid.add(scr);
   const lidEdge=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(270,172,7)),neon("#7aa2ff"));lidEdge.position.y=86;lid.add(lidEdge);
   lid.position.set(0,5,-87);lid.rotation.x=-.2;lap.add(lid);
   lap.add(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(270,9,175)),neon("#a98bff",.8)));
   const under=new T.Mesh(new T.PlaneGeometry(300,300),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false}));under.rotation.x=-Math.PI/2;under.position.y=-6;lap.add(under);
   const L=new T.Group();L.add(lap);lap.position.set(0,-80,0);L.rotation.set(.18,-.42,.17);L.scale.setScalar(.78);add(at(L,1054,229,0));const Ly=L.position.y;
   // arcos que orbitam o notebook (cometas)
   const orbMat=(c:string)=>new T.ShaderMaterial({uniforms:{uTime:{value:0},uC:{value:new T.Color(c)}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:"varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform float uTime;uniform vec3 uC;varying vec2 v;void main(){float t=fract(v.x-uTime*.06);float a=pow(t,3.)*1.1+.06;gl_FragColor=vec4(uC,a);}"});
   const orbits=[[330,4,"#c27bff",1.18,-.16,.2],[255,3.2,"#5f9bff",1.22,.12,-.4]].map(([R,tb,c,rx,rz,ry])=>{const o=new T.Mesh(new T.TorusGeometry(R as number,tb as number,8,160),orbMat(c as string));o.rotation.set(rx as number,ry as number,rz as number);const g=new T.Group();g.add(o);add(at(g,1070,215,-40));return o});

   // cubos e cilindro de vidro flutuantes
   const glass=new T.MeshPhysicalMaterial({color:"#3b5bff",transparent:true,opacity:.42,roughness:.05,metalness:.25,envMapIntensity:2.4,clearcoat:1});
   const floaters=[[765,175,44,-60],[1275,372,24,-40],[1010,470,18,-100]].map(([px,py,s,z],i)=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(s,s,s),glass),new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(s,s,s)),neon("#9ab8ff")));add(at(g,px,py,z));return{g,i}});
   const cyl=new T.Group();cyl.add(new T.Mesh(new T.CylinderGeometry(34,34,34,40),new T.MeshPhysicalMaterial({color:"#2a3a8a",transparent:true,opacity:.28,roughness:.1,metalness:.3,envMapIntensity:2})),new T.LineSegments(new T.EdgesGeometry(new T.CylinderGeometry(34,34,34,24)),neon("#6f8dff",.6)));add(at(cyl,790,385,-120));

   // ───── envelope de vidro ─────
   const env=new T.Group();env.add(new T.Mesh(new T.BoxGeometry(112,78,8),new T.MeshPhysicalMaterial({color:"#2a46c8",transparent:true,opacity:.45,roughness:.08,metalness:.3,envMapIntensity:2.4})),
    new T.Mesh(new T.PlaneGeometry(106,72),new T.MeshBasicMaterial({map:tex(256,170,c=>{c.strokeStyle="#bcd0ff";c.lineWidth=5;c.shadowColor="#5a8bff";c.shadowBlur=12;c.strokeRect(8,8,240,154);c.beginPath();c.moveTo(8,8);c.lineTo(128,98);c.lineTo(248,8);c.moveTo(8,162);c.lineTo(94,84);c.moveTo(248,162);c.lineTo(162,84);c.stroke()}),transparent:true,blending:T.AdditiveBlending,depthWrite:false})));
   (env.children[1] as import("three").Mesh).position.z=4.6;env.rotation.set(.1,-.3,-.18);add(at(env,1338,735,40));

   // ───── planta ─────
   const leafMat=new T.MeshStandardMaterial({color:"#0c3a52",emissive:"#0a1e66",emissiveIntensity:.5,roughness:.45,metalness:.25,side:T.DoubleSide,envMapIntensity:1.2});
   const leaf=(len:number,wid:number,bend:number)=>{const g=new T.PlaneGeometry(1,1,8,18),p=g.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,t=p.getY(i)+.5;const w=wid*Math.pow(Math.sin(Math.PI*Math.min(1,t*.92+.04)),.7);p.setXYZ(i,(u-.5)*w+Math.sin(t*3)*bend*.1*wid*0,t*len,Math.sin(Math.abs(u-.5)*3)*-wid*.12+t*t*bend)}g.computeVertexNormals();return new T.Mesh(g,leafMat)};
   const plant=new T.Group();
   [[-1.15,330,120,50],[-.8,420,140,80],[-.45,380,130,70],[-.12,450,150,90],[.2,400,130,60],[.55,360,130,80],[.9,300,110,50],[1.2,230,100,40]].forEach(([a,len,wid,bend])=>{const lf=leaf(len,wid,bend),g=new T.Group();g.add(lf);g.rotation.z=-a as number;g.rotation.y=(a as number)*.25;plant.add(g)});
   const pot=new T.Mesh(new T.BoxGeometry(84,124,84),new T.MeshBasicMaterial({map:tex(64,128,c=>{const g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,"#d9b8ff");g.addColorStop(.35,"#a050ff");g.addColorStop(1,"#6a2cff");c.fillStyle=g;c.fillRect(0,0,64,128)})}));pot.position.y=-62;plant.add(pot);
   const potGlow=new T.Mesh(new T.PlaneGeometry(260,260),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false}));potGlow.position.set(0,-40,-40);plant.add(potGlow);
   add(at(plant,38,498,-40));

   // ───── fones de ouvido no suporte ─────
   const hp=new T.Group(),blk=new T.MeshStandardMaterial({color:"#0a0a14",metalness:.9,roughness:.22,envMapIntensity:1.8});
   const band=new T.Mesh(new T.TorusGeometry(74,8,16,48,Math.PI),blk);hp.add(band);
   for(const s of[-1,1]){const cup=new T.Mesh(new T.CylinderGeometry(42,42,34,40),blk);cup.rotation.z=Math.PI/2;cup.position.set(s*74,-18,0);hp.add(cup);
    const pad=new T.Mesh(new T.TorusGeometry(34,9,14,40),new T.MeshStandardMaterial({color:"#14121e",roughness:.7}));pad.rotation.y=Math.PI/2;pad.position.set(s*92,-18,0);hp.add(pad);
    const ring=new T.Mesh(new T.TorusGeometry(40,1.6,8,48),new T.MeshBasicMaterial({color:"#8a6bff"}));ring.rotation.y=Math.PI/2;ring.position.set(s*58,-18,0);hp.add(ring)}
   const pole=new T.Mesh(new T.CylinderGeometry(5,5,150,16),blk);pole.position.y=-100;hp.add(pole);
   const shelf=new T.Mesh(new T.BoxGeometry(220,14,160),new T.MeshStandardMaterial({color:"#d8c8ff",metalness:.4,roughness:.2,envMapIntensity:1.4,emissive:"#5a3cff",emissiveIntensity:.25}));shelf.position.y=-182;hp.add(shelf);
   hp.rotation.y=-.5;add(at(hp,1545,385,-80));

   // ───── abajur/cilindro neon ─────
   const lamp=new T.Group();lamp.add(new T.Mesh(new T.CylinderGeometry(40,40,96,40),new T.MeshBasicMaterial({map:tex(64,128,c=>{const g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,"#fbefff");g.addColorStop(.25,"#c58bff");g.addColorStop(1,"#6a2cff");c.fillStyle=g;c.fillRect(0,0,64,128)})})));
   const lg=new T.Mesh(new T.PlaneGeometry(320,320),new T.MeshBasicMaterial({map:glowTex,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false}));lg.position.set(0,10,-40);lamp.add(lg);lamp.position.y=48;
   const lampG=new T.Group();lampG.add(lamp);add(onDesk(lampG,1552,712));

   // poeira luminosa
   const NP=90,pp=new Float32Array(NP*3);for(let i=0;i<NP;i++){pp.set([(Math.random()-.5)*2200,(Math.random()-.5)*1100,-300+Math.random()*500],i*3)}
   const pg=new T.BufferGeometry();pg.setAttribute("position",new T.BufferAttribute(pp,3));
   add(new T.Points(pg,new T.PointsMaterial({size:9,map:glowTex,color:"#c9a0ff",transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending})));

   // cantos da tela do notebook projetados no palco (para a Storm acompanhar)
   const quad=()=>{L.updateMatrixWorld(true);cam.updateMatrixWorld(true);const v=new T.Vector3(),out:number[][]=[];for(const[sx,sy]of[[-1,1],[1,1],[1,-1],[-1,-1]]){v.set(sx*125,sy*76,0);scr.localToWorld(v);v.project(cam);out.push([+((v.x*.5+.5)*1600).toFixed(1),+((-v.y*.5+.5)*900).toFixed(1)])}return out};
   (window as any).__heroQuad=quad;

   let q=1;const size=()=>{const b=cv.getBoundingClientRect();if(!b.width)return;const w=Math.round((small?Math.round(720*Math.min(devicePixelRatio,1.5)):Math.round(Math.min(b.width*Math.min(devicePixelRatio,1.5),1920)))*q),h=Math.round(w*9/16);r.setPixelRatio(1);r.setSize(w,h,false);cam.updateProjectionMatrix()};
   const ro=new ResizeObserver(size);ro.observe(cv);size();
   let seen=true;const io=new IntersectionObserver(([e])=>seen=e.isIntersecting);io.observe(cv);
   let ready=false,flip=0,lastN=0,avg=16,nf=0,degraded=false;const t0=performance.now();
   r.setAnimationLoop(now=>{if(!seen||document.documentElement.dataset.holo||document.documentElement.dataset.intro)return;
    if(lowEnd&&(flip^=1))return;                                  // ~30fps em aparelho fraco
    if(lastN){avg=avg*.92+(now-lastN)*.08;if(!degraded&&++nf>90&&avg>(lowEnd?45:27)){degraded=true;q=.75;if(mir){mir.visible=false;topMat.opacity=1}size()}}lastN=now;
    const t=still?0:(now-t0)/1000;
    const px=(window as any).__px||0;
    cam.position.x+=(px*90-cam.position.x)*.06;cam.lookAt(cam.position.x*.25,0,0);
    orbits.forEach((o,i)=>{(o.material as any).uniforms.uTime.value=t*(i?-1:1)});
    L.position.y=Ly+Math.sin(t*1.3)*10;L.rotation.y=-.42+Math.sin(t*.5)*.05;
    floaters.forEach(({g,i})=>{g.rotation.x=t*.4+i;g.rotation.y=t*.55+i*2;g.position.y+=Math.sin(t+i)*.12});
    cyl.rotation.y=t*.3;env.rotation.y=-.3+Math.sin(t*.8)*.12;env.position.y+=Math.sin(t*1.1)*.15;
    plant.children.slice(0,8).forEach((g,i)=>{g.rotation.z=-([-1.15,-.8,-.45,-.12,.2,.55,.9,1.2][i])+Math.sin(t*.7+i)*.025});
    bear.rotation.y=.25+Math.sin(t*.4)*.12;
    r.render(scene,cam);if(!ready){ready=true;cv.dataset.ready="1"}});
   stop=()=>{r.setAnimationLoop(null);ro.disconnect();io.disconnect();scene.traverse(o=>{const x=o as any;x.geometry?.dispose();const m=x.material;(Array.isArray(m)?m:m?[m]:[]).forEach((q:any)=>{q.map?.dispose?.();q.dispose?.()})});r.dispose();delete (window as any).__heroQuad};
  })();
  return()=>{dead=true;stop()};
 },[]);
 return <canvas ref={ref} className="scenebg" width={1600} height={900} aria-hidden="true"/>
}
