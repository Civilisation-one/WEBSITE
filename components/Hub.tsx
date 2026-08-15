"use client";

import { useMemo, useState } from "react";

type Layer = "All" | "Country" | "Research" | "Education" | "Governance" | "MirrorME";
const layers: Layer[] = ["All", "Country", "Research", "Education", "Governance", "MirrorME"];
const nodes = [
  { id: "UK-R01", label: "UK Research Node", region: "Bedfordshire, UK", type: "Research", x: 47, y: 27, trust: 94 },
  { id: "EU-G01", label: "European Governance", region: "Europe", type: "Governance", x: 54, y: 31, trust: 91 },
  { id: "NA-E01", label: "North America Learning", region: "North America", type: "Education", x: 30, y: 36, trust: 88 },
  { id: "SA-C01", label: "South America Node", region: "South America", type: "Country", x: 40, y: 62, trust: 84 },
  { id: "AF-E01", label: "African Education Grid", region: "Africa", type: "Education", x: 55, y: 55, trust: 89 },
  { id: "AS-R01", label: "Asia Quantum Research", region: "Asia", type: "Research", x: 71, y: 39, trust: 92 },
  { id: "OC-C01", label: "Oceania Node", region: "Oceania", type: "Country", x: 79, y: 67, trust: 90 },
  { id: "MM-A", label: "MirrorME Cluster A", region: "Privacy-safe cluster", type: "MirrorME", x: 63, y: 51, trust: 96 },
] as const;
const rankings = [["UK Research Node","1.31"],["Asia Quantum Research","1.24"],["European Governance","1.18"],["MirrorME Cluster A","1.12"],["Oceania Node","1.06"],["North America Learning","1.04"]];

function Icon({children}:{children:React.ReactNode}){return <span className="icon" aria-hidden="true">{children}</span>}
function Metric({icon,title,value,delta}:{icon:string;title:string;value:string;delta:string}){return <article className="metric"><Icon>{icon}</Icon><span><small>{title}</small><strong>{value}</strong><em>{delta}</em></span></article>}
function Ring({value,label,color}:{value:number;label:string;color:string}){const percentage=Math.min(100,value/6.66*100);return <div className="scoreRing" style={{"--score":`${percentage}%`,"--ring":color} as React.CSSProperties}><span><b>{value.toFixed(2)}</b><small>{label}</small></span></div>}

export default function Hub(_props:{initialData?:unknown}){
 const [layer,setLayer]=useState<Layer>("All");
 const [selected,setSelected]=useState<(typeof nodes)[number]>(nodes[0]);
 const [range,setRange]=useState("Real-time");
 const visibleNodes=useMemo(()=>layer==="All"?nodes:nodes.filter(node=>node.type===layer),[layer]);
 return <main className="appShell">
  <header className="topbar">
   <a className="brand" href="#overview" aria-label="Civilisation.One dashboard home"><span className="brandMark">C1</span><span><b>Civilisation.One</b><small>One Platform. Infinite Progress.</small></span></a>
   <nav className="mainNav" aria-label="Primary navigation">{["Dashboard","Map","Analytics","AI Tools","Projects","Governance","Network"].map((item,i)=><a className={i===0?"active":""} key={item} href={`#${item.toLowerCase().replace(" ","-")}`}><Icon>{["⌂","◎","⌁","✦","□","◇","⌬"][i]}</Icon>{item}</a>)}</nav>
   <div className="topActions"><button aria-label="Notifications">♧<i>3</i></button><button aria-label="Settings">⚙</button><button className="profile"><span>V</span><b>MirrorME<small>Online</small></b>⌄</button></div>
  </header>
  <aside className="sidebar">
   <h2>Control panel</h2><nav aria-label="Dashboard sections">{["Overview","Population","Education","Health","Economy","Environment","Infrastructure","Research","Security","Space & Science","Resources","Communication","Governance","Funding & Donations","Network Status","System Settings"].map((item,i)=><a className={i===0?"active":""} href={`#${item.toLowerCase().replaceAll(" ","-")}`} key={item}><Icon>{["◉","♙","◇","♡","$","♧","⌂","◌","⬡","⌁","◆","⌁","◇","¤","⌬","⚙"][i]}</Icon>{item}</a>)}</nav>
   <section className="platformStatus"><h3>Platform status</h3><strong><i/> Operational</strong><dl><div><dt>System uptime</dt><dd>99.98%</dd></div><div><dt>Network nodes</dt><dd>12,847</dd></div><div><dt>Data status</dt><dd>Demo</dd></div><div><dt>Version</dt><dd>v0.2.0</dd></div></dl></section>
  </aside>
  <section className="workspace" id="overview">
   <section className="panel planetPanel">
    <div className="panelTitle"><div><h1>Planet overview</h1><span className="live"><i/> Interactive demo</span></div><small>SELECT A NODE TO INSPECT</small></div>
    <div className="planetGrid">
     <div className="metricRail"><Metric icon="♙" title="Member nodes" value="12,847" delta="+1.12%"/><Metric icon="◇" title="Education index" value="0.84" delta="+0.04"/><Metric icon="♡" title="Health index" value="0.79" delta="+0.03"/><Metric icon="$" title="Economic index" value="0.72" delta="+2.35%"/><Metric icon="♧" title="Environment index" value="0.68" delta="+0.02"/></div>
     <div className="globeStage"><div className="orbit orbitOne"/><div className="orbit orbitTwo"/><div className="globe" aria-label="Interactive planetary node map"><span className="land landOne"/><span className="land landTwo"/><span className="land landThree"/><span className="scanline"/>{visibleNodes.map(node=><button key={node.id} className={`mapNode ${node.type.toLowerCase()} ${selected.id===node.id?"selected":""}`} style={{left:`${node.x}%`,top:`${node.y}%`}} onClick={()=>setSelected(node)} aria-label={`Inspect ${node.label}`}><i/></button>)}</div><div className="nodeCard"><small>Selected object</small><b>{selected.label}</b><span>{selected.region} · Trust {selected.trust}%</span><code>{selected.id}</code></div><div className="rangeTabs">{["Real-time","1H","24H","7D","30D","1Y"].map(item=><button key={item} className={range===item?"active":""} onClick={()=>setRange(item)}>{item}</button>)}</div></div>
     <div className="alertRail"><h2>Global signals</h2><small>Demonstration feed</small>{[["△","Verification queue","Review","red"],["△","Data-source gap","Medium","amber"],["⌁","Network latency","Stable","green"],["◇","Governance proposal","Open","blue"]].map(a=><article className={a[3]} key={a[1]}><Icon>{a[0]}</Icon><span><b>{a[1]}</b><small>{a[2]}</small></span></article>)}<button className="outlineButton">View signal ledger</button></div>
    </div>
    <div className="layerBar"><span>Display layer</span><div>{layers.map(item=><button className={layer===item?"active":""} key={item} onClick={()=>setLayer(item)}>{item}</button>)}</div></div>
    <div className="kpis">{[["Active projects","128","+12"],["Researchers","1,240","+35"],["Organisations","341","+6"],["Open problems","72","+3"],["Data nodes","12,847","+126"],["Platform uptime","99.98%","Stable"]].map((k,i)=><article key={k[0]}><Icon>{["⌁","♙","⌂","◇","⌬","◴"][i]}</Icon><span><small>{k[0]}</small><b>{k[1]}</b><em>{k[2]}</em></span></article>)}</div>
   </section>
   <section className="panel rankingPanel"><div className="panelTitle"><div><h2>CV scores ranking</h2><small>Illustrative node scores</small></div></div><div className="rankingHead"><span>#</span><span>Verified object</span><span>CV score</span></div>{rankings.map((entry,i)=><article key={entry[0]}><b>{i+1}</b><span><i>{entry[0].slice(0,2).toUpperCase()}</i>{entry[0]}</span><strong>{entry[1]}</strong></article>)}<button className="outlineButton">View methodology</button><div className="scoreSummary"><Ring value={0.76} label="CV SCORE" color="#31d9ff"/><Ring value={0.63} label="KARDASHEV" color="#9b7bff"/><Ring value={0.91} label="MAREK" color="#46e59a"/></div><p className="dataNote">Demo values are interface placeholders, not validated measurements.</p></section>
   <section className="panel analyticsPanel"><div className="panelTitle"><div><h2>System analytics</h2><small>Operational trend</small></div><span className="live"><i/> Updating</span></div><div className="chart"><svg viewBox="0 0 500 145" preserveAspectRatio="none" aria-label="Illustrative system activity chart"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#31d9ff" stopOpacity=".32"/><stop offset="1" stopColor="#31d9ff" stopOpacity="0"/></linearGradient></defs><path className="area" d="M0 120 L35 102 L62 110 L95 70 L124 94 L155 55 L185 81 L214 44 L247 64 L278 35 L312 71 L342 43 L378 54 L410 25 L441 45 L470 20 L500 32 L500 145 L0 145Z"/><polyline points="0,120 35,102 62,110 95,70 124,94 155,55 185,81 214,44 247,64 278,35 312,71 342,43 378,54 410,25 441,45 470,20 500,32"/></svg></div><div className="miniStats"><span>Total objects<b>12,847</b><em>+1.12%</em></span><span>Daily active<b>2,350</b><em>+2.35%</em></span><span>Records processed<b>2.14M</b><em>+3.12%</em></span></div></section>
   <section className="panel projectsPanel"><div className="panelTitle"><div><h2>Projects overview</h2><small>Active workstreams</small></div></div><div className="donut"><span><b>128</b><small>Total</small></span></div><ul><li><i className="cyan"/>Research <b>35%</b></li><li><i className="violet"/>Engineering <b>24%</b></li><li><i className="green"/>Education <b>18%</b></li><li><i className="amber"/>Health <b>12%</b></li><li><i className="pink"/>Environment <b>11%</b></li></ul></section>
   <section className="panel networkPanel"><div className="panelTitle"><div><h2>Network status</h2><small>Global node mesh</small></div></div><div className="networkMap"><span className="worldShape"/>{[["20%","42%"],["43%","35%"],["57%","49%"],["75%","37%"],["82%","68%"]].map((p,i)=><i key={i} style={{left:p[0],top:p[1]}}/>)}</div><div className="miniStats"><span>Nodes online<b>12,847</b></span><span>Latency<b>23ms</b></span><span>Data flow<b>1.42 Tbps</b></span></div></section>
   <section className="panel actionsPanel"><div className="panelTitle"><div><h2>Quick actions</h2><small>Bounded operations</small></div></div><div>{["Create project","Find collaborators","AI assistant","Knowledge graph","Funding hub","Simulation lab"].map((item,i)=><button key={item}><Icon>{["◇","♙","✦","⌬","¤","◉"][i]}</Icon>{item}</button>)}</div><p>Actions require permission and create an audit record.</p></section>
  </section>
  <footer><span>© 2026 Civilisation.One</span><span>Hypothesis ≠ evidence ≠ execution authority</span><nav><a href="#about">About</a><a href="#privacy">Privacy</a><a href="#api">API</a><a href="#support">Support</a></nav><strong>▣ Secure connection</strong></footer>
 </main>
}
