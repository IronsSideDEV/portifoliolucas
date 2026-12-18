const leaf=(x:number,y:number,s:number)=><g transform={`translate(${x} ${y}) scale(${s})`} className="sway">{[-70,-45,-20,5,30,55,75].map((a,i)=><path key={a} transform={`rotate(${a})`} d={`M0 0C-26 -60 -18 ${-120-i%3*30} 0 ${-160-i%3*30}C18 -100 26 -60 0 0`} fill="url(#lf)" stroke="#6d4bff" strokeOpacity=".5"/>)}<path d="M-34 0H34L24 60H-24Z" fill="#120c2c" stroke="#8b5cff"/></g>;
const orb=(x:number,y:number,r:number,d:number)=><g className="bob" style={{animationDelay:d+"s"}}><circle cx={x} cy={y} r={r} fill="url(#orb)" stroke="#a98bff" strokeOpacity=".6"/><ellipse cx={x-r*.3} cy={y-r*.4} rx={r*.35} ry={r*.18} fill="#fff" opacity=".55"/></g>;
export default function Scene(){return <svg className="scene" viewBox="0 0 800 640" aria-hidden="true">
<defs>
<linearGradient id="neon" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#c13cff"/><stop offset=".5" stopColor="#6a3cff"/><stop offset="1" stopColor="#1f8bff"/></linearGradient>
<linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#2b0a5e"/><stop offset=".5" stopColor="#0a0620"/><stop offset="1" stopColor="#0a2470"/></linearGradient>
<linearGradient id="desk" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2a1668"/><stop offset="1" stopColor="#05030f"/></linearGradient>
<linearGradient id="lf" x1="0" y1="1" x2="0" y2="0"><stop stopColor="#0b0820"/><stop offset="1" stopColor="#3a1d80"/></linearGradient>
<radialGradient id="orb" cx=".35" cy=".3"><stop stopColor="#b9a0ff"/><stop offset=".35" stopColor="#4a1fb0"/><stop offset="1" stopColor="#07041a"/></radialGradient>
<filter id="gl" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>
<g fill="none" stroke="url(#neon)" filter="url(#gl)"><path className="arc" d="M150 470V260a250 230 0 0 1 500 0V470" strokeWidth="5"/><path d="M200 470V280a200 185 0 0 1 400 0V470" strokeWidth="1.5" opacity=".6"/><path d="M60 40V430M740 70V430M20 120H180M620 100H790" strokeWidth="3" opacity=".6"/></g>
<path d="M60 440H740L800 560H0Z" fill="url(#desk)"/><path d="M0 560H800" stroke="url(#neon)" strokeWidth="5" filter="url(#gl)"/>
<ellipse cx="400" cy="520" rx="290" ry="36" fill="#7b3cff" opacity=".45" filter="url(#gl)"/>
{leaf(75,440,1)}{leaf(735,450,.75)}
<g className="lid" style={{transformOrigin:"400px 460px"}}><path d="M205 175L605 150L580 440L228 455Z" fill="#090616" stroke="url(#neon)" strokeWidth="5" filter="url(#gl)"/><path d="M220 189L589 166L567 427L240 440Z" fill="url(#scr)"/><path d="M220 189L420 176L260 439L240 440Z" fill="#fff" opacity=".05"/><text x="405" y="335" textAnchor="middle" fontSize="105" fontWeight="700" fill="url(#neon)" filter="url(#gl)">&lt;/&gt;</text></g>
<path d="M228 455L580 440L690 515L135 535Z" fill="#171038" stroke="url(#neon)" strokeWidth="2.5"/>
{[0,1,2,3].map(r=><path key={r} d={`M${245-r*18} ${464+r*11}L${578+r*18} ${451+r*11}`} stroke="#7d63ff" strokeWidth="6" strokeDasharray="17 5" opacity=".75"/>)}
<path d="M360 508L455 505L465 524L353 527Z" fill="#241a55"/><path d="M135 535L690 515V524L135 545Z" fill="#4a26c9"/>
{orb(120,505,40,0)}{orb(690,500,27,-2)}{orb(668,210,18,-4)}
<g className="bob" style={{animationDelay:"-3s"}} fill="#6a3cff22" stroke="url(#neon)" strokeWidth="2" filter="url(#gl)"><path d="M115 205l38-20 38 20v44l-38 21-38-21ZM115 205l38 20 38-20M153 225v45"/></g>
</svg>}
