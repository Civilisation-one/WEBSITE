export type WebsiteSource = { title: string; href: string; summary: string; keywords: string[] };

const pages: WebsiteSource[] = [
  { title: "Civilisation.One Global Hub", href: "/hub", summary: "The platform hub connects education, research, verified knowledge and member tools.", keywords: ["hub", "platform", "education", "knowledge", "member"] },
  { title: "MirrorME", href: "/mirrorme", summary: "MirrorME is a consent-based goal workspace with browser-local memory, bounded routing and inspectable response audits.", keywords: ["mirror", "memory", "consent", "goal", "audit", "personal"] },
  { title: "DePIN", href: "/depin", summary: "DePIN is a proposed coordination layer for compute, sensing, storage and networks. The node registry is not connected.", keywords: ["depin", "node", "compute", "sensor", "network", "infrastructure"] },
  { title: "Thin Line Engine", href: "/thin-line-engine", summary: "The Thin Line Engine is a research prototype for distinction, persistence, topology and constrained dynamics. Physical claims require reproducible evidence.", keywords: ["thin", "line", "engine", "topology", "physics", "experiment"] },
  { title: "CivScore globe", href: "/dashboard/civscore", summary: "The CivScore globe lets visitors inspect capital-node locations; node positions do not establish performance scores.", keywords: ["civscore", "globe", "capital", "country", "location", "score"] },
  { title: "Provider routing", href: "/api-keys", summary: "Provider selection is a routing hint. Provider credentials, eligibility and model selection are managed by the MKONE router, not the browser.", keywords: ["api", "key", "router", "provider", "model", "verification"] },
];

export function findWebsiteSources(query: string, limit = 3): WebsiteSource[] {
  const words = new Set((query.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => word.length > 2));
  return pages.map((page) => ({ page, score: page.keywords.reduce((sum, word) => sum + (words.has(word) ? 1 : 0), 0) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ page }) => page);
}
