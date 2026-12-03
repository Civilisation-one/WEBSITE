import type { SpherePayload } from "@/types/hub";

const PAYLOAD_TTL_MS = 30_000;
let cachedPayload: SpherePayload | null = null;
let lastPayloadRefresh = 0;

export function calculateScore(k:number,m:number){return Number(Math.sqrt(Math.max(0,Math.min(6.66,k))*Math.max(0,Math.min(6.66,m))).toFixed(2))}
export function scoreBand(s:number){return s<.5?"Fragmented":s<1?"Structured":s<1.5?"Integrated":s<=2?"Wisdom":"Theoretical"}

/**
 * Demo-only fixture for the Global Hub sphere.
 *
 * Every value returned here is illustrative. It is not a live network
 * measurement, verified event, member count, or evidence-backed score.
 * Keep the status explicit until real source adapters and an evidence ledger
 * are connected to this endpoint.
 */
export function createPayload():SpherePayload {
 const now = Date.now();
 if (cachedPayload && now - lastPayloadRefresh < PAYLOAD_TTL_MS) {
   return cachedPayload;
 }

 const nodes = [
  ["uk-r","UK Research Node","Europe","research",1.31,94,87,50,29,"research-project:ouum"],
  ["eu-g","European Governance","Europe","governance",1.18,91,72,55,32,"country-profile:eu-cluster"],
  ["na-e","North America Learning","North America","education",1.04,88,79,28,34,"education-program:open-lab"],
  ["sa-c","South America Node","South America","country",.82,84,61,37,62,"country-profile:sa-network"],
  ["af-e","African Education Grid","Africa","education",.96,89,83,54,55,"education-program:africa-grid"],
  ["as-r","Asia Quantum Research","Asia","research",1.42,92,91,72,39,"research-project:qip-network"],
  ["oc-c","Oceania Node","Oceania","country",1.06,90,68,82,68,"country-profile:oceania"],
  ["mm-a","MirrorME Cluster A","Privacy zone","mirrorme",1.12,96,76,64,52,"mirrorme-cluster:anon-a",true],
  ["mm-b","MirrorME Cluster B","Privacy zone","mirrorme",.89,93,69,42,43,"mirrorme-cluster:anon-b",true]
 ].map(v=>({id:v[0],label:v[1],region:v[2],kind:v[3],score:v[4],trust:v[5],activity:v[6],x:v[7],y:v[8],objectRef:v[9],dataStatus:"SIMULATED",anonymized:v[10]}) as SpherePayload["nodes"][number]);
 const kardashev=.63,marek=.91;
 const payload: SpherePayload = {
  generatedAt:new Date().toISOString(),
  dataStatus:"SIMULATED",
  globalScore:calculateScore(kardashev,marek),
  kardashev,
  marek,
  nodeCount:nodes.length,
  activeFlows:2416,
  trustIndex:91.4,
  nodes,
  alerts:[
   {id:"a1",severity:"info",title:"Illustrative research-flow event (simulated)",detail:"Demo fixture only; no live provenance verification has been performed.",time:"4m",dataStatus:"SIMULATED"},
   {id:"a2",severity:"info",title:"Illustrative MirrorME event (simulated)",detail:"Demo fixture only; no member identities or live synchronization are represented.",time:"12m",dataStatus:"SIMULATED"},
   {id:"a3",severity:"info",title:"Illustrative asymmetry notice (simulated)",detail:"Demo fixture only; no measured node comparison or review finding is available.",time:"31m",dataStatus:"SIMULATED"}
  ]
 };
 cachedPayload = payload;
 lastPayloadRefresh = now;
 return payload;
}
