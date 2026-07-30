"use client";
import { useMemo,useState } from "react";
import type { HubNode,NodeKind,SpherePayload } from "@/types/hub";
import { scoreBand } from "@/lib/hubData";
const filters:Array<NodeKind|"all">=["all","country","research","education","governance","mirrorme"];
function Ring({value,label,color="cyan"}:{value:number;label:string;color?:string}){return <div className="ring" style={{"--p":`${Math.min(100,value/2*100)}%`,"--c":`var(--${color})`} as React.CSSProperties}><div><b>{value.toFixed(2)}</b><small>{label}</small></div></div>}
function Globe({nodes,selected,onSelect}:{nodes:HubNode[];selected:HubNode|null;onSelect:(n:HubNode)=>void}){return <div className="globeBox"><div className="orbit o1"/><div className="orbit o2"/><div className="globe"><i className="lat a"/><i className="lat b"/><i className="lon a"/><i className="lon b"/><span className="land l1"/><span className="land l2"/><span className="land l3"/>{nodes.map(n=><button aria-label={`Inspect ${n.label}`} key={n.id} onClick={()=>onSelect(n)} className={`node ${n.kind} ${selected?.id===n.id?"selected":""}`} style={{left:`${n.x}%`,top:`${n.y}%`}}><i/></button>)}<em/></div><div className="scan"/></div>}
export default function Hub({initialData:d}:{initialData:SpherePayload}){
 const [filter,setFilter]=useState<NodeKind|"all">("all"),[selected,setSelected]=useState<HubNode|null>(d.nodes[0]);
 const nodes=useMemo(()=>filter==="all"?d.nodes:d.nodes.filter(n=>n.kind===filter),[filter,d.nodes]);
 return <main>
  <aside><a className="logo" href="#top">C<i>1</i></a><nav>{[["⌘","Overview"],["◎","Global Hub"],["⌬","Network"],["∿","Research"],["◇","Governance"]].map((x,i)=><a className={i===0?"active":""} href={`#${x[1].toLowerCase().replace(" ","-")}`} key={x[1]}><b>{x[0]}</b><span>{x[1]}</span></a>)}</nav><a className="avatar" href="#profile">V</a></aside>
  <section className="workspace" id="top">
   <header><div><p>PLANETARY OPERATING INTERFACE <span>LIVE</span></p><h1>Civilisation<span>.One</span></h1></div><div className="status"><i/><span><b>ALL SYSTEMS OPERATIONAL</b><small>Last sync 14 seconds ago</small></span><button>3</button></div></header>
   <div className="dashboard">
    <section className="panel hero" id="global-hub"><div className="heading"><span><small>01 · GLOBAL HUB SPHERE</small><h2>Planetary Network</h2></span><em>● REAL-TIME</em></div><Globe nodes={nodes} selected={selected} onSelect={setSelected}/><div className="filters"><span>DISPLAY LAYER</span><div>{filters.map(f=><button className={filter===f?"active":""} onClick={()=>setFilter(f)} key={f}>{f}</button>)}</div></div></section>
    <div className="side">
     <section className="panel score"><label>02 · CIVILISATION SCORE</label><div className="rings"><Ring value={d.globalScore} label="CV SCORE"/><Ring value={d.kardashev} label="K ENERGY" color="violet"/><Ring value={d.marek} label="M WISDOM" color="green"/></div><div className="summary"><span>DEVELOPMENT BAND<b>{scoreBand(d.marek)}</b></span><span>ASYMMETRY GAP<b>+{(d.marek-d.kardashev).toFixed(2)}</b></span></div></section>
     <section className="panel metrics" id="network"><label>03 · NETWORK HEALTH</label><div>{[["ACTIVE NODES",d.nodeCount.toLocaleString(),"+4.8%"],["VERIFIED FLOWS",d.activeFlows.toLocaleString(),"+12.2%"],["TRUST INDEX",`${d.trustIndex}%`,"STABLE"],["UPTIME","99.98%","30 DAYS"]].map(x=><span key={x[0]}><small>{x[0]}</small><b>{x[1]}</b><i>{x[2]}</i></span>)}</div><figure>{Array.from({length:18},(_,i)=><i style={{height:`${20+(i*37)%80}%`}} key={i}/>)}</figure></section>
     <section className="panel object"><label>04 · SELECTED OBJECT</label>{selected&&<><div className="objectTitle"><i className={selected.kind}/><span><b>{selected.label}</b><small>{selected.anonymized?"ANONYMIZED CLUSTER":selected.region}</small></span><strong>{selected.score.toFixed(2)}</strong></div><dl><div><dt>Trust</dt><dd>{selected.trust}%</dd></div><div><dt>Activity</dt><dd>{selected.activity}%</dd></div><div><dt>Object</dt><dd>{selected.objectRef}</dd></div></dl></>}</section>
    </div>
   </div>
   <div className="lower">
    <section className="panel alerts"><div className="bar"><h2><small>05</small> Signals & Alerts</h2><button>VIEW LEDGER</button></div>{d.alerts.map(a=><article key={a.id}><i className={a.severity}/><span><b>{a.title}</b><small>{a.detail}</small></span><time>{a.time}</time></article>)}</section>
    <section className="panel modules" id="research"><div className="bar"><h2><small>06</small> Platform Systems</h2><em>6 ONLINE</em></div><div>{[["M","MirrorME","Identity intelligence"],["TL","Thin Line","Simulation engine"],["AI","AI Router","Model orchestration"],["Q","Quantum Lab","Reasoning experiments"],["CV","CV Score","Civilisation metrics"],["G","Governance","Proposal network"]].map(x=><button key={x[1]}><b>{x[0]}</b><span><strong>{x[1]}</strong><small>{x[2]}</small></span><i>↗</i></button>)}</div></section>
   </div>
   <footer><span>© 2026 CIVILISATION.ONE</span><span>EARTH AS INTERFACE · TRUST AS MEASURABLE HEALTH · KNOWLEDGE INTO ACTION</span><span>v0.1.0</span></footer>
  </section>
 </main>
}
