export type NodeKind = "country" | "research" | "education" | "governance" | "mirrorme";
export type HubNode = { id:string; label:string; region:string; kind:NodeKind; score:number; trust:number; activity:number; x:number; y:number; objectRef:string; anonymized?:boolean };
export type HubAlert = { id:string; severity:"info"|"success"|"warning"; title:string; detail:string; time:string };
export type SpherePayload = { generatedAt:string; globalScore:number; kardashev:number; marek:number; nodeCount:number; activeFlows:number; trustIndex:number; nodes:HubNode[]; alerts:HubAlert[] };
