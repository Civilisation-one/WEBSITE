import type { CivScoreNode, CivScoreSourceNode } from "./types";

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function optionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readableStatus(value: string | null): string {
  if (!value) return "Location node";

  return value
    .split("_")
    .map((part) =>
      part.length <= 3
        ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
    )
    .join(" ");
}

export function normaliseCivScoreNodes(input: unknown): CivScoreNode[] {
  if (!Array.isArray(input)) return [];

  const ids = new Set<string>();
  const coordinates = new Set<string>();
  const nodes: CivScoreNode[] = [];

  for (const item of input) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;

    const source = item as CivScoreSourceNode;
    const id =
      optionalString(source.node_id) ??
      optionalString(source.country_id) ??
      optionalString(source.iso2);
    const nodeName = optionalString(source.node_name);
    const name = optionalString(source.country_name) ?? nodeName ?? id;
    const latitude =
      optionalNumber(source.latitude) ?? optionalNumber(source.lat);
    const longitude =
      optionalNumber(source.longitude) ?? optionalNumber(source.lng);

    if (
      !id ||
      !name ||
      latitude === null ||
      longitude === null ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      continue;
    }

    const idKey = id.toLowerCase();
    const coordinateKey =
      latitude.toFixed(6) + ":" + longitude.toFixed(6);
    if (ids.has(idKey) || coordinates.has(coordinateKey)) continue;

    const status = optionalString(source.status);
    const score = optionalNumber(source.cv_score);

    ids.add(idKey);
    coordinates.add(coordinateKey);
    nodes.push({
      id,
      name,
      nodeName,
      iso2: optionalString(source.iso2),
      latitude,
      longitude,
      nodeType: optionalString(source.node_type) ?? readableStatus(status),
      status,
      score,
    });
  }

  return nodes;
}
