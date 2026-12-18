// Frames do túnel de circuito (vídeo convertido em WebP). Sem acesso a window no escopo do módulo (prerender/SSR).
export const WARP_N=40;
// 1696px (desktop) ou 1280px (celular/retrato), ambos já ampliados com Real-ESRGAN a partir do vídeo
const small=()=>matchMedia("(max-width: 800px), (orientation: portrait)").matches;
export const warpSrc=(i:number,m=small())=>`/img/warp/${m?"m":"w"}-${String(i+1).padStart(2,"0")}.webp`;
let cache:Promise<HTMLImageElement[]>|null=null;
export const loadWarp=()=>cache??=(m=>Promise.all(Array.from({length:WARP_N},(_,i)=>new Promise<HTMLImageElement>((ok,no)=>{
 const im=new Image();im.onload=()=>{(im.decode?im.decode():Promise.resolve()).catch(()=>{}).then(()=>ok(im))};im.onerror=no;im.src=warpSrc(i,m)}))))(small()).catch(e=>{cache=null;throw e});
// aquece frames + chunk da cena 3D em tempo ocioso, para o clique em "Projetos" responder na hora
export const preloadWarp=()=>{
 const c=(navigator as any).connection;if(c?.saveData||/2g/.test(c?.effectiveType||""))return;
 loadWarp().catch(()=>{});import("./components/ProjectsHolo").catch(()=>{});
};
