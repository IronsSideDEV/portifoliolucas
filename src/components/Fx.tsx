import {useState,type CSSProperties as C} from "react";
const icons:[string,string,number,number,number,number][]=[["term","Scripts e automações",874,140,80,90],["react","React",990,46,96,104],["ts","TypeScript",1172,48,100,104],["js","JavaScript",1274,118,96,100],["py","Python",1202,192,88,88],["atom","Electron",897,239,70,76],["supa","Supabase",1154,291,82,86],["bun","Bun",1302,236,100,94]];
export default function Fx(){
 const [sel,set]=useState("");
 return <>
  <div className="halo" style={{left:960,top:120}}/><div className="halo h2" style={{left:1420,top:560}}/><div className="halo h3" style={{left:-90,top:440}}/>
  {icons.map(([id,n,x,y,w,h],i)=><button key={id} className={"fly"+(sel===id?" sel":"")} style={{left:x,top:y,width:w,height:h,"--d":-i*.9+"s","--t":4+i%3+"s","--z":8+i*3} as C} aria-label={n} aria-pressed={sel===id} onClick={()=>set(sel===id?"":id)}><img src={`/img/f-${id}.webp`} alt=""/><span>{n}</span></button>)}
 </>
}
