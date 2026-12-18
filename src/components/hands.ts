import * as T from "three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/examples/jsm/libs/meshopt_decoder.module.js";
// mãos do modelo: os ossos dos dedos vêm colapsados, então cada mão é rígida, com o pivô na ponta do indicador
export function loadHands(S:number,ok:(left:T.Group,right:T.Group)=>void,fail:()=>void){
 new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/models/body.glb",g=>{
   const left=new T.Group(),right=new T.Group();
   g.scene.updateMatrixWorld(true);let src!:T.SkinnedMesh;g.scene.traverse(o=>{if((o as T.SkinnedMesh).isSkinnedMesh)src=o as T.SkinnedMesh});
   const geo=src.geometry,N=geo.attributes.position.count,pos=new Float32Array(N*3),nor=new Float32Array(N*3),uv=new Float32Array(N*2),v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(src.matrixWorld);
   for(let i=0;i<N;i++){src.getVertexPosition(i,v).applyMatrix4(src.matrixWorld);pos.set([-v.z*S,v.x*S,-v.y*S],i*3);v.fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(nm).normalize();nor.set([-v.z,v.x,-v.y],i*3);uv.set([geo.attributes.uv.getX(i),geo.attributes.uv.getY(i)],i*2)}
   const idx=geo.index!;
   for(const[h,side,roll]of[[left,-1,-.14],[right,1,.14]] as const){
    const tri:number[]=[];for(let i=0;i<idx.count;i+=3){const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);if((pos[a*3]+pos[b*3]+pos[c*3])*side>0)tri.push(a,b,c)}
    // ponta do indicador: faixa interna da mão, parte mais à frente e mais baixa
    const band=tri.filter(i=>Math.abs(pos[i*3]-side*.09*S)<.022*S);let front=1e9;band.forEach(i=>front=Math.min(front,pos[i*3+2]));
    let tip=band[0],low=1e9;band.forEach(i=>{if(pos[i*3+2]<front+.04*S&&pos[i*3+1]<low){low=pos[i*3+1];tip=i}});
    const bg=new T.BufferGeometry();bg.setAttribute("position",new T.BufferAttribute(pos,3));bg.setAttribute("normal",new T.BufferAttribute(nor,3));bg.setAttribute("uv",new T.BufferAttribute(uv,2));bg.setIndex(tri);
    const mesh=new T.Mesh(bg,src.material);mesh.position.set(-pos[tip*3],-pos[tip*3+1],-pos[tip*3+2]);mesh.frustumCulled=false;
    const pivot=new T.Group();pivot.rotation.set(-.28,0,roll);pivot.add(mesh);h.add(pivot)}
   ok(left,right)},undefined,fail);
}
