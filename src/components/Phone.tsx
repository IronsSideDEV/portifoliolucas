import type {Project} from "../data/projects";
export default function Phone({p}:{p:Project}){return <span className="phone"><span className="scr"><img src={p.images[0]||"/img/ref-p4.webp"} alt={p.images[0]?"Tela do projeto "+p.name:"Ilustração de "+p.name} loading="lazy"/><i/></span></span>}
